#!/usr/bin/env python3
"""motor/bin/fuente_postgres.py: proyecciones PostgreSQL acotadas y cobertura por proceso."""
from __future__ import annotations

import argparse
from contextlib import closing
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import os
from pathlib import Path
import re
import sqlite3
import stat
import sys
from time import monotonic
from typing import Any

from cryptography.exceptions import UnsupportedAlgorithm
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import load_pem_private_key
import psycopg
from securesystemslib.dsse import Envelope
from securesystemslib.signer import CryptoSigner, SSlibKey

import auditar_flujo as flujo
import observar as reserva
from fuente_cierre_reservas import emitir_cierre, esquema_fuente

CAL = 'ae027bb70e694e2d2c44569f398d6cbcee0389b1'
RES = 'icca.exportador-postgres-reservas/1'
FLU = 'icca.exportador-postgres-flujo/1'
ESTADOS = {'accepted': 'ACCEPTED', 'rejected': 'REJECTED', 'cancelled': 'CANCELLED',
           'pending': 'PENDING', 'awaiting_host': 'PENDING'}
NOMBRE = re.compile(r'[a-z_][a-z0-9_]{0,39}')
PGID = re.compile(r'[1-9][0-9]{5,19}')
SOCKET = re.compile(r'/[A-Za-z0-9_./-]{1,89}')
COMUNES = ('perfil estado autorizacionId instancia pgId base rol socketLocal puerto usuarioSO versionPg '
           'vistaHash org ambiente op vinculo fuente corte desdePermiso vencePermiso custodio '
           'clavePublicaCustodio retenerHasta')
DATOS = {
    'reserva': ('icca_export.reserva_autorizada', ('clave_opaca', 'estado_pg')),
    'pedidos': ('icca_export.pedidos_autorizados', ('id', 'estado', 'moneda', 'monto', 'al')),
    'cobros': ('icca_export.cobros_autorizados', ('id', 'pedido', 'tipo', 'moneda', 'monto', 'al', 'origen')),
    'entregas': ('icca_export.entregas_autorizadas', ('id', 'pedido', 'al')),
}
SQL = {
    'reserva': '''SELECT estado_pg FROM icca_export.reserva_autorizada
                  WHERE clave_opaca COLLATE pg_catalog."C" = %s::text LIMIT 2''',
    'pedidos': 'SELECT id,estado,moneda,monto,al FROM icca_export.pedidos_autorizados LIMIT 193',
    'cobros': 'SELECT id,pedido,tipo,moneda,monto,al,origen FROM icca_export.cobros_autorizados LIMIT 193',
    'entregas': 'SELECT id,pedido,al FROM icca_export.entregas_autorizadas LIMIT 193',
}
VER_IDENTIDAD = '''SELECT current_database(), session_user, current_user,
 current_setting('server_version_num')::int, (SELECT system_identifier::text FROM pg_control_system()),
 pg_is_in_recovery(), inet_server_addr(), inet_client_addr(),
 current_setting('transaction_read_only'), current_setting('transaction_isolation'), current_setting('search_path')'''
VER_VISTA = '''SELECT c.oid,c.relkind,c.reloptions,pg_get_viewdef(c.oid,false),
 has_table_privilege(c.oid,'SELECT'), ARRAY(SELECT a.attname::text FROM pg_attribute a
  WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum)
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='icca_export' AND c.relname=%s'''
VER_ROL = '''SELECT rolcanlogin AND NOT (rolsuper OR rolinherit OR rolcreaterole OR rolcreatedb OR
 rolreplication OR rolbypassrls), NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member=r.oid),
 NOT has_database_privilege(current_database(),'CREATE,TEMP')
 FROM pg_roles r WHERE rolname=current_user'''
VER_ACL = '''SELECT NOT (
 EXISTS(SELECT 1 FROM pg_namespace n WHERE left(n.nspname,3)<>'pg_' AND n.nspname<>'information_schema'
        AND has_schema_privilege(n.oid,'CREATE')) OR
 EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE left(n.nspname,3)<>'pg_' AND n.nspname<>'information_schema' AND
         CASE WHEN c.relkind='S' THEN has_sequence_privilege(c.oid,'USAGE,SELECT,UPDATE')
         WHEN c.relkind IN ('r','v','m','p','f') THEN
          (c.oid<>%s AND (has_table_privilege(c.oid,'SELECT') OR has_any_column_privilege(c.oid,'SELECT')))
          OR has_table_privilege(c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
          OR has_any_column_privilege(c.oid,'INSERT,UPDATE,REFERENCES')
         ELSE false END) OR
 EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
        WHERE left(n.nspname,3)<>'pg_' AND n.nspname<>'information_schema'
        AND has_function_privilege(p.oid,'EXECUTE'))
 )'''


class Rechazo(ValueError):
    """Error de perfil con motivo fijo; no transporta SQL, rutas ni datos de entrada."""


def exigir(condicion: Any, motivo: str) -> None:
    """Rechaza la operación actual sin devolver evidencias parciales."""
    if not condicion:
        raise Rechazo(motivo)


@dataclass(frozen=True)
class Alcance:
    """Plan y confianza privados, enrolamiento local y ventana del perfil."""

    alta: dict[str, Any]
    plan: dict[str, Any]
    confianza: dict[str, Any]
    papel: str
    desde: datetime
    corte: datetime
    al: datetime
    casos: tuple[str, ...]


def _reloj() -> datetime:
    return datetime.now(timezone.utc)


def _ts(t: datetime) -> str:
    exigir(isinstance(t, datetime) and t.tzinfo is not None, 'lectura_no_completada')
    return t.astimezone(timezone.utc).isoformat(timespec='microseconds').replace('+00:00', 'Z')


def _segundo(t: datetime, techo: bool = False) -> str:
    exigir(isinstance(t, datetime) and t.tzinfo is not None, 'fila_fuera_de_perfil')
    exigir(not t.microsecond or techo, 'fila_fuera_de_perfil')
    if t.microsecond:
        t += timedelta(seconds=1)
    return t.astimezone(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')


def _vigente(a: dict[str, Any], instante: datetime) -> None:
    d, v, r = (reserva.fecha(a[k]) for k in ('desdePermiso', 'vencePermiso', 'retenerHasta'))
    exigir(d <= instante < v <= r and a['estado'] == 'ACTIVA', 'permiso_no_admitido')


def alcance(a: Any, plan: Any, confianza: Any, ahora: datetime | None = None) -> Alcance:
    """Valida el alta local y el plan exacto sin intentar una conexión."""
    p = a.get('perfil') if isinstance(a, dict) else None
    exigir(p in (RES, FLU), 'permiso_no_admitido')
    exigir(reserva.forma(a, COMUNES + (' claveNegocio revCal' if p == RES else ' papel casos')),
           'permiso_no_admitido')
    v = a['vistaHash']; pub = a['clavePublicaCustodio']
    exigir(all(reserva.id_val(a[k]) for k in ('autorizacionId','instancia','org','ambiente','op','fuente','custodio')) and
           all(isinstance(a[k], str) and NOMBRE.fullmatch(a[k]) for k in ('base','rol','usuarioSO')) and
           isinstance(a['pgId'], str) and PGID.fullmatch(a['pgId']) and
           isinstance(a['socketLocal'], str) and SOCKET.fullmatch(a['socketLocal']) and
           type(a['puerto']) is int and 1024 <= a['puerto'] <= 65535 and
           type(a['versionPg']) is int and 160000 <= a['versionPg'] < 170000 and
           reserva.hx(v,64,True) and reserva.hx(pub,64,True) and reserva.hx(a['vinculo'],64,True),
           'permiso_no_admitido')
    _vigente(a, ahora or _reloj())
    if p == RES:
        reserva.observar(dict(plan=plan,acta=None,otlp=None,atestaciones=[]), confianza, reserva.validador())
        s, dec = plan['solicitud'], plan['decision']
        exigir(a['revCal'] == CAL and a['vinculo'] == dec['vinculo'] and a['fuente'] == s['fuenteEsperada'] and
               all(a[k] == s[k] for k in ('org','ambiente','op','claveNegocio')) and a['corte'] == s['limite'] and
               pub not in {confianza[k]['clave'] for k in ('politica','ejecucion','negocio')} and
               a['custodio'] not in {confianza[k]['id'] for k in ('politica','ejecucion','negocio')},
               'plan_fuera_de_perfil')
        return Alcance(a,plan,confianza,'reserva',reserva.fecha(confianza['desde']),reserva.fecha(a['corte']),
                       reserva.fecha(confianza['al']),(a['claveNegocio'],))
    al = flujo._confianza(confianza)
    m, h = flujo._mandato(plan,confianza,al)
    pr = a['papel']
    exigir(pr in flujo.ROLES and any(pr in flujo.CATALOGO[k] for k in m['controles']) and a['vinculo'] == h and
           a['op'] == m['auditoria'] and a['casos'] == sorted(m['casos']) and
           a['fuente'] == confianza['fuentes'][pr]['id'] and all(a[k] == m[k] for k in ('org','ambiente','corte')) and
           pub not in {x['publica'] for x in (confianza['autoridad'], *confianza['fuentes'].values())} and
           a['custodio'] not in {x['id'] for x in (confianza['autoridad'], *confianza['fuentes'].values())},
           'plan_fuera_de_perfil')
    return Alcance(a,m,confianza,pr,flujo._fecha(m['desde']),flujo._fecha(m['corte']),al,tuple(a['casos']))


def _conexion(a: dict[str, Any]) -> psycopg.Connection:
    exigir(not any(v for k,v in os.environ.items() if k.startswith('PG')), 'entorno_pg_no_admitido')
    p = Path(a['socketLocal'])
    exigir(str(p) == a['socketLocal'] and p.resolve(strict=True) == p, 'instancia_o_vista_no_admitida')
    s = p / ('.s.PGSQL.' + str(a['puerto']))
    m, sd = p.stat(), s.lstat()
    exigir(stat.S_ISDIR(m.st_mode) and not m.st_mode & 0o077 and stat.S_ISSOCK(sd.st_mode) and
           m.st_uid == sd.st_uid and len(os.fsencode(s)) < 108, 'instancia_o_vista_no_admitida')
    sin_claves = p / '.icca-no-password-file'
    exigir(not os.path.lexists(sin_claves), 'entorno_pg_no_admitido')
    return psycopg.connect(host=str(p), hostaddr='', port=a['puerto'], dbname=a['base'], user=a['rol'],
                           requirepeer=a['usuarioSO'], connect_timeout=3, autocommit=True,
                           sslmode='disable', gssencmode='disable', passfile=str(sin_claves), client_encoding='UTF8',
                           options='-csearch_path=pg_catalog -cstatement_timeout=2000 -clock_timeout=500 '
                                   '-cidle_in_transaction_session_timeout=5000 -ctimezone=UTC')


def _vista(c: psycopg.Connection, x: Alcance) -> int:
    nombre, columnas = DATOS[x.papel]
    fila = c.execute(VER_VISTA,(nombre.split('.')[1],)).fetchone()
    exigir(fila and fila[1:3] == ('v',['security_barrier=true']) and fila[4] is True and
           tuple(fila[5]) == columnas and isinstance(fila[3],str) and
           sha256(fila[3].encode('utf-8')).hexdigest() == x.alta['vistaHash'], 'instancia_o_vista_no_admitida')
    return fila[0]


def _muestra(x: Alcance, inicio: str, fin: str, filas: list[dict[str, Any]]) -> dict[str, Any]:
    a = x.alta
    m = {k:a[k] for k in ('autorizacionId','instancia','fuente','org','ambiente','op','vinculo','vistaHash','versionPg')}
    m.update(tipo='icca.lectura-postgres/1' if x.papel == 'reserva' else 'icca.lectura-postgres-flujo/1',
             corteSolicitado=a['corte'],inicio=inicio,fin=fin,filas=filas)
    if x.papel == 'reserva':
        m['claveNegocio'] = a['claveNegocio']
    else:
        m.update(rol=x.papel,casos=list(x.casos))
    return m


def _normalizar(x: Alcance, filas: list[tuple]) -> list[dict[str, Any]]:
    if x.papel == 'reserva':
        exigir(len(filas) == 1, 'fila_ausente' if not filas else 'fila_ambigua')
        estado = filas[0][0]
        exigir(isinstance(estado,str) and estado in ESTADOS, 'estado_no_mapeado')
        return [dict(id=x.casos[0],estado=ESTADOS[estado])]
    exigir(len(filas) <= flujo.MAX_FILAS, 'filas_excedidas')
    out = [dict(zip(DATOS[x.papel][1],f,strict=True)) for f in filas]
    for f in out:
        f['al'] = _segundo(f['al'])
    flujo._filas(x.papel,out,x.plan)
    return sorted(out,key=lambda f:f['id'])


def leer_fuente(x: Alcance) -> dict[str, Any]:
    """Lee sólo una vista inscrita por Unix socket; devuelve una muestra privada todavía sin sello."""
    _vigente(x.alta,_reloj())
    t = monotonic()
    a = x.alta
    try:
        with closing(_conexion(a)) as c:
            inicio, = c.execute('SELECT clock_timestamp()').fetchone()
            c.execute('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
            identidad = (a['base'],a['rol'],a['rol'],a['versionPg'],a['pgId'],False,None,None,
                         'on','repeatable read','pg_catalog')
            exigir(c.execute(VER_IDENTIDAD).fetchone() == identidad, 'instancia_o_vista_no_admitida')
            oid = _vista(c,x)
            exigir(c.execute(VER_ROL).fetchone() == (True,True,True) and
                   c.execute(VER_ACL,(oid,)).fetchone() == (True,), 'privilegios_no_admitidos')
            exigir(monotonic()-t <= 10, 'lectura_no_completada')
            r = c.execute(SQL[x.papel],(x.casos[0],) if x.papel == 'reserva' else None).fetchall()
            exigir(_vista(c,x) == oid,'instancia_o_vista_no_admitida')
            c.execute('COMMIT')
            fin, = c.execute('SELECT clock_timestamp()').fetchone()
    except (psycopg.Error,OSError):
        raise Rechazo('lectura_no_completada') from None
    exigir(monotonic()-t <= 10 and x.corte <= inicio <= fin <= x.al, 'lectura_no_completada')
    _vigente(a,fin)
    _vigente(a,_reloj())
    return _muestra(x,_ts(inicio),_ts(fin),_normalizar(x,r))


@dataclass(frozen=True)
class Sellado:
    """Sobre compatible con un lector existente; la copia SQLite queda del lado del titular."""

    sobre: dict[str, Any]
    copia: bytes | None


def sellar(x: Alcance, m: Any, constancia: Any, clave: Ed25519PrivateKey) -> Sellado:
    """Exige prueba de corte firmada aparte y emite reservas v1 o el sobre DSSE para el flujo."""
    a = x.alta
    ahora = _reloj()
    _vigente(a,ahora)
    exigir(isinstance(m,dict) and isinstance(m.get('filas'),list) and
           m == _muestra(x,m.get('inicio'),m.get('fin'),m['filas']), 'muestra_fuera_de_alta')
    inicio, fin = reserva.fecha(m['inicio']), reserva.fecha(m['fin'])
    exigir(reserva.forma(constancia,'cuerpo firma'), 'corte_no_acreditado')
    b = constancia['cuerpo']; esperado = 'icca.corte-postgres/1' if x.papel == 'reserva' else 'icca.corte-postgres-flujo/1'
    exigir(reserva.forma(b,'tipo autorizacionId custodio lecturaHash desdeCobertura estableDesde estableHasta refRegistro') and
           b['tipo'] == esperado and b['autorizacionId'] == a['autorizacionId'] and b['custodio'] == a['custodio'] and
           reserva.id_val(b['refRegistro']) and b['lecturaHash'] == reserva.huella(m) and
           reserva.firma_val(b,constancia['firma'],a['clavePublicaCustodio']), 'corte_no_acreditado')
    d, e, f = (reserva.fecha(b[k]) for k in ('desdeCobertura','estableDesde','estableHasta'))
    exigir(d <= x.desde <= x.corte and e <= x.corte <= inicio <= fin <= f <= ahora and fin <= x.al,
           'corte_no_acreditado')
    _vigente(a,fin)
    exigir(isinstance(clave,Ed25519PrivateKey),'emision_no_disponible')
    pub = clave.public_key().public_bytes_raw().hex()
    if x.papel == 'reserva':
        filas = m['filas']; id_ = x.casos[0]
        exigir(pub == x.confianza['negocio']['clave'] and len(filas)==1 and
               reserva.forma(filas[0],'id estado') and filas[0]['id']==id_ and filas[0]['estado'] in ESTADOS.values(),
               'emision_no_disponible')
        with closing(sqlite3.connect(':memory:')) as c:
            c.executescript(esquema_fuente())
            c.execute('INSERT INTO cortes VALUES (?,?,?,?,?,?,?,?,?,?,?,NULL)',
                      (a['vinculo'],a['fuente'],a['org'],a['ambiente'],a['op'],id_,b['desdeCobertura'],
                       a['corte'],m['fin'],'CERRADO',1))
            c.execute('INSERT INTO estados VALUES (?,?,?)',(a['vinculo'],id_,filas[0]['estado'])); c.commit()
            datos = c.serialize()
        s = emitir_cierre(x.plan,x.confianza,datos,sha256(datos).hexdigest(),clave,reserva.validador())
        exigir(s['cuerpo']['filas'] == filas and s['cuerpo']['eventos'] is None and s['cuerpo']['cobertura'] == 'COMPLETA',
               'emision_no_disponible')
        _vigente(a,_reloj())
        return Sellado(s,datos)
    rol = x.papel; u = x.confianza['fuentes'][rol]
    exigir(pub == u['publica'],'emision_no_disponible')
    captura = _segundo(fin,techo=True)
    exigir(max(x.corte,flujo._fecha(x.plan['emitida'])) <= flujo._fecha(captura) <= x.al,
           'corte_no_acreditado')
    flujo._filas(rol,m['filas'],x.plan)
    cuerpo = dict(formato='icca.fuente-flujo/1',rol=rol,emisor=a['fuente'],mandato=a['vinculo'],
                  desde=x.plan['desde'],corte=a['corte'],captura=captura,casos=list(x.casos),cierre='COMPLETA',
                  filas=sorted(m['filas'],key=lambda v:v['id']))
    key = SSlibKey.from_dict(u['keyid'],dict(keytype='ed25519',scheme='ed25519',keyval={'public':pub}))
    e = Envelope(flujo._bytes(cuerpo),f'application/vnd.icca.{rol}-flujo.v1+json',{})
    e.sign(CryptoSigner(clave,key))
    _vigente(a,_reloj())
    return Sellado(e.to_dict(),None)


def _alcance_mapa(m: Any) -> list[dict[str, Any]]:
    exigir(reserva.forma(m,'formato org ambiente al mapa procesos') and m['formato']=='icca.mapa-observar/1' and
           all(reserva.id_val(m[k]) for k in ('org','ambiente','mapa')) and reserva.fecha_val(m['al']) and
           isinstance(m['procesos'],list) and 1 <= len(m['procesos']) <= 12,'mapa_invalido')
    ps = m['procesos']
    for p in ps:
        exigir(reserva.forma(p,'id perfil critico planHash confianza') and reserva.id_val(p['id']) and
               p['perfil'] in ('reserva','flujo') and type(p['critico']) is bool and
               reserva.hx(p['planHash'],64,True),'mapa_invalido')
        c = p['confianza']
        if p['perfil']=='reserva':
            reserva.confianza(c)
            exigir(reserva.fecha(c['al']) <= reserva.fecha(m['al']),'mapa_invalido')
        else:
            exigir(flujo._confianza(c) <= reserva.fecha(m['al']) and
                   (c['org'],c['ambiente']) == (m['org'],m['ambiente']),'mapa_invalido')
    exigir(len(set(p['id'] for p in ps)) == len(ps) and len(set(p['planHash'] for p in ps)) == len(ps),
           'mapa_invalido')
    return sorted(ps,key=lambda p:p['id'])


def auditar_mapa(m: Any, paquetes: Any) -> dict[str, Any]:
    """Recalcula los lectores existentes para planes fijados; nunca acepta dictámenes aportados."""
    programas = _alcance_mapa(m)
    exigir(isinstance(paquetes,dict) and set(paquetes) <= {p['id'] for p in programas},'paquete_fuera_del_mapa')
    lista = []; cuenta = dict(PASS=0,FAIL=0,NO_MEDIDO=0)
    for p in programas:
        id_ = p['id']; r = dict(id=id_,perfil=p['perfil'],critico=p['critico'],estado='NO_MEDIDO',motivo='sin_paquete')
        if id_ in paquetes:
            v = paquetes[id_]; c = p['confianza']
            try:
                if p['perfil']=='reserva':
                    exigir(reserva.forma(v,'plan acta otlp atestaciones') and reserva.huella(v['plan'])==p['planHash'],
                           'plan_no_coincide')
                    resultado = reserva.observar(v,c,reserva.validador()); exp = resultado['expediente']; s = exp['solicitud']
                    exigir((s['org'],s['ambiente']) == (m['org'],m['ambiente']),'plan_no_coincide')
                    ev = exp['evaluacion']['efecto']
                    r.update(estado=ev['estado'],motivo=ev['motivo'],refs=ev['refs'],huella=resultado['huellaExpediente'])
                else:
                    exigir(reserva.forma(v,'mandato muestras'),'plan_no_coincide')
                    _, h = flujo._mandato(v['mandato'],c,flujo._confianza(c))
                    exigir(h==p['planHash'],'plan_no_coincide')
                    resultado = flujo.auditar(v,c); n = resultado['cobertura']
                    r.update(estado='FAIL' if n['FAIL'] else 'NO_MEDIDO' if n['NO_MEDIDO'] else 'PASS',
                             motivo='controles_recalculados',controles=n,huella=resultado['huella'])
            except (Rechazo,reserva.Entrada,flujo.Entrada,flujo.duckdb.Error):
                r.update(estado='NO_MEDIDO',motivo='paquete_no_admitido')
        cuenta[r['estado']] += 1
        lista.append(r)
    b = dict(formato='icca.cobertura-mapa/1',mapa=m['mapa'],org=m['org'],ambiente=m['ambiente'],al=m['al'],
             alcance='PROCESOS_DECLARADOS',mapaHash=reserva.huella(m),procesos=lista,
             cobertura=dict(pactados=len(lista),**cuenta),
             criticos_sin_medir=[r['id'] for r in lista if r['critico'] and r['estado']=='NO_MEDIDO'],
             criticos_con_controles_sin_medir=[r['id'] for r in lista if r['critico'] and
                                               r.get('controles',{}).get('NO_MEDIDO',0)])
    return dict(b,huella=reserva.huella(b))


def _privado(p: Path, limite: int) -> bytes:
    with os.fdopen(os.open(p,os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK),'rb') as f:
        s = os.fstat(f.fileno())
        exigir(stat.S_ISREG(s.st_mode) and s.st_uid==os.geteuid() and not s.st_mode & 0o077 and
               0 < s.st_size <= limite,'archivo_local_no_admitido')
        b = f.read(limite+1)
        exigir(len(b)==s.st_size,'archivo_local_no_admitido')
        return b


def _archivo(p: Path) -> Any:
    from io import BytesIO
    return reserva.leer(BytesIO(_privado(p,reserva.MAX_BYTES)))


def _guardar(p: Path, b: bytes) -> None:
    d = p.parent
    exigir(d.resolve(strict=True)==d.absolute() and d.stat().st_uid==os.geteuid() and not d.stat().st_mode & 0o077,
           'archivo_local_no_admitido')
    with os.fdopen(os.open(p,os.O_EXCL | os.O_CREAT | os.O_NOFOLLOW | os.O_WRONLY,0o600),'wb') as f:
        f.write(b); f.flush(); os.fsync(f.fileno())


def main(argv: list[str] | None = None) -> int:
    """Comandos locales: leer alta plan confianza; sellar con muestra/constancia/clave; mapa sin DB."""
    p = argparse.ArgumentParser(description=__doc__)
    sp = p.add_subparsers(dest='accion',required=True)
    for modo in ('leer','sellar'):
        c = sp.add_parser(modo)
        for k in ('alta','plan','confianza'):
            c.add_argument(k,type=Path)
        if modo=='sellar':
            for k in ('muestra','constancia','clave'):
                c.add_argument(k,type=Path)
            c.add_argument('--copia-privada',type=Path)
    m = sp.add_parser('mapa'); m.add_argument('alcance',type=Path); m.add_argument('--esperada')
    a = p.parse_args(argv)
    try:
        if a.accion=='mapa':
            r = auditar_mapa(_archivo(a.alcance),reserva.leer(sys.stdin.buffer)); n=r['cobertura']
            exigir(a.esperada is None or r['huella']==a.esperada,'huella_no_coincide')
            print(reserva.canon(r)); return 1 if n['FAIL'] else 2 if n['NO_MEDIDO'] else 0
        x = alcance(_archivo(a.alta),_archivo(a.plan),_archivo(a.confianza))
        if a.accion=='leer':
            print(reserva.canon(leer_fuente(x))); return 0
        exigir((a.copia_privada is not None)==(x.papel=='reserva'),'copia_privada_no_admitida')
        k = load_pem_private_key(_privado(a.clave,8192),password=None)
        y = sellar(x,_archivo(a.muestra),_archivo(a.constancia),k)
        if y.copia is not None:
            _guardar(a.copia_privada,y.copia)
        print(reserva.canon(y.sobre)); return 0
    except (Rechazo,reserva.Entrada,flujo.Entrada,ValueError,TypeError,OSError,sqlite3.Error,UnsupportedAlgorithm) as e:
        motivo = str(e) if isinstance(e,Rechazo) else 'entrada_o_fuente_no_admitida'
        print(reserva.canon(dict(estado='ERROR' if a.accion=='mapa' else 'NO_EMITIDO',motivo=motivo)),file=sys.stderr)
        return 3 if a.accion=='mapa' else 2


if __name__=='__main__':
    sys.exit(main())

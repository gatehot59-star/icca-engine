"""motor/bin/fuente_cierre_reservas.py: proyección de una fuente registrada a negocio v1.

La copia y la marca de cierre pertenecen al emisor, no al plan ni al verificador.
Consulta sólo una copia SQLite autocontenida, sin red ni escrituras en la fuente.
"""
from contextlib import closing
from hashlib import sha256
import sqlite3

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from comprobante_reservas import ESTADOS, MAX_SQLITE
from observar import Entrada, canon, exige, fecha, hx, id_val, observar

DDL = {
    'cortes': '''CREATE TABLE cortes (
 vinculo TEXT PRIMARY KEY, fuente TEXT NOT NULL,
 org TEXT NOT NULL, ambiente TEXT NOT NULL, op TEXT NOT NULL, clave_negocio TEXT NOT NULL,
 desde TEXT NOT NULL, corte TEXT NOT NULL, captura TEXT NOT NULL, cierre TEXT NOT NULL,
 filas INTEGER NOT NULL, eventos INTEGER
) WITHOUT ROWID, STRICT''',
    'estados': '''CREATE TABLE estados (
 vinculo TEXT NOT NULL REFERENCES cortes(vinculo), id TEXT NOT NULL, estado TEXT NOT NULL,
 PRIMARY KEY(vinculo, id)
) WITHOUT ROWID, STRICT''',
    'eventos': '''CREATE TABLE eventos (
 vinculo TEXT NOT NULL REFERENCES cortes(vinculo), id TEXT NOT NULL, evento TEXT NOT NULL, instante TEXT NOT NULL,
 PRIMARY KEY(vinculo, id)
) WITHOUT ROWID, STRICT''',
}


def esquema_fuente() -> str:
    """Devuelve el DDL literal de la copia que debe preparar el dueño del registro."""
    return ';\n'.join(DDL.values()) + ';'


def _lectura(db, sitio, datos, ancla):
    exige(type(datos) is bytes and 100 <= len(datos) <= MAX_SQLITE and datos[:16] == b'SQLite format 3\0' and
          datos[18:20] == b'\x01\x01', 'fuente_no_autocontenida')
    exige(hx(ancla, 64, True) and sha256(datos).hexdigest() == ancla, 'huella_de_fuente_no_coincide')
    db.setconfig(sqlite3.SQLITE_DBCONFIG_TRUSTED_SCHEMA, False)
    db.setconfig(sqlite3.SQLITE_DBCONFIG_DEFENSIVE, True)
    db.deserialize(datos)
    db.execute('PRAGMA query_only=ON')
    db.execute('PRAGMA temp_store=MEMORY')
    presupuesto = 2000

    def progreso():
        nonlocal presupuesto
        presupuesto -= 1
        return presupuesto <= 0

    db.set_progress_handler(progreso, 1000)
    esquema = db.execute('SELECT type,name,sql FROM main.sqlite_schema ORDER BY name LIMIT 4').fetchall()
    exige(esquema == [('table', k, DDL[k]) for k in sorted(DDL)], 'esquema_de_fuente_no_admitido')
    exige(db.execute('PRAGMA main.integrity_check').fetchmany(2) == [('ok',)] and
          db.execute('PRAGMA main.foreign_key_check').fetchone() is None, 'fuente_no_integra')

    def autorizar(accion, tabla, columna, base, origen):
        ok = origen is None and (accion == sqlite3.SQLITE_SELECT or
             (accion == sqlite3.SQLITE_READ and base == 'main' and tabla in DDL))
        return sqlite3.SQLITE_OK if ok else sqlite3.SQLITE_DENY

    db.set_authorizer(autorizar)
    args = (sitio,)
    datos_corte = db.execute('''SELECT fuente,org,ambiente,op,clave_negocio,desde,corte,captura,cierre,filas,eventos
                               FROM main.cortes WHERE vinculo=?''', args).fetchone()
    exige(datos_corte is not None, 'fuente_sin_corte_de_la_operacion')
    filas = db.execute('SELECT id,estado FROM main.estados WHERE vinculo=? ORDER BY id LIMIT 129', args).fetchall()
    eventos = db.execute('SELECT id,evento,instante FROM main.eventos WHERE vinculo=? ORDER BY id LIMIT 129', args).fetchall()
    return datos_corte, filas, eventos


def emitir_cierre(plan: dict, c: dict, datos: bytes, ancla: str, clave: Ed25519PrivateKey, schema) -> dict:
    """Consulta la copia anclada y firma el sobre v1; rechaza lotes incongruentes con Entrada.

    El emisor admite la copia local y comprueba el cierre en origen antes de publicarlo.
    Un conteo nulo de eventos no acredita historia; un cero tiene que estar declarado.
    """
    observar(dict(plan=plan, acta=None, otlp=None, atestaciones=[]), c, schema)
    s, d = plan['solicitud'], plan['decision']
    fuente = c['negocio']
    exige(isinstance(clave, Ed25519PrivateKey) and clave.public_key().public_bytes_raw().hex() == fuente['clave'],
          'clave_de_negocio_no_admitida')
    try:
        with closing(sqlite3.connect(':memory:', cached_statements=0)) as db:
            marca, filas, historia = _lectura(db, d['vinculo'], datos, ancla)
    except sqlite3.Error:
        raise Entrada('fuente_sqlite_no_legible') from None
    emisor, org, amb, op, local, desde, corte, captura, cierre, nf, ne = marca
    sujeto = {k: s[k] for k in ('org', 'ambiente', 'op', 'claveNegocio')}
    exige(emisor == fuente['id'] and (org, amb, op, local) == tuple(sujeto.values()), 'corte_de_otro_sujeto')
    t0, tc, tf = fecha(desde), fecha(corte), fecha(captura)
    exige(t0 <= tc <= tf <= fecha(c['al']) and fecha(c['desde']) <= tf and
          cierre in ('ABIERTO', 'CERRADO'), 'ventana_de_fuente_no_admitida')
    exige(nf == len(filas) <= 128 and (ne is None or ne == len(historia) <= 128) and
          len(historia) <= 128, 'lote_incompleto_o_excedido')
    exige(all(id_val(i) and e in ESTADOS for i, e in filas), 'fila_de_fuente_invalida')
    exige(all(id_val(i) and ev in ('CONFIRMADA', 'REVERTIDA') and t0 <= fecha(t) <= tc
              for i, ev, t in historia), 'evento_de_fuente_invalido')
    completa = cierre == 'CERRADO' and t0 <= fecha(c['desde']) and tc == fecha(s['limite'])
    cuerpo = dict(tipo='negocio', vinculo=d['vinculo'], captura=captura, **sujeto, fuente=emisor,
                  desde=desde, hasta=corte, cobertura='COMPLETA' if completa else 'PARCIAL',
                  filas=[dict(id=i, estado=e) for i, e in filas],
                  eventos=[dict(id=i, evento=e, instante=t) for i, e, t in historia]
                  if completa and ne is not None else None)
    return dict(cuerpo=cuerpo, firma=clave.sign(canon(cuerpo).encode('utf-8')).hex())

"""motor/tests/fuente_postgres_test.py: banco PostgreSQL 16.16 real; datos de prueba y Unix socket privado."""
from __future__ import annotations

from contextlib import ExitStack, closing
from datetime import timedelta
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import pwd
from subprocess import run
import sys
import tarfile
from tempfile import TemporaryDirectory
from time import sleep
import unittest
from unittest.mock import patch
from urllib.request import urlopen
import zipfile

from cryptography.hazmat.primitives.serialization import Encoding, NoEncryption, PrivateFormat
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
import psycopg

from auditar_flujo_test import Caso as CasoFlujo, orden, asiento, salida
from observar_test import Caso as CasoReserva, firmar
import fuente_postgres as pg

JAR = 'https://repo.maven.apache.org/maven2/io/zonky/test/postgres/embedded-postgres-binaries-linux-amd64/16.16.0/embedded-postgres-binaries-linux-amd64-16.16.0.jar'
PIN = '585c1697098e5fbc8716b26901cdb3a829e6f3be5b5efa13dfe87b7e5cc55f5b'
PORT = 57610
NOMBRES = ('reserva','pedidos','cobros','entregas')
VERSION = 160016
TEST = Path(__file__).resolve()
DDL = '''
REVOKE TEMP,CREATE ON DATABASE postgres FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA icca_export;
CREATE TYPE public."BookingStatus" AS ENUM ('cancelled','accepted','rejected','pending','awaiting_host');
CREATE TABLE public."Booking" (id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 uid TEXT UNIQUE NOT NULL, status public."BookingStatus" NOT NULL, secreto TEXT NOT NULL);
INSERT INTO public."Booking"(uid,status,secreto) VALUES
 ('a','accepted','dato-ficticio'),('r','rejected','dato-ficticio'),('c','cancelled','dato-ficticio'),
 ('p','pending','dato-ficticio'),('h','awaiting_host','dato-ficticio'),('otra','accepted','dato-ficticio');
CREATE TABLE public.pedidos (id text primary key,estado text,moneda text,monto bigint,al timestamptz);
CREATE TABLE public.cobros (id text primary key,pedido text,tipo text,moneda text,monto bigint,al timestamptz,origen text);
CREATE TABLE public.entregas (id text primary key,pedido text,al timestamptz);
CREATE VIEW icca_export.pedidos_autorizados WITH (security_barrier=true) AS
 SELECT id,estado,moneda,monto,al FROM public.pedidos WHERE id IN ('a','b');
CREATE VIEW icca_export.cobros_autorizados WITH (security_barrier=true) AS
 SELECT id,pedido,tipo,moneda,monto,al,origen FROM public.cobros WHERE pedido IN ('a','b');
CREATE VIEW icca_export.entregas_autorizadas WITH (security_barrier=true) AS
 SELECT id,pedido,al FROM public.entregas WHERE pedido IN ('a','b');
'''


def preparar(d: Path) -> Path:
    """Obtiene una distribución de laboratorio fijada; nunca abre red el conector real."""
    with urlopen(JAR,timeout=40) as f:
        jar = f.read(20<<20)
    assert len(jar)<20<<20 and sha256(jar).hexdigest()==PIN, 'huella postgres'
    with zipfile.ZipFile(BytesIO(jar)) as z:
        dato=z.read('postgres-linux-x86_64.txz')
    with tarfile.open(fileobj=BytesIO(dato),mode='r:xz') as z:
        z.extractall(d,filter='data')
    return d


def guardar(p: Path,x: dict | bytes) -> Path:
    """Crea un archivo de prueba privado sin copiar credenciales o datos reales."""
    pg._guardar(p,x if isinstance(x,bytes) else pg.reserva.canon(x).encode()); return p


class Lab:
    """Provisiona roles, vistas y registros desechables y asegura el cierre del servidor."""

    def __init__(self,stack: ExitStack):
        self.d=Path(stack.enter_context(TemporaryDirectory(prefix='iccapg-')))
        self.s=self.d/'s'; self.s.mkdir(mode=0o700)
        p=os.environ.get('ICCA_POSTGRES_PRUEBA')
        self.pg=Path(p).resolve(strict=True) if p else preparar(self.d/'pg')
        self.osuser=pwd.getpwuid(os.geteuid()).pw_name
        self.e={k:v for k,v in os.environ.items() if not k.startswith('PG')}
        self.e['LD_LIBRARY_PATH']=str(self.pg/'lib')
        self.db=self.d/'data'; self.archivo_log=self.d/'postgres.log'
        self._run('initdb','-D',str(self.db),'--locale=C','--encoding=UTF8','--auth=peer','--no-sync','-U','lab_admin')
        (self.db/'pg_hba.conf').write_text('local postgres lab_admin,'+','.join('icca_'+n for n in NOMBRES)+' peer map=iccalab\n')
        (self.db/'pg_ident.conf').write_text(''.join(f'iccalab {self.osuser} {n}\n' for n in ('lab_admin',*('icca_'+n for n in NOMBRES))))
        stack.callback(self.parar)
        self._run('pg_ctl','-D',str(self.db),'-l',str(self.archivo_log),'-o',
                  f"-c listen_addresses='' -k {self.s} -p {PORT} -c shared_buffers=16MB -c max_connections=12",'-w','-t','10','start')
        self.c=stack.enter_context(closing(self.con('lab_admin')))
        self.c.execute(DDL)
        for n in NOMBRES:
            self.c.execute(f'CREATE ROLE icca_{n} LOGIN NOINHERIT'); self.c.execute(f'GRANT USAGE ON SCHEMA icca_export TO icca_{n}')
            self.c.execute(f'GRANT EXECUTE ON FUNCTION pg_catalog.pg_control_system() TO icca_{n}')
            if n!='reserva': self.c.execute(f'GRANT SELECT ON {pg.DATOS[n][0]} TO icca_{n}')
        self.pgId,self.version,self.ip=self.c.execute('SELECT system_identifier::text,current_setting(\'server_version_num\')::int,inet_server_addr() FROM pg_control_system()').fetchone()
        assert self.version==VERSION and self.ip is None
        self.cust=Ed25519PrivateKey.generate(); self.pub=self.cust.public_key().public_bytes_raw().hex()

    def _run(self,n: str,*args: str):
        r=run([str(self.pg/'bin'/n),*args],env=self.e,capture_output=True,text=True,timeout=20)
        if r.returncode:
            raise RuntimeError(r.stdout+r.stderr)
        return r.stdout

    def parar(self):
        """Cierra sólo la instancia temporal antes de eliminar su directorio."""
        if (self.db/'postmaster.pid').exists():
            self._run('pg_ctl','-D',str(self.db),'-m','immediate','-w','-t','10','stop')
        assert not (self.db/'postmaster.pid').exists()

    def con(self,rol: str):
        """Conecta un rol del banco a su socket; no usa el código del exportador."""
        return psycopg.connect(host=str(self.s),hostaddr='',port=PORT,dbname='postgres',user=rol,autocommit=True,options='-csearch_path=pg_catalog')

    def ver_vista(self,papel: str) -> str:
        """Carga desde el rol administrador el hash de definición que inscribe el custodio."""
        defn,=self.c.execute('SELECT pg_get_viewdef(%s::regclass,false)',(pg.DATOS[papel][0],)).fetchone()
        return sha256(defn.encode()).hexdigest()

    def alta(self,tipo: str,**kw) -> dict:
        """Configura la autoridad de laboratorio de una vista ya aprovisionada."""
        now=pg._reloj(); return dict(estado='ACTIVA',autorizacionId='autor-'+tipo,instancia='test-pg16',pgId=self.pgId,
            base='postgres',rol='icca_'+tipo,socketLocal=str(self.s),puerto=PORT,usuarioSO=self.osuser,
            versionPg=self.version,vistaHash=self.ver_vista(tipo),desdePermiso=pg._ts(now-timedelta(minutes=5)),
            vencePermiso=pg._ts(now+timedelta(minutes=5)),retenerHasta=pg._ts(now+timedelta(hours=1)),
            custodio='registrador-lab',clavePublicaCustodio=self.pub)|kw

    def reserva(self,uid: str='a',alias: str='res-uno', doble: bool=False):
        """Crea una vista de prueba con un UID y fija el corte después de preparar sus filas."""
        assert uid in ('a','r','c','p','h','ninguna') and alias.startswith('res-')
        self.c.execute('DROP VIEW IF EXISTS icca_export.reserva_autorizada')
        from psycopg.sql import SQL, Literal
        cola = SQL("uid IN ('a','r')") if doble else SQL('uid COLLATE pg_catalog."C" = {}').format(Literal(uid))
        self.c.execute(SQL('CREATE VIEW icca_export.reserva_autorizada WITH (security_barrier=true) AS '+
                           'SELECT {}::text AS clave_opaca,status::text AS estado_pg FROM public."Booking" WHERE ').format(Literal(alias))+cola)
        self.c.execute('GRANT SELECT ON icca_export.reserva_autorizada TO icca_reserva')
        f=CasoReserva(); corte,=self.c.execute('SELECT clock_timestamp()').fetchone(); t0=corte-timedelta(minutes=1)
        q,d=f.q,f.q['decision']; s=q['solicitud']; al=pg._ts(corte+timedelta(minutes=2)); fin=pg._ts(corte)
        s.update(org='ensayo',ambiente='lab',op='op-'+alias,claveNegocio=alias,limite=fin,vence=al)
        s['argsHash']=pg.reserva.huella({'reserva':alias}); d.update(instante=pg._ts(t0),vence=al)
        d['vinculo']=pg.reserva.huella(dict(contrato=q['contrato'],modo=q['modo'],solicitud=s,
                                           politica=d['politica'],revision=d['revision']))
        f.c.update(vinculo=d['vinculo'],desde=pg._ts(t0),al=al)
        a=self.alta('reserva',perfil=pg.RES,revCal=pg.CAL,fuente=s['fuenteEsperada'],
                    vinculo=d['vinculo'],corte=fin,**{k:s[k] for k in ('org','ambiente','op','claveNegocio')})
        return a,q,f.c,f.keys['negocio']

    def certifica(self,x: pg.Alcance,m: dict,**kw: str):
        """Firma la ventana de laboratorio, separada del productor y comprobada contra PG."""
        n,=self.c.execute('SELECT clock_timestamp()').fetchone()
        assert pg.reserva.fecha(m['fin'])<=n
        b=dict(tipo='icca.corte-postgres/1' if x.papel=='reserva' else 'icca.corte-postgres-flujo/1',
               autorizacionId=x.alta['autorizacionId'],custodio='registrador-lab',lecturaHash=pg.reserva.huella(m),
               desdeCobertura=pg._ts(x.desde),estableDesde=pg._ts(x.corte),estableHasta=m['fin'],
               refRegistro='banco-ventana-verificada')|kw
        return firmar(b,self.cust)

    def fuentes_flujo(self):
        """Siembra tres libros de prueba y documenta un corte posterior a todas las escrituras."""
        from psycopg.sql import SQL,Identifier
        t=pg._reloj().replace(microsecond=0); desde=t-timedelta(hours=3)
        d=lambda n:pg._segundo(t-timedelta(minutes=n))
        registros={
            'pedidos':[orden('a')|dict(al=d(120)),orden('b')|dict(al=d(120)),orden('otra')|dict(al=d(120))],
            'cobros':[asiento('a-1',al=d(90)),asiento('b-1','b',al=d(90)),asiento('b-2','b',al=d(80)),
                      asiento('b-3','b',tipo='DEVOLUCION',origen='b-2',al=d(40))],
            'entregas':[salida('a-2',al=d(60)),salida('b-4','b',al=d(100))],
        }
        for r in pg.flujo.ROLES:
            fs=pg.DATOS[r][1]; self.c.execute(SQL('TRUNCATE TABLE public.{}').format(Identifier(r)))
            q=SQL('INSERT INTO public.{} VALUES ({})').format(Identifier(r),SQL(',').join(SQL('%s') for _ in fs))
            with self.c.cursor() as cur: cur.executemany(q,[tuple(v[k] for k in fs) for v in registros[r]])
        corte=pg._reloj().replace(microsecond=0)+timedelta(seconds=1); al=corte+timedelta(minutes=2)
        f=CasoFlujo(('a','b'),desde=pg._segundo(desde),corte=pg._segundo(corte),emitida=d(1),
                    vence=pg._segundo(corte+timedelta(hours=1))); f.c['al']=pg._segundo(al)
        h=pg.flujo._mandato(f.p['mandato'],f.c,al)[1]
        altas={r:self.alta(r,perfil=pg.FLU,papel=r,org=f.c['org'],ambiente=f.c['ambiente'],
                          op=f.c['auditoria'],vinculo=h,corte=f.m['corte'],fuente=f.c['fuentes'][r]['id'],casos=['a','b'])
               for r in pg.flujo.ROLES}
        sleep(max(0,(corte-pg._reloj()).total_seconds())+.02)
        return f,altas


def reserva_paquete(q: dict, sobres: list[dict]) -> dict:
    """No sintetiza trazas ni ejecución para afirmar efecto de una reserva."""
    return dict(plan=q,acta=None,otlp=None,atestaciones=sobres)


def estado_reserva(q: dict,c: dict,s: list[dict]) -> tuple[str,str]:
    """Evalúa el sobre con OBSERVAR original, no con el código del exportador."""
    r=pg.reserva.observar(reserva_paquete(q,s),c,pg.reserva.validador()); return r['expediente']['evaluacion']['efecto']['estado'],r['diagnostico']['historial']['estado']


def flujo_y_mapa(lab: Lab) -> dict:
    """Prueba una fuente ausente, un flujo completo y mapa con un crítico sin medir."""
    a,q,c,k=lab.reserva(); x=pg.alcance(a,q,c); muj=pg.leer_fuente(x)
    s=pg.sellar(x,muj,lab.certifica(x,muj),k).sobre
    _,qr,cr,_=lab.reserva(alias='res-omitida')
    f,altas=lab.fuentes_flujo(); montadas=[]
    for rol in pg.flujo.ROLES:
        b=pg.alcance(altas[rol],f.p['mandato'],f.c); m=pg.leer_fuente(b)
        raw=f.claves[rol].private_bytes
        montadas.append(pg.sellar(b,m,lab.certifica(b,m),pg.load_pem_private_key(raw,None)).sobre)
    paquete=dict(f.p,muestras=montadas)
    n=pg.flujo.auditar(paquete,f.c)['cobertura']; parcial=pg.flujo.auditar(dict(f.p,muestras=montadas[:2]),f.c)['cobertura']
    p=lambda id_,perfil,critico,h,cfg:dict(id=id_,perfil=perfil,critico=critico,planHash=h,confianza=cfg)
    mapa=dict(formato='icca.mapa-observar/1',org=f.c['org'],ambiente=f.c['ambiente'],
              al=pg._ts(max(pg.reserva.fecha(c['al']),pg.reserva.fecha(cr['al']),pg.flujo._fecha(f.c['al']))),mapa='auditoria-lab',
              procesos=[p('turnos','reserva',True,pg.reserva.huella(q),c),p('ventas','flujo',True,altas['pedidos']['vinculo'],f.c),
                        p('turnos-sin-prueba','reserva',True,pg.reserva.huella(qr),cr)])
    casos=dict(turnos=reserva_paquete(q,[s]),ventas=paquete); r=pg.auditar_mapa(mapa,casos)
    esperado=lab.c.execute("SELECT count(*) FILTER (WHERE tipo='CARGO'), sum(CASE WHEN tipo='CARGO' THEN monto ELSE -monto END) FROM public.cobros WHERE pedido='b'").fetchone()
    assert esperado==(2,1000)
    assert n==dict(pactados=10,medidos=10,PASS=8,FAIL=2,NO_MEDIDO=0) and parcial['NO_MEDIDO']==4
    assert r['cobertura']==dict(pactados=3,PASS=1,FAIL=1,NO_MEDIDO=1) and r['criticos_sin_medir']==['turnos-sin-prueba']
    rp=pg.auditar_mapa(mapa,dict(casos,ventas=dict(f.p,muestras=montadas[:2])))
    assert rp['criticos_con_controles_sin_medir']==['ventas']
    assert pg.auditar_mapa(mapa,casos)==r
    return dict(postgresql=lab.version,transporte='unix',referencia_flujo=n,sin_tercer_registro=parcial,
                mapa=r['cobertura'],criticos_sin_medir=r['criticos_sin_medir'],sin_despacho=True)


class Pruebas(unittest.TestCase):
    """Pruebas de flujo, trazabilidad, aislamiento y CLI sin acceso a terceros."""

    @classmethod
    def setUpClass(cls):
        st=ExitStack(); cls.addClassCleanup(st.close); cls.lab=Lab(st)

    def test_01_cinco_estados_con_sql_de_referencia(self):
        for uid,w in (('a','PASS'),('r','FAIL'),('c','FAIL'),('p','NO_MEDIDO'),('h','NO_MEDIDO')):
            with self.subTest(uid=uid):
                a,q,c,k=self.lab.reserva(uid); x=pg.alcance(a,q,c)
                sql='SELECT status::text FROM public."Booking" WHERE uid=%s'
                antes=self.lab.c.execute(sql,(uid,)).fetchone()
                m=pg.leer_fuente(x); self.assertEqual(m['filas'][0]['estado'],pg.ESTADOS[antes[0]])
                s=pg.sellar(x,m,self.lab.certifica(x,m),k); self.assertEqual(estado_reserva(q,c,[s.sobre]),(w,'NO_MEDIDO'))
                self.assertEqual(self.lab.c.execute(sql,(uid,)).fetchone(),antes)
                self.assertNotIn(b'dato-ficticio',s.copia)

    def test_02_ausencia_o_duplicado_no_firma(self):
        for uid,dob,err in (('ninguna',False,'fila_ausente'),('a',True,'fila_ambigua')):
            a,q,c,_=self.lab.reserva(uid,doble=dob)
            with self.assertRaisesRegex(pg.Rechazo,err): pg.leer_fuente(pg.alcance(a,q,c))

    def test_03_alta_vencida_distinta_o_revocada_antes_de_conectar(self):
        a,q,c,_=self.lab.reserva()
        for k,v in (('vencePermiso',pg._ts(pg._reloj()-timedelta(seconds=1))),('estado','REVOCADA'),('claveNegocio','res-ajena')):
            with patch.object(pg.psycopg,'connect') as con, self.assertRaises(pg.Rechazo):
                try: pg.leer_fuente(pg.alcance(dict(a,**{k:v}),q,c))
                finally: con.assert_not_called()

    def test_04_rol_solo_ve_la_vista_y_sin_otros_permisos(self):
        a,q,c,_=self.lab.reserva()
        with closing(self.lab.con('icca_reserva')) as con:
            self.assertEqual(con.execute('SELECT * FROM icca_export.reserva_autorizada').fetchall(),[('res-uno','accepted')])
            with self.assertRaises(psycopg.errors.InsufficientPrivilege):
                con.execute('SELECT status FROM public."Booking"').fetchone()
        self.lab.c.execute('GRANT SELECT (status) ON public."Booking" TO icca_reserva')
        try:
            with self.assertRaisesRegex(pg.Rechazo,'privilegios_no_admitidos'): pg.leer_fuente(pg.alcance(a,q,c))
        finally: self.lab.c.execute('REVOKE SELECT (status) ON public."Booking" FROM icca_reserva')

    def test_05_vista_cambiada_e_instancia_no_confunden(self):
        a,q,c,_=self.lab.reserva()
        self.lab.reserva('r')
        for hh in (a,dict(a,vistaHash=self.lab.ver_vista('reserva'),pgId='12345678')):
            with self.assertRaisesRegex(pg.Rechazo,'instancia_o_vista_no_admitida'): pg.leer_fuente(pg.alcance(hh,q,c))

    def test_06_no_reescribe_el_corte_si_cambia_despues(self):
        a,q,c,k=self.lab.reserva(); x=pg.alcance(a,q,c)
        t,=self.lab.c.execute('SELECT clock_timestamp()').fetchone()
        self.lab.c.execute("UPDATE public.\"Booking\" SET status='rejected' WHERE uid='a'")
        try:
            m=pg.leer_fuente(x); self.assertEqual(m['filas'][0]['estado'],'REJECTED')
            with self.assertRaisesRegex(pg.Rechazo,'corte_no_acreditado'):
                pg.sellar(x,m,self.lab.certifica(x,m,estableHasta=pg._ts(t)),k)
        finally: self.lab.c.execute("UPDATE public.\"Booking\" SET status='accepted' WHERE uid='a'")

    def test_07_custodia_no_se_infiere_de_firma_o_fila(self):
        a,q,c,k=self.lab.reserva(); x=pg.alcance(a,q,c); m=pg.leer_fuente(x); co=self.lab.certifica(x,m)
        otro=Ed25519PrivateKey.generate()
        for muestra,prueba,key in ((dict(m,filas=[dict(id='res-uno',estado='REJECTED')]),co,k),
                                   (m,firmar(co['cuerpo'],otro),k),(m,co,otro)):
            with self.assertRaises(pg.Rechazo): pg.sellar(x,muestra,prueba,key)

    def test_08_no_fallback_a_red_por_entorno(self):
        a,q,c,_=self.lab.reserva(); x=pg.alcance(a,q,c)
        with patch.dict(os.environ,{'PGHOSTADDR':'127.0.0.1'}),patch.object(pg.psycopg,'connect') as con:
            with self.assertRaisesRegex(pg.Rechazo,'entorno_pg_no_admitido'): pg.leer_fuente(x)
            con.assert_not_called()

    def test_09_tres_fuentes_y_mapa(self):
        print(json.dumps(flujo_y_mapa(self.lab),sort_keys=True),flush=True)

    def test_10_cli_y_archivos_privados(self):
        a,q,c,k=self.lab.reserva(); x=pg.alcance(a,q,c); xpt=self.lab.d/'cli'; xpt.mkdir(mode=0o700)
        params=[str(guardar(xpt/n,o)) for n,o in (('alta',a),('plan',q),('confianza',c))]
        run_cli=lambda *ar:run([sys.executable,'-B',str(TEST.parents[1]/'bin/fuente_postgres.py'),*ar],capture_output=True,text=True,timeout=35)
        r=run_cli('leer',*params); self.assertEqual((r.returncode,r.stderr),(0,'')); m=json.loads(r.stdout)
        co=self.lab.certifica(x,m); k=k.private_bytes(Encoding.PEM,PrivateFormat.PKCS8,NoEncryption())
        ins=[str(guardar(xpt/n,o)) for n,o in (('muestra',m),('constancia',co),('llave',k))]
        args=['sellar',*params,*ins,'--copia-privada',str(xpt/'copia.sqlite')]
        r=run_cli(*args); self.assertEqual((r.returncode,r.stderr),(0,'')); self.assertEqual(estado_reserva(q,c,[json.loads(r.stdout)])[0],'PASS')
        self.assertEqual((xpt/'copia.sqlite').stat().st_mode & 0o777,0o600)
        antes=(xpt/'copia.sqlite').read_bytes(); r=run_cli(*args); self.assertEqual((r.returncode,r.stdout),(2,'')); self.assertEqual((xpt/'copia.sqlite').read_bytes(),antes)
        Path(ins[-1]).chmod(0o644); r=run_cli(*args[:-1],str(xpt/'no.sqlite')); self.assertEqual((r.returncode,r.stdout),(2,'')); self.assertFalse((xpt/'no.sqlite').exists())

    def test_11_mapa_no_importa_resultados_de_otros(self):
        a,q,c,_=self.lab.reserva(); m=dict(formato='icca.mapa-observar/1',org='ensayo',ambiente='lab',al=c['al'],mapa='mapa-lab',
                 procesos=[dict(id='turnos',perfil='reserva',critico=True,planHash=pg.reserva.huella(q),confianza=c)])
        p={'turnos':dict(efecto='PASS')}; r=pg.auditar_mapa(m,p)
        self.assertEqual(r['cobertura']['NO_MEDIDO'],1)
        with self.assertRaisesRegex(pg.Rechazo,'paquete_fuera_del_mapa'): pg.auditar_mapa(m,dict(ajeno=p))


    def test_12_bloqueo_no_produce_comprobante_ni_reintento(self):
        a,q,c,_=self.lab.reserva(); x=pg.alcance(a,q,c)
        with closing(self.lab.con('lab_admin')) as bloqueo:
            bloqueo.execute('BEGIN'); bloqueo.execute('LOCK TABLE public."Booking" IN ACCESS EXCLUSIVE MODE')
            try:
                with patch.object(pg,'_conexion',wraps=pg._conexion) as con, self.assertRaisesRegex(pg.Rechazo,'lectura_no_completada'):
                    try: pg.leer_fuente(x)
                    finally: con.assert_called_once()
            finally: bloqueo.execute('ROLLBACK')

    def test_13_estado_ajeno_al_catalogo_no_firma(self):
        a,q,c,_=self.lab.reserva()
        self.lab.c.execute("CREATE OR REPLACE VIEW icca_export.reserva_autorizada WITH (security_barrier=true) AS SELECT 'res-uno'::text AS clave_opaca,'fixture-ajeno'::text AS estado_pg")
        with self.assertRaisesRegex(pg.Rechazo,'estado_no_mapeado'):
            pg.leer_fuente(pg.alcance(dict(a,vistaHash=self.lab.ver_vista('reserva')),q,c))

    def test_14_cli_mapa_recalcula_y_coteja_ancla(self):
        _,q,c,_=self.lab.reserva(); m=dict(formato='icca.mapa-observar/1',org='ensayo',ambiente='lab',al=c['al'],mapa='mapa-cli',
                 procesos=[dict(id='turnos',perfil='reserva',critico=True,planHash=pg.reserva.huella(q),confianza=c)])
        f=guardar(self.lab.d/'mapa-cli.json',m)
        args=[sys.executable,'-B',str(TEST.parents[1]/'bin/fuente_postgres.py'),'mapa',str(f)]
        r=run(args,input=b'{}',capture_output=True,timeout=35); self.assertEqual((r.returncode,r.stderr),(2,b''))
        h=json.loads(r.stdout)['huella']; a=run([*args,'--esperada',h],input=b'{}',capture_output=True,timeout=35)
        self.assertEqual((a.returncode,a.stdout,a.stderr),(2,r.stdout,b''))
        a=run([*args,'--esperada','0'*64],input=b'{}',capture_output=True,timeout=35)
        self.assertEqual((a.returncode,a.stdout),(3,b'')); self.assertIn(b'huella_no_coincide',a.stderr)

    def test_15_permiso_fuera_de_la_ventana_no_autoriza_sellado(self):
        a,q,c,k=self.lab.reserva(); x=pg.alcance(a,q,c); m=pg.leer_fuente(x); co=self.lab.certifica(x,m)
        from dataclasses import replace
        for cambio in (dict(estado='REVOCADA'),dict(vencePermiso=pg._ts(pg._reloj()-timedelta(seconds=1)))):
            with self.assertRaisesRegex(pg.Rechazo,'permiso_no_admitido'):
                pg.sellar(replace(x,alta=dict(a,**cambio)),m,co,k)


if __name__=='__main__':
    if sys.argv[1:]==['--demo']:
        with ExitStack() as stack: print(json.dumps(flujo_y_mapa(Lab(stack)),sort_keys=True))
    else:
        unittest.main(verbosity=2)

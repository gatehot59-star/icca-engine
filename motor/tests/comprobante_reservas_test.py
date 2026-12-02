"""motor/tests/comprobante_reservas_test.py: banco de la fuente pasiva, con datos y claves efímeros."""
from contextlib import closing
from hashlib import sha256
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives.serialization import Encoding, NoEncryption, PrivateFormat

MOTOR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(MOTOR / 'bin'))
from comprobante_reservas import MAX_SQLITE, _solo_lectura, emitir
from observar import Entrada, observar, validador

UTC0 = '2026-12-01T15:00:00Z'
CORTE = '2026-12-01T15:10:00Z'
AL = '2026-12-01T15:11:00Z'
DDL = '''CREATE TABLE reservas (
 org TEXT NOT NULL, ambiente TEXT NOT NULL, op TEXT NOT NULL, clave_negocio TEXT NOT NULL,
 id TEXT NOT NULL, estado TEXT NOT NULL, PRIMARY KEY(org, ambiente, op, clave_negocio, id)
) WITHOUT ROWID, STRICT'''
GUARDIA = '''
import runpy, sys
path = sys.argv.pop(1)
sys.path.insert(0, str(__import__('pathlib').Path(path).parent))
def solo_lectura(evento, args):
    if evento == 'open' and args[2] & (__import__('os').O_WRONLY | __import__('os').O_RDWR | __import__('os').O_CREAT):
        raise RuntimeError('escritura_fuera_de_alcance')
    if evento.startswith(('socket.', 'subprocess.', 'os.system', 'sqlite3.load_extension')):
        raise RuntimeError('salida_fuera_de_alcance')
sys.addaudithook(solo_lectura)
runpy.run_path(path, run_name='__main__')
'''
NATIVO = '''
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPrivateKey } from 'node:crypto';
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import { JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { adaptadorJson } from './src/adaptadores.mjs';
import { Registro, sellarActa } from './src/registro.mjs';
import { prepararTestigoIntento } from './src/testigo-intento.mjs';
const { vinculo, decisionId, captura, pem } = JSON.parse(readFileSync(0, 'utf8'));
const clavePrivada = createPrivateKey(pem);
let hora = '2026-12-01T15:01:00Z';
const registro = new Registro(() => new Date(hora));
const { n } = registro.anotar('intento', { decision:'PERMITIR' });
const w = prepararTestigoIntento({ registro, n, vinculo, decisionId });
const exp = new InMemorySpanExporter();
const sdk = new TracerProvider({ spanProcessors:[new SimpleSpanProcessor({ exporter: exp })] });
let real = 0, simulados = 0;
globalThis.fetch = () => { real++; throw Error('sin_red'); };
const ad = adaptadorJson({ url:'https://example.invalid', tracer:sdk.getTracer('lab'), propagarTraza:false,
  fetch:async () => { simulados++; return { ok:true, json:async () => ({ respuesta:'recibido' }) }; } });
assert.equal(await ad.enviar('sintetico','lab',w),'recibido');
hora = '2026-12-01T15:02:00Z';
registro.anotar('resultado', { de:n, resultado:'respuesta' });
const acta = sellarActa({ cabecera:{ sistema:'lab' }, registro, resultados:[], veredicto:{} }, clavePrivada);
const spans = exp.getFinishedSpans();
assert.equal(spans.length,1);
assert.equal(real,0);
assert.equal(simulados,1);
const otlp = JSON.parse(Buffer.from(JsonTraceSerializer.serializeRequest(spans)).toString());
const testigo = w.sellar({ acta, otlp, captura, clavePrivada });
await sdk.shutdown();
console.log(JSON.stringify({ acta, otlp, testigo, real, simulados }));
'''


def serial(x):
    # Todos los campos de este banco son ASCII; distinta ruta del canon usado por el productor.
    return json.dumps(x, sort_keys=True, separators=(',', ':')).encode()


def huella(x):
    return sha256(serial(x)).hexdigest()


def pem(k):
    return k.private_bytes(Encoding.PEM, PrivateFormat.PKCS8, NoEncryption())


class Banco(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.esquema = validador()

    def setUp(self):
        d = TemporaryDirectory(prefix='icca-reservas-')
        self.addCleanup(d.cleanup)
        self.d = Path(d.name)
        x = json.loads((MOTOR / 'contratos/decision-evidencia/v1/vectores.json').read_bytes())['base']
        self.plan = {k: x[k] for k in ('contrato', 'modo', 'solicitud', 'decision', 'aprobacion')}
        s, dec = self.plan['solicitud'], self.plan['decision']
        s['argsHash'] = huella({'reserva': s['claveNegocio']})
        dec['resultado'] = 'PERMITIR'
        self.sujeto = tuple(s[k] for k in ('org', 'ambiente', 'op', 'claveNegocio'))
        self.v = dec['vinculo'] = huella(dict(contrato=x['contrato'], modo=x['modo'], solicitud=s,
                                            politica=dec['politica'], revision=dec['revision']))
        self.keys = {k: Ed25519PrivateKey.generate() for k in ('negocio', 'ejecucion', 'politica')}
        self.c = dict(perfil='icca.confianza-observar/1', vinculo=self.v, desde=UTC0, al=AL)
        for rol, nombre in [('negocio', s['fuenteEsperada']), ('ejecucion', 'motor-lab'), ('politica', dec['actorPolitica'])]:
            self.c[rol] = dict(id=nombre, clave=self.keys[rol].public_key().public_bytes_raw().hex())
        self.clave = self.d / 'emisor.pem'
        self.clave.write_bytes(pem(self.keys['negocio']))
        self.clave.chmod(0o600)
        self.cfg = self.d / 'confianza.json'
        self.cfg.write_bytes(serial(self.c))
        self.man = self.d / 'custodia.json'
        self.db = self.d / 'libro #1.sqlite'

    def instantanea(self, estados=('ACCEPTED',), adicionales=(), ddl=DDL, **cambios):
        with closing(sqlite3.connect(':memory:')) as c:
            c.execute(ddl)
            if ddl == DDL:
                c.executemany('INSERT INTO reservas VALUES (?,?,?,?,?,?)',
                              [(*self.sujeto, f'r{i}', v) for i, v in enumerate(estados)] + list(adicionales))
            c.commit()
            self.db.write_bytes(c.serialize())
        self.anclar(**cambios)

    def anclar(self, **cambios):
        meta = dict(perfil='icca.custodia-reservas/1', vinculo=self.v, fuente=self.c['negocio']['id'],
                    sha256=sha256(self.db.read_bytes()).hexdigest(), desde=UTC0, corte=CORTE,
                    captura=AL, cierre='VERIFICADO')
        self.man.write_bytes(serial(meta | cambios))

    def exportar(self, payload=None, guardia=True):
        args = [str(MOTOR / 'bin/comprobante_reservas.py'), str(self.cfg), str(self.man), str(self.db), str(self.clave)]
        if guardia:
            args = ['-c', GUARDIA, *args]
        return subprocess.run([sys.executable, '-E', '-s', '-B', *args], cwd=self.d,
                              input=payload if payload is not None else serial(self.plan), capture_output=True, timeout=25)

    def emitir_local(self, plan=None, clave=None):
        return emitir(plan or self.plan, self.c, json.loads(self.man.read_bytes()),
                      self.db.read_bytes(), clave or self.keys['negocio'])

    def sobre(self, guardia=None):
        if guardia is None:
            x = self.emitir_local()
        else:
            r = self.exportar(guardia=guardia)
            self.assertEqual((r.returncode, r.stderr), (0, b''))
            x = json.loads(r.stdout)
        Ed25519PublicKey.from_public_bytes(bytes.fromhex(self.c['negocio']['clave'])).verify(
            bytes.fromhex(x['firma']), serial(x['cuerpo']))
        return x

    def sin_sobre(self, motivo, payload=None, cli=False, **argumentos):
        if not cli:
            with self.assertRaisesRegex(Entrada, '^' + motivo + '$'):
                self.emitir_local(**argumentos)
            return
        r = self.exportar(payload=payload)
        self.assertEqual((r.returncode, r.stdout, json.loads(r.stderr)), (2, b'', dict(estado='ERROR', motivo=motivo)))

    def lector(self, sobre, **opciones):
        p = dict(plan=self.plan, acta=None, otlp=None, atestaciones=[sobre]) | opciones
        r = subprocess.run([sys.executable, '-I', str(MOTOR / 'bin/observar.py'), str(self.cfg)],
                           input=serial(p), capture_output=True, timeout=25)
        self.assertEqual((r.returncode, r.stderr), (0, b''))
        return json.loads(r.stdout)

    def efecto(self, sobre):
        r = observar(dict(plan=self.plan, acta=None, otlp=None, atestaciones=[sobre]), self.c, self.esquema)
        self.assertEqual(r['diagnostico']['historial']['estado'], 'NO_MEDIDO')
        return r['expediente']['evaluacion']['efecto']['estado']

    def test_01_todo_el_sujeto_antes_del_limite_y_sin_escrituras(self):
        org, amb, op, clave = self.sujeto
        ruido = [(org.upper(), amb, op, clave, 'ajena-1', 'REJECTED'),
                 (org, 'otro', op, clave, 'ajena-2', 'CANCELLED'),
                 (org, amb, 'otra', clave, 'ajena-3', 'PENDING'),
                 (org, amb, op, 'otra', 'ajena-4', 'ACCEPTED')]
        ruido.extend(('otro', amb, op, clave, f'relleno-{i}', 'REJECTED') for i in range(129))
        self.instantanea(adicionales=ruido)
        antes = {p.name: p.read_bytes() for p in self.d.iterdir()}
        sobre = self.sobre(guardia=True)
        self.assertEqual(sobre['cuerpo']['filas'], [dict(id='r0', estado='ACCEPTED')])
        self.assertEqual(sobre, self.sobre(guardia=False))
        self.assertEqual({p.name: p.read_bytes() for p in self.d.iterdir()}, antes)
        self.assertEqual(self.efecto(sobre), 'PASS')

    def test_02_efecto_distinto_y_ausencia_con_cierre(self):
        for estados, esperado in [(('REJECTED',), 'FAIL'), (('CANCELLED',), 'FAIL'),
                                  (('ACCEPTED', 'ACCEPTED'), 'FAIL'), ((), 'FAIL'), (('PENDING',), 'NO_MEDIDO')]:
            with self.subTest(estados=estados):
                self.instantanea(estados)
                sobre = self.sobre()
                self.assertEqual(sobre['cuerpo']['cobertura'], 'COMPLETA')
                self.assertIsNone(sobre['cuerpo']['eventos'])
                self.assertEqual(self.efecto(sobre), esperado)

    def test_03_ausencia_sin_cierre_no_es_un_fail(self):
        self.instantanea((), cierre='SIN_VERIFICAR')
        sobre = self.sobre()
        self.assertEqual(sobre['cuerpo']['cobertura'], 'PARCIAL')
        self.assertEqual(self.efecto(sobre), 'NO_MEDIDO')

    def test_04_no_promueve_un_corte_fuera_de_ventana(self):
        for cambio in [dict(corte=AL), dict(corte='2026-12-01T15:09:59Z'), dict(desde='2026-12-01T15:01:00Z')]:
            with self.subTest(cambio=cambio):
                self.instantanea(**cambio)
                sobre = self.sobre()
                self.assertEqual(sobre['cuerpo']['cobertura'], 'PARCIAL')
                self.assertEqual(self.efecto(sobre), 'NO_MEDIDO')

    def test_05_huella_anclada_antes_de_abrir(self):
        self.instantanea()
        ancla = self.man.read_bytes()
        self.instantanea(('REJECTED',))
        self.man.write_bytes(ancla)
        self.sin_sobre('huella_de_instantanea_no_coincide')

    def test_06_custodia_fuente_vinculo_tiempo(self):
        self.instantanea()
        for cambio, motivo in [(dict(fuente='otra'), 'custodia_no_coincide'),
                               (dict(vinculo='9' * 64), 'custodia_no_coincide'),
                               (dict(captura='2026-12-01T15:12:00Z'), 'ventana_de_custodia_no_admitida'),
                               (dict(eventos=[]), 'custodia_no_coincide')]:
            with self.subTest(cambio=cambio):
                self.anclar(**cambio)
                self.sin_sobre(motivo)

    def test_07_clave_fuera_de_rol_o_permiso(self):
        self.instantanea()
        self.sin_sobre('clave_de_negocio_no_admitida', clave=self.keys['politica'])
        self.clave.chmod(0o644)
        self.sin_sobre('clave_local_no_privada', cli=True)

    def test_08_no_acepta_vistas_o_estados_ajenos(self):
        self.instantanea(ddl="CREATE VIEW reservas AS SELECT 'ACCEPTED' AS estado")
        self.sin_sobre('esquema_de_reservas_no_admitido')
        self.instantanea(('ESTADO-NO-MAPEADO',))
        self.sin_sobre('fila_fuera_del_perfil')

    def test_09_no_acepta_archivo_parcial_ni_exceso(self):
        self.instantanea()
        datos = self.db.read_bytes()
        self.db.write_bytes(datos[:18] + b'\x02\x02' + datos[20:])
        self.anclar()
        self.sin_sobre('instantanea_sqlite_no_autocontenida')
        self.instantanea(('ACCEPTED',) * 129)
        self.sin_sobre('demasiadas_filas_no_se_trunca')
        with self.db.open('wb') as f:
            f.truncate(MAX_SQLITE + 1)
        self.sin_sobre('archivo_local_demasiado_grande', cli=True)

    def test_10_la_guardia_sql_puede_rechazar_escritura(self):
        self.instantanea()
        with closing(sqlite3.connect(':memory:', cached_statements=0)) as c:
            _solo_lectura(c, self.db.read_bytes())
            self.assertEqual(c.execute('SELECT estado FROM reservas').fetchall(), [('ACCEPTED',)])
            with self.assertRaisesRegex(sqlite3.DatabaseError, 'not authorized'):
                c.execute("UPDATE reservas SET estado='REJECTED' WHERE 0")

    def test_11_no_hay_despacho_ni_campos_libres_en_stdin(self):
        self.instantanea()
        self.sin_sobre('solo_observar_v1', plan=self.plan | dict(modo='CONTROLAR'))
        self.sin_sobre('clave_repetida', b'{"modo":0,"modo":1}', cli=True)
        self.sin_sobre('solo_observar_v1', plan=self.plan | dict(ruta='/no/es/entrada'))

    def test_12_ambos_productores_reales_y_misma_traza(self):
        r = subprocess.run(['node', '--input-type=module', '-e', NATIVO], cwd=MOTOR, input=serial(dict(
            vinculo=self.v, decisionId=self.plan['decision']['id'], captura=AL.replace('Z', '.000Z'),
            pem=pem(self.keys['ejecucion']).decode())),
            capture_output=True, timeout=25)
        self.assertEqual((r.returncode, r.stderr), (0, b''), r.stderr)
        x = json.loads(r.stdout)
        self.assertEqual((x['real'], x['simulados']), (0, 1))
        pol = dict(tipo='politica', vinculo=self.v, captura=AL, decisionHash=huella(self.plan['decision']),
                   aprobacionHash=huella(self.plan['aprobacion']), mandato='VERIFICADO', aprobacionObservada='NO_MEDIDA')
        pol = dict(cuerpo=pol, firma=self.keys['politica'].sign(serial(pol)).hex())
        serie = []
        for valores, esperado in [(('ACCEPTED',), 'PASS'), (('REJECTED',), 'FAIL')]:
            self.instantanea(valores)
            sobre = self.sobre(guardia=True)
            y = self.lector(sobre, acta=x['acta'], otlp=x['otlp'], atestaciones=[pol, x['testigo'], sobre])
            e = y['expediente']
            self.assertEqual(y['diagnostico']['intento'], 'acta_y_traza_vinculadas')
            self.assertEqual(y['diagnostico']['historial']['estado'], 'NO_MEDIDO')
            self.assertEqual(e['ejecucion']['traceId'], x['testigo']['cuerpo']['traza']['traceId'])
            self.assertEqual(e['evaluacion']['politica']['estado'], 'PASS')
            self.assertEqual(e['evaluacion']['efecto']['estado'], esperado)
            serie.append(e['evaluacion']['efecto']['estado'])
        print(json.dumps(dict(simulados=x['simulados'], despachos_reales=x['real'], misma_acta=True,
                              misma_traza=True, efecto=serie, historial='NO_MEDIDO')), flush=True)


if __name__ == '__main__':
    unittest.main(verbosity=2)

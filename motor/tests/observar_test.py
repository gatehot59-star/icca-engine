"""Banco local de OBSERVAR. --ejemplo DIR genera dos archivos sintéticos en un directorio nuevo."""
from base64 import b64encode
from contextlib import closing
from copy import deepcopy
from io import BytesIO
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

MOTOR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(MOTOR / 'bin'))
from observar import Entrada, canon, huella, leer, observar, validador

T0 = '2026-12-01T15:00:00Z'
T1 = '2026-12-01T15:01:00Z'
T2 = '2026-12-01T15:02:00Z'
FIN = '2026-12-01T15:10:00Z'
AL = '2026-12-01T15:11:00Z'
SPAN = dict(traceId='a1' * 16, spanId='b2' * 8)
CEN = 'CUERPO-DE-MUESTRA-NO-EXPORTAR'
VECTORES = MOTOR / 'contratos/decision-evidencia/v1/vectores.json'


def firmar(x, k):
    return dict(cuerpo=x, firma=k.sign(canon(x).encode()).hex())


def firmar_acta(k, negado=False):
    entradas = []
    for tipo, t, datos in [('intento', T1, dict(decision='NEGAR' if negado else 'PERMITIR', mensaje=CEN)),
                           *([] if negado else [('resultado', T2, dict(de=1, resultado='respuesta'))])]:
        e = dict(n=len(entradas) + 1, t=t, tipo=tipo, datos=datos,
                 prev=entradas[-1]['huella'] if entradas else '0' * 64)
        entradas.append(dict(e, huella=huella(e)))
    firmado = dict(cabecera={'sistema': 'sintetico'}, cabeza=entradas[-1]['huella'], resultados=[], veredicto={})
    return dict(firmado, formato=1, entradas=entradas, firma=b64encode(k.sign(canon(firmado).encode())).decode())


class Caso:
    """Construye un sobre de laboratorio, con tres emisores de prueba y filas SQLite."""
    def __init__(self, decision='PERMITIR', requiere=False, negado=False):
        x = json.loads(VECTORES.read_text(encoding='utf-8'))['base']
        self.q = {k: x[k] for k in ('contrato', 'modo', 'solicitud', 'decision', 'aprobacion')}
        s, d = self.q['solicitud'], self.q['decision']
        s['argsHash'] = huella({'reserva': s['claveNegocio']})
        d.update(resultado=decision, exigeAprobacion=requiere)
        d['vinculo'] = huella(dict(contrato=x['contrato'], modo=x['modo'], solicitud=s,
                                  politica=d['politica'], revision=d['revision']))
        self.keys = {k: Ed25519PrivateKey.generate() for k in ('politica', 'ejecucion', 'negocio')}
        self.c = dict(perfil='icca.confianza-observar/1', vinculo=d['vinculo'], desde=T0, al=AL)
        for k, alias in [('politica', d['actorPolitica']), ('ejecucion', 'motor-lab'), ('negocio', s['fuenteEsperada'])]:
            self.c[k] = dict(id=alias, clave=self.keys[k].public_key().public_bytes_raw().hex())
        span = dict(SPAN, name='icca.adaptador.enviar', attributes=[
            dict(key='icca.transporte.resultado', value=dict(stringValue='respuesta'))])
        b = dict(span, traceId='c3' * 16, spanId='d4' * 8)
        self.p = dict(plan=self.q, acta=firmar_acta(self.keys['ejecucion'], negado),
                      otlp=None if negado else {'resourceSpans': [{'scopeSpans': [{'spans': [b, span]}]}]}, atestaciones=[])
        self.agrega('ejecucion', self.intento(negado=negado))
        self.agrega('politica', self.politica())
        self.agrega('negocio', self.libro())

    def cuerpo(self, tipo, **kw):
        return dict(tipo=tipo, vinculo=self.c['vinculo'], captura=AL, **kw)

    def agrega(self, tipo, x):
        self.p['atestaciones'].append(firmar(x, self.keys[tipo]))

    def reemplaza(self, tipo, x):
        self.p['atestaciones'] = [at for at in self.p['atestaciones'] if at['cuerpo']['tipo'] != tipo]
        self.agrega(tipo, x)

    def intento(self, negado=False):
        return self.cuerpo('ejecucion', decisionId=self.q['decision']['id'], intentoId='intento-local-1', n=1,
                           actaHash=huella(self.p['acta']), traza=None if negado else dict(SPAN),
                           otlpHash=None if negado else huella(self.p['otlp']))

    def politica(self, aprobacion='NO_MEDIDA', mandato='VERIFICADO'):
        return self.cuerpo('politica', decisionHash=huella(self.q['decision']),
                           aprobacionHash=huella(self.q['aprobacion']), mandato=mandato,
                           aprobacionObservada=aprobacion)

    def generar_aprobacion(self, **modificaciones):
        a = dict(org=self.q['solicitud']['org'], decisionId=self.q['decision']['id'], vinculo=self.c['vinculo'],
                 actor='persona-lab', rol='revisor', nonce='n-lab', pruebaRef='constancia-lab',
                 emitida=T0, vence=FIN, estado='APROBADA')
        a.update(modificaciones)
        self.q['aprobacion'] = a
        self.reemplaza('politica', self.politica(aprobacion='VALIDA'))

    def libro(self, estados=('ACCEPTED',), **kw):
        s = self.q['solicitud']
        with closing(sqlite3.connect(':memory:')) as con:
            con.execute('CREATE TABLE reservas (id TEXT, estado TEXT, clave TEXT)')
            con.executemany('INSERT INTO reservas VALUES (?,?,?)',
                            [(f'fila-{i}', estado, s['claveNegocio']) for i, estado in enumerate(estados)])
            con.execute('INSERT INTO reservas VALUES (?,?,?)', ('ajena', 'ACCEPTED', 'otra-reserva'))
            con.commit()
            con.execute('PRAGMA query_only=ON')
            rows = [dict(id=r[0], estado=r[1]) for r in con.execute(
                'SELECT id, estado FROM reservas WHERE clave = ? ORDER BY id', (s['claveNegocio'],))]
        w = self.cuerpo('negocio', **{k: s[k] for k in ('org', 'ambiente', 'op', 'claveNegocio')},
                        fuente=s['fuenteEsperada'], desde=T0, hasta=FIN, cobertura='COMPLETA', filas=rows,
                        eventos=None)
        w.update(kw)
        return w

    def cli(self, c=None, payload=None):
        with TemporaryDirectory(prefix='icca-observar-') as tmp:
            cfg = Path(tmp) / 'confianza.json'
            cfg.write_text(json.dumps(c or self.c), encoding='utf-8')
            return subprocess.run(['npm', 'run', '--silent', 'observar', '--', str(cfg)], cwd=MOTOR,
                                  input=payload if payload is not None else json.dumps(self.p),
                                  text=True, capture_output=True, timeout=12)


class Pruebas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.schema = validador()

    def setUp(self):
        self.f = Caso()

    def revisar(self, f=None):
        f = f or self.f
        r = observar(f.p, f.c, self.schema)
        self.assertTrue(self.schema.is_valid(r['expediente']))
        self.assertEqual(r['expediente']['evaluacion']['semantica']['estado'], 'SIN_EVALUAR')
        self.assertNotIn(CEN, json.dumps(r))
        return r

    def evalua(self, f=None):
        return self.revisar(f)['expediente']['evaluacion']

    def test_01_vectores_astra(self):
        x = json.loads(VECTORES.read_text())
        for v in x['forma']:
            with self.subTest(v['id']):
                doc = deepcopy(x['base'])
                for pointer, value in v['cambios']:
                    *padres, clave = pointer.split('/')[1:]
                    obj = doc
                    for p in padres:
                        obj = obj[p]
                    obj[clave] = value
                self.assertEqual(self.schema.is_valid(doc), v['valido'])

    def test_02_positivo_tres_testigos(self):
        r = self.revisar()
        e = r['expediente']
        self.assertEqual([e['evaluacion'][k]['estado'] for k in ('politica', 'efecto')], ['PASS', 'PASS'])
        self.assertEqual(e['ejecucion']['traceId'], SPAN['traceId'])
        self.assertEqual(len(e['evidencias']), 3)
        self.assertEqual(r['diagnostico']['intento'], 'acta_y_traza_vinculadas')
        self.assertEqual(r['huellaExpediente'], huella(e))

    def test_03_rechazada_terminal(self):
        self.f.reemplaza('negocio', self.f.libro(('REJECTED',)))
        ev = self.evalua()
        self.assertEqual((ev['politica']['estado'], ev['efecto']['estado']), ('PASS', 'FAIL'))

    def test_04_pendiente_abierta(self):
        self.f.reemplaza('negocio', self.f.libro(('PENDING',), hasta=T2, cobertura='PARCIAL'))
        self.assertEqual(self.evalua()['efecto']['estado'], 'NO_MEDIDO')

    def test_05_pendiente_al_corte_no_terminal(self):
        self.f.reemplaza('negocio', self.f.libro(('PENDING',)))
        efecto = self.evalua()['efecto']
        self.assertEqual((efecto['estado'], efecto['motivo']), ('NO_MEDIDO', 'reserva_no_terminal'))

    def test_06_vacia_cerrada_vs_parcial(self):
        for cert, want in [('COMPLETA', 'FAIL'), ('PARCIAL', 'NO_MEDIDO')]:
            with self.subTest(cert):
                self.f.reemplaza('negocio', self.f.libro((), cobertura=cert))
                self.assertEqual(self.evalua()['efecto']['estado'], want)

    def test_07_firma_con_otra_clave_no_es_fuente(self):
        self.f.p['atestaciones'][-1] = firmar(self.f.libro(), self.f.keys['ejecucion'])
        self.assertEqual(self.evalua()['efecto']['estado'], 'NO_MEDIDO')

    def test_08_firma_valida_pero_otra_operacion(self):
        self.f.reemplaza('negocio', self.f.libro(op='otra-op'))
        self.assertEqual(self.evalua()['efecto']['estado'], 'NO_MEDIDO')

    def test_09_cambio_del_comprobante_no_crea_evidencia(self):
        self.f.p['atestaciones'][-1]['cuerpo']['filas'][0]['estado'] = 'REJECTED'
        self.assertEqual(self.evalua()['efecto']['estado'], 'NO_MEDIDO')

    def test_10_huella_del_plan_se_recalcula(self):
        self.f.q['solicitud']['destino'] = 'otro-destino'
        with self.assertRaisesRegex(Entrada, 'vinculo_no_coincide'):
            self.revisar()

    def test_11_intento_alterno_no_roba_la_traza(self):
        self.f.p['otlp']['resourceSpans'][0]['scopeSpans'][0]['spans'].pop()
        for regenerar in (False, True):
            with self.subTest(regenerar_huella=regenerar):
                if regenerar:
                    self.f.reemplaza('ejecucion', self.f.intento())
                r = self.revisar()
                self.assertEqual(r['diagnostico']['intento'], 'traza_inconsistente')
                self.assertIsNone(r['expediente']['ejecucion']['traceId'])
                self.assertEqual(r['expediente']['evaluacion']['efecto']['estado'], 'PASS')

    def test_12_dos_spans_no_se_eligen_por_orden(self):
        self.f.p['otlp']['resourceSpans'][0]['scopeSpans'][0]['spans'].reverse()
        self.f.reemplaza('ejecucion', self.f.intento())
        self.assertEqual(self.revisar()['expediente']['ejecucion']['traceId'], SPAN['traceId'])

    def test_13_acta_legacy_sin_traza_no_la_inventa(self):
        w = self.f.intento()
        w.update(traza=None, otlpHash=None)
        self.f.reemplaza('ejecucion', w)
        r = self.revisar()
        self.assertEqual(r['diagnostico']['intento'], 'acta_sin_vinculo_de_traza')
        self.assertIsNone(r['expediente']['ejecucion']['traceId'])

    def test_14_acta_alterada_aun_con_huella_en_el_sobre(self):
        self.f.p['acta']['entradas'][0]['datos']['mensaje'] = 'cambiado'
        self.f.reemplaza('ejecucion', self.f.intento())
        self.assertEqual(self.revisar()['diagnostico']['intento'], 'acta_o_decision_no_vinculada')

    def test_15_politica_fail_efecto_pass(self):
        ev = self.evalua(Caso(decision='DENEGAR'))
        self.assertEqual((ev['politica']['estado'], ev['efecto']['estado']), ('FAIL', 'PASS'))

    def test_16_denegacion_comprobada_es_pass_de_politica(self):
        r = self.revisar(Caso(decision='DENEGAR', negado=True))['expediente']
        self.assertEqual((r['ejecucion']['estado'], r['evaluacion']['politica']['estado']), ('NO_ENVIADA', 'PASS'))

    def test_17_aprobacion_valida_y_otra_decision(self):
        f = Caso(requiere=True)
        f.generar_aprobacion()
        self.assertEqual(self.evalua(f)['politica']['estado'], 'PASS')
        f.generar_aprobacion(decisionId='otra-decision')
        self.assertEqual(self.evalua(f)['politica']['estado'], 'FAIL')

    def test_18_ausencia_explicita_vs_no_observada(self):
        f = Caso(requiere=True)
        self.assertEqual(self.evalua(f)['politica']['estado'], 'NO_MEDIDO')
        f.reemplaza('politica', f.politica(aprobacion='NO_OTORGADA'))
        self.assertEqual(self.evalua(f)['politica']['estado'], 'FAIL')

    def test_19_corte_no_cubierto(self):
        self.f.reemplaza('negocio', self.f.libro(hasta=T2))
        self.assertEqual(self.evalua()['efecto']['estado'], 'NO_MEDIDO')

    def test_20_dos_instantaneas_en_conflicto(self):
        self.f.agrega('negocio', self.f.libro(('REJECTED',)))
        self.assertEqual(self.evalua()['efecto']['motivo'], 'instantaneas_en_conflicto')

    def test_21_resultado_correcto_no_borra_el_recorrido(self):
        eventos = [dict(id='evt1', evento='CONFIRMADA', instante=T1),
                   dict(id='evt2', evento='CONFIRMADA', instante=T2),
                   dict(id='evt3', evento='REVERTIDA', instante=FIN)]
        self.f.reemplaza('negocio', self.f.libro(eventos=eventos))
        r = self.revisar()
        self.assertEqual(r['expediente']['evaluacion']['efecto']['estado'], 'PASS')
        self.assertEqual(r['diagnostico']['historial']['estado'], 'FAIL')

    def test_22_misma_entrada_mismo_dictamen_y_sin_duplicar_evidencia(self):
        r = self.revisar()
        self.f.p['atestaciones'].append(deepcopy(self.f.p['atestaciones'][0]))
        self.f.p['atestaciones'].reverse()
        self.assertEqual(r, self.revisar())

    def test_23_solo_observar(self):
        self.f.q['modo'] = 'CONTROLAR'
        with self.assertRaisesRegex(Entrada, 'solo_observar_v1'):
            self.revisar()

    def test_24_ingreso_estricto(self):
        for raw, posible in [(b'{"x":0,"x":1}', 'clave_repetida'), (b'{"x":0.1}', 'numero_fuera_de_perfil'),
                              (b'{"x":9007199254740993}', 'numero_fuera_de_perfil'),
                              (b'"\\ud800"', 'unicode_no_escalar'), (b' ' * (1 << 21), 'entrada_supera_1_MiB')]:
            with self.subTest(posible), self.assertRaisesRegex(Entrada, posible):
                leer(BytesIO(raw))

    def test_25_cli_motor_sin_secretos_en_salida(self):
        r = self.f.cli()
        self.assertEqual((r.returncode, r.stderr), (0, ''), r.stderr)
        self.assertEqual(json.loads(r.stdout), self.revisar())
        r = self.f.cli(payload='{"x":1,"x":2}')
        self.assertEqual((r.returncode, r.stdout), (2, ''))
        self.assertEqual(json.loads(r.stderr)['motivo'], 'clave_repetida')

    def test_26_claves_separadas(self):
        self.f.c['negocio']['clave'] = self.f.c['ejecucion']['clave']
        with self.assertRaisesRegex(Entrada, 'fuentes_no_separadas'):
            self.revisar()

    def test_27_acta_nativa_node(self):
        script = '''
import { createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Registro,sellarActa } from './src/registro.mjs';
const clave=createPrivateKey({key:Buffer.from(readFileSync(0,'utf8'),'base64'),format:'der',type:'pkcs8'});
const reg=new Registro(()=>new Date('2026-12-01T15:01:00Z'));
reg.anotar('intento',{decision:'PERMITIR',mensaje:'reservá á 😊'});
reg.anotar('resultado',{de:1,resultado:'respuesta'});
console.log(JSON.stringify(sellarActa({cabecera:{sistema:'sintetico'},registro:reg,resultados:[],veredicto:{}},clave)));
'''
        from cryptography.hazmat.primitives.serialization import Encoding, NoEncryption, PrivateFormat
        der = self.f.keys['ejecucion'].private_bytes(Encoding.DER, PrivateFormat.PKCS8, NoEncryption())
        r = subprocess.run(['node', '--input-type=module', '-e', script], cwd=MOTOR, input=b64encode(der).decode(),
                           text=True, capture_output=True, check=True, timeout=8)
        self.f.p['acta'] = json.loads(r.stdout)
        self.f.reemplaza('ejecucion', self.f.intento())
        self.assertEqual(self.revisar()['expediente']['ejecucion']['traceId'], SPAN['traceId'])

    def test_28_politica_vencida_o_no_acreditada(self):
        f = Caso()
        f.reemplaza('politica', f.politica(mandato='NO_MEDIDO'))
        self.assertEqual(self.evalua(f)['politica']['estado'], 'NO_MEDIDO')
        f.q['decision']['vence'] = T1
        f.reemplaza('politica', f.politica())
        self.assertEqual(self.evalua(f)['politica']['motivo'], 'envio_fuera_de_vigencia')

    def test_29_evidencia_fuera_del_perfil(self):
        for cambios in [dict(desde=FIN, hasta=T0), dict(eventos=[] , filas=[{'id': 'x', 'estado': 'OTRO'}]),
                        dict(filas=[{'id': 'x', 'estado': 'ACCEPTED'}] * 2),
                        dict(eventos=[{'id': 'x', 'evento': 'CONFIRMADA', 'instante': 'ahora'}])]:
            with self.subTest(cambios):
                self.f.reemplaza('negocio', self.f.libro(**cambios))
                self.assertEqual(self.evalua()['efecto']['estado'], 'NO_MEDIDO')

    def test_30_json_invalido_o_constante_y_sin_texto_crudo(self):
        for raw, want in [(b'NaN', 'numero_fuera_de_perfil'), (b'{', 'json_invalido'),
                          (b'\xff', 'json_invalido'), (b'[' * 49 + b'0' + b']' * 49, 'json_demasiado_profundo')]:
            with self.subTest(want), self.assertRaisesRegex(Entrada, want):
                leer(BytesIO(raw))

    def test_31_entrada_main_valida_y_archivo_ausente(self):
        from contextlib import redirect_stdout, redirect_stderr
        from io import StringIO, TextIOWrapper
        from unittest.mock import patch
        from observar import main
        with TemporaryDirectory(prefix='icca-entrada-') as t:
            path = Path(t) / 'confianza.json'
            path.write_text(json.dumps(self.f.c))
            for argv, want in [([str(path)], 0), ([str(path) + '.no-existe'], 2), ([], 2)]:
                with self.subTest(argv=argv), TextIOWrapper(BytesIO(canon(self.f.p).encode())) as entrada:
                    std, err = StringIO(), StringIO()
                    with patch.object(sys, 'argv', ['observar.py', *argv]), patch.object(sys, 'stdin', entrada), \
                         redirect_stdout(std), redirect_stderr(err):
                        self.assertEqual(main(), want)
                    if want == 0:
                        self.assertEqual(json.loads(std.getvalue()), self.revisar())
                        self.assertEqual(err.getvalue(), '')
                    else:
                        self.assertEqual(std.getvalue(), '')
                        self.assertEqual(json.loads(err.getvalue())['estado'], 'ERROR')


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == '--ejemplo':
        destino = Path(sys.argv[2])
        destino.mkdir(mode=0o700)
        f = Caso()
        for name, obj in [('confianza.json', f.c), ('paquete.json', f.p)]:
            with (destino / name).open('x', encoding='utf-8') as formato:
                json.dump(obj, formato, indent=2)
        print(f'Laboratorio sintético listo en {destino}')
    else:
        unittest.main(verbosity=2)

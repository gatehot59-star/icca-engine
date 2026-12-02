"""motor/tests/caso_observar_test.py: pruebas de la fuente, del archivo y de los CLI reales."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, redirect_stdout, redirect_stderr
from copy import deepcopy
from hashlib import sha256
from io import BytesIO, StringIO
import json
from pathlib import Path
import sqlite3
from subprocess import run
import sys
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest
from unittest.mock import patch

from comprobante_reservas_test import NATIVO, pem, serial
from observar_test import Caso, T0, T1, T2, FIN, AL
from caso_observar import cargar, iniciar, main, registrar, verificar
from fuente_cierre_reservas import emitir_cierre, esquema_fuente
from observar import Entrada, huella, observar, validador

MOTOR = Path(__file__).resolve().parents[1]
DOBLE = (('e1', 'CONFIRMADA', T1), ('e2', 'CONFIRMADA', T2))


def copia(f, estados=('ACCEPTED',), eventos=DOBLE, **cambios):
    s = f.q['solicitud']
    v = f.c['vinculo']
    otro = '8' * 64
    datos = [v, f.c['negocio']['id'], s['org'], s['ambiente'], s['op'], s['claveNegocio'],
             T0, FIN, AL, 'CERRADO', len(estados), len(eventos)]
    cols = ['vinculo', 'fuente', 'org', 'ambiente', 'op', 'clave_negocio', 'desde', 'corte',
            'captura', 'cierre', 'filas', 'eventos']
    for k, x in cambios.items():
        datos[cols.index(k)] = x
    with closing(sqlite3.connect(':memory:')) as db:
        db.execute('PRAGMA foreign_keys=ON')
        db.executescript(esquema_fuente())
        with db:
            db.executemany('INSERT INTO cortes VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
                           [datos, (otro, datos[1], 'otra-org', *datos[3:10], 1, 0)])
            db.executemany('INSERT INTO estados VALUES(?,?,?)',
                           [(datos[0], f'r{i}', e) for i, e in enumerate(estados)] + [(otro, 'ajena', 'PENDING')])
            db.executemany('INSERT INTO eventos VALUES(?,?,?,?)', [(datos[0], *e) for e in eventos])
        return db.serialize()


def negocio(f, datos, schema, ancla=None, clave=None):
    h = sha256(datos).hexdigest() if ancla is None else ancla
    return emitir_cierre(f.q, f.c, datos, h, clave or f.keys['negocio'], schema)


def paquete(f, *sobres):
    return dict(plan=f.q, acta=None, otlp=None, atestaciones=list(sobres))


def cli(*args, stdin=None):
    py = [sys.executable, '-E', '-s', '-B', str(MOTOR / 'bin/caso_observar.py')]
    r = run([*py, *map(str, args)], input=stdin, capture_output=True, timeout=45)
    if r.returncode != 0 or r.stderr:
        raise AssertionError((args[0], r.returncode, r.stderr.decode('utf-8', 'replace')))
    return json.loads(r.stdout)


def demo():
    """Ejecuta la ruta de operador desde un corte SQL y un testigo del adaptador real."""
    f = Caso()
    nat = run(['node', '--input-type=module', '-e', NATIVO], cwd=MOTOR, capture_output=True, timeout=30,
              input=serial(dict(vinculo=f.c['vinculo'], decisionId=f.q['decision']['id'],
                                captura=AL.replace('Z', '.000Z'), pem=pem(f.keys['ejecucion']).decode())))
    assert nat.returncode == 0 and not nat.stderr, nat.stderr
    x = json.loads(nat.stdout)
    assert (x['simulados'], x['real']) == (1, 0)
    with TemporaryDirectory(prefix='icca-cierre-') as d:
        root = Path(d)
        cfg, clave, bd, archivo = (root / p for p in ('confianza.json', 'emisor.pem', 'origen.sqlite', 'archivo.sqlite'))
        cfg.write_bytes(serial(f.c))
        clave.touch(mode=0o600)
        clave.write_bytes(pem(f.keys['negocio']))
        ins = root / 'insumos'
        ins.mkdir(mode=0o700)
        pol = next(a for a in f.p['atestaciones'] if a['cuerpo']['tipo'] == 'politica')
        for k, v in [('plan', f.q), ('acta', x['acta']), ('otlp', x['otlp']), ('ejecucion', x['testigo']), ('politica', pol)]:
            (ins / (k + '.json')).write_bytes(serial(v))
        assert cli('iniciar', archivo) == {'estado': 'INICIALIZADO'}
        r1 = cli('registrar', archivo, cfg, ins, '-', 'inicial')
        datos = copia(f)
        bd.write_bytes(datos)
        firmado = cli('fuente', cfg, bd, sha256(datos).hexdigest(), clave, stdin=serial(f.q))
        assert bd.read_bytes() == datos
        (ins / 'negocio.json').write_bytes(serial(firmado))
        r2 = cli('registrar', archivo, cfg, ins, r1['huellaRecibo'], 'nueva-evidencia')
        antes = archivo.read_bytes()
        assert r2 == cli('verificar', archivo, r2['huellaRecibo'])
        assert archivo.read_bytes() == antes
    a, b = (r['observacion']['expediente'] for r in (r1, r2))
    efectos = [e['evaluacion']['efecto']['estado'] for e in (a, b)]
    politicas = [e['evaluacion']['politica']['estado'] for e in (a, b)]
    hist = r2['observacion']['diagnostico']['historial']['estado']
    assert a['ejecucion']['traceId'] == b['ejecucion']['traceId'] == x['testigo']['cuerpo']['traza']['traceId']
    assert efectos == ['NO_MEDIDO', 'PASS'] and politicas == ['PASS', 'PASS'] and hist == 'FAIL'
    assert b['previo'] == r1['observacion']['huellaExpediente'] and r2['anteriorRecibo'] == r1['huellaRecibo']
    salida = dict(revisiones=[a['secuencia'], b['secuencia']], efecto=efectos, politica=politicas,
                  historial=hist, misma_traza=True, ancla_verificada=True, fuente_intacta=True,
                  simulados=x['simulados'], despachos_reales=x['real'])
    print(json.dumps(salida, ensure_ascii=False, sort_keys=True), flush=True)
    return salida


class Pruebas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.schema = validador()

    def setUp(self):
        d = TemporaryDirectory(prefix='icca-cierre-test-')
        self.addCleanup(d.cleanup)
        self.root = Path(d.name)
        self.archivo = self.root / 'hist.sqlite'
        self.f = Caso()

    def fuente(self, datos=None, **cambios):
        return negocio(self.f, copia(self.f, **cambios) if datos is None else datos, self.schema)

    def observar(self, sobre):
        return observar(paquete(self.f, sobre), self.f.c, self.schema)

    def guardar(self, sobres=(), ancla='-', motivo='inicial', f=None):
        f = f or self.f
        return registrar(self.archivo, paquete(f, *sobres), f.c, ancla, motivo, self.schema)

    def test_01_fuente_de_un_solo_sujeto_y_dos_salidas(self):
        at = self.fuente()
        self.assertEqual(at['cuerpo']['filas'], [dict(id='r0', estado='ACCEPTED')])
        self.assertEqual(at['cuerpo']['cobertura'], 'COMPLETA')
        r = self.observar(at)
        self.assertEqual(r['expediente']['evaluacion']['efecto']['estado'], 'PASS')
        self.assertEqual(r['diagnostico']['historial']['estado'], 'FAIL')

    def test_02_sin_cierre_o_fuera_del_corte_no_da_verde(self):
        for cambio in [dict(cierre='ABIERTO'), dict(corte=AL), dict(desde=T1)]:
            with self.subTest(cambio=cambio):
                at = self.fuente(**cambio)
                self.assertEqual((at['cuerpo']['cobertura'], at['cuerpo']['eventos']), ('PARCIAL', None))
                self.assertEqual(self.observar(at)['expediente']['evaluacion']['efecto']['estado'], 'NO_MEDIDO')

    def test_03_cero_eventos_certificado_no_es_historia_ausente(self):
        for n, esperado in [(None, 'NO_MEDIDO'), (0, 'PASS')]:
            x = copia(self.f, eventos=())
            if n is None:
                with closing(sqlite3.connect(':memory:')) as db:
                    db.deserialize(x)
                    with db:
                        db.execute('UPDATE cortes SET eventos=NULL WHERE vinculo=?', (self.f.c['vinculo'],))
                    x = db.serialize()
            at = self.fuente(datos=x)
            self.assertEqual(at['cuerpo']['eventos'], None if n is None else [])
            self.assertEqual(self.observar(at)['diagnostico']['historial']['estado'], esperado)

    def test_04_faltante_no_es_cero_y_la_fuente_no_se_adivina(self):
        with self.assertRaisesRegex(Entrada, 'lote_incompleto_o_excedido'):
            self.fuente(filas=2)
        with self.assertRaisesRegex(Entrada, 'corte_de_otro_sujeto'):
            self.fuente(org='otra-org')
        with self.assertRaisesRegex(Entrada, 'fuente_sin_corte_de_la_operacion'):
            self.fuente(vinculo='9' * 64)
        self.assertEqual(self.observar(self.fuente(estados=()))['expediente']['evaluacion']['efecto']['estado'], 'FAIL')

    def test_05_clave_ancla_y_esquema_fuera_del_canal(self):
        datos = copia(self.f)
        with self.assertRaisesRegex(Entrada, 'huella_de_fuente_no_coincide'):
            negocio(self.f, datos, self.schema, ancla='1' * 64)
        with self.assertRaisesRegex(Entrada, 'clave_de_negocio_no_admitida'):
            negocio(self.f, datos, self.schema, clave=self.f.keys['politica'])
        with closing(sqlite3.connect(':memory:')) as db:
            db.deserialize(datos)
            db.execute('CREATE TABLE ajena(x)')
            with self.assertRaisesRegex(Entrada, 'esquema_de_fuente_no_admitido'):
                self.fuente(datos=db.serialize())

    def test_06_evento_fuera_de_ventana_no_se_descarta_para_firmar(self):
        with self.assertRaisesRegex(Entrada, 'evento_de_fuente_invalido'):
            self.fuente(eventos=(('e-fuera', 'CONFIRMADA', AL),))

    def test_07_cadena_reproduce_y_no_sobrescribe(self):
        iniciar(self.archivo)
        a = self.guardar()
        b = self.guardar((self.fuente(),), a['huellaRecibo'], 'nueva-evidencia')
        self.assertEqual(b['observacion']['expediente']['previo'], a['observacion']['huellaExpediente'])
        self.assertEqual(verificar(self.archivo, b['huellaRecibo'], self.schema), b)
        antes = self.archivo.read_bytes()
        with self.assertRaisesRegex(Entrada, 'ancla_no_es_actual'):
            self.guardar((), a['huellaRecibo'], 'rectificacion')
        with self.assertRaises(FileExistsError):
            iniciar(self.archivo)
        self.assertEqual(self.archivo.read_bytes(), antes)

    def test_08_dos_trabajadores_un_solo_avance(self):
        iniciar(self.archivo)
        a = self.guardar()
        at = self.fuente()
        barrera = Barrier(2, timeout=15)

        def intentar():
            barrera.wait()
            try:
                return self.guardar((at,), a['huellaRecibo'], 'nueva-evidencia')['huellaRecibo']
            except Entrada as err:
                return str(err)

        with ThreadPoolExecutor(max_workers=2) as ex:
            futuros = [ex.submit(intentar) for _ in range(2)]
            rs = [t.result(timeout=25) for t in futuros]
        self.assertEqual(rs.count('ancla_no_es_actual'), 1)
        r = verificar(self.archivo, next(x for x in rs if x != 'ancla_no_es_actual'), self.schema)
        self.assertEqual(r['observacion']['expediente']['secuencia'], 2)
        print(json.dumps(dict(escritores=2, admitidos=1, erroneos_por_ancla=rs.count('ancla_no_es_actual'))), flush=True)

    def test_09_ancla_externa_detecta_recorte_y_recalculo(self):
        iniciar(self.archivo)
        a = self.guardar()
        b = self.guardar((self.fuente(),), a['huellaRecibo'], 'nueva-evidencia')
        with closing(sqlite3.connect(self.archivo)) as db:
            with db:
                db.execute("UPDATE revisiones SET motivo='rectificacion' WHERE n=2")
            with self.assertRaisesRegex(Entrada, 'huella_de_revision_no_coincide'):
                verificar(self.archivo, b['huellaRecibo'], self.schema)
            with db:
                db.execute('DELETE FROM revisiones WHERE n=2')
        with self.assertRaisesRegex(Entrada, 'ancla_no_es_actual'):
            verificar(self.archivo, b['huellaRecibo'], self.schema)

    def test_10_vinculo_roles_y_repeticion_no_cambian_la_operacion(self):
        iniciar(self.archivo)
        a = self.guardar()
        with self.assertRaisesRegex(Entrada, 'revision_sin_cambio'):
            self.guardar((), a['huellaRecibo'], 'rectificacion')
        f = Caso()  # Misma solicitud; otra clave y raíces de confianza.
        with self.assertRaisesRegex(Entrada, 'operacion_o_fuentes_distintas'):
            self.guardar((), a['huellaRecibo'], 'rectificacion', f=f)
        p = deepcopy(paquete(self.f))
        p['plan']['modo'] = 'CONTROLAR'
        with self.assertRaisesRegex(Entrada, 'solo_observar_v1'):
            registrar(self.archivo, p, self.f.c, a['huellaRecibo'], 'rectificacion', self.schema)

    def test_11_archivos_fijos_carpeta_privada_y_vias_separadas(self):
        (self.root / 'plan.json').write_bytes(serial(self.f.q))
        (self.root / 'politica.json').write_bytes(serial([self.fuente()]))
        with self.assertRaisesRegex(Entrada, 'atestacion_en_archivo_de_otro_rol'):
            cargar(self.root)
        otro = self.root / 'no-privado'
        otro.mkdir(mode=0o755)
        with self.assertRaisesRegex(Entrada, 'almacen_debe_ser_privado'):
            iniciar(otro / 'hist.sqlite')

    def test_12_punta_a_punta_del_registro_al_recibo(self):
        self.assertEqual(demo()['despachos_reales'], 0)

    def test_13_cli_emite_o_falla_sin_reflejar_datos(self):
        class Stdin:
            buffer = BytesIO(serial(self.f.q))

        def llamar(*args):
            Stdin.buffer.seek(0)
            out, err = StringIO(), StringIO()
            with patch.object(sys, 'argv', ['caso_observar.py', *map(str, args)]), patch.object(sys, 'stdin', Stdin()), \
                 redirect_stdout(out), redirect_stderr(err):
                rc = main()
            return rc, out.getvalue(), err.getvalue()

        ins = self.root / 'insumos'
        ins.mkdir()
        cfg, bd, key = (self.root / p for p in ('confianza.json', 'origen.sqlite', 'emisor.pem'))
        cfg.write_bytes(serial(self.f.c))
        datos = copia(self.f)
        bd.write_bytes(datos)
        key.touch(mode=0o600)
        key.write_bytes(b'CENTINELA_NO_REFLEJAR')
        args = ('fuente', cfg, bd, sha256(datos).hexdigest(), key)
        rc, out, err = llamar(*args)
        self.assertEqual((rc, out, json.loads(err)['motivo']), (2, '', 'clave_ed25519_local_requerida'))
        self.assertNotIn('CENTINELA_NO_REFLEJAR', err)
        self.assertEqual(llamar('esquema-fuente'), (0, esquema_fuente() + chr(10), ''))
        key.write_bytes(pem(self.f.keys['negocio']))
        rc, out, err = llamar(*args)
        self.assertEqual((rc, err), (0, ''))
        self.assertEqual(json.loads(out), self.fuente(datos=datos))
        self.assertEqual(llamar('iniciar', self.archivo)[0], 0)
        self.assertEqual(json.loads(llamar('registrar', self.archivo, cfg, ins, '-', 'inicial')[2])['motivo'],
                         'falta_plan_del_caso')
        (ins / 'plan.json').write_bytes(serial(self.f.q))
        (ins / 'negocio.json').write_text(out, encoding='utf-8')
        rc, out, err = llamar('registrar', self.archivo, cfg, ins, '-', 'inicial')
        self.assertEqual((rc, err), (0, ''))
        self.assertEqual(llamar('verificar', self.archivo, json.loads(out)['huellaRecibo']), (0, out, ''))
        self.assertEqual(llamar('verificar', self.archivo, 'ajena')[0], 2)
        self.assertEqual(llamar('CONTROLAR')[0], 2)

    def test_14_corte_de_revision_no_retrocede(self):
        iniciar(self.archivo)
        f = self.f
        a = registrar(self.archivo, paquete(f), dict(f.c, al='2026-12-01T15:12:00Z'), '-', 'inicial', self.schema)
        with self.assertRaisesRegex(Entrada, 'corte_de_revision_retrocede'):
            self.guardar((self.fuente(),), a['huellaRecibo'], 'nueva-evidencia')
        self.assertEqual(verificar(self.archivo, a['huellaRecibo'], self.schema), a)


if __name__ == '__main__':
    if sys.argv[1:] == ['--demo']:
        demo()
    else:
        unittest.main(verbosity=2)

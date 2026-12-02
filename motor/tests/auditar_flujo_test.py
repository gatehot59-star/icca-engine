"""motor/tests/auditar_flujo_test.py: pruebas y demo reproducibles, sólo con datos ficticios."""
from __future__ import annotations

from copy import deepcopy
from io import BytesIO
import json
from pathlib import Path
from subprocess import run
import sys
from tempfile import TemporaryDirectory
import unittest

import duckdb
from securesystemslib.dsse import Envelope
from securesystemslib.signer import CryptoSigner

BIN = Path(__file__).resolve().parents[1] / 'bin'
sys.path.insert(0, str(BIN))
from auditar_flujo import CATALOGO, CONEXION, LIMIT, ROLES, Entrada, auditar, _bytes, _leer, _sha

DIA = '2026-11-30T'
DESDE, CORTE = DIA + '00:00:00Z', '2026-12-01T00:00:00Z'
CAPTURA, AHORA = '2026-12-01T01:00:00Z', '2026-12-01T02:00:00Z'
ALTA, COBRO, COBRO2 = DIA + '08:00:00Z', DIA + '09:00:00Z', DIA + '09:30:00Z'
ENTREGA, DEVOLUCION = DIA + '11:00:00Z', DIA + '11:30:00Z'


def orden(id: str, estado: str = 'VIGENTE') -> dict:
    """Un pedido ficticio, con total en unidades menores."""
    return dict(id=id, estado=estado, moneda='ARS', monto=1000, al=ALTA)


def asiento(id: str, pedido: str = 'a', **cambios: object) -> dict:
    """Un asiento ficticio válido salvo las modificaciones pedidas por la prueba."""
    return dict(id=id, pedido=pedido, tipo='CARGO', moneda='ARS', monto=1000, al=COBRO, origen=None) | cambios


def salida(id: str, pedido: str = 'a', al: str = ENTREGA) -> dict:
    """Un comprobante de entrega ficticio."""
    return dict(id=id, pedido=pedido, al=al)


class Caso:
    """Arma un alcance y un registro independiente por papel; las claves viven en memoria."""

    def __init__(self, casos: tuple[str, ...] = ('a',), **cambios: object):
        self.claves = {r: CryptoSigner.generate_ed25519() for r in ('mandato', *ROLES)}
        ed = {r: dict(id=r, keyid=k.public_key.keyid, publica=k.public_key.keyval['public'])
              for r, k in self.claves.items()}
        self.c = dict(formato='icca.confianza-flujo/1', org='ensayo', ambiente='lab', auditoria='caso-70', al=AHORA,
                      autoridad=ed['mandato'], fuentes={r: ed[r] for r in ROLES})
        self.m = dict(formato='icca.mandato-flujo/1', org='ensayo', ambiente='lab', auditoria='caso-70', emisor='mandato',
                      desde=DESDE, corte=CORTE, emitida=CORTE, vence='2026-12-02T00:00:00Z',
                      casos=list(casos), controles=list(CATALOGO)) | cambios
        self.p = dict(mandato=self.firmar('mandato', self.m), muestras=[])

    def firmar(self, rol: str, obj: object, clave: str | None = None) -> dict:
        """Firma con la clave de un rol de prueba; puede elegir otro rol para un caso negativo."""
        return self.raw(rol, _bytes(obj), clave)

    def raw(self, rol: str, raw: bytes, clave: str | None = None) -> dict:
        """Firma bytes exactos para verificar también el límite del analizador JSON."""
        e = Envelope(raw, f'application/vnd.icca.{rol}-flujo.v1+json', {})
        e.sign(self.claves[clave or rol])
        return e.to_dict()

    def muestra(self, rol: str, filas: list[dict], **cambios: object) -> dict:
        """Prepara una fuente completa, todavía sin firmar."""
        return dict(formato='icca.fuente-flujo/1', rol=rol, emisor=rol, mandato=_sha(_bytes(self.m)), desde=DESDE,
                    corte=CORTE, captura=CAPTURA, casos=self.m['casos'], cierre='COMPLETA', filas=filas) | cambios

    def agrega(self, rol: str, filas: list[dict], **cambios: object) -> None:
        """Añade un comprobante sintético firmado al paquete."""
        self.p['muestras'].append(self.firmar(rol, self.muestra(rol, filas, **cambios)))

    def bueno(self) -> Caso:
        """Completa un expediente simple que debe dar cinco resultados positivos."""
        self.agrega('pedidos', [orden('a')]); self.agrega('cobros', [asiento('p1')]); self.agrega('entregas', [salida('e1')])
        return self

    def audita(self) -> dict:
        """Ejecuta la API real con las fuentes y la confianza de la prueba."""
        return auditar(self.p, self.c)

    def cli(self, *argv: str, raw: bytes | None = None) -> tuple[int, bytes, bytes]:
        """Ejecuta el CLI real sin red, con archivo de confianza efímero y stdin."""
        with TemporaryDirectory(prefix='icca-flujo-prueba-') as directorio:
            f = Path(directorio) / 'confianza.json'
            f.write_bytes(_bytes(self.c))
            r = run([sys.executable, '-B', str(BIN / 'auditar_flujo.py'), str(f), *argv],
                    input=_bytes(self.p) if raw is None else raw, capture_output=True, timeout=10)
        return r.returncode, r.stdout, r.stderr


def resultado(r: dict, regla: str, caso: str = 'a') -> tuple[str, str]:
    """Lee el dictamen de un control y un caso sin recurrir al resumen."""
    x = next(x for k in r['controles'] if k['regla'] == regla for x in k['resultados'] if x['caso'] == caso)
    return x['estado'], x['motivo']


def compuesto() -> Caso:
    """Dos pedidos, uno con un cobro doble y luego una devolución; falta todavía entregas."""
    f = Caso(('b', 'a'))
    f.agrega('pedidos', [orden('b'), orden('a')])
    f.agrega('cobros', [asiento('a-1'), asiento('b-1', 'b'), asiento('b-2', 'b', al=COBRO2),
                        asiento('b-3', 'b', tipo='DEVOLUCION', origen='b-2', al=DEVOLUCION)])
    return f


def demo() -> dict:
    """Ejecuta dos veces el CLI y muestra cobertura, fallo e incertidumbre en un caso sintético."""
    f = compuesto()
    rc1, a, er1 = f.cli()
    f.agrega('entregas', [salida('e1'), salida('e2', 'b', DIA + '08:30:00Z')])
    rc2, b, er2 = f.cli()
    r1, r2 = json.loads(a), json.loads(b)
    rc3, c, er3 = f.cli('--esperada', r2['huella'])
    assert not (er1 or er2 or er3) and (rc1, rc2, rc3) == (1, 1, 1) and b == c
    assert r1['cobertura'] == dict(pactados=10, medidos=6, PASS=5, FAIL=1, NO_MEDIDO=4)
    assert r2['cobertura'] == dict(pactados=10, medidos=10, PASS=8, FAIL=2, NO_MEDIDO=0)
    return {'incompleto': r1['cobertura'], 'tres_fuentes': r2['cobertura'],
            'pedido_b': {k: resultado(r2, k, 'b') for k in ('cobro-unico.v1', 'neto.v1', 'orden-temporal.v1')},
            'recibo_identico': True, 'despachos_reales': 0, 'fixture': 'sintetico'}


class Pruebas(unittest.TestCase):
    """Pruebas del módulo, con firmas reales y almacenamiento efímero."""

    def test_01_bueno(self):
        r = Caso().bueno().audita()
        self.assertEqual(r['cobertura'], dict(pactados=5, medidos=5, PASS=5, FAIL=0, NO_MEDIDO=0))
        self.assertTrue(all(len(k['refs']) for k in r['controles']))

    def test_02_no_evidencia_es_no_medido(self):
        r = Caso().audita()
        self.assertEqual(r['cobertura'], dict(pactados=5, medidos=0, PASS=0, FAIL=0, NO_MEDIDO=5))

    def test_03_neto_no_borra_el_duplicado(self):
        x = compuesto().audita()
        self.assertEqual(resultado(x, 'neto.v1', 'b')[0], 'PASS')
        self.assertEqual(resultado(x, 'cobro-unico.v1', 'b')[0], 'FAIL')
        self.assertEqual(resultado(x, 'entrega.v1', 'b')[0], 'NO_MEDIDO')

    def test_04_ausencia_en_fuente_cerrada(self):
        f = Caso(); f.agrega('pedidos', []); r = f.audita()
        self.assertEqual(resultado(r, 'pedido.v1'), ('FAIL', 'pedido_ausente_en_registro_cerrado'))

    def test_05_ausencia_en_fuente_parcial(self):
        f = Caso(); f.agrega('pedidos', [], cierre='PARCIAL'); r = f.audita()
        self.assertIn('sin_cierre_acreditado', r['fuentes']['pedidos']['rechazos'])
        self.assertEqual(resultado(r, 'pedido.v1')[0], 'NO_MEDIDO')

    def test_06_conflicto_de_dos_fuentes_cerradas(self):
        f = Caso().bueno(); f.agrega('pedidos', [orden('a', 'ANULADO')]); r = f.audita()
        self.assertEqual(r['fuentes']['pedidos']['motivo'], 'cortes_en_conflicto')
        self.assertEqual(r['cobertura']['NO_MEDIDO'], 5)

    def test_07_parcial_coincidente_no_veta_cerrada(self):
        f = Caso().bueno(); f.agrega('pedidos', [orden('a')], cierre='PARCIAL')
        self.assertEqual(f.audita()['cobertura']['PASS'], 5)

    def test_08_parcial_que_contradice_no_verde(self):
        f = Caso().bueno(); f.agrega('pedidos', [orden('a', 'ANULADO')], cierre='PARCIAL')
        self.assertEqual(f.audita()['fuentes']['pedidos']['motivo'], 'cortes_en_conflicto')

    def test_09_fuente_de_mandato_distinto(self):
        f = Caso(); f.agrega('pedidos', [orden('a')], mandato='f' * 64)
        self.assertEqual(f.audita()['fuentes']['pedidos']['rechazos'], ['muestra_fuera_de_mandato'])

    def test_10_corte_fuera_de_ventana(self):
        f = Caso(); f.agrega('pedidos', [orden('a')], captura=DESDE)
        self.assertEqual(f.audita()['fuentes']['pedidos']['rechazos'], ['captura_fuera_de_ventana'])

    def test_11_firma_originales_sin_editar(self):
        f = Caso().bueno(); x = f.p['muestras'][1]
        firmado = f.firmar('cobros', f.muestra('cobros', []))
        firmado['signatures'] = x['signatures']; f.p['muestras'][1] = firmado
        self.assertEqual(f.audita()['fuentes']['cobros']['rechazos'], ['firma_invalida'])

    def test_12_claves_no_intercambiables(self):
        f = Caso(); f.p['muestras'].append(f.firmar('pedidos', f.muestra('pedidos', [orden('a')]), 'cobros'))
        self.assertEqual(f.audita()['fuentes']['pedidos']['rechazos'], ['firma_invalida'])
        c = deepcopy(f.c); c['fuentes']['pedidos']['publica'] = c['autoridad']['publica']
        with self.assertRaisesRegex(Entrada, 'roles_no_separados'):
            auditar(f.p, c)

    def test_13_mandato_ajeno_o_vencido(self):
        for cambios, motivo in ((dict(org='ajena'), 'mandato_ajeno'), (dict(vence=AHORA), 'vigencia_o_ventana')):
            with self.subTest(cambios=cambios), self.assertRaisesRegex(Entrada, motivo):
                Caso(**cambios).audita()

    def test_14_misma_muestra_no_multiplica(self):
        f = Caso().bueno(); a = f.audita()
        f.p['muestras'].reverse(); f.p['muestras'].append(deepcopy(f.p['muestras'][0]))
        self.assertEqual(a, f.audita())

    def test_15_no_confunde_orden_de_filas_con_discrepancia(self):
        f = compuesto(); f.agrega('pedidos', [orden('a'), orden('b')]); r = f.audita()
        self.assertEqual(r['fuentes']['pedidos']['estado'], 'ADMISIBLE')
        self.assertEqual(len(r['fuentes']['pedidos']['refs']), 2)

    def test_16_filas_fuera_de_alcance_y_ids_duplicados(self):
        for filas, motivo in (([orden('ajena')], 'fila_fuera_de_alcance'),
                              ([orden('a'), orden('a')], 'fila_o_id_invalido'),
                              ([orden('a') | {'al': CORTE}], 'fila_fuera_de_alcance'),
                              ([orden('a') | {'nota': 'no-incluir'}], 'fila_o_id_invalido')):
            f = Caso(); f.agrega('pedidos', filas)
            with self.subTest(motivo=motivo):
                self.assertEqual(f.audita()['fuentes']['pedidos']['rechazos'], [motivo])

    def test_17_monto_no_flota_no_bool_no_mezcla_monedas(self):
        for n in (True, 0, -10, 10**13):
            f = Caso(); f.agrega('pedidos', [orden('a') | {'monto': n}]); r = f.audita()
            self.assertEqual(r['fuentes']['pedidos']['rechazos'], ['valor_no_admitido'])
        f = Caso(); f.agrega('pedidos', [orden('a')]); f.agrega('cobros', [asiento('a-1', moneda='USD')]); r = f.audita()
        self.assertEqual(resultado(r, 'cobro-unico.v1')[0], 'FAIL')
        self.assertEqual(resultado(r, 'neto.v1')[0], 'FAIL')

    def test_18_devolucion_invalida_aunque_neto_cuadre(self):
        for ajustes in (dict(origen='noexiste'), dict(al=ALTA), dict(monto=101, origen='a-1')):
            f = Caso(); f.agrega('pedidos', [orden('a')]); f.agrega('cobros', [
                asiento('a-1', monto=100), asiento('a-2', monto=1000),
                asiento('a-3', **(dict(tipo='DEVOLUCION', monto=100, origen='a-1', al=DEVOLUCION) | ajustes))])
            self.assertEqual(resultado(f.audita(), 'neto.v1'), ('FAIL', 'devolucion_sin_respaldo_en_ventana'))

    def test_19_dos_devoluciones_superan_cargo(self):
        f = Caso(); f.agrega('pedidos', [orden('a')]); f.agrega('cobros', [asiento('a-1'),
            asiento('a-2', tipo='DEVOLUCION', monto=700, origen='a-1', al=DEVOLUCION),
            asiento('a-3', tipo='DEVOLUCION', monto=400, origen='a-1', al=DEVOLUCION)])
        self.assertEqual(resultado(f.audita(), 'neto.v1')[1], 'devolucion_sin_respaldo_en_ventana')

    def test_20_instantes_iguales_no_prueban_orden(self):
        f = Caso(); f.agrega('pedidos', [orden('a')]); f.agrega('cobros', [asiento('a-1')]); f.agrega('entregas', [salida('a-3', al=COBRO)])
        self.assertEqual(resultado(f.audita(), 'orden-temporal.v1'), ('NO_MEDIDO', 'resolucion_temporal_insuficiente'))

    def test_21_los_controles_fuera_no_entran_al_denominador(self):
        r = Caso(controles=['pedido.v1']).bueno().audita()
        self.assertEqual(r['cobertura'], dict(pactados=1, medidos=1, PASS=1, FAIL=0, NO_MEDIDO=0))
        self.assertEqual(r['fuentes']['cobros']['estado'], 'FUERA_DE_ALCANCE')
        self.assertEqual(len(r['alcance']['reglas_no_pactadas']), 4)

    def test_22_rechazo_de_entrada_sin_salida_cruda(self):
        for raw, motivo in ((b'{"mandato":0,"mandato":1}', b'clave_json_repetida'), (b'{"a":null }x', b'json_invalido'),
                            (b'{"a":0.1}', b'numero_no_admitido'), (b' ' * (LIMIT + 1), b'entrada_demasiado_grande')):
            f = Caso(); rc, out, err = f.cli(raw=raw)
            with self.subTest(motivo=motivo):
                self.assertEqual((rc, out), (3, b'')); self.assertIn(motivo, err)
        with self.assertRaisesRegex(Entrada, 'numero_no_admitido'):
            _leer(BytesIO(b'{"x":9999999999999999}'), 128)

    def test_23_cli_esperada_y_exit(self):
        f = Caso().bueno(); rc, out, err = f.cli(); self.assertEqual((rc, err), (0, b''))
        h = json.loads(out)['huella']; self.assertEqual(f.cli('--esperada', h), (0, out, b''))
        bad, x, err = f.cli('--esperada', '0' * 64)
        self.assertEqual((bad, x), (3, b'')); self.assertIn(b'huella_no_coincide', err)
        self.assertEqual(Caso().cli()[0], 2)

    def test_24_config_duckdb_real(self):
        with duckdb.connect(':memory:', config=CONEXION) as d:
            opts = dict(d.execute('SELECT name,value FROM duckdb_settings()').fetchall())
        for k in ('enable_external_access', 'autoload_known_extensions', 'autoinstall_known_extensions'):
            self.assertEqual(opts[k], 'false')
        self.assertEqual(opts['max_temp_directory_size'], '0 bytes')
        self.assertEqual(opts['lock_configuration'], 'true')

    def test_25_a_fondo(self):
        self.assertEqual(demo()['tres_fuentes']['FAIL'], 2)

    def test_26_no_confunde_anulado_ni_hecho_sin_pedido(self):
        f = Caso(('a', 'b')); f.agrega('pedidos', [orden('a', 'ANULADO')]); f.agrega('cobros', [asiento('b-1','b')]); f.agrega('entregas', [salida('a-1')]); r = f.audita()
        self.assertEqual(resultado(r, 'neto.v1')[0], 'PASS')
        self.assertEqual(resultado(r, 'orden-temporal.v1'), ('FAIL', 'entrega_de_pedido_anulado'))
        self.assertEqual(resultado(r, 'cobro-unico.v1', 'b'), ('FAIL', 'hecho_sin_pedido'))
        self.assertEqual(resultado(r, 'entrega.v1', 'b'), ('NO_MEDIDO', 'sin_pedido_de_referencia'))

    def test_27_catalogo_y_rango_no_salen_del_mandato(self):
        for cambios, motivo in ((dict(controles=['otra.v1']), 'controles_no_admitidos'), (dict(casos=['a','a']), 'casos_no_admitidos')):
            with self.subTest(cambios=cambios), self.assertRaisesRegex(Entrada, motivo):
                Caso(**cambios).audita()

    def test_28_referencias_y_salida_minima(self):
        f = Caso().bueno(); r = f.audita(); copia = deepcopy(r); h = copia.pop('huella')
        self.assertEqual(h, _sha(_bytes(copia)))
        out = _bytes(r)
        for vedado in (b'publica', b'keyid', b'signatures', b'payload', b'ARS'):
            self.assertNotIn(vedado, out)
        self.assertNotIn(b'"monto"', out)


if __name__ == '__main__':
    if sys.argv[1:] == ['--demo']:
        print(json.dumps(demo(), sort_keys=True))
    else:
        unittest.main(verbosity=2)

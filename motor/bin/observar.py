"""ICCA OBSERVAR: audita una reserva histórica; no ejecuta la operación.

Uso: npm run --silent observar -- confianza.json < paquete.json
La confianza se configura fuera del paquete. Salida 0 = dictamen emitido, no PASS.
"""
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from jsonschema import Draft202012Validator, FormatChecker

CONTRATO = 'icca.decision-evidencia/1.0.0'
ESQUEMA = Path(__file__).resolve().parents[1] / 'contratos/decision-evidencia/v1/expediente.schema.json'
PIN = 'd3d8177c30c557078b37c7a80829875493bf56bad9eb8dcac3f09b008708cafe'
MAX_BYTES = 1 << 20
MAX_INT = (1 << 53) - 1
ID = re.compile(r'[A-Za-z0-9][A-Za-z0-9._:@/-]{0,159}')
UTC = re.compile(r'[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,6})?Z')
TIPOS = ('politica', 'ejecucion', 'negocio')


class Entrada(ValueError):
    """Motivo estable, sin reflejar el material recibido."""


def exige(v, motivo):
    if not v:
        raise Entrada(motivo)


def forma(x, campos):
    return type(x) is dict and x.keys() == set(campos.split())


def id_val(x):
    return isinstance(x, str) and ID.fullmatch(x) is not None


def hx(x, n, no_cero=False):
    return (isinstance(x, str) and len(x) == n and re.fullmatch(r'[0-9a-f]+', x) is not None
            and (not no_cero or x != '0' * n))


def fecha(x):
    exige(isinstance(x, str) and UTC.fullmatch(x), 'fecha_utc_invalida')
    try:
        return datetime.fromisoformat(x)
    except ValueError:
        raise Entrada('fecha_utc_invalida') from None


def fecha_val(x):
    try:
        fecha(x)
        return True
    except Entrada:
        return False


def acotar(x, nivel=0):
    exige(nivel <= 48, 'json_demasiado_profundo')
    if isinstance(x, str):
        exige(not any(0xD800 <= ord(c) <= 0xDFFF for c in x), 'unicode_no_escalar')
    elif isinstance(x, list):
        for v in x:
            acotar(v, nivel + 1)
    elif isinstance(x, dict):
        for k, v in x.items():
            acotar(k, nivel + 1)
            acotar(v, nivel + 1)


def leer(archivo):
    """Lee JSON UTF-8 acotado, sin claves duplicadas ni números con pérdida."""
    def pares(items):
        out = dict(items)
        exige(len(out) == len(items), 'clave_repetida')
        return out

    def entero(x):
        exige(len(x) <= 17, 'numero_fuera_de_perfil')
        n = int(x)
        exige(abs(n) <= MAX_INT, 'numero_fuera_de_perfil')
        return n

    def no_numero(_):
        raise Entrada('numero_fuera_de_perfil')

    raw = archivo.read(MAX_BYTES + 1)
    exige(len(raw) <= MAX_BYTES, 'entrada_supera_1_MiB')
    try:
        x = json.loads(raw.decode('utf-8'), object_pairs_hook=pares, parse_int=entero,
                       parse_float=no_numero, parse_constant=no_numero)
        acotar(x)
        return x
    except (UnicodeDecodeError, json.JSONDecodeError, RecursionError):
        raise Entrada('json_invalido') from None


def canon(x):
    """Subconjunto JCS: objetos, arrays, escalares Unicode, bool/null y enteros seguros."""
    if isinstance(x, dict):
        return '{' + ','.join(canon(k) + ':' + canon(x[k])
                              for k in sorted(x, key=lambda k: k.encode('utf-16-be'))) + '}'
    if isinstance(x, list):
        return '[' + ','.join(map(canon, x)) + ']'
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def huella(x):
    return sha256(canon(x).encode('utf-8')).hexdigest()


def validador():
    """Abre el esquema normativo fijado, con validación de calendario obligatoria."""
    raw = ESQUEMA.read_bytes()
    exige(sha256(raw).hexdigest() == PIN, 'esquema_inesperado')
    fmt = FormatChecker()
    # Perfil UTC con precisión máxima de microsegundos, sin coerciones.
    fmt.checks('date-time')(fecha_val)
    return Draft202012Validator(json.loads(raw), format_checker=fmt)


def confianza(c):
    exige(forma(c, 'perfil vinculo desde al politica ejecucion negocio') and
          c['perfil'] == 'icca.confianza-observar/1' and hx(c['vinculo'], 64), 'confianza_invalida')
    exige(fecha(c['desde']) <= fecha(c['al']), 'ventana_de_confianza_invalida')
    for k in TIPOS:
        r = c[k]
        exige(forma(r, 'id clave') and id_val(r['id']) and hx(r['clave'], 64, True), 'fuente_invalida')
    exige(len({c[k]['clave'] for k in TIPOS}) == 3 and len({c[k]['id'] for k in TIPOS}) == 3,
          'fuentes_no_separadas')
    return c


def firma_val(x, firma, clave):
    if not hx(firma, 128):
        return False
    try:
        Ed25519PublicKey.from_public_bytes(bytes.fromhex(clave)).verify(bytes.fromhex(firma), canon(x).encode())
        return True
    except (InvalidSignature, ValueError):
        return False


def dictamen(estado, motivo, *refs):
    return dict(estado=estado, motivo=motivo, refs=list(refs))


def evidencia(s, c, tipo, at, cobertura, desde=None, hasta=None):
    h = huella(at)
    return dict(id=tipo + ':' + h, org=s['org'], ambiente=s['ambiente'], op=s['op'],
                claveNegocio=s['claveNegocio'], fuente=c[tipo]['id'], metodo='ATESTACION',
                ref='sha256:' + h, hash=h, captura=at['cuerpo']['captura'],
                desde=desde or at['cuerpo']['captura'], hasta=hasta or at['cuerpo']['captura'],
                cobertura=cobertura, origen='VERIFICADO')


def acta_val(a, clave):
    """Verificación del formato 1 de Registro, sobre su subconjunto entero/UTF-8."""
    if not forma(a, 'formato cabecera entradas cabeza resultados veredicto firma') or a['formato'] != 1:
        return False
    if not isinstance(a['entradas'], list) or len(a['entradas']) > 512:
        return False
    previo = '0' * 64
    for n, e in enumerate(a['entradas'], 1):
        if not forma(e, 'n t tipo datos prev huella') or e['n'] != n or e['prev'] != previo:
            return False
        if not isinstance(e['datos'], dict) or not fecha_val(e['t']):
            return False
        previo = huella({k: v for k, v in e.items() if k != 'huella'})
        if previo != e['huella']:
            return False
    if previo != a['cabeza'] or not isinstance(a['firma'], str):
        return False
    import base64
    import binascii
    try:
        f = base64.b64decode(a['firma'], validate=True).hex()
    except (ValueError, binascii.Error):
        return False
    firmado = {k: a[k] for k in ('cabecera', 'cabeza', 'resultados', 'veredicto')}
    return firma_val(firmado, f, clave)


def traza_val(otlp, t, resultado):
    if not isinstance(otlp, dict) or not forma(t, 'traceId spanId'):
        return False
    if not hx(t['traceId'], 32, True) or not hx(t['spanId'], 16, True):
        return False
    try:
        hits = [span for r in otlp['resourceSpans'] for g in r['scopeSpans'] for span in g['spans']
                if (span['traceId'], span['spanId']) == (t['traceId'], t['spanId'])]
        if len(hits) != 1 or hits[0]['name'] != 'icca.adaptador.enviar':
            return False
        res = [a['value']['stringValue'] for a in hits[0]['attributes']
               if a['key'] == 'icca.transporte.resultado']
        return res == [resultado]
    except (TypeError, KeyError):
        return False


def ejecucion(p, d, c, at, blanco):
    w, a, otlp = at['cuerpo'], p['acta'], p['otlp']
    if not forma(w, 'tipo vinculo captura decisionId intentoId n actaHash otlpHash traza'):
        return blanco, None, 'forma_del_testigo'
    if (not id_val(w['intentoId']) or w['decisionId'] != d['id'] or type(w['n']) is not int or
            not hx(w['actaHash'], 64) or huella(a) != w['actaHash'] or
            not acta_val(a, c['ejecucion']['clave'])):
        return blanco, None, 'acta_o_decision_no_vinculada'
    entradas = a['entradas']
    n = w['n']
    if not 1 <= n <= len(entradas) or entradas[n - 1]['tipo'] != 'intento':
        return blanco, None, 'intento_no_encontrado'
    i = entradas[n - 1]
    resultados = [e for e in entradas if e['tipo'] == 'resultado' and e['datos'].get('de') == n]
    captura = fecha(w['captura'])
    if (not fecha(c['desde']) <= fecha(i['t']) <= captura or len(resultados) > 1 or any(
            not n < e['n'] or not fecha(i['t']) <= fecha(e['t']) <= captura for e in resultados)):
        return blanco, None, 'resultado_no_atribuible'
    decision = i['datos'].get('decision')
    if decision in ('NEGAR', 'ERROR') and not resultados and w['traza'] is None and w['otlpHash'] is None:
        return dict(blanco, estado='NO_ENVIADA', ejecutor=c['ejecucion']['id'], intentoId=w['intentoId']), evidencia(
            p['plan']['solicitud'], c, 'ejecucion', at, 'COMPLETA'), 'bloqueo_atestiguado'
    if decision != 'PERMITIR':
        return blanco, None, 'intento_no_interpretable'
    res = resultados[0]['datos'].get('resultado') if resultados else 'desconocido'
    estados = {'respuesta': 'RESPUESTA', 'error': 'ERROR', 'desconocido': 'DESCONOCIDA'}
    if not isinstance(res, str) or res not in estados:
        return blanco, None, 'resultado_no_interpretable'
    t = w['traza']
    if t is None and w['otlpHash'] is None:
        trace_id, motivo = None, 'acta_sin_vinculo_de_traza'
    elif hx(w['otlpHash'], 64) and huella(otlp) == w['otlpHash'] and traza_val(otlp, t, res):
        trace_id, motivo = t['traceId'], 'acta_y_traza_vinculadas'
    else:
        return blanco, None, 'traza_inconsistente'
    return dict(blanco, estado=estados[res], ejecutor=c['ejecucion']['id'], intentoId=w['intentoId'],
                alEnviar=i['t'], traceId=trace_id), evidencia(
        p['plan']['solicitud'], c, 'ejecucion', at, 'COMPLETA' if trace_id else 'PARCIAL'), motivo


def politica(p, c, at, ex, ev):
    s, d, a = (p['plan'][k] for k in ('solicitud', 'decision', 'aprobacion'))
    w = at['cuerpo']
    nada = dictamen('NO_MEDIDO', 'sin_testigo_de_politica_o_ejecucion')
    if (not forma(w, 'tipo vinculo captura decisionHash aprobacionHash mandato aprobacionObservada') or
            w['decisionHash'] != huella(d) or w['aprobacionHash'] != huella(a) or
            w['mandato'] not in ('VERIFICADO', 'NO_MEDIDO') or
            w['aprobacionObservada'] not in ('VALIDA', 'NO_OTORGADA', 'NO_MEDIDA') or
            fecha(w['captura']) < fecha(d['instante'])):
        return nada, None
    ep = evidencia(s, c, 'politica', at, 'COMPLETA')
    if ev is None or ex['estado'] not in ('RESPUESTA', 'NO_ENVIADA'):
        return nada, ep
    refs = (ep['id'], ev['id'])
    if d['resultado'] != 'PERMITIR':
        return (dictamen('PASS', 'bloqueo_comprobado', *refs) if ex['estado'] == 'NO_ENVIADA' else
                dictamen('FAIL', 'respuesta_con_politica_sin_permiso', *refs)), ep
    if ex['estado'] != 'RESPUESTA':
        return dictamen('NO_MEDIDO', 'sin_envio_confirmado', *refs), ep
    t = fecha(ex['alEnviar'])
    if not fecha(d['instante']) <= t < min(fecha(d['vence']), fecha(s['vence'])):
        return dictamen('FAIL', 'envio_fuera_de_vigencia', *refs), ep
    if d['exigeAprobacion']:
        aprobada = (a is not None and (a['org'], a['decisionId'], a['vinculo']) ==
                    (s['org'], d['id'], d['vinculo']) and a['estado'] in ('APROBADA', 'CONSUMIDA') and
                    fecha(a['emitida']) <= t < fecha(a['vence']))
        if w['aprobacionObservada'] == 'NO_OTORGADA' or (w['aprobacionObservada'] == 'VALIDA' and not aprobada):
            return dictamen('FAIL', 'envio_sin_aprobacion_valida', *refs), ep
        if not aprobada or w['aprobacionObservada'] != 'VALIDA':
            return dictamen('NO_MEDIDO', 'aprobacion_no_acreditada', *refs), ep
    if w['mandato'] != 'VERIFICADO':
        return dictamen('NO_MEDIDO', 'mandato_no_acreditado', *refs), ep
    return dictamen('PASS', 'envio_conforme_a_politica_observada', *refs), ep


def muestra(s, c, at):
    w = at['cuerpo']
    if not forma(w, 'tipo vinculo captura org ambiente op claveNegocio fuente desde hasta cobertura filas eventos'):
        return None
    if any(w[k] != s[k] for k in ('org', 'ambiente', 'op', 'claveNegocio')) or w['fuente'] != s['fuenteEsperada']:
        return None
    if (not fecha_val(w['desde']) or not fecha_val(w['hasta']) or
            not fecha(w['desde']) <= fecha(w['hasta']) <= fecha(w['captura']) or
            w['cobertura'] not in ('COMPLETA', 'PARCIAL', 'DESCONOCIDA')):
        return None
    filas, eventos = w['filas'], w['eventos']
    if not isinstance(filas, list) or len(filas) > 128 or any(not forma(f, 'id estado') or not id_val(f['id']) or
            f['estado'] not in ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED') for f in filas):
        return None
    if len({f['id'] for f in filas}) != len(filas):
        return None
    if eventos is not None and (not isinstance(eventos, list) or len(eventos) > 128 or any(
            not forma(e, 'id evento instante') or not id_val(e['id']) or
            e['evento'] not in ('CONFIRMADA', 'REVERTIDA') or not fecha_val(e['instante']) or
            not fecha(w['desde']) <= fecha(e['instante']) <= fecha(w['hasta']) for e in eventos) or
            len({e['id'] for e in eventos}) != len(eventos)):
        return None
    completa = (w['cobertura'] == 'COMPLETA' and fecha(w['desde']) <= fecha(c['desde']) and
                # El estado firmado es a este corte; uno posterior puede incluir correcciones.
                fecha(w['hasta']) == fecha(s['limite']))
    return w, completa, evidencia(s, c, 'negocio', at, 'COMPLETA' if completa else 'PARCIAL', w['desde'], w['hasta'])


def negocio(s, c, comprobantes):
    adm = [x for at in comprobantes if (x := muestra(s, c, at)) is not None]
    completas = [(w, e['id']) for w, completa, e in adm if completa]
    hist = dictamen('NO_MEDIDO', 'sin_historial_suficiente')
    efecto = dictamen('NO_MEDIDO', 'fuente_ausente_o_sin_cierre')
    if completas:
        registros = {canon(sorted(w['filas'], key=lambda x: x['id'])) for w, _ in completas}
        refs = sorted(ref for _, ref in completas)
        if len(registros) != 1:
            efecto = dictamen('NO_MEDIDO', 'instantaneas_en_conflicto', *refs)
        else:
            filas = completas[0][0]['filas']
            if any(f['estado'] == 'PENDING' for f in filas):
                efecto = dictamen('NO_MEDIDO', 'reserva_no_terminal', *refs)
            elif [f['estado'] for f in filas] == ['ACCEPTED']:
                efecto = dictamen('PASS', 'una_reserva_aceptada_al_corte', *refs)
            else:
                efecto = dictamen('FAIL', 'predicado_terminal_no_cumplido', *refs)
        # INNOVACION: mismo estado final no borra la historia; se reporta aparte.
        historiales = [(w['eventos'], ref) for w, ref in completas if w['eventos'] is not None]
        if historiales:
            firmas = {canon(sorted(h, key=lambda x: x['id'])) for h, _ in historiales}
            rh = sorted(ref for _, ref in historiales)
            if len(firmas) != 1:
                hist = dictamen('NO_MEDIDO', 'historiales_en_conflicto', *rh)
            elif sum(e['evento'] == 'CONFIRMADA' for e in historiales[0][0]) > 1:
                hist = dictamen('FAIL', 'confirmaciones_multiples_en_historial', *rh)
            else:
                hist = dictamen('PASS', 'sin_confirmacion_duplicada_en_historial', *rh)
    return efecto, hist, [e for _, _, e in adm]


def observar(p, c, schema):
    """Emite primera revisión v1 y diagnóstico separado; nunca usa datos como comandos."""
    c = confianza(c)
    exige(forma(p, 'plan acta otlp atestaciones'), 'paquete_invalido')
    q, sobres = p['plan'], p['atestaciones']
    exige(forma(q, 'contrato modo solicitud decision aprobacion') and q['contrato'] == CONTRATO and
          q['modo'] == 'OBSERVAR', 'solo_observar_v1')
    exige(isinstance(sobres, list) and len(sobres) <= 24, 'cantidad_de_atestaciones_invalida')
    blanco = dict(estado='NO_ENVIADA', ejecutor=None, intentoId=None, externoId=None,
                  alEnviar=None, proximaLectura=None, traceId=None)
    ex = dict(blanco, estado='DESCONOCIDA')
    vacio = dictamen('NO_MEDIDO', 'sin_evidencia')
    out = dict(q, secuencia=1, previo=None, registrado=c['al'], ejecucion=ex, evidencias=[],
               evaluacion=dict(politica=vacio, efecto=vacio,
                               semantica=dict(estado='SIN_EVALUAR', modeloRevision=None)))
    exige(schema.is_valid(out), 'forma_v1_invalida')
    s, d = q['solicitud'], q['decision']
    # El esquema permite algunos anclajes de regex laxos. Este perfil no acepta controles en IDs.
    def visible(x):
        if isinstance(x, dict):
            return all(visible(k) and visible(v) for k, v in x.items())
        if isinstance(x, str):
            return x.isascii() and x.isprintable()
        return True
    exige(visible(q), 'identificador_fuera_de_perfil')
    sujeto = dict(contrato=CONTRATO, modo='OBSERVAR', solicitud=s, politica=d['politica'], revision=d['revision'])
    exige(huella(sujeto) == d['vinculo'] == c['vinculo'], 'vinculo_no_coincide')
    exige(s['predicado'] == 'una-reserva-aceptada.v1' and s['argsHash'] == huella({'reserva': s['claveNegocio']}) and
          s['fuenteEsperada'] == c['negocio']['id'] and d['actorPolitica'] == c['politica']['id'] and
          fecha(c['desde']) <= fecha(s['limite']) and fecha(d['instante']) <= fecha(c['al']), 'plan_fuera_de_perfil')
    agrupadas = {k: {} for k in TIPOS}
    for at in sobres:
        if not forma(at, 'cuerpo firma') or not isinstance(at['cuerpo'], dict):
            continue
        w = at['cuerpo']
        k = w.get('tipo')
        if (isinstance(k, str) and k in TIPOS and w.get('vinculo') == c['vinculo'] and
                fecha_val(w.get('captura')) and fecha(c['desde']) <= fecha(w['captura']) <= fecha(c['al']) and
                firma_val(w, at['firma'], c[k]['clave'])):
            agrupadas[k][huella(at)] = at
    ex, ev, motivo = dict(blanco, estado='DESCONOCIDA'), None, 'sin_testigo_unico_de_intento'
    if len(agrupadas['ejecucion']) == 1:
        ex, ev, motivo = ejecucion(p, d, c, next(iter(agrupadas['ejecucion'].values())), ex)
    pol, ep = dictamen('NO_MEDIDO', 'sin_testigo_unico_de_politica'), None
    if len(agrupadas['politica']) == 1:
        pol, ep = politica(p, c, next(iter(agrupadas['politica'].values())), ex, ev)
    efecto, hist, pruebas = negocio(s, c, agrupadas['negocio'].values())
    out['ejecucion'] = ex
    out['evidencias'] = sorted([e for e in [ev, ep, *pruebas] if e], key=lambda e: e['id'])
    out['evaluacion'].update(politica=pol, efecto=efecto)
    exige(schema.is_valid(out), 'salida_fuera_del_contrato')
    # INNOVACION: repetición local determinista, sin replay de la operación.
    return dict(formato='icca.observacion/1', expediente=out, huellaExpediente=huella(out),
                diagnostico=dict(intento=motivo, historial=hist))


def main():
    """Recibe el paquete por stdin y sólo abre la confianza indicada por el operador."""
    try:
        exige(len(sys.argv) == 2, 'uso_confianza_json_y_paquete_por_stdin')
        with Path(sys.argv[1]).open('rb') as f:
            c = leer(f)
        out = observar(leer(sys.stdin.buffer), c, validador())
        print(canon(out))
        return 0
    except (Entrada, OSError) as e:
        print(json.dumps({'estado': 'ERROR', 'motivo': str(e) if isinstance(e, Entrada) else 'archivo_no_legible'}),
              file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())

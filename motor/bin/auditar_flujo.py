#!/usr/bin/env python3
"""motor/bin/auditar_flujo.py: verifica exportaciones firmadas sin operar el sistema auditado."""
from __future__ import annotations

import argparse
import base64
from contextlib import closing
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from typing import Any, BinaryIO

import duckdb
from securesystemslib.dsse import Envelope
from securesystemslib.exceptions import FormatError, VerificationError
from securesystemslib.signer import SSlibKey

ROLES = ('pedidos', 'cobros', 'entregas')
CATALOGO = {
    'pedido.v1': ('pedidos',),
    'cobro-unico.v1': ('pedidos', 'cobros'),
    'neto.v1': ('pedidos', 'cobros'),
    'entrega.v1': ('pedidos', 'entregas'),
    'orden-temporal.v1': ROLES,
}
TIPOS = {f'application/vnd.icca.{r}-flujo.v1+json': r for r in ('mandato', *ROLES)}
LIMIT = 1 << 20
MAX_CASOS, MAX_FILAS, MAX_MUESTRAS = 32, 192, 12
MAX_MONTO = 10**12
ID = re.compile(r'[a-z0-9][a-z0-9_-]{0,39}')
HEX = re.compile(r'[0-9a-f]{64}')
UTC = re.compile(r'[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z')
CONEXION = {'enable_external_access': 'false', 'autoload_known_extensions': 'false',
            'autoinstall_known_extensions': 'false', 'lock_configuration': 'true',
            'memory_limit': '64MB', 'max_temp_directory_size': '0B', 'threads': '1'}


class Entrada(ValueError):
    """Una entrada no admitida; el mensaje es un motivo fijo, no datos de entrada."""


def _exige(ok: bool, motivo: str) -> None:
    if not ok:
        raise Entrada(motivo)


def _objeto(x: Any, campos: str) -> bool:
    return isinstance(x, dict) and set(x) == set(campos.split())


def _pat(x: Any, patron: re.Pattern[str]) -> bool:
    return isinstance(x, str) and bool(patron.fullmatch(x))


def _json(raw: bytes) -> Any:
    def pares(lista: list[tuple[str, Any]]) -> dict[str, Any]:
        d = dict(lista)
        _exige(len(d) == len(lista), 'clave_json_repetida')
        return d

    def no_numero(_: str) -> None:
        raise Entrada('numero_no_admitido')

    def entero(s: str) -> int:
        _exige(len(s) <= 15, 'numero_no_admitido')
        return int(s)

    try:
        return json.loads(raw.decode('utf-8'), object_pairs_hook=pares, parse_int=entero,
                          parse_float=no_numero, parse_constant=no_numero)
    except (UnicodeError, json.JSONDecodeError, RecursionError) as e:
        raise Entrada('json_invalido') from e


def _bytes(x: Any) -> bytes:
    return json.dumps(x, sort_keys=True, separators=(',', ':'), ensure_ascii=True, allow_nan=False).encode('ascii')


def _sha(b: bytes) -> str:
    return sha256(b).hexdigest()


def _leer(f: BinaryIO, limite: int) -> Any:
    raw = f.read(limite + 1)
    _exige(len(raw) <= limite, 'entrada_demasiado_grande')
    return _json(raw)


def _fecha(x: Any) -> datetime:
    _exige(_pat(x, UTC), 'fecha_no_admitida')
    try:
        return datetime.fromisoformat(x[:-1] + '+00:00').astimezone(timezone.utc)
    except ValueError as e:
        raise Entrada('fecha_no_admitida') from e


def _b64(x: Any, maximo: int) -> bytes:
    _exige(isinstance(x, str) and len(x) <= ((maximo + 2) // 3) * 4, 'sobre_invalido')
    try:
        valor = base64.b64decode(x, validate=True)
    except (ValueError, TypeError) as e:
        raise Entrada('sobre_invalido') from e
    _exige(0 < len(valor) <= maximo and base64.b64encode(valor).decode('ascii') == x, 'sobre_invalido')
    return valor


def _confianza(c: Any) -> datetime:
    _exige(_objeto(c, 'formato org ambiente auditoria al autoridad fuentes') and
           c['formato'] == 'icca.confianza-flujo/1' and all(_pat(c[k], ID) for k in ('org', 'ambiente', 'auditoria')) and
           _objeto(c['fuentes'], ' '.join(ROLES)), 'confianza_invalida')
    llaves = (c['autoridad'], *(c['fuentes'][r] for r in ROLES))
    for x in llaves:
        _exige(_objeto(x, 'id keyid publica') and _pat(x['id'], ID) and _pat(x['keyid'], HEX) and
               _pat(x['publica'], HEX) and x['publica'] != '0' * 64, 'clave_no_admitida')
    for campo in ('id', 'keyid', 'publica'):
        _exige(len({k[campo] for k in llaves}) == len(llaves), 'roles_no_separados')
    return _fecha(c['al'])


def _sobre(x: Any, rol: str, emisor: dict[str, str]) -> tuple[Any, str]:
    tipo = f'application/vnd.icca.{rol}-flujo.v1+json'
    _exige(_objeto(x, 'payload payloadType signatures') and x['payloadType'] == tipo and
           isinstance(x['signatures'], list) and len(x['signatures']) == 1, 'sobre_invalido')
    s = x['signatures'][0]
    _exige(_objeto(s, 'keyid sig') and s['keyid'] == emisor['keyid'] and len(_b64(s['sig'], 64)) == 64,
           'firma_invalida')
    raw = _b64(x['payload'], 96 * 1024)
    try:
        key = SSlibKey.from_dict(emisor['keyid'], {'keytype': 'ed25519', 'scheme': 'ed25519',
                                                  'keyval': {'public': emisor['publica']}})
        # La biblioteca decodifica los campos de firma en el diccionario que recibe.
        copia = {'payload': x['payload'], 'payloadType': tipo, 'signatures': [dict(s)]}
        Envelope.from_dict(copia).verify([key], 1)
    except (FormatError, VerificationError, ValueError) as e:
        raise Entrada('firma_invalida') from e
    return _json(raw), _sha(raw)


def _mandato(x: Any, c: dict[str, Any], al: datetime) -> tuple[dict[str, Any], str]:
    m, huella = _sobre(x, 'mandato', c['autoridad'])
    _exige(_objeto(m, 'formato org ambiente auditoria emisor desde corte emitida vence casos controles') and
           m['formato'] == 'icca.mandato-flujo/1' and m['emisor'] == c['autoridad']['id'] and
           all(m[k] == c[k] for k in ('org', 'ambiente', 'auditoria')), 'mandato_ajeno_o_invalido')
    a, b, e, v = (_fecha(m[k]) for k in ('desde', 'corte', 'emitida', 'vence'))
    _exige(a < b <= al and b - a <= timedelta(days=31) and e <= al < v and v - e <= timedelta(days=7),
           'vigencia_o_ventana_no_admitida')
    casos, controles = m['casos'], m['controles']
    _exige(isinstance(casos, list) and 1 <= len(casos) <= MAX_CASOS and all(_pat(i, ID) for i in casos) and
           len(set(casos)) == len(casos), 'casos_no_admitidos')
    _exige(isinstance(controles, list) and 1 <= len(controles) <= len(CATALOGO) and
           all(isinstance(k, str) and k in CATALOGO for k in controles) and len(set(controles)) == len(controles),
           'controles_no_admitidos')
    return m, huella


def _monto(x: Any) -> bool:
    return type(x) is int and 1 <= x <= MAX_MONTO


def _filas(rol: str, items: Any, m: dict[str, Any]) -> tuple[tuple[Any, ...], ...]:
    _exige(isinstance(items, list) and len(items) <= MAX_FILAS, 'filas_no_admitidas')
    casos, ids, out = set(m['casos']), set(), []
    campos = {'pedidos': 'id estado moneda monto al', 'cobros': 'id pedido tipo moneda monto al origen',
              'entregas': 'id pedido al'}[rol]
    for f in items:
        _exige(_objeto(f, campos) and _pat(f['id'], ID) and f['id'] not in ids, 'fila_o_id_invalido')
        ids.add(f['id'])
        pedido = f['id'] if rol == 'pedidos' else f['pedido']
        _exige(_pat(pedido, ID) and pedido in casos and _pat(f['al'], UTC) and
               m['desde'] <= f['al'] < m['corte'], 'fila_fuera_de_alcance')
        _fecha(f['al'])
        if rol != 'entregas':
            _exige(isinstance(f['moneda'], str) and bool(re.fullmatch(r'[A-Z]{3}', f['moneda'])) and
                   _monto(f['monto']), 'valor_no_admitido')
        if rol == 'pedidos':
            _exige(f['estado'] in ('VIGENTE', 'ANULADO'), 'estado_no_admitido')
            out.append((pedido, f['estado'], f['moneda'], f['monto'], f['al']))
        elif rol == 'cobros':
            t, origen = f['tipo'], f['origen']
            _exige((t == 'CARGO' and origen is None) or (t == 'DEVOLUCION' and _pat(origen, ID)),
                   'tipo_o_referencia_no_admitido')
            out.append((f['id'], pedido, t, f['moneda'], f['monto'], f['al'], origen))
        else:
            out.append((f['id'], pedido, f['al']))
    return tuple(sorted(out, key=lambda v: v[0]))


def _fuentes(items: Any, c: dict[str, Any], m: dict[str, Any], h: str) -> tuple[dict, dict]:
    _exige(isinstance(items, list) and len(items) <= MAX_MUESTRAS, 'muestras_no_admitidas')
    previstos = {r for k in m['controles'] for r in CATALOGO[k]}
    sets: dict[str, dict] = {r: {} for r in previstos}
    parciales: dict[str, dict] = {r: {} for r in previstos}
    issues: dict[str, set[str]] = {r: set() for r in previstos}
    for x in items:
        tipo = x.get('payloadType') if isinstance(x, dict) else None
        rol = TIPOS.get(tipo) if isinstance(tipo, str) else None
        if rol not in previstos:
            continue
        try:
            emisor = c['fuentes'][rol]
            f, ref = _sobre(x, rol, emisor)
            _exige(_objeto(f, 'formato rol emisor mandato desde corte captura casos cierre filas') and
                   f['formato'] == 'icca.fuente-flujo/1' and f['rol'] == rol and f['emisor'] == emisor['id'] and
                   f['mandato'] == h and f['desde'] == m['desde'] and f['corte'] == m['corte'] and
                   isinstance(f['casos'], list) and len(f['casos']) == len(m['casos']) and
                   all(_pat(i, ID) for i in f['casos']) and sorted(f['casos']) == sorted(m['casos']),
                   'muestra_fuera_de_mandato')
            _exige(max(_fecha(m['corte']), _fecha(m['emitida'])) <= _fecha(f['captura']) <= _fecha(c['al']),
                   'captura_fuera_de_ventana')
            _exige(f['cierre'] in ('COMPLETA', 'PARCIAL'), 'cierre_no_admitido')
            filas = _filas(rol, f['filas'], m)
            if f['cierre'] == 'PARCIAL':
                issues[rol].add('sin_cierre_acreditado')
                parciales[rol].setdefault(filas, set()).add(ref)
            else:
                sets[rol].setdefault(filas, set()).add(ref)
        except Entrada as ex:
            issues[rol].add(str(ex))
    datos, resumen = {}, {}
    for r in ROLES:
        if r not in previstos:
            resumen[r] = {'estado': 'FUERA_DE_ALCANCE', 'refs': []}
        elif len(sets[r]) == 1:
            filas, refs = next(iter(sets[r].items()))
            completos = set(filas)
            en_conflicto = {ref for parcial, pf in parciales[r].items()
                            if not set(parcial) <= completos for ref in pf}
            if en_conflicto:
                resumen[r] = {'estado': 'NO_MEDIDO', 'refs': sorted(refs | en_conflicto),
                              'motivo': 'cortes_en_conflicto', 'rechazos': sorted(issues[r])}
            else:
                datos[r] = filas
                resumen[r] = {'estado': 'ADMISIBLE', 'refs': sorted(refs), 'filas': len(filas)}
        else:
            refs = sorted({v for g in sets[r].values() for v in g})
            motivo = 'cortes_en_conflicto' if refs else 'sin_muestra_admisible'
            resumen[r] = {'estado': 'NO_MEDIDO', 'refs': refs, 'motivo': motivo, 'rechazos': sorted(issues[r])}
    return datos, resumen


SQL = '''
WITH devoluciones AS (
  SELECT origen, sum(monto) AS total FROM cobros WHERE tipo='DEVOLUCION' GROUP BY origen
), dinero AS (
  SELECT t.pedido, count(*) AS hechos, count(*) FILTER (WHERE t.tipo='CARGO') AS cargos,
    sum(CASE WHEN t.tipo='CARGO' THEN t.monto ELSE -t.monto END) AS neto,
    count(*) FILTER (WHERE t.moneda<>p.moneda) AS otras_monedas,
    count(*) FILTER (WHERE t.tipo='CARGO' AND t.monto<>p.monto) AS otros_montos,
    min(t.al) FILTER (WHERE t.tipo='CARGO' AND t.moneda=p.moneda AND t.monto=p.monto) AS primer_cargo,
    count(*) FILTER (WHERE t.tipo='DEVOLUCION' AND
      (o.id IS NULL OR o.tipo<>'CARGO' OR o.pedido<>t.pedido OR o.moneda<>t.moneda
       OR o.al>t.al OR d.total>o.monto)) AS devoluciones_invalidas
  FROM cobros t LEFT JOIN pedidos p ON p.id=t.pedido
  LEFT JOIN cobros o ON o.id=t.origen LEFT JOIN devoluciones d ON d.origen=t.origen
  GROUP BY t.pedido
), salidas AS (
  SELECT pedido,count(*) AS cantidad,min(al) AS primera FROM entregas GROUP BY pedido
)
SELECT a.id,p.estado,p.monto,p.al,coalesce(d.hechos,0),coalesce(d.cargos,0),coalesce(d.neto,0),
  coalesce(d.otras_monedas,0),coalesce(d.otros_montos,0),d.primer_cargo,
  coalesce(d.devoluciones_invalidas,0),coalesce(s.cantidad,0),s.primera
FROM casos a LEFT JOIN pedidos p ON a.id=p.id LEFT JOIN dinero d ON a.id=d.pedido
LEFT JOIN salidas s ON a.id=s.pedido ORDER BY a.id
'''


@dataclass(frozen=True)
class Hechos:
    """Datos derivados de tablas validadas para un único alias de pedido."""

    caso: str
    estado: str | None
    monto: int | None
    alta: str | None
    asientos: int
    cargos: int
    neto: int
    otras_monedas: int
    otros_montos: int
    cargo: str | None
    devoluciones_invalidas: int
    entregas: int
    entrega: str | None


def _cruzar(casos: list[str], datos: dict[str, tuple]) -> list[Hechos]:
    con = duckdb.connect(':memory:', config=CONEXION)
    with closing(con):
        con.execute('CREATE TABLE casos(id VARCHAR PRIMARY KEY)')
        con.execute('CREATE TABLE pedidos(id VARCHAR PRIMARY KEY,estado VARCHAR,moneda VARCHAR,monto BIGINT,al VARCHAR)')
        con.execute('CREATE TABLE cobros(id VARCHAR PRIMARY KEY,pedido VARCHAR,tipo VARCHAR,moneda VARCHAR,monto BIGINT,al VARCHAR,origen VARCHAR)')
        con.execute('CREATE TABLE entregas(id VARCHAR PRIMARY KEY,pedido VARCHAR,al VARCHAR)')
        con.executemany('INSERT INTO casos VALUES (?)', [(c,) for c in casos])
        for r, query in (('pedidos', 'INSERT INTO pedidos VALUES (?,?,?,?,?)'),
                         ('cobros', 'INSERT INTO cobros VALUES (?,?,?,?,?,?,?)'),
                         ('entregas', 'INSERT INTO entregas VALUES (?,?,?)')):
            if datos.get(r):
                con.executemany(query, datos[r])
        return [Hechos(*fila) for fila in con.execute(SQL).fetchall()]


def _veredicto(regla: str, p: Hechos) -> tuple[str, str]:
    def test(ok: bool, bien: str, mal: str) -> tuple[str, str]:
        return ('PASS', bien) if ok else ('FAIL', mal)

    if regla == 'pedido.v1':
        return test(p.estado is not None, 'pedido_registrado', 'pedido_ausente_en_registro_cerrado')
    if p.estado is None:
        hay = p.asientos if regla in ('neto.v1', 'cobro-unico.v1') else p.entregas
        return ('FAIL', 'hecho_sin_pedido') if hay else ('NO_MEDIDO', 'sin_pedido_de_referencia')
    vigente = p.estado == 'VIGENTE'
    if regla == 'cobro-unico.v1':
        ok = p.cargos == int(vigente) and p.otras_monedas == 0 and p.otros_montos == 0
        return test(ok, 'cargos_segun_regla', 'cantidad_monto_o_moneda_de_cargo')
    if regla == 'neto.v1':
        if p.devoluciones_invalidas:
            return 'FAIL', 'devolucion_sin_respaldo_en_ventana'
        return test(not p.otras_monedas and p.neto == (p.monto if vigente else 0), 'neto_conciliado', 'neto_o_moneda_incompatible')
    if regla == 'entrega.v1':
        return test(p.entregas == int(vigente), 'entregas_segun_regla', 'cantidad_de_entregas_incorrecta')
    if regla != 'orden-temporal.v1':
        raise Entrada('control_no_admitido')
    if not vigente and p.entregas:
        return 'FAIL', 'entrega_de_pedido_anulado'
    if not p.entrega:
        return 'NO_MEDIDO', 'sin_entrega_para_ordenar'
    if not p.cargo or (p.alta and p.cargo < p.alta) or p.entrega < p.cargo:
        return 'FAIL', 'orden_de_hechos_incorrecto'
    if p.entrega == p.cargo or p.alta == p.cargo:
        return 'NO_MEDIDO', 'resolucion_temporal_insuficiente'
    return 'PASS', 'orden_temporal_acreditado'


def auditar(paquete: Any, confianza: Any) -> dict[str, Any]:
    """Verifica un alcance y sus muestras; devuelve un recibo determinista o Entrada."""
    al = _confianza(confianza)
    _exige(_objeto(paquete, 'mandato muestras'), 'paquete_invalido')
    m, h = _mandato(paquete['mandato'], confianza, al)
    datos, fuentes = _fuentes(paquete['muestras'], confianza, m, h)
    hechos = _cruzar(m['casos'], datos)
    controles: list[dict[str, Any]] = []
    conteo = {'PASS': 0, 'FAIL': 0, 'NO_MEDIDO': 0}
    for regla in sorted(m['controles']):
        requeridas = CATALOGO[regla]
        faltan = [r for r in requeridas if r not in datos]
        refs = {r: fuentes[r]['refs'] for r in requeridas if r in datos}
        resultados = []
        for p in hechos:
            estado, motivo = ('NO_MEDIDO', 'fuente_sin_cierre_admisible') if faltan else _veredicto(regla, p)
            conteo[estado] += 1
            resultados.append({'caso': p.caso, 'estado': estado, 'motivo': motivo})
        controles.append({'regla': regla, 'fuentes_pendientes': faltan, 'refs': refs, 'resultados': resultados})
    pactados = len(m['casos']) * len(m['controles'])
    _exige(sum(conteo.values()) == pactados, 'cobertura_inconsistente')
    recibo = {'formato': 'icca.auditoria-flujo/1', 'auditoria': m['auditoria'], 'org': m['org'],
              'ambiente': m['ambiente'], 'alcance': {'tipo': 'CASOS_EXPRESOS', 'casos': len(m['casos']),
                  'desde': m['desde'], 'corte': m['corte'], 'al': confianza['al'], 'mandato': h,
                  'confianza': _sha(_bytes(confianza)), 'reglas_no_pactadas': sorted(set(CATALOGO) - set(m['controles']))},
              'fuentes': fuentes, 'controles': controles,
              'cobertura': {'pactados': pactados, 'medidos': conteo['PASS'] + conteo['FAIL'], **conteo}}
    return {**recibo, 'huella': _sha(_bytes(recibo))}


def main(argv: list[str] | None = None) -> int:
    """Lee confianza local y paquete por stdin; 0 PASS, 1 FAIL, 2 NO MEDIDO, 3 error."""
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('confianza', type=Path, help='archivo local fijado fuera del paquete')
    p.add_argument('--esperada', help='huella del recibo conservada aparte, para cotejar')
    args = p.parse_args(argv)
    try:
        with args.confianza.open('rb') as f:
            c = _leer(f, 8 * 1024)
        recibo = auditar(_leer(sys.stdin.buffer, LIMIT), c)
        _exige(args.esperada is None or (_pat(args.esperada, HEX) and args.esperada == recibo['huella']),
               'huella_no_coincide')
    except (Entrada, OSError, duckdb.Error) as e:
        motivo = str(e) if isinstance(e, Entrada) else 'fallo_local'
        print(json.dumps({'estado': 'ERROR', 'motivo': motivo}), file=sys.stderr)
        return 3
    print(_bytes(recibo).decode('ascii'))
    n = recibo['cobertura']
    return 1 if n['FAIL'] else 2 if n['NO_MEDIDO'] else 0


if __name__ == '__main__':
    sys.exit(main())

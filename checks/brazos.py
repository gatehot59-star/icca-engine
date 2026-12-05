"""Regla 3 · Los brazos de un A/B no pueden ser la misma funcion.

Un manifiesto *.brazos.json declara el modulo, los brazos (funcion y parametros) y las sondas
(entradas chicas y fijas). Da rojo si dos brazos son la misma funcion con los mismos parametros
(el mismo objeto, o el mismo codigo con los mismos globals) o si dan lo mismo en todas las sondas:
ahi la diferencia entre brazos no llega a la salida. Si un brazo no repite su salida con la misma
semilla, la comparacion no puede dar rojo y el resultado es NO MEDIDO.

Manifiesto:
    {"modulo": "tools/exp/experimento.py",
     "brazos": {"sin_gate": {"funcion": "correr", "kwargs": {"gate": "none"}},
                "scalar":   {"funcion": "correr", "kwargs": {"gate": "scalar"}}},
     "sondas": "sondas",
     "semilla": 0}
"sondas" es el nombre de una funcion del modulo que devuelve la lista, o la lista misma; cada
sonda es la lista de argumentos posicionales de una llamada. Un brazo puede traer su propio
"modulo". Antes de cada llamada se siembran random, numpy y torch si estan cargados.

Tambien sirve como libreria, para que el experimento no arranque con brazos iguales:
    from brazos import exigir_brazos_distintos
    exigir_brazos_distintos({"a": (correr, {"gate": "none"}), "b": (correr, {"gate": "scalar"})}, sondas)
"""
import functools
import hashlib
import importlib.util
import itertools
import json
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comun  # noqa: E402


class BrazosIguales(Exception):
    pass


class ManifiestoInvalido(Exception):
    pass


def _canon(x):
    if hasattr(x, "detach") and hasattr(x, "cpu") and hasattr(x, "numpy"):
        x = x.detach().cpu().numpy()
    if x is None or isinstance(x, (bool, int, float, complex, str, bytes)):
        return "%s:%r" % (type(x).__name__, x)
    if isinstance(x, (list, tuple)):
        return "%s[%s]" % (type(x).__name__, ",".join(_canon(v) for v in x))
    if isinstance(x, dict):
        return "dict{%s}" % ",".join(sorted("%s=%s" % (_canon(k), _canon(v)) for k, v in x.items()))
    if isinstance(x, (set, frozenset)):
        return "set{%s}" % ",".join(sorted(_canon(v) for v in x))
    if hasattr(x, "tobytes") and hasattr(x, "dtype") and hasattr(x, "shape"):
        return "nd(%s,%s,%s)" % (x.dtype, tuple(x.shape), hashlib.sha256(x.tobytes()).hexdigest())
    return "%s:%r" % (type(x).__name__, x)


def huella(x):
    return hashlib.sha256(_canon(x).encode("utf-8", "backslashreplace")).hexdigest()


def _huella_codigo(code):
    consts = [_huella_codigo(c) if hasattr(c, "co_code") else repr(c) for c in code.co_consts]
    return huella([code.co_code, consts, list(code.co_names), list(code.co_varnames), list(code.co_freevars)])


def _cierre(f):
    res = []
    for celda in getattr(f, "__closure__", None) or ():
        try:
            res.append(celda.cell_contents)
        except ValueError:
            res.append("<celda vacia>")
    return res


def desarmar(f, kwargs):
    """Funcion base, objeto ligado y huella de los argumentos que el brazo fija."""
    args, kws = (), {}
    while isinstance(f, functools.partial):
        args = tuple(f.args) + args
        kws = dict(list(f.keywords.items()) + list(kws.items()))
        f = f.func
    kws = dict(list(kws.items()) + list((kwargs or {}).items()))
    return getattr(f, "__func__", f), getattr(f, "__self__", None), huella([list(args), kws])


def misma_funcion(a, b):
    fa, ya, pa = desarmar(*a)
    fb, yb, pb = desarmar(*b)
    if ya is not yb or pa != pb:
        return False
    if fa is fb:
        return True
    ca, cb = getattr(fa, "__code__", None), getattr(fb, "__code__", None)
    if ca is None or cb is None or getattr(fa, "__globals__", None) is not getattr(fb, "__globals__", None):
        return False
    return (_huella_codigo(ca) == _huella_codigo(cb)
            and huella(_cierre(fa)) == huella(_cierre(fb))
            and huella([fa.__defaults__, fa.__kwdefaults__]) == huella([fb.__defaults__, fb.__kwdefaults__]))


def sembrar(semilla):
    random.seed(semilla)
    numpy = sys.modules.get("numpy")
    if numpy is not None:
        numpy.random.seed(semilla)
    torch = sys.modules.get("torch")
    if torch is not None:
        torch.manual_seed(semilla)


def salidas(brazo, sondas, semilla):
    f, kwargs = brazo
    res = []
    for s in sondas:
        sembrar(semilla)
        args = list(s) if isinstance(s, (list, tuple)) else [s]
        res.append(huella(f(*args, **(kwargs or {}))))
    return res


def comparar(brazos, sondas, semilla=0, nombre="brazos", inf=None):
    inf = inf if inf is not None else comun.Informe("brazos")
    if len(brazos) < 2:
        inf.fail(nombre, "un A/B necesita al menos dos brazos y hay %d" % len(brazos))
        return inf
    if not sondas:
        inf.no_medido(nombre, "no hay sondas: sin entradas no se puede ver si los brazos difieren")
        return inf
    obs, estable = {}, {}
    for n in sorted(brazos):
        try:
            primera = salidas(brazos[n], sondas, semilla)
            segunda = salidas(brazos[n], sondas, semilla)
        except Exception as e:
            inf.no_medido("%s:%s" % (nombre, n), "el brazo se cae con las sondas (%s)" % e.__class__.__name__)
            continue
        obs[n], estable[n] = primera, primera == segunda
    for x, y in itertools.combinations(sorted(brazos), 2):
        par = "%s: %s contra %s" % (nombre, x, y)
        if misma_funcion(brazos[x], brazos[y]):
            inf.fail(par, "son la misma función con los mismos parámetros")
        elif x not in obs or y not in obs:
            continue
        elif not (estable[x] and estable[y]):
            inf.no_medido(par, "un brazo no repite su salida con la misma semilla: la comparación no puede dar rojo")
        else:
            distintas = sum(1 for p, q in zip(obs[x], obs[y]) if p != q)
            if distintas:
                inf.ok(par, "difieren en %d de %d sondas" % (distintas, len(sondas)))
            else:
                inf.fail(par, "dan lo mismo en las %d sondas: la diferencia entre brazos no llega a la salida" % len(sondas))
    return inf


def exigir_brazos_distintos(brazos, sondas, semilla=0):
    inf = comparar(brazos, sondas, semilla)
    if inf.codigo() != comun.PASS:
        raise BrazosIguales("; ".join("%s: %s" % (s, d) for e, s, d in inf.filas if e != comun.PASS))
    return inf


def cargar_modulo(raiz, rel):
    ruta = os.path.join(raiz, rel)
    spec = importlib.util.spec_from_file_location("_brazos_" + comun.sha256_bytes(ruta.encode("utf-8"))[:16], ruta)
    if spec is None or spec.loader is None:
        raise ImportError(rel)
    modulo = importlib.util.module_from_spec(spec)
    carpeta = os.path.dirname(ruta)
    sys.path.insert(0, carpeta)
    try:
        spec.loader.exec_module(modulo)
    finally:
        sys.path.remove(carpeta)
    return modulo


def leer_manifiesto(raiz, rel):
    try:
        with open(os.path.join(raiz, rel), encoding="utf-8") as f:
            m = json.load(f)
    except (OSError, ValueError):
        raise ManifiestoInvalido("no se puede leer como JSON")
    if not isinstance(m, dict) or not isinstance(m.get("brazos"), dict):
        raise ManifiestoInvalido("falta el objeto 'brazos'")
    pedidos = []
    for n, b in sorted(m["brazos"].items()):
        if not isinstance(b, dict) or not isinstance(b.get("funcion"), str) or not isinstance(b.get("kwargs", {}), dict):
            raise ManifiestoInvalido("el brazo '%s' necesita 'funcion' y 'kwargs' como objeto" % n)
        modrel = b.get("modulo", m.get("modulo"))
        if not isinstance(modrel, str) or not os.path.isfile(os.path.join(raiz, comun.normalizar(modrel))):
            raise ManifiestoInvalido("el brazo '%s' apunta a un módulo que no existe" % n)
        pedidos.append((n, comun.normalizar(modrel), b["funcion"], b.get("kwargs", {})))
    return m, pedidos


def revisar_manifiesto(raiz, rel, inf):
    try:
        m, pedidos = leer_manifiesto(raiz, rel)
    except ManifiestoInvalido as e:
        inf.fail(rel, "manifiesto inválido: %s" % e)
        return
    modulos = {}
    try:
        for _, modrel, _, _ in pedidos:
            if modrel not in modulos:
                modulos[modrel] = cargar_modulo(raiz, modrel)
    except Exception as e:
        inf.no_medido(rel, "el módulo no se pudo importar (%s); si falta una dependencia, agregala a checks/requisitos-ci.txt"
                      % e.__class__.__name__)
        return
    try:
        brazos = dict((n, (getattr(modulos[modrel], f), kw)) for n, modrel, f, kw in pedidos)
        sondas = m.get("sondas", [])
        if isinstance(sondas, str):
            sondas = list(getattr(modulos[pedidos[0][1]], sondas)())
    except AttributeError:
        inf.fail(rel, "el manifiesto nombra una función que el módulo no tiene")
        return
    except Exception as e:
        inf.no_medido(rel, "las sondas no se pudieron armar (%s)" % e.__class__.__name__)
        return
    comparar(brazos, sondas, m.get("semilla", 0), rel, inf)


def revisar(raiz, rutas, config):
    cfg = config["brazos"]
    inf = comun.Informe("brazos")
    cambiados = set(rutas)
    for rel in comun.todos_los_archivos(raiz):
        if not comun.coincide(rel, [cfg["patron_manifiestos"]]):
            continue
        try:
            referidos = set(p[1] for p in leer_manifiesto(raiz, rel)[1])
        except ManifiestoInvalido:
            referidos = set()
        if rel in cambiados or referidos & cambiados:
            revisar_manifiesto(raiz, rel, inf)
    if not inf.filas:
        inf.ok("-", "sin manifiestos de A/B para revisar")
    return inf


if __name__ == "__main__":
    sys.exit(comun.principal(revisar, descripcion=__doc__))

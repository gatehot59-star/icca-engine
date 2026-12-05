"""Regla 5 · La evidencia que nombra un recibo tiene que estar en el mismo commit.

Lee la seccion "## Evidencia" de cada recibo nuevo o cambiado. La carpeta es la primera ruta entre
backticks que termina en "/"; los archivos son los nombres entre backticks antes del primer ": " de
cada item de la lista ("- `a.out` y `b.txt`: lo que muestran"). Un nombre sin "/" se busca dentro de
la carpeta; uno con "/", desde la raiz. Da rojo si falta alguno, o si la seccion existe y no nombra
carpeta ni archivos. Un recibo sin seccion de evidencia pasa: no todos los recibos la tienen. Solo
revisa recibos con fecha igual o posterior a "desde" en checks/config.json.

Nacio de un error real: el commit f6936b4 de mojo-absoluto subio un recibo que nombraba 12 archivos
de evidencia que no estaban; ningun check lo vio.

    python3 checks/evidencia.py --base origin/main
"""
import os
import re
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comun  # noqa: E402
import veredictos  # noqa: E402

SECCION = re.compile(r"^##[ \t]+Evidencia[ \t]*$", re.M)
OTRA = re.compile(r"^##[ \t]", re.M)
CARPETA = re.compile(r"`([^`\s]+/)`")
NOMBRE = re.compile(r"`([^`\s]+)`")


def nombrados(texto):
    """Devuelve (hay_seccion, carpeta, [nombres])."""
    m = SECCION.search(texto)
    if m is None:
        return False, None, []
    resto = texto[m.end():]
    fin = OTRA.search(resto)
    seccion = resto[:fin.start()] if fin else resto
    c = CARPETA.search(seccion)
    nombres = []
    for linea in seccion.splitlines():
        s = linea.strip()
        if s.startswith("- ") or s.startswith("* "):
            cabeza = s[2:].split(": ", 1)[0]
            nombres.extend(n for n in NOMBRE.findall(cabeza) if not n.endswith("/"))
    return True, (c.group(1) if c else None), nombres


def existe(raiz, rel):
    return os.path.isfile(os.path.join(raiz, rel))


def revisar(raiz, rutas, config):
    cfg = config.get("evidencia") or config["veredictos"]
    inf = comun.Informe("evidencia")
    for rel in rutas:
        clave = veredictos.clave_fecha(rel)
        if not comun.coincide(rel, cfg["recibos"]) or clave is None or clave < cfg["desde"]:
            continue
        ruta = os.path.join(raiz, rel)
        if not os.path.isfile(ruta):
            continue
        try:
            with open(ruta, encoding="utf-8") as f:
                hay, carpeta, nombres = nombrados(f.read())
        except UnicodeDecodeError:
            inf.fail(rel, "no es UTF-8")
            continue
        if not hay:
            inf.ok(rel, "sin sección de evidencia")
            continue
        if carpeta is None or not nombres:
            inf.fail(rel, "la sección Evidencia no nombra carpeta y archivos entre backticks")
            continue
        faltan = []
        for n in nombres:
            destino = comun.normalizar(n if "/" in n else carpeta + n)
            if not existe(raiz, destino):
                faltan.append(destino)
        if faltan:
            inf.fail(rel, "faltan %d de %d archivos de evidencia: %s" % (len(faltan), len(nombres), ", ".join(faltan)))
        else:
            inf.ok(rel, "están los %d archivos de evidencia que nombra" % len(nombres))
    if not inf.filas:
        inf.ok("-", "sin recibos nuevos para revisar")
    return inf


if __name__ == "__main__":
    sys.exit(comun.principal(revisar, descripcion=__doc__))

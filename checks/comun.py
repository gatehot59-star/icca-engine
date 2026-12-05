"""Utilidades comunes de los checks de capa 2: cada regla en prosa pasa a un chequeo que puede dar rojo.

Codigos de salida de todos los checks:
    0 PASS · 1 FAIL · 2 error de uso · 3 NO MEDIDO (el instrumento no pudo medir)
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys

try:
    sys.stdout.reconfigure(errors="backslashreplace")
except AttributeError:
    pass

PASS, FAIL, USO, NO_MEDIDO = 0, 1, 2, 3
NOMBRE = {PASS: "PASS", FAIL: "FAIL", USO: "ERROR DE USO", NO_MEDIDO: "NO MEDIDO"}


def sha256_bytes(datos):
    return hashlib.sha256(datos).hexdigest()


def sha256_archivo(ruta):
    h = hashlib.sha256()
    with open(ruta, "rb") as f:
        for bloque in iter(lambda: f.read(1 << 16), b""):
            h.update(bloque)
    return h.hexdigest()


def normalizar(ruta):
    return os.path.normpath(ruta).replace(os.sep, "/")


_PATRONES = {}


def _regex(patron):
    if patron not in _PATRONES:
        r, i = "", 0
        while i < len(patron):
            if patron.startswith("**/", i):
                r, i = r + "(?:.*/)?", i + 3
            elif patron.startswith("**", i):
                r, i = r + ".*", i + 2
            else:
                c = patron[i]
                r += "[^/]*" if c == "*" else "[^/]" if c == "?" else re.escape(c)
                i += 1
        _PATRONES[patron] = re.compile(r + r"\Z")
    return _PATRONES[patron]


def coincide(ruta, patrones):
    """Glob con / como separador: * no cruza carpetas y ** si."""
    return any(_regex(p).match(ruta) for p in patrones)


def todos_los_archivos(raiz):
    """Archivos versionados si git lista alguno bajo raiz; si no, todo el arbol menos .git.

    Una carpeta sin versionar dentro de otro repo hace que git conteste bien y sin archivos: esa
    lista vacia pasaria en vacio, asi que en ese caso tambien se recorre el arbol.
    """
    try:
        p = subprocess.run(["git", "-C", raiz, "ls-files", "-z"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        if p.returncode == 0:
            versionados = sorted(normalizar(x) for x in p.stdout.decode("utf-8").split("\0") if x)
            if versionados:
                return versionados
    except OSError:
        pass
    res = []
    for d, subdirs, archivos in os.walk(raiz):
        subdirs[:] = sorted(s for s in subdirs if s != ".git")
        res.extend(normalizar(os.path.relpath(os.path.join(d, a), raiz)) for a in sorted(archivos))
    return res


def cambiados(raiz, base):
    """Archivos agregados, modificados o renombrados entre base y HEAD."""
    p = subprocess.run(["git", "-C", raiz, "diff", "--name-only", "--diff-filter=AMR", "-z", base, "HEAD"],
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if p.returncode != 0:
        raise RuntimeError("git diff contra %s fallo (exit %d)" % (base, p.returncode))
    return sorted(x for x in p.stdout.decode("utf-8").split("\0") if x)


def cargar_config(raiz):
    with open(os.path.join(raiz, "checks", "config.json"), encoding="utf-8") as f:
        return json.load(f)


def peor(codigos):
    codigos = set(codigos)
    if FAIL in codigos:
        return FAIL
    return NO_MEDIDO if NO_MEDIDO in codigos else PASS


class Informe(object):
    def __init__(self, nombre):
        self.nombre = nombre
        self.filas = []

    def ok(self, sujeto, detalle):
        self.filas.append((PASS, sujeto, detalle))

    def fail(self, sujeto, detalle):
        self.filas.append((FAIL, sujeto, detalle))

    def no_medido(self, sujeto, detalle):
        self.filas.append((NO_MEDIDO, sujeto, detalle))

    def codigo(self):
        return peor(e for e, _, _ in self.filas)

    def imprimir(self, salida=None):
        salida = salida or sys.stdout
        for e, s, d in self.filas:
            salida.write("%s %s: %s: %s\n" % (NOMBRE[e], self.nombre, s, d))
        n = [sum(1 for e, _, _ in self.filas if e == k) for k in (PASS, FAIL, NO_MEDIDO)]
        salida.write("== %s %s: %d PASS, %d FAIL, %d NO MEDIDO\n"
                     % (NOMBRE[self.codigo()], self.nombre, n[0], n[1], n[2]))
        return self.codigo()


def parsear(argv=None, descripcion=None):
    p = argparse.ArgumentParser(description=descripcion, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--raiz", default=".", help="raiz del repositorio")
    g = p.add_mutually_exclusive_group()
    g.add_argument("--base", help="revisa lo agregado o modificado desde este ref de git hasta HEAD")
    g.add_argument("--todo", action="store_true", help="revisa todo el arbol (auditoria)")
    p.add_argument("rutas", nargs="*", help="rutas relativas a la raiz")
    a = p.parse_args(argv)
    raiz = os.path.abspath(a.raiz)
    config = cargar_config(raiz)
    if a.base:
        rutas = cambiados(raiz, a.base)
    elif a.todo:
        rutas = todos_los_archivos(raiz)
    else:
        rutas = sorted(set(normalizar(r) for r in a.rutas))
    return raiz, rutas, config


def principal(revisar, argv=None, descripcion=None):
    try:
        raiz, rutas, config = parsear(argv, descripcion)
    except (OSError, ValueError, RuntimeError) as e:
        sys.stdout.write("NO MEDIDO: %s\n" % e)
        return NO_MEDIDO
    return revisar(raiz, rutas, config).imprimir()

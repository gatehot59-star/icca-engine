"""Regla 1 · No commitear binarios derivados.

Da rojo si un archivo agregado o modificado tiene contenido binario (un byte nulo en los primeros
8000 bytes, la misma heuristica que usa git), una extension de artefacto derivado o mas bytes que el
tope, salvo que figure en checks/binarios-permitidos.txt con su sha256 exacto y un motivo. Si el
archivo cambia, el permiso deja de valer y hay que volver a declararlo.

    python3 checks/binarios.py --base origin/main
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comun  # noqa: E402


def leer_permitidos(raiz, rel):
    permitidos, errores = {}, []
    ruta = os.path.join(raiz, rel)
    if not os.path.isfile(ruta):
        return permitidos, errores
    with open(ruta, encoding="utf-8") as f:
        for n, linea in enumerate(f, 1):
            texto = linea.strip()
            if not texto or texto.startswith("#"):
                continue
            cuerpo, _, motivo = texto.partition("#")
            partes = cuerpo.split()
            if len(partes) != 2 or len(partes[0]) != 64 or not motivo.strip():
                errores.append("línea %d: el formato es 'sha256  ruta  # motivo'" % n)
                continue
            permitidos[comun.normalizar(partes[1])] = partes[0].lower()
    return permitidos, errores


def es_binario(ruta):
    with open(ruta, "rb") as f:
        return b"\0" in f.read(8000)


def revisar(raiz, rutas, config):
    cfg = config["binarios"]
    inf = comun.Informe("binarios")
    permitidos, errores = leer_permitidos(raiz, cfg["permitidos"])
    for e in errores:
        inf.fail(cfg["permitidos"], e)
    derivadas = set(x.lower() for x in cfg["extensiones_derivadas"])
    revisados = 0
    for rel in rutas:
        ruta = os.path.join(raiz, rel)
        if not os.path.isfile(ruta):
            continue
        revisados += 1
        motivos = []
        ext = os.path.splitext(rel)[1].lower()
        if ext in derivadas:
            motivos.append("extensión de artefacto derivado (%s)" % ext)
        if es_binario(ruta):
            motivos.append("contenido binario")
        tam = os.path.getsize(ruta)
        if tam > cfg["tope_bytes"]:
            motivos.append("%d bytes, el tope es %d" % (tam, cfg["tope_bytes"]))
        if not motivos:
            continue
        sha = comun.sha256_archivo(ruta)
        if permitidos.get(rel) == sha:
            inf.ok(rel, "declarado en %s (%s)" % (cfg["permitidos"], "; ".join(motivos)))
        else:
            inf.fail(rel, "%s. Arreglo: no lo commitees (subilo a HF o Kaggle y dejá el enlace y su sha256 en un .txt) "
                          "o, si tiene que estar, declaralo en %s con la línea '%s  %s  # motivo'"
                     % ("; ".join(motivos), cfg["permitidos"], sha, rel))
    if not inf.filas:
        inf.ok("-", "%d archivos revisados, ninguno binario, derivado ni pesado" % revisados)
    return inf


if __name__ == "__main__":
    sys.exit(comun.principal(revisar, descripcion=__doc__))

"""Regla 2 · Ningun script se commitea sin ejecutarlo.

Cada script agregado o modificado tiene que estar cubierto, con su sha256 actual, por un recibo de
ejecucion (*.recibo.json). El recibo lo escribe el subcomando correr: ejecuta el comando, guarda la
salida cruda y anota los hashes. Si el script cambia despues de correrlo, el hash ya no coincide y
da rojo. Si el recibo dice "ci": true, el check vuelve a ejecutar el comando y compara el exit code;
con "determinista": true compara tambien el sha256 de la salida.

Lo que no prueba: que una corrida sin "ci" haya ocurrido. Prueba que el recibo corresponde a esta
version exacta del script y que la salida que cita existe y no cambio.

    python3 checks/ejecutado.py --base origin/main
    python3 checks/ejecutado.py correr --salida ruta.out [--recibo ruta.recibo.json] [--cubre GLOB]...
        [--maquina TEXTO] [--ci] [--determinista] [--raiz .] -- comando y argumentos
"""
import argparse
import datetime
import json
import os
import platform
import shlex
import subprocess
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comun  # noqa: E402

CAMPOS = (("version", int), ("comando", str), ("exit", int), ("maquina", str), ("fecha", str),
          ("salida", str), ("salida_sha256", str), ("cubre", dict))
ANIDADO = "CHECKS_REEJECUTANDO"


def validar_forma(r):
    if not isinstance(r, dict):
        return "no es un objeto JSON"
    for campo, tipo in CAMPOS:
        if campo not in r:
            return "falta el campo '%s'" % campo
        if not isinstance(r[campo], tipo) or (tipo is int and isinstance(r[campo], bool)):
            return "el campo '%s' no es %s" % (campo, tipo.__name__)
    if r["version"] != 1:
        return "versión %r desconocida" % r["version"]
    if not r["comando"].strip() or not r["maquina"].strip() or not r["cubre"]:
        return "comando, máquina o cubre vacíos"
    try:
        datetime.datetime.strptime(r["fecha"][:19], "%Y-%m-%dT%H:%M:%S")
    except ValueError:
        return "la fecha no es ISO 8601"
    return None


def cargar_recibos(raiz, patron):
    recibos, malos = [], []
    for rel in comun.todos_los_archivos(raiz):
        if not comun.coincide(rel, [patron]):
            continue
        try:
            with open(os.path.join(raiz, rel), encoding="utf-8") as f:
                r = json.load(f)
        except ValueError:
            malos.append((rel, "no es JSON válido"))
            continue
        error = validar_forma(r)
        if error:
            malos.append((rel, error))
        else:
            recibos.append((rel, r))
    return recibos, malos


def reejecutar(raiz, r, timeout):
    entorno = dict(os.environ)
    entorno[ANIDADO] = "1"
    try:
        p = subprocess.run(shlex.split(r["comando"]), cwd=raiz, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, timeout=timeout, env=entorno)
    except subprocess.TimeoutExpired:
        return "al reejecutarlo no terminó en %d s" % timeout
    except OSError as e:
        return "al reejecutarlo no arrancó (%s)" % e.__class__.__name__
    if p.returncode != r["exit"]:
        return "al reejecutarlo dio exit %d y el recibo dice %d" % (p.returncode, r["exit"])
    if r.get("determinista") and comun.sha256_bytes(p.stdout) != r["salida_sha256"]:
        return "al reejecutarlo la salida cambió (sha256 %s, el recibo dice %s)" % (
            comun.sha256_bytes(p.stdout)[:12], r["salida_sha256"][:12])
    return None


def problemas(raiz, rel, r, cfg, cache):
    if rel not in cache:
        errores = []
        salida = os.path.join(raiz, comun.normalizar(r["salida"]))
        if not os.path.isfile(salida):
            errores.append("falta la salida %s" % r["salida"])
        elif comun.sha256_archivo(salida) != r["salida_sha256"]:
            errores.append("la salida %s no es la que anotó el recibo" % r["salida"])
        elif r.get("ci") and not os.environ.get(ANIDADO):
            e = reejecutar(raiz, r, cfg.get("timeout_ci_s", 120))
            if e:
                errores.append(e)
        cache[rel] = errores
    return cache[rel]


def revisar(raiz, rutas, config):
    cfg = config["ejecutado"]
    inf = comun.Informe("ejecutado")
    recibos, malos = cargar_recibos(raiz, cfg["patron_recibos"])
    cambiados = set(rutas)
    cache = {}
    for rel, error in malos:
        if rel in cambiados:
            inf.fail(rel, "recibo inválido: %s" % error)
    for rel, r in recibos:
        if rel in cambiados or comun.normalizar(r["salida"]) in cambiados:
            for e in problemas(raiz, rel, r, cfg, cache):
                inf.fail(rel, e)
    extensiones = set(x.lower() for x in cfg["extensiones_script"])
    for rel in rutas:
        if os.path.splitext(rel)[1].lower() not in extensiones or not os.path.isfile(os.path.join(raiz, rel)):
            continue
        if comun.coincide(rel, cfg.get("excluir", [])):
            inf.ok(rel, "excluido en checks/config.json")
            continue
        actual = comun.sha256_archivo(os.path.join(raiz, rel))
        candidatos = [(rr, r) for rr, r in recibos if rel in r["cubre"]]
        vigentes = [(rr, r) for rr, r in candidatos if r["cubre"][rel] == actual]
        if not candidatos:
            inf.fail(rel, "no tiene recibo de ejecución. Arreglo: python3 checks/ejecutado.py correr --salida %s.out -- python3 %s"
                     % (os.path.splitext(rel)[0], rel))
            continue
        if not vigentes:
            inf.fail(rel, "cambió después de su última corrida (%s anota otro sha256): volvé a correrlo con checks/ejecutado.py correr"
                     % candidatos[0][0])
            continue
        sanos = [(rr, r) for rr, r in vigentes if not problemas(raiz, rr, r, cfg, cache)]
        if not sanos:
            rr, r = vigentes[0]
            inf.fail(rel, "su recibo %s no se sostiene: %s" % (rr, "; ".join(problemas(raiz, rr, r, cfg, cache))))
            continue
        rr, r = sanos[0]
        reejecutado = r.get("ci") and not os.environ.get(ANIDADO)
        inf.ok(rel, "corrido según %s (exit %d, %s)%s" % (rr, r["exit"], r["maquina"], "; reejecutado ahora" if reejecutado else ""))
    if not inf.filas:
        inf.ok("-", "sin scripts ni recibos para revisar")
    return inf


def correr(argv):
    if "--" not in argv:
        sys.stderr.write("uso: ejecutado.py correr --salida RUTA [opciones] -- comando y argumentos\n")
        return comun.USO
    corte = argv.index("--")
    comando = argv[corte + 1:]
    p = argparse.ArgumentParser(prog="ejecutado.py correr")
    p.add_argument("--raiz", default=".")
    p.add_argument("--salida", required=True)
    p.add_argument("--recibo")
    p.add_argument("--cubre", action="append", default=[])
    p.add_argument("--maquina")
    p.add_argument("--ci", action="store_true")
    p.add_argument("--determinista", action="store_true")
    a = p.parse_args(argv[:corte])
    if not comando:
        p.error("falta el comando después de --")
    raiz = os.path.abspath(a.raiz)
    cfg = comun.cargar_config(raiz)["ejecutado"]
    extensiones = set(x.lower() for x in cfg["extensiones_script"])
    archivos = comun.todos_los_archivos(raiz)
    cubre = set(comun.normalizar(x) for x in comando
                if os.path.splitext(x)[1].lower() in extensiones and os.path.isfile(os.path.join(raiz, x)))
    for patron in a.cubre:
        cubre.update(x for x in archivos if comun.coincide(x, [patron]))
    if not cubre:
        p.error("no hay script que cubrir: nombralo en el comando o con --cubre")
    hashes = dict((x, comun.sha256_archivo(os.path.join(raiz, x))) for x in sorted(cubre))
    proc = subprocess.run(comando, cwd=raiz, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    salida = comun.normalizar(a.salida)
    recibo = comun.normalizar(a.recibo or os.path.splitext(salida)[0] + ".recibo.json")
    for destino in (salida, recibo):
        carpeta = os.path.dirname(os.path.join(raiz, destino))
        if not os.path.isdir(carpeta):
            os.makedirs(carpeta)
    with open(os.path.join(raiz, salida), "wb") as f:
        f.write(proc.stdout)
    r = {
        "version": 1,
        "comando": " ".join(shlex.quote(x) for x in comando),
        "exit": proc.returncode,
        "maquina": a.maquina or "%s, Python %s" % (platform.platform(), platform.python_version()),
        "fecha": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "salida": salida,
        "salida_sha256": comun.sha256_bytes(proc.stdout),
        "cubre": hashes,
    }
    if a.ci:
        r["ci"] = True
    if a.determinista:
        r["determinista"] = True
    with open(os.path.join(raiz, recibo), "w", encoding="utf-8") as f:
        json.dump(r, f, ensure_ascii=False, indent=2, sort_keys=True)
        f.write("\n")
    sys.stdout.write("recibo %s: exit %d, %d archivos cubiertos, salida %s\n" % (recibo, proc.returncode, len(hashes), salida))
    return comun.PASS


if __name__ == "__main__":
    if sys.argv[1:2] == ["correr"]:
        sys.exit(correr(sys.argv[2:]))
    sys.exit(comun.principal(revisar, descripcion=__doc__))

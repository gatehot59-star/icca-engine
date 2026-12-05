"""Autoprueba de las reglas del flujo: cada check da PASS en lo bueno y rojo en lo malo.

Arma repositorios de juguete en carpetas temporales y nunca toca el repo real. Al final sabotea
cada check y exige que algun caso se de vuelta: si no, la autoprueba no podia dar rojo. La salida
es determinista y ASCII, porque CI la compara por sha256 con checks/recibos/autoprueba.out.

    python3 checks/autoprueba.py
"""
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, AQUI)
for _variable in ("CHECKS_REEJECUTANDO", "GITHUB_EVENT_PATH", "CHECKS_VISIBILIDAD"):
    os.environ.pop(_variable, None)
import binarios  # noqa: E402
import brazos  # noqa: E402
import comun  # noqa: E402
import ejecutado  # noqa: E402
import evidencia  # noqa: E402
import minutos  # noqa: E402
import veredictos  # noqa: E402

CONFIG = {
    "binarios": {"tope_bytes": 200, "extensiones_derivadas": [".npy", ".pt", ".so"],
                 "permitidos": "checks/binarios-permitidos.txt"},
    "ejecutado": {"extensiones_script": [".py", ".sh"], "excluir": ["vendor/**"],
                  "patron_recibos": "**/*.recibo.json", "timeout_ci_s": 60},
    "brazos": {"patron_manifiestos": "**/*.brazos.json"},
    "veredictos": {"recibos": ["respuestas/*.md"], "desde": "2026-12-04-02"},
    "evidencia": {"recibos": ["respuestas/*.md"], "desde": "2026-12-04-02"},
    "minutos": {"permitidos": "checks/minutos-permitidos.txt"},
}
REGISTRO = []
RESULTADOS = []


class Repo(object):
    def __init__(self):
        self.raiz = tempfile.mkdtemp(prefix="checks-")
        self.escribir("checks/config.json", json.dumps(CONFIG))

    def escribir(self, rel, contenido):
        ruta = os.path.join(self.raiz, rel)
        if not os.path.isdir(os.path.dirname(ruta)):
            os.makedirs(os.path.dirname(ruta))
        if isinstance(contenido, bytes):
            with open(ruta, "wb") as f:
                f.write(contenido)
        else:
            with open(ruta, "w", encoding="utf-8") as f:
                f.write(contenido)
        return rel

    def sha(self, rel):
        return comun.sha256_archivo(os.path.join(self.raiz, rel))

    def leer_json(self, rel):
        with open(os.path.join(self.raiz, rel), encoding="utf-8") as f:
            return json.load(f)


def correr_caso(funcion):
    repo = Repo()
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            obtenido = funcion(repo)
    except Exception as e:
        obtenido = "EXCEPCION " + e.__class__.__name__
    finally:
        shutil.rmtree(repo.raiz, ignore_errors=True)
    return comun.NOMBRE.get(obtenido, obtenido) if isinstance(obtenido, int) else obtenido


def caso(nombre, esperado, funcion):
    REGISTRO.append((nombre, esperado, funcion))
    obtenido = correr_caso(funcion)
    bien = obtenido == esperado
    RESULTADOS.append(bien)
    sys.stdout.write("%s %s (esperado %s, obtenido %s)\n" % ("ok " if bien else "MAL", nombre, esperado, obtenido))


def control(prefijo, modulo, atributo, reemplazo):
    """Sabotea un check: si ningun caso cambia de resultado, la autoprueba no podia dar rojo."""
    casos = [(e, f) for n, e, f in REGISTRO if n.startswith(prefijo)]
    original = getattr(modulo, atributo)
    setattr(modulo, atributo, reemplazo)
    try:
        vueltas = sum(1 for esperado, f in casos if correr_caso(f) != esperado)
    finally:
        setattr(modulo, atributo, original)
    bien = vueltas > 0
    RESULTADOS.append(bien)
    sys.stdout.write("%s control: con %s.%s saboteado se dan vuelta %d de %d casos\n"
                     % ("ok " if bien else "MAL", modulo.__name__, atributo, vueltas, len(casos)))


# ---------- regla 1: binarios ----------

def bin_(repo, rutas):
    return binarios.revisar(repo.raiz, rutas, CONFIG).codigo()


def permitido(repo, alterar=False, motivo="# evidencia sellada"):
    rel = repo.escribir("foto.png", b"\x89PNG\x00\x01")
    sha = repo.sha(rel)
    if alterar:
        repo.escribir(rel, b"\x89PNG\x00\x02")
    repo.escribir("checks/binarios-permitidos.txt", "%s  %s  %s\n" % (sha, rel, motivo))
    return bin_(repo, [rel])


# ---------- regla 2: ejecutado ----------

def eje(repo, rutas):
    return ejecutado.revisar(repo.raiz, rutas, CONFIG).codigo()


def con_recibo(repo, ci=False, determinista=False, tocar=None, rutas=("tools/hola.py",)):
    repo.escribir("tools/hola.py", "print('hola')\n")
    opciones = ["--raiz", repo.raiz, "--salida", "tools/hola.out", "--maquina", "autoprueba"]
    opciones += ["--ci"] if ci else []
    opciones += ["--determinista"] if determinista else []
    if ejecutado.correr(opciones + ["--", sys.executable, "tools/hola.py"]) != comun.PASS:
        return "correr fallo"
    if tocar:
        tocar(repo)
    return eje(repo, list(rutas))


def reescribir_recibo(repo, **cambios):
    recibo = repo.leer_json("tools/hola.recibo.json")
    recibo.update(cambios)
    repo.escribir("tools/hola.recibo.json", json.dumps(recibo))


def fabricar(repo):
    repo.escribir("tools/hola.out", "inventado\n")
    reescribir_recibo(repo, salida_sha256=repo.sha("tools/hola.out"))


# ---------- regla 3: brazos ----------

EXPERIMENTO = '''import os
import random


def correr(x, gate="none"):
    return x * (2 if gate == "scalar" else 1)


def clon(x, gate="none"):
    return x * (2 if gate == "scalar" else 1)


def doble(x, gate="none"):
    return x * 2


def suma(x, gate="none"):
    return x + x


def ignora(x, gate="none"):
    return x


def ruido(x, gate="none"):
    return x + int.from_bytes(os.urandom(8), "little")


def azar(x, gate="none"):
    return x + random.random()


def sondas():
    return [[1], [2], [3]]
'''


def b(funcion, **kwargs):
    return {"funcion": funcion, "kwargs": kwargs}


def ab(repo, brazos_m, sondas="sondas"):
    repo.escribir("exp/exp.py", EXPERIMENTO)
    repo.escribir("exp/ab.brazos.json", json.dumps({"modulo": "exp/exp.py", "brazos": brazos_m, "sondas": sondas, "semilla": 0}))
    return brazos.revisar(repo.raiz, ["exp/ab.brazos.json"], CONFIG).codigo()


def roto(repo):
    repo.escribir("exp/roto.py", "import modulo_que_no_existe_en_ningun_lado\n")
    repo.escribir("exp/ab.brazos.json", json.dumps({"modulo": "exp/roto.py", "brazos": {"a": b("f"), "b": b("g")}, "sondas": [[1]]}))
    return brazos.revisar(repo.raiz, ["exp/ab.brazos.json"], CONFIG).codigo()


def dos_modulos(repo):
    repo.escribir("exp/uno.py", "K = 1\n\n\ndef f(x):\n    return x * K\n")
    repo.escribir("exp/dos.py", "K = 2\n\n\ndef f(x):\n    return x * K\n")
    m = {"brazos": {"uno": {"modulo": "exp/uno.py", "funcion": "f"}, "dos": {"modulo": "exp/dos.py", "funcion": "f"}},
         "sondas": [[1], [2]]}
    repo.escribir("exp/ab.brazos.json", json.dumps(m))
    return brazos.revisar(repo.raiz, ["exp/ab.brazos.json"], CONFIG).codigo()


def libreria(repo, falso):
    def correr(x, gate="none"):
        return x * (2 if gate == "scalar" else 1)
    otro = {"gate": "none"} if falso else {"gate": "scalar"}
    try:
        brazos.exigir_brazos_distintos({"a": (correr, {"gate": "none"}), "b": (correr, otro)}, [[1], [2]])
    except brazos.BrazosIguales:
        return comun.FAIL
    return comun.PASS


# ---------- regla 4: veredictos ----------

CABECERA = "| Afirmación | Instrumento | ¿Podía dar rojo? | Veredicto |\n|---|---|---|---|\n"
TABLA = ("# Recibo\n\n" + CABECERA
         + "| compila | gcc 14, exit 0 | sí, y dio verde | PASS |\n"
         + "| el caso borde pasa | ctest, 1 de 3 en rojo | sí | FAIL |\n"
         + "| la app arranca | ninguno: no corrió | no | NO MEDIDO |\n")


def ver(repo, texto, nombre="respuestas/2026-12-05-01-prueba.md"):
    return veredictos.revisar(repo.raiz, [repo.escribir(nombre, texto)], CONFIG).codigo()


# ---------- regla 5: evidencia ----------

SECCION_EVIDENCIA = ("# recibo\n\n## Evidencia\n\nEn `respuestas/2026-12-05-01-evidencia/`:\n\n"
                     "- `a.out` y `b.txt`: las corridas, comparadas con `comun.py`.\n"
                     "- `c.json`: el estado.\n\n## Enlaces\n\n- `d.out`: no es evidencia.\n")


def evi(repo, texto=SECCION_EVIDENCIA, archivos=("a.out", "b.txt", "c.json"), nombre="respuestas/2026-12-05-01-prueba.md"):
    for a in archivos:
        repo.escribir("respuestas/2026-12-05-01-evidencia/" + a, "dato\n")
    return evidencia.revisar(repo.raiz, [repo.escribir(nombre, texto)], CONFIG).codigo()


# ---------- regla 6: minutos ----------

EN_GITHUB = "jobs:\n  j:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo hola\n"
EN_PROPIO = "jobs:\n  j:\n    runs-on: [self-hosted, linux]\n    steps:\n      - run: echo hola\n"
COMPUERTA = ("name: flujo\non:\n  workflow_dispatch:\n  pull_request:\n  push:\n    branches: [main]\n"
             "jobs:\n  reglas-del-flujo:\n    runs-on: ${{ vars.FLUJO_RUNNER || 'ubuntu-latest' }}\n"
             "    steps:\n      - run: python3 checks/todos.py\n")
MUESTRA_YAML = """# comentario
name: "CI: pruebas"   # dos puntos entre comillas
"on":
  push:
    branches: [ main, 'releases/**' ]
    paths-ignore:
    - 'respuestas/**'
  pull_request:
  schedule:
    - cron: '0 3 * * 1'
jobs:
  probar:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, windows-latest]
    steps:
      - uses: actions/checkout@v4
      - name: Correr
        run: |
          echo "a: b" # no es comentario
          echo fin
      - run: echo it's   # comentario
        if: github.event_name == 'push' &&
          github.ref == 'refs/heads/main'
"""
ESPERADO_YAML = {
    "name": "CI: pruebas",
    "on": {"push": {"branches": ["main", "releases/**"], "paths-ignore": ["respuestas/**"]},
           "pull_request": None, "schedule": [{"cron": "0 3 * * 1"}]},
    "jobs": {"probar": {"runs-on": "${{ matrix.os }}",
                        "strategy": {"matrix": {"os": ["ubuntu-latest", "windows-latest"]}},
                        "steps": [{"uses": "actions/checkout@v4"},
                                  {"name": "Correr", "run": 'echo "a: b" # no es comentario\necho fin\n'},
                                  {"run": "echo it's", "if": "github.event_name == 'push' && github.ref == 'refs/heads/main'"}]}},
}


def minu(repo, archivos, permisos=None, evento=None, dicho=None):
    for nombre, texto in sorted(archivos.items()):
        repo.escribir(".github/workflows/" + nombre, texto)
    if permisos is not None:
        repo.escribir("checks/minutos-permitidos.txt", permisos(repo))
    try:
        if evento is not None:
            os.environ["GITHUB_EVENT_PATH"] = os.path.join(repo.raiz, repo.escribir("evento.json", json.dumps({"repository": evento})))
        if dicho is not None:
            os.environ["CHECKS_VISIBILIDAD"] = dicho
        return minutos.revisar(repo.raiz, [], CONFIG).codigo()
    finally:
        os.environ.pop("GITHUB_EVENT_PATH", None)
        os.environ.pop("CHECKS_VISIBILIDAD", None)


def permiso_de(rel, sha=None, motivo="  # la compuerta"):
    return lambda q: "%s  %s%s\n" % (sha or q.sha(rel), rel, motivo)


def lector(repo):
    try:
        return comun.PASS if minutos.leer_yaml(MUESTRA_YAML) == ESPERADO_YAML else comun.FAIL
    except minutos.NoSoportado:
        return comun.NO_MEDIDO


def lector_rechaza(repo, texto):
    try:
        minutos.leer_yaml(texto)
    except minutos.NoSoportado:
        return comun.NO_MEDIDO
    return comun.PASS


# ---------- todas juntas, por git diff ----------

def git(raiz, *args):
    subprocess.run(["git", "-C", raiz, "-c", "user.name=autoprueba", "-c", "user.email=autoprueba@ejemplo.invalid",
                    "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main"] + list(args),
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def con_git(repo, cambio):
    git(repo.raiz, "init", "-q")
    repo.escribir("README.md", "uno\n")
    git(repo.raiz, "add", "-A")
    git(repo.raiz, "commit", "-q", "-m", "uno")
    base = subprocess.check_output(["git", "-C", repo.raiz, "rev-parse", "HEAD"]).decode("ascii").strip()
    cambio(repo)
    git(repo.raiz, "add", "-A")
    git(repo.raiz, "commit", "-q", "-m", "dos")
    p = subprocess.run([sys.executable, os.path.join(AQUI, "todos.py"), "--raiz", repo.raiz, "--base", base],
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    return p.returncode


def workflow_viejo(repo):
    """La migracion: el workflow ya estaba en el repo y el commit solo agrega un archivo."""
    git(repo.raiz, "init", "-q")
    repo.escribir(".github/workflows/ci.yml", "on: push\n" + EN_GITHUB)
    git(repo.raiz, "add", "-A")
    git(repo.raiz, "commit", "-q", "-m", "uno")
    base = subprocess.check_output(["git", "-C", repo.raiz, "rev-parse", "HEAD"]).decode("ascii").strip()
    repo.escribir("notas.txt", "dos\n")
    git(repo.raiz, "add", "-A")
    git(repo.raiz, "commit", "-q", "-m", "dos")
    p = subprocess.run([sys.executable, os.path.join(AQUI, "todos.py"), "--raiz", repo.raiz, "--base", base],
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    return p.returncode


def todo_sin_versionar(repo):
    """--todo sobre una carpeta sin versionar dentro de un repo: git no lista nada y no puede pasar en vacio."""
    git(repo.raiz, "init", "-q")
    repo.escribir("README.md", "uno\n")
    git(repo.raiz, "add", "README.md")
    git(repo.raiz, "commit", "-q", "-m", "uno")
    repo.escribir("sub/checks/config.json", json.dumps(CONFIG))
    repo.escribir("sub/pesos.npy", b"ab\x00cd")
    p = subprocess.run([sys.executable, os.path.join(AQUI, "todos.py"), "--raiz", os.path.join(repo.raiz, "sub"), "--todo"],
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    return p.returncode


def main():
    caso("binarios: texto chico pasa", "PASS", lambda r: bin_(r, [r.escribir("a.txt", "hola\n")]))
    caso("binarios: byte nulo da rojo", "FAIL", lambda r: bin_(r, [r.escribir("a.dat", b"ab\x00cd")]))
    caso("binarios: extension derivada da rojo aunque sea texto", "FAIL", lambda r: bin_(r, [r.escribir("pesos.npy", "123\n")]))
    caso("binarios: archivo pesado da rojo", "FAIL", lambda r: bin_(r, [r.escribir("log.txt", "x" * 201)]))
    caso("binarios: binario declarado con su sha256 pasa", "PASS", lambda r: permitido(r))
    caso("binarios: binario declarado que cambio da rojo", "FAIL", lambda r: permitido(r, alterar=True))
    caso("binarios: declaracion sin motivo da rojo", "FAIL", lambda r: permitido(r, motivo=""))

    caso("ejecutado: script con recibo vigente pasa", "PASS", lambda r: con_recibo(r))
    caso("ejecutado: script sin recibo da rojo", "FAIL", lambda r: eje(r, [r.escribir("tools/x.py", "print(1)\n")]))
    caso("ejecutado: script cambiado despues de correrlo da rojo", "FAIL",
         lambda r: con_recibo(r, tocar=lambda q: q.escribir("tools/hola.py", "print('chau')\n")))
    caso("ejecutado: salida alterada da rojo", "FAIL",
         lambda r: con_recibo(r, tocar=lambda q: q.escribir("tools/hola.out", "otra\n")))
    caso("ejecutado: recibo ci reejecutado y determinista pasa", "PASS", lambda r: con_recibo(r, ci=True, determinista=True))
    caso("ejecutado: recibo fabricado se cae al reejecutar", "FAIL",
         lambda r: con_recibo(r, ci=True, determinista=True, tocar=fabricar))
    caso("ejecutado: exit anotado que no se repite da rojo", "FAIL",
         lambda r: con_recibo(r, ci=True, tocar=lambda q: reescribir_recibo(q, exit=3)))
    caso("ejecutado: recibo roto en el cambio da rojo", "FAIL",
         lambda r: con_recibo(r, tocar=lambda q: q.escribir("tools/hola.recibo.json", "{roto"), rutas=("tools/hola.recibo.json",)))
    caso("ejecutado: ruta excluida por config pasa", "PASS", lambda r: eje(r, [r.escribir("vendor/lib.py", "x = 1\n")]))

    caso("brazos: misma funcion y mismos parametros da rojo", "FAIL", lambda r: ab(r, {"a": b("correr"), "b": b("correr")}))
    caso("brazos: copia del mismo codigo da rojo", "FAIL", lambda r: ab(r, {"a": b("clon"), "b": b("correr")}))
    caso("brazos: el mismo brazo con azar sin semilla da rojo igual", "FAIL", lambda r: ab(r, {"a": b("ruido"), "b": b("ruido")}))
    caso("brazos: codigo distinto que da lo mismo da rojo", "FAIL", lambda r: ab(r, {"a": b("doble"), "b": b("suma")}))
    caso("brazos: un parametro que cambia la salida pasa", "PASS",
         lambda r: ab(r, {"a": b("correr", gate="none"), "b": b("correr", gate="scalar")}))
    caso("brazos: un parametro que no llega a la salida da rojo", "FAIL",
         lambda r: ab(r, {"a": b("ignora", gate="none"), "b": b("ignora", gate="scalar")}))
    caso("brazos: azar sembrado se compara y da rojo si nada cambia", "FAIL",
         lambda r: ab(r, {"a": b("azar", gate="none"), "b": b("azar", gate="scalar")}))
    caso("brazos: un brazo que no repite su salida es NO MEDIDO", "NO MEDIDO", lambda r: ab(r, {"a": b("correr"), "b": b("ruido")}))
    caso("brazos: un solo brazo da rojo", "FAIL", lambda r: ab(r, {"a": b("correr")}))
    caso("brazos: sin sondas es NO MEDIDO", "NO MEDIDO", lambda r: ab(r, {"a": b("correr"), "b": b("doble")}, sondas=[]))
    caso("brazos: modulo que no importa es NO MEDIDO", "NO MEDIDO", roto)
    caso("brazos: mismo codigo con otros globals se decide por la salida", "PASS", dos_modulos)
    caso("brazos: la libreria frena un A/B falso antes de correr", "FAIL", lambda r: libreria(r, falso=True))
    caso("brazos: la libreria deja pasar un A/B real", "PASS", lambda r: libreria(r, falso=False))

    caso("veredictos: tabla completa pasa", "PASS", lambda r: ver(r, TABLA))
    caso("veredictos: tabla sin columna Instrumento da rojo", "FAIL",
         lambda r: ver(r, "| Afirmación | ¿Podía dar rojo? | Veredicto |\n|---|---|---|\n| compila | sí | PASS |\n"))
    caso("veredictos: PASS sin instrumento da rojo", "FAIL", lambda r: ver(r, CABECERA + "| compila | - | sí | PASS |\n"))
    caso("veredictos: PASS con un instrumento que no podia dar rojo da rojo", "FAIL",
         lambda r: ver(r, CABECERA + "| el APK arranca | 173 tests unitarios | no, no hay hilo principal | PASS |\n"))
    caso("veredictos: NO MEDIDO con un instrumento que podia dar rojo da rojo", "FAIL",
         lambda r: ver(r, CABECERA + "| compila | gcc | sí | NO MEDIDO |\n"))
    caso("veredictos: palabra fuera del esquema da rojo", "FAIL", lambda r: ver(r, CABECERA + "| compila | gcc | sí | OK |\n"))
    caso("veredictos: veredicto suelto en la prosa da rojo", "FAIL", lambda r: ver(r, "El build dio PASS ayer.\n"))
    caso("veredictos: nombrar el esquema entre comillas o en codigo pasa", "PASS",
         lambda r: ver(r, "Separar «PASS», \"FAIL\" y `NO MEDIDO`.\n\n```\n45/45 PASS\n```\n"))
    caso("veredictos: linea de cuatro partes en un bloque de codigo pasa", "PASS",
         lambda r: ver(r, "```\n\"compila\" → gcc, exit 0 → SÍ, y dio verde → PASS\n```\n"))
    caso("veredictos: linea de veredicto con tres partes da rojo", "FAIL", lambda r: ver(r, "compila → gcc → PASS\n"))
    caso("veredictos: decir que quedo en verde fuera de la tabla da rojo", "FAIL", lambda r: ver(r, "El CI quedó en verde.\n"))
    caso("veredictos: una ruta con flechas sin veredicto pasa", "PASS",
         lambda r: ver(r, "Settings → Billing and plans → Spending limits → Actions\n"))
    caso("veredictos: un recibo anterior a la fecha de corte no se revisa", "PASS",
         lambda r: ver(r, "dio PASS\n", "respuestas/2026-12-04-01-viejo.md"))
    caso("veredictos: un .md que no es recibo no se revisa", "PASS", lambda r: ver(r, "dio PASS\n", "docs/notas.md"))

    caso("evidencia: recibo con su carpeta completa pasa", "PASS",
         lambda r: evi(r, texto=SECCION_EVIDENCIA.replace(", comparadas con `comun.py`", "")))
    caso("evidencia: falta un archivo nombrado da rojo", "FAIL", lambda r: evi(r, archivos=("a.out", "b.txt")))
    caso("evidencia: carpeta nombrada que no existe da rojo", "FAIL", lambda r: evi(r, archivos=()))
    caso("evidencia: seccion que no nombra carpeta da rojo", "FAIL",
         lambda r: evi(r, texto="## Evidencia\n\nLas corridas quedaron guardadas.\n"))
    caso("evidencia: un nombre en la descripcion no cuenta como evidencia", "PASS", lambda r: evi(r))
    caso("evidencia: recibo sin seccion de evidencia pasa", "PASS", lambda r: evi(r, texto="# recibo\n\nSin carpeta.\n", archivos=()))
    caso("evidencia: un recibo anterior a la fecha de corte no se revisa", "PASS",
         lambda r: evi(r, archivos=(), nombre="respuestas/2026-12-04-01-viejo.md"))

    G, P = EN_GITHUB, EN_PROPIO
    caso("minutos: sin workflows pasa", "PASS", lambda r: minu(r, {}))
    caso("minutos: on push sin filtro da rojo", "FAIL", lambda r: minu(r, {"ci.yml": "on: push\n" + G}))
    caso("minutos: push y pull_request en una lista da rojo", "FAIL", lambda r: minu(r, {"ci.yml": "on: [push, pull_request]\n" + G}))
    caso("minutos: push solo a main da rojo", "FAIL", lambda r: minu(r, {"ci.yml": "on:\n  push:\n    branches:\n    - main\n" + G}))
    caso("minutos: PR a main sin filtro de rutas da rojo", "FAIL", lambda r: minu(r, {"ci.yml": "on:\n  pull_request:\n    branches: [main]\n" + G}))
    caso("minutos: paths-ignore con la carpeta de recibos pasa", "PASS", lambda r: minu(r, {"ci.yml": (
        "on:\n  push:\n    paths-ignore: ['respuestas/**']\n  pull_request:\n    paths-ignore:\n      - 'respuestas/**'\n" + G)}))
    caso("minutos: paths-ignore que solo saca los .md da rojo por la evidencia", "FAIL",
         lambda r: minu(r, {"ci.yml": "on:\n  push:\n    paths-ignore: ['**.md']\n" + G}))
    caso("minutos: paths que no tocan recibos pasa", "PASS", lambda r: minu(r, {"ci.yml": "on:\n  push:\n    paths: ['src/**', '!src/viejo/**']\n" + G}))
    caso("minutos: paths que tocan la evidencia da rojo", "FAIL", lambda r: minu(r, {"ci.yml": "on:\n  push:\n    paths: ['**/*.json']\n" + G}))
    caso("minutos: push solo con tags pasa", "PASS", lambda r: minu(r, {"ci.yml": "on:\n  push:\n    tags: ['v*']\n" + G}))
    caso("minutos: a mano pasa", "PASS", lambda r: minu(r, {"ci.yml": "on: workflow_dispatch\n" + G}))
    caso("minutos: PR con tipos que un recibo no dispara pasa", "PASS", lambda r: minu(r, {"ci.yml": "on:\n  pull_request:\n    types: [labeled]\n" + G}))
    caso("minutos: PR que corre al cerrarse da rojo", "FAIL", lambda r: minu(r, {"ci.yml": "on:\n  pull_request:\n    types: [closed]\n" + G}))
    caso("minutos: un patron negado despues saca la rama", "PASS",
         lambda r: minu(r, {"ci.yml": "on:\n  push:\n    branches: ['main', 'trabajo/**', '!main', '!trabajo/**']\n" + G}))
    caso("minutos: un patron positivo despues la vuelve a meter", "FAIL",
         lambda r: minu(r, {"ci.yml": "on:\n  push:\n    branches: ['main', '!main', 'm?ain']\n" + G}))
    caso("minutos: push a las ramas titan de BRAIN da rojo", "FAIL", lambda r: minu(r, {"ci.yml": "on:\n  push:\n    branches: ['titan/**']\n" + G}))
    caso("minutos: branches-ignore de main corre igual en la rama de trabajo", "FAIL",
         lambda r: minu(r, {"ci.yml": "on:\n  push:\n    branches-ignore: [main]\n" + G}))
    caso("minutos: runner propio pasa", "PASS", lambda r: minu(r, {"ci.yml": "on: push\n" + P}))
    caso("minutos: etiqueta propia sin self-hosted es NO MEDIDO", "NO MEDIDO", lambda r: minu(r, {"ci.yml": "on: push\njobs:\n  j:\n    runs-on: tachi\n"}))
    caso("minutos: matriz con un sistema de GitHub da rojo", "FAIL", lambda r: minu(r, {"ci.yml": (
        "on: push\njobs:\n  j:\n    runs-on: ${{ matrix.os }}\n    strategy:\n      matrix:\n        os: [self-hosted, windows-latest]\n")}))
    caso("minutos: un workflow reutilizable local se sigue hasta su runner", "FAIL", lambda r: minu(r, {
        "a.yml": "on: push\njobs:\n  j:\n    uses: ./.github/workflows/reuso.yml\n", "reuso.yml": "on: workflow_call\n" + G}))
    caso("minutos: workflow_run tras uno que dispara un recibo da rojo", "FAIL", lambda r: minu(r, {
        "a.yml": "name: A\non: push\n" + P, "b.yml": "on:\n  workflow_run:\n    workflows: [A]\n    types: [completed]\n" + G}))
    caso("minutos: workflow_run tras uno que un recibo no dispara pasa", "PASS", lambda r: minu(r, {
        "a.yml": "name: A\non: workflow_dispatch\n" + P, "b.yml": "on:\n  workflow_run:\n    workflows: [A]\n" + G}))
    caso("minutos: cron en un runner de GitHub da rojo", "FAIL", lambda r: minu(r, {"noche.yml": "on:\n  schedule:\n    - cron: '0 3 * * *'\n" + G}))
    caso("minutos: la compuerta con su permiso pasa", "PASS", lambda r: minu(r, {"flujo.yml": COMPUERTA}, permiso_de(".github/workflows/flujo.yml")))
    caso("minutos: la compuerta sin permiso da rojo", "FAIL", lambda r: minu(r, {"flujo.yml": COMPUERTA}))
    caso("minutos: un permiso de otra version da rojo", "FAIL",
         lambda r: minu(r, {"flujo.yml": COMPUERTA}, permiso_de(".github/workflows/flujo.yml", sha=comun.sha256_bytes(b"otra version"))))
    caso("minutos: un permiso sin motivo da rojo", "FAIL", lambda r: minu(r, {"flujo.yml": COMPUERTA}, permiso_de(".github/workflows/flujo.yml", motivo="")))
    caso("minutos: repo publico segun el evento de GitHub pasa", "PASS", lambda r: minu(r, {"ci.yml": "on: push\n" + G}, evento={"private": False}))
    caso("minutos: repo privado segun el evento de GitHub da rojo", "FAIL", lambda r: minu(r, {"ci.yml": "on: push\n" + G}, evento={"private": True}))
    caso("minutos: la rama principal sale del evento de GitHub", "PASS", lambda r: minu(r, {"ci.yml": "on:\n  push:\n    branches: [main]\n" + G},
                                                                                   evento={"private": True, "default_branch": "master"}))
    caso("minutos: publico dicho sin evento es NO MEDIDO", "NO MEDIDO", lambda r: minu(r, {"ci.yml": "on: push\n" + G}, dicho="publico"))
    caso("minutos: el evento de GitHub manda sobre lo dicho", "FAIL", lambda r: minu(r, {"ci.yml": "on: push\n" + G}, evento={"private": True}, dicho="publico"))
    caso("minutos: YAML con anclas es NO MEDIDO", "NO MEDIDO", lambda r: minu(r, {"ci.yml": "on: push\njobs:\n  j: &base\n    runs-on: ubuntu-latest\n"}))
    caso("minutos: el lector entiende flujo, comillas, comentarios, bloques y continuaciones", "PASS", lector)
    caso("minutos: el lector no acepta dos puntos sueltos en un texto", "NO MEDIDO", lambda r: lector_rechaza(r, 'run: echo "a: b"\n'))
    caso("minutos: el lector no acepta tabuladores en la sangria", "NO MEDIDO", lambda r: lector_rechaza(r, "a:\n\tb: c\n"))

    caso("todos: un commit que agrega un binario da rojo", "FAIL", lambda r: con_git(r, lambda q: q.escribir("datos.bin", b"\x00\x01")))
    caso("todos: un commit limpio pasa", "PASS", lambda r: con_git(r, lambda q: q.escribir("README.md", "dos\n")))
    caso("todos: --todo en una carpeta sin versionar no pasa en vacio", "FAIL", todo_sin_versionar)
    caso("todos: un recibo que nombra evidencia que no subio da rojo", "FAIL",
         lambda r: con_git(r, lambda q: q.escribir("respuestas/2026-12-05-01-prueba.md", SECCION_EVIDENCIA)))
    caso("todos: un workflow que corre con cada recibo da rojo aunque el commit no lo toque", "FAIL", workflow_viejo)

    control("binarios", binarios, "es_binario", lambda ruta: False)
    control("ejecutado", ejecutado, "problemas", lambda *a: [])
    control("brazos", brazos, "misma_funcion", lambda a, b: False)
    control("brazos", brazos, "salidas", lambda brazo, sondas, semilla: [str(id(brazo))] * len(sondas))
    control("veredictos", veredictos, "sueltos", lambda n, linea: [])
    control("veredictos", veredictos, "validar", lambda *a: None)
    control("evidencia", evidencia, "existe", lambda raiz, rel: True)
    control("evidencia", evidencia, "nombrados", lambda texto: (False, None, []))
    control("minutos", minutos, "dispara_push", lambda *a: False)
    control("minutos", minutos, "dispara_pr", lambda *a: False)
    control("minutos", minutos, "dispara_cadena", lambda *a: False)
    control("minutos", minutos, "clasificar_job", lambda *a: ("propio", "saboteado"))
    control("minutos", minutos, "_evaluar", lambda patrones, nombre: False)
    control("minutos", minutos, "visibilidad", lambda: ("publico", "saboteado", "main"))
    control("minutos", minutos, "leer_yaml", lambda texto: {})

    bien = sum(1 for x in RESULTADOS if x)
    sys.stdout.write("autoprueba: %d comprobaciones, %d bien, %d mal\n" % (len(RESULTADOS), bien, len(RESULTADOS) - bien))
    return 0 if bien == len(RESULTADOS) else 1


if __name__ == "__main__":
    sys.exit(main())

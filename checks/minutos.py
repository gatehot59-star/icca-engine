"""Regla 6 · Lo que un recibo dispara en los runners de GitHub está declarado.

En un repo privado, cada job que corre en un runner de GitHub descuenta minutos del cupo del plan, y
GitHub redondea cada job al minuto. El caso que esta regla frena: un workflow que corre con cada push
o cada PR sin filtro de rutas, y entonces cada recibo, que no trae código, lo dispara.

No mira sólo lo que cambió: el gasto lo produce el estado del repo. Por eso, en la migración de un
proyecto anterior, da rojo por los workflows viejos hasta que se decida cada uno.

Simula un recibo y su evidencia llegando a main por los caminos del flujo (push directo a main, push
a una rama de trabajo y PR a main, más los workflow_run encadenados) y mira también el reloj
(schedule). Da rojo si alguno de esos caminos dispara un workflow con un job en un runner de GitHub
que no figura en checks/minutos-permitidos.txt con su sha256 exacto y un motivo. Pasa si corre en
runners propios (self-hosted) o si el evento de GitHub dice que el repo es público. Fuera de Actions no
sabe la visibilidad: la toma de CHECKS_VISIBILIDAD sin comprobarla, o trata el repo como privado. Si no
puede leer el YAML o no sabe en qué runner corre un job, queda NO MEDIDO.

    python3 checks/minutos.py --todo
"""
import json
import os
import re
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import binarios  # noqa: E402
import comun  # noqa: E402

CARPETA = ".github/workflows/"
# Ramas de trabajo donde puede viajar un recibo antes de main: una cualquiera, y titan/, el prefijo de las
# ramas de BRAIN en los repos de Abraham (medido el 4-dic en mojo-absoluto, casa-faro y drosophila).
RAMAS_DE_TRABAJO = ("trabajo/recibo", "titan/recibo")
EVIDENCIA_MUESTRA = ("salida.txt", "datos.json", "corrida.out")
TIPOS_PR_POR_DEFECTO = ("opened", "synchronize", "reopened")
TIPOS_PR_DEL_RECIBO = frozenset(("opened", "synchronize", "reopened", "closed"))
HOSPEDADO = re.compile(r"(ubuntu|windows|macos)-", re.I)
MATRIZ = re.compile(r"\$\{\{\s*matrix\.([A-Za-z0-9_-]+)\s*\}\}\Z")


class NoSoportado(Exception):
    """El YAML o el workflow usa algo que este lector no entiende: el chequeo queda NO MEDIDO."""


class Bloque(str):
    """Texto de un escalar de bloque (| o >): el chequeo no lo usa."""


# ---------- lector de YAML: el subconjunto que usan los workflows ----------

def _sangria(linea):
    n = len(linea) - len(linea.lstrip(" "))
    if linea[n:n + 1] == "\t":
        raise NoSoportado("tabulador en la sangría")
    return n


def _cerrar_comillas(texto, i):
    """Índice siguiente a la comilla que cierra la que abre en i, o -1."""
    q, j, n = texto[i], i + 1, len(texto)
    while j < n:
        c = texto[j]
        if q == "'" and c == "'":
            if j + 1 < n and texto[j + 1] == "'":
                j += 2
                continue
            return j + 1
        if q == '"':
            if c == "\\":
                j += 2
                continue
            if c == '"':
                return j + 1
        j += 1
    return -1


def _inicio_de_valor(texto, k, i):
    """Si lo que está en i empieza un valor: al principio, después de ': ' o de un guion de lista."""
    if k < 0:
        return True
    if texto[k] == ":" and k + 1 < i:
        return True
    return texto[k] == "-" and k + 1 < i and not texto[:k].replace("-", " ").strip()


def _abre_comillas(texto, i, en_flujo):
    """Una comilla abre un texto entre comillas sólo donde empieza un valor; dentro de [] o {},
    también después de [, { o una coma."""
    k = i - 1
    while k >= 0 and texto[k] in " \t":
        k -= 1
    if en_flujo and k >= 0 and texto[k] in "[{,":
        return True
    return _inicio_de_valor(texto, k, i)


def _sin_comentario(texto, flujo=0):
    i, n = 0, len(texto)
    while i < n:
        c = texto[i]
        if c == "#" and (i == 0 or texto[i - 1] in " \t"):
            return texto[:i].rstrip()
        if c in "'\"" and _abre_comillas(texto, i, flujo > 0):
            j = _cerrar_comillas(texto, i)
            if j < 0:
                return texto.rstrip()
            i = j
            continue
        if c in "[{" and (flujo > 0 or _abre_comillas(texto, i, False)):
            flujo += 1
        elif c in "]}" and flujo > 0:
            flujo -= 1
        i += 1
    return texto.rstrip()


def _es_guion(texto):
    return texto == "-" or texto.startswith("- ")


def _es_marca(m):
    return m[0] == 0 and m[1] in ("---", "...")


_ESCAPES = {"0": "\0", "a": "\a", "b": "\b", "t": "\t", "\t": "\t", "n": "\n", "v": "\v", "f": "\f",
            "r": "\r", "e": "\x1b", " ": " ", '"': '"', "/": "/", "\\": "\\", "N": "\x85",
            "_": "\xa0", "L": "\u2028", "P": "\u2029"}


def _desentrecomillar(t):
    q, cuerpo = t[0], t[1:-1]
    if q == "'":
        return cuerpo.replace("''", "'")
    res, i = [], 0
    while i < len(cuerpo):
        c = cuerpo[i]
        if c != "\\":
            res.append(c)
            i += 1
            continue
        e = cuerpo[i + 1:i + 2]
        if e and e in _ESCAPES:
            res.append(_ESCAPES[e])
            i += 2
            continue
        largo = {"x": 2, "u": 4, "U": 8}.get(e)
        hexa = cuerpo[i + 2:i + 2 + largo] if largo else ""
        if not largo or len(hexa) != largo or not re.match(r"[0-9a-fA-F]+\Z", hexa):
            raise NoSoportado("escape raro entre comillas dobles")
        res.append(chr(int(hexa, 16)))
        i += 2 + largo
    return "".join(res)


def _plano(texto):
    return None if texto in ("", "~", "null", "Null", "NULL") else texto


def _partir_clave(texto):
    """(clave, resto) si la línea es 'clave: valor' o 'clave:'; si no, None."""
    if texto[:1] in ("'", '"'):
        j = _cerrar_comillas(texto, 0)
        if j < 0:
            return None
        despues = texto[j:].lstrip(" ")
        if despues == ":" or despues.startswith(": "):
            return _desentrecomillar(texto[:j]), despues[1:].strip()
        return None
    if texto[:1] in "[{":
        return None
    for j, c in enumerate(texto):
        if c == ":" and (j + 1 == len(texto) or texto[j + 1] in " \t"):
            clave = texto[:j].rstrip()
            if not clave:
                return None
            if clave == "?" or clave.startswith("? "):
                raise NoSoportado("claves complejas (?)")
            return clave, texto[j + 1:].strip()
    return None


def _abiertos(s):
    """Cuántos [ o { quedan abiertos fuera de comillas."""
    n, i = 0, 0
    while i < len(s):
        c = s[i]
        if c in "'\"" and _abre_comillas(s, i, n > 0):
            j = _cerrar_comillas(s, i)
            if j < 0:
                return n + 1
            i = j
            continue
        if c in "[{":
            n += 1
        elif c in "]}":
            n -= 1
        i += 1
    return n


def _saltar(s, i):
    while i < len(s) and s[i] in " \t":
        i += 1
    return i


def _flujo_escalar(s, i):
    if i < len(s) and s[i] in "'\"":
        j = _cerrar_comillas(s, i)
        if j < 0:
            raise NoSoportado("comillas sin cerrar dentro de [] o {}")
        return _desentrecomillar(s[i:j]), j
    if i < len(s) and s[i] in "&*!|>":
        raise NoSoportado("anclas, alias o etiquetas de YAML")
    j = i
    while j < len(s):
        c = s[j]
        if c in ",[]{}" or (c == ":" and (j + 1 == len(s) or s[j + 1] in " \t,[]{}")):
            break
        j += 1
    return _plano(s[i:j].strip()), j


def _flujo_valor(s, i):
    i = _saltar(s, i)
    if i >= len(s):
        raise NoSoportado("[] o {} cortado")
    if s[i] in "[{":
        lista = s[i] == "["
        cierre = "]" if lista else "}"
        res, i = ([] if lista else {}), i + 1
        while True:
            i = _saltar(s, i)
            if i < len(s) and s[i] == cierre:
                return res, i + 1
            if lista:
                valor, i = _flujo_valor(s, i)
                res.append(valor)
            else:
                clave, i = _flujo_escalar(s, i)
                i = _saltar(s, i)
                valor = None
                if i < len(s) and s[i] == ":":
                    valor, i = _flujo_valor(s, i + 1)
                res[clave] = valor
            i = _saltar(s, i)
            if i < len(s) and s[i] == ",":
                i += 1
            elif i < len(s) and s[i] == cierre:
                return res, i + 1
            else:
                raise NoSoportado("%s mal formado" % ("lista entre []" if lista else "mapa entre {}"))
    return _flujo_escalar(s, i)


def _plegar(lineas):
    """Aproximación del plegado de >: une las líneas comunes con un espacio."""
    res, previa = "", None
    for linea in lineas:
        if previa is None:
            res = linea
        elif linea == "":
            res += "\n"
        elif previa == "":
            res += linea
        elif linea[:1] in " \t" or previa[:1] in " \t":
            res += "\n" + linea
        else:
            res += " " + linea
        previa = linea
    return res


class _Lector(object):
    def __init__(self, texto):
        if texto.startswith("\ufeff"):
            texto = texto[1:]
        self.lineas = texto.replace("\r\n", "\n").replace("\r", "\n").split("\n")
        self.i = 0
        self.virtual = None

    def mirar(self):
        """(sangría, texto sin comentario) de la próxima línea con contenido, sin consumirla."""
        if self.virtual is not None:
            return self.virtual
        while self.i < len(self.lineas):
            cruda = self.lineas[self.i]
            limpia = cruda.strip()
            if not limpia or limpia.startswith("#"):
                self.i += 1
                continue
            sangria = _sangria(cruda)
            return sangria, _sin_comentario(cruda[sangria:])
        return None

    def consumir(self):
        if self.virtual is not None:
            self.virtual = None
        else:
            self.i += 1

    def nodo(self, padre, en_mapa):
        """El valor que empieza en las líneas siguientes a un 'clave:' o un '-' sin nada más."""
        m = self.mirar()
        if m is None or _es_marca(m):
            return None
        if m[0] > padre:
            return self.bloque(m[0])
        if en_mapa and m[0] == padre and _es_guion(m[1]):
            return self.secuencia(padre)
        return None

    def bloque(self, sangria):
        m = self.mirar()
        if _es_guion(m[1]):
            return self.secuencia(sangria)
        if _partir_clave(m[1]) is not None:
            return self.mapa(sangria)
        self.consumir()
        return self.valor(m[1], sangria - 1)

    def secuencia(self, sangria):
        res = []
        while True:
            m = self.mirar()
            if m is None or _es_marca(m) or m[0] < sangria:
                return res
            if m[0] == sangria and not _es_guion(m[1]):
                return res
            if m[0] > sangria or not _es_guion(m[1]):
                raise NoSoportado("sangría inesperada en una lista: '%s'" % m[1][:40])
            resto = m[1][1:].lstrip(" ")
            columna = m[0] + len(m[1]) - len(resto)
            self.consumir()
            if not resto:
                res.append(self.nodo(sangria, en_mapa=False))
            elif _es_guion(resto) or _partir_clave(resto) is not None:
                self.virtual = (columna, resto)
                res.append(self.bloque(columna))
            else:
                res.append(self.valor(resto, sangria))

    def mapa(self, sangria):
        res = {}
        while True:
            m = self.mirar()
            if m is None or _es_marca(m) or m[0] < sangria or (m[0] == sangria and _es_guion(m[1])):
                return res
            if m[0] > sangria:
                raise NoSoportado("sangría inesperada: '%s'" % m[1][:40])
            par = _partir_clave(m[1])
            if par is None:
                raise NoSoportado("se esperaba 'clave: valor' en '%s'" % m[1][:40])
            clave, resto = par
            if clave == "<<":
                raise NoSoportado("claves de fusión (<<)")
            self.consumir()
            res[clave] = self.valor(resto, sangria) if resto else self.nodo(sangria, en_mapa=True)

    def valor(self, texto, dueno):
        """Un valor que empieza en la misma línea que su clave o su guion."""
        c = texto[0]
        if c in "&*!":
            raise NoSoportado("anclas, alias o etiquetas de YAML")
        if c in "|>":
            return self.escalar_de_bloque(texto, dueno)
        if c in "[{":
            while _abiertos(texto) > 0:
                if self.i >= len(self.lineas):
                    raise NoSoportado("[] o {} sin cerrar")
                limpia = self.lineas[self.i].strip()
                self.i += 1
                if limpia and not limpia.startswith("#"):
                    texto += " " + _sin_comentario(limpia, flujo=1)
            valor, j = _flujo_valor(texto, 0)
            if texto[j:].strip():
                raise NoSoportado("texto después de ] o }: '%s'" % texto[:40])
            return valor
        if c in "'\"":
            j = _cerrar_comillas(texto, 0)
            if j < 0:
                raise NoSoportado("comillas que siguen en otra línea")
            if texto[j:].strip():
                raise NoSoportado("texto después de las comillas: '%s'" % texto[:40])
            return _desentrecomillar(texto[:j])
        if c in "%@`":
            raise NoSoportado("un valor no puede empezar con %s" % c)
        partes = [texto]
        while True:
            m = self.mirar()
            if m is None or m[0] <= dueno or _es_marca(m):
                break
            partes.append(m[1])
            self.consumir()
        for parte in partes:
            if re.search(r":(?:[ \t]|\Z)", parte):
                raise NoSoportado("': ' dentro de un texto sin comillas: '%s'" % parte[:40])
        return _plano(" ".join(partes))

    def escalar_de_bloque(self, cabecera, dueno):
        m = re.match(r"([|>])(?:([1-9])([+-]?)|([+-])([1-9]?))?\s*\Z", cabecera)
        if not m:
            raise NoSoportado("cabecera de bloque rara: '%s'" % cabecera[:20])
        estilo, corte = m.group(1), m.group(3) or m.group(4) or ""
        digito = m.group(2) or m.group(5)
        contenido = dueno + int(digito) if digito else None
        lineas = []
        while self.i < len(self.lineas):
            cruda = self.lineas[self.i]
            if not cruda.strip():
                lineas.append("")
                self.i += 1
                continue
            s = len(cruda) - len(cruda.lstrip(" "))
            if contenido is None:
                if s <= dueno:
                    break
                contenido = s
            if s < contenido:
                break
            lineas.append(cruda[contenido:])
            self.i += 1
        finales = 0
        while lineas and lineas[-1] == "":
            lineas.pop()
            finales += 1
        texto = "\n".join(lineas) if estilo == "|" else _plegar(lineas)
        if corte == "+":
            texto += "\n" * ((1 if lineas else 0) + finales)
        elif corte != "-" and lineas:
            texto += "\n"
        return Bloque(texto)


def leer_yaml(texto):
    """Lee el YAML de un workflow. Lo que no entiende (anclas, etiquetas, varios documentos,
    comillas de varias líneas) levanta NoSoportado: mejor NO MEDIDO que un veredicto inventado."""
    lector = _Lector(texto)
    m = lector.mirar()
    if m is not None and m[1].startswith("%"):
        raise NoSoportado("directivas de YAML (%)")
    if m is not None and m[0] == 0 and m[1] == "---":
        lector.consumir()
    elif m is not None and m[0] == 0 and m[1].startswith("--- "):
        raise NoSoportado("contenido en la misma línea que ---")
    doc = lector.nodo(-1, en_mapa=False)
    m = lector.mirar()
    if m is not None and _es_marca(m):
        lector.consumir()
        if lector.mirar() is not None:
            raise NoSoportado("más de un documento YAML")
    elif m is not None:
        raise NoSoportado("sobra contenido desde '%s'" % m[1][:40])
    return doc


# ---------- cuándo corre un workflow, con la semántica de GitHub ----------

_REGEX = {}


def _regex_github(patron):
    """Filtro de GitHub: * no cruza /, ** sí, **/ son cero o más carpetas, ? y + repiten el
    carácter anterior, [] es una clase de letras o dígitos y \\ escapa el siguiente."""
    if patron not in _REGEX:
        r, i, n, repetible = "", 0, len(patron), False
        while i < n:
            if patron.startswith("**/", i):
                r, i, repetible = r + "(?:.*/)?", i + 3, False
                continue
            if patron.startswith("**", i):
                r, i, repetible = r + ".*", i + 2, False
                continue
            c = patron[i]
            if c == "*":
                r, repetible = r + "[^/]*", False
            elif c in "?+":
                if not repetible:
                    raise NoSoportado("'%s' sin un carácter antes en el patrón '%s'" % (c, patron))
                r, repetible = r + c, False
            elif c == "[":
                j = patron.find("]", i + 1)
                clase = patron[i + 1:j] if j > i else ""
                if not re.match(r"(?:[A-Za-z0-9](?:-[A-Za-z0-9])?)+\Z", clase):
                    raise NoSoportado("clase rara en el patrón '%s'" % patron)
                r, i, repetible = r + "[" + clase + "]", j, True
            elif c == "\\" and i + 1 < n:
                r, i, repetible = r + re.escape(patron[i + 1]), i + 1, True
            else:
                r, repetible = r + re.escape(c), True
            i += 1
        _REGEX[patron] = re.compile(r + r"\Z")
    return _REGEX[patron]


def _evaluar(patrones, nombre):
    """Los patrones van en orden: uno con ! que coincide saca el nombre, y uno positivo posterior lo
    vuelve a meter."""
    dentro = False
    for p in patrones:
        negado = p.startswith("!")
        if _regex_github(p[1:] if negado else p).match(nombre):
            dentro = not negado
    return dentro


def _lista(valor):
    if valor is None:
        return None
    if isinstance(valor, str):
        return [valor]
    if isinstance(valor, list):
        return [x for x in valor if isinstance(x, str)]
    raise NoSoportado("se esperaba una lista y vino un mapa")


def _config(cfg, evento):
    if cfg is None:
        return {}
    if not isinstance(cfg, dict):
        raise NoSoportado("la configuración de %s no es un mapa" % evento)
    return cfg


def _pasa_ramas(cfg, rama):
    ramas, ignoradas = _lista(cfg.get("branches")), _lista(cfg.get("branches-ignore"))
    if ramas is not None and not _evaluar(ramas, rama):
        return False
    return not (ignoradas is not None and _evaluar(ignoradas, rama))


def _pasa_rutas(cfg, archivos):
    """paths: corre si algún archivo coincide; paths-ignore: corre si alguno queda afuera."""
    rutas, ignoradas = _lista(cfg.get("paths")), _lista(cfg.get("paths-ignore"))
    if rutas is not None:
        return any(_evaluar(rutas, a) for a in archivos)
    if ignoradas is not None:
        return any(not _evaluar(ignoradas, a) for a in archivos)
    return True


def dispara_push(cfg, rama, archivos):
    """Si un push de esos archivos a esa rama dispara el workflow. Con sólo tags o tags-ignore,
    un push a una rama no lo dispara."""
    cfg = _config(cfg, "push")
    sin_ramas = cfg.get("branches") is None and cfg.get("branches-ignore") is None
    if sin_ramas and (cfg.get("tags") is not None or cfg.get("tags-ignore") is not None):
        return False
    return _pasa_ramas(cfg, rama) and _pasa_rutas(cfg, archivos)


def dispara_pr(cfg, base, archivos, evento="pull_request"):
    """Si un PR de esos archivos contra base lo dispara: al abrirlo, al sumarle commits o al cerrarlo."""
    cfg = _config(cfg, evento)
    tipos = _lista(cfg.get("types"))
    if not set(TIPOS_PR_POR_DEFECTO if tipos is None else tipos) & TIPOS_PR_DEL_RECIBO:
        return False
    return _pasa_ramas(cfg, base) and _pasa_rutas(cfg, archivos)


def dispara_cadena(cfg, previo, rama):
    """Si workflow_run lo dispara cuando termina el workflow llamado previo, corrido en rama."""
    cfg = _config(cfg, "workflow_run")
    nombres = _lista(cfg.get("workflows")) or []
    if not any(n == previo or ("*" in n and _regex_github(n).match(previo)) for n in nombres):
        return False
    tipos = _lista(cfg.get("types"))
    if tipos is not None and not set(tipos) & {"requested", "in_progress", "completed"}:
        return False
    return _pasa_ramas(cfg, rama)


# ---------- dónde corre cada job ----------

def _clase_etiquetas(etiquetas):
    if any(e.strip().lower() == "self-hosted" for e in etiquetas):
        return "propio"
    if any(HOSPEDADO.match(e.strip()) for e in etiquetas):
        return "github"
    return "dudoso"


def _peor_clase(clases):
    if "github" in clases:
        return "github"
    return "propio" if clases and all(c == "propio" for c in clases) else "dudoso"


def _valores_matriz(job, clave):
    estrategia = job.get("strategy")
    matriz = estrategia.get("matrix") if isinstance(estrategia, dict) else None
    if not isinstance(matriz, dict):
        return None
    directo = matriz.get(clave)
    valores = list(directo) if isinstance(directo, list) else [] if directo is None else [directo]
    incluir = matriz.get("include")
    for fila in incluir if isinstance(incluir, list) else []:
        if isinstance(fila, dict) and fila.get(clave) is not None:
            valores.append(fila[clave])
    if not valores or any(isinstance(v, str) and "${{" in v for v in valores):
        return None
    return valores


def clasificar_job(job, workflows, visitados):
    """('github' | 'propio' | 'dudoso', detalle): en qué runner corre el job."""
    if not isinstance(job, dict):
        return "dudoso", "el job no es un mapa"
    usa = job.get("uses")
    if isinstance(usa, str):
        if not usa.startswith("./"):
            return "github", "llama a %s, de otro repo: se cuenta como runner de GitHub" % usa
        ruta = comun.normalizar(usa[2:].split("@")[0])
        otro = workflows.get(ruta)
        if ruta in visitados or otro is None or otro.error:
            motivo = "se llama en círculo" if ruta in visitados else "no está" if otro is None else "no pude leer"
            return "dudoso", "llama a %s, que %s" % (ruta, motivo)
        partes = [clasificar_job(j, workflows, visitados | frozenset([ruta])) for _, j in sorted(otro.jobs.items())]
        clase = _peor_clase([c for c, _ in partes])
        return clase, "vía %s: %s" % (ruta, "; ".join(d for c, d in partes if c == clase) or "sin jobs")
    corre = job.get("runs-on")
    if isinstance(corre, dict):
        etiquetas = _lista(corre.get("labels")) or []
        if not etiquetas:
            return "dudoso", "grupo de runners %s" % corre.get("group")
    else:
        etiquetas = _lista(corre) or []
    if not etiquetas:
        return "dudoso", "sin runs-on"
    fijas = [e for e in etiquetas if "${{" not in e]
    variables = [e for e in etiquetas if "${{" in e]
    if not variables or _clase_etiquetas(fijas) == "propio":
        clase = _clase_etiquetas(fijas)
        aviso = ": etiqueta sin self-hosted, no sé si es un runner propio" if clase == "dudoso" else ""
        return clase, "runs-on %s%s" % (", ".join(etiquetas), aviso)
    posibles = []
    for e in variables:
        m = MATRIZ.match(e.strip())
        if m is None:
            hospedados = [x for x in re.findall(r"'([^']*)'", e) if HOSPEDADO.match(x)]
            if hospedados:
                return "github", "runs-on %s puede caer en %s" % (e, hospedados[0])
            return "dudoso", "runs-on %s no se resuelve sin el repo" % e
        valores = _valores_matriz(job, m.group(1))
        if valores is None:
            return "dudoso", "runs-on %s sin valores fijos en strategy.matrix" % e
        posibles.extend(valores)
    clases, textos = [], []
    for v in posibles:
        et = _lista(v) if isinstance(v, (str, list)) else []
        clases.append(_clase_etiquetas(et + fijas))
        textos.append(v if isinstance(v, str) else "[%s]" % ", ".join(et))
    return _peor_clase(clases), "runs-on %s: la matriz corre en %s" % (", ".join(variables), ", ".join(sorted(set(textos))))


# ---------- el workflow, el recibo de muestra y el veredicto ----------

def _eventos(on):
    if on is None:
        return {}
    if isinstance(on, str):
        return {on: None}
    if isinstance(on, list):
        return dict((e, None) for e in on if isinstance(e, str))
    if isinstance(on, dict):
        return on
    raise NoSoportado("'on' no es un evento, una lista ni un mapa")


class Workflow(object):
    def __init__(self, ruta, texto):
        self.ruta, self.nombre, self.eventos, self.jobs, self.error = ruta, ruta, {}, {}, None
        try:
            if texto is None:
                raise NoSoportado("no se pudo leer como UTF-8")
            doc = leer_yaml(texto)
            doc = {} if doc is None else doc
            if not isinstance(doc, dict):
                raise NoSoportado("el workflow no es un mapa")
            if isinstance(doc.get("name"), str) and doc["name"].strip():
                self.nombre = doc["name"]
            self.eventos = _eventos(doc.get("on"))
            self.jobs = doc.get("jobs") if isinstance(doc.get("jobs"), dict) else {}
        except NoSoportado as e:
            self.error = str(e)
        except (IndexError, KeyError, TypeError, ValueError, AttributeError, RecursionError, re.error) as e:
            self.error = "el lector falló con %s" % e.__class__.__name__


def _crons(wf):
    if "schedule" not in wf.eventos:
        return []
    filas = wf.eventos["schedule"]
    crons = [f.get("cron") for f in filas if isinstance(f, dict)] if isinstance(filas, list) else []
    crons = [c for c in crons if isinstance(c, str)]
    if not crons:
        raise NoSoportado("schedule sin cron")
    return crons


def muestras(globos):
    """Un recibo y su evidencia en cada carpeta de recibos: lo que trae un commit de entrega."""
    archivos, carpetas = [], []
    for g in globos:
        carpeta, _, base = g.rpartition("/")
        carpeta = re.sub(r"[*?\[\]]", "x", carpeta.replace("**/", "").replace("/**", "").replace("**", ""))
        nombre = "2099-01-01-01-muestra" + os.path.splitext(base)[1] if re.search(r"[*?\[]", base) else base
        prefijo = carpeta + "/" if carpeta else ""
        if not comun.coincide(prefijo + nombre, [g]):
            raise NoSoportado("no pude armar un recibo de muestra para '%s'" % g)
        archivos.append(prefijo + nombre)
        archivos.extend(prefijo + "2099-01-01-01-evidencia/" + e for e in EVIDENCIA_MUESTRA)
        carpetas.append(prefijo + "**" if prefijo else g)
    return sorted(set(archivos)), sorted(set(carpetas))


def visibilidad():
    """(estado, de dónde sale, rama principal). Manda el evento de GitHub; fuera de Actions, lo que
    diga CHECKS_VISIBILIDAD sin comprobarlo; si no hay nada, el repo se trata como privado."""
    rama, ruta = "main", os.environ.get("GITHUB_EVENT_PATH")
    if ruta:
        try:
            with open(ruta, encoding="utf-8") as f:
                repo = json.load(f).get("repository") or {}
        except (OSError, ValueError, AttributeError):
            repo = {}
        if isinstance(repo, dict):
            if isinstance(repo.get("default_branch"), str) and repo["default_branch"]:
                rama = repo["default_branch"]
            if isinstance(repo.get("private"), bool):
                return ("privado" if repo["private"] else "publico"), "según el evento de GitHub", rama
    dicho = os.environ.get("CHECKS_VISIBILIDAD", "").strip().lower().replace("ú", "u")
    if dicho in ("publico", "privado"):
        return dicho + "-dicho", "según CHECKS_VISIBILIDAD, sin comprobar con GitHub", rama
    return "desconocida", "fuera de Actions no se sabe si el repo es público", rama


def _disparos(workflows, principal, archivos):
    """Por workflow, los caminos del recibo que lo disparan: (etiqueta, rama de cabeza, nivel)."""
    caminos = [("push a %s" % principal, "push", principal, principal)]
    caminos += [("push a %s" % rama, "push", rama, rama) for rama in RAMAS_DE_TRABAJO]
    caminos += [("PR a %s" % principal, "pull_request", principal, RAMAS_DE_TRABAJO[0]),
                ("PR a %s por pull_request_target" % principal, "pull_request_target", principal, RAMAS_DE_TRABAJO[0])]
    disparos = {}
    for rel, wf in sorted(workflows.items()):
        if wf.error:
            continue
        lista = []
        try:
            for etiqueta, evento, rama, cabeza in caminos:
                if evento not in wf.eventos:
                    continue
                cfg = wf.eventos[evento]
                if dispara_push(cfg, rama, archivos) if evento == "push" else dispara_pr(cfg, rama, archivos, evento):
                    lista.append((etiqueta, cabeza, 0))
        except NoSoportado as e:
            wf.error = str(e)
            continue
        disparos[rel] = lista
    for nivel in (1, 2, 3):
        nuevos = []
        for rel, wf in sorted(workflows.items()):
            if wf.error or "workflow_run" not in wf.eventos:
                continue
            try:
                for previo, lista in sorted(disparos.items()):
                    for etiqueta, cabeza, prof in lista:
                        if previo != rel and prof == nivel - 1 and dispara_cadena(wf.eventos["workflow_run"], workflows[previo].nombre, cabeza):
                            nuevos.append((rel, ("al terminar «%s», %s" % (workflows[previo].nombre, etiqueta), cabeza, nivel)))
            except NoSoportado as e:
                wf.error = str(e)
        if not nuevos:
            break
        for rel, entrada in nuevos:
            if entrada not in disparos.setdefault(rel, []):
                disparos[rel].append(entrada)
    return disparos


def _arreglo(rel, sha, permisos, carpetas, caminos, crons):
    pasos = []
    if caminos:
        pasos.append("si no es un chequeo obligatorio, sumale paths-ignore con %s a sus push y pull_request "
                     "(si es obligatorio no lo filtres: un workflow salteado por un filtro deja el chequeo pendiente "
                     "y el PR bloqueado)" % ", ".join("'%s'" % c for c in carpetas))
    if crons:
        pasos.append("si no tiene que correr por reloj, sacale el schedule")
    pasos.append("si no, pasalo a un runner propio (runs-on: [self-hosted, ...]) o declaralo en %s con la línea "
                 "'%s  %s  # motivo'; el permiso lo decide una persona, no el agente que commitea" % (permisos, sha, rel))
    return "; ".join(pasos)


def _juzgar(inf, wf, workflows, disparos, raiz, permitidos, permisos, carpetas, estado, fuente):
    rel = wf.ruta
    sha = comun.sha256_archivo(os.path.join(raiz, rel))
    declarado = permitidos.get(rel) == sha
    if wf.error:
        if declarado:
            inf.ok(rel, "declarado en %s; no pude leer su YAML (%s)" % (permisos, wf.error))
        else:
            inf.no_medido(rel, "no pude leer su YAML (%s): GitHub sí puede correrlo, y no sé si un recibo lo dispara" % wf.error)
        return
    try:
        crons = _crons(wf)
    except NoSoportado as e:
        inf.no_medido(rel, str(e))
        return
    caminos = []
    for etiqueta, _, _ in disparos:
        if etiqueta not in caminos:
            caminos.append(etiqueta)
    if not caminos and not crons:
        inf.ok(rel, "un recibo no lo dispara (on: %s)" % (", ".join(sorted(wf.eventos)) or "nada"))
        return
    if not wf.jobs:
        inf.ok(rel, "no tiene jobs: GitHub no lo corre")
        return
    try:
        partes = [(jid, clasificar_job(job, workflows, frozenset([rel]))) for jid, job in sorted(wf.jobs.items())]
    except NoSoportado as e:
        inf.no_medido(rel, str(e))
        return
    clase = _peor_clase([c for _, (c, _) in partes])
    jobs = "; ".join("%s: %s" % (jid, d) for jid, (c, d) in partes if c == clase)
    cuando = " y ".join(x for x in ("un recibo lo dispara (%s)" % ", ".join(caminos) if caminos else "",
                                    "corre por reloj (%s)" % ", ".join("cron '%s'" % c for c in crons) if crons else "") if x)
    if clase == "propio":
        inf.ok(rel, "%s, pero corre en runners propios (%s)" % (cuando, jobs))
    elif declarado:
        inf.ok(rel, "%s; declarado en %s con su sha256" % (cuando, permisos))
    elif estado == "publico":
        inf.ok(rel, "%s, y el repo es público %s: los runners estándar de GitHub no cobran ahí (%s)" % (cuando, fuente, jobs))
    elif clase == "dudoso":
        inf.no_medido(rel, "%s y no sé en qué runner corre (%s)" % (cuando, jobs))
    elif estado == "publico-dicho":
        inf.no_medido(rel, "%s y corre en runners de GitHub (%s); el repo es público %s: la compuerta lo comprueba con el "
                           "evento de GitHub" % (cuando, jobs, fuente))
    else:
        donde = "el repo es privado %s" % fuente if estado.startswith("privado") else "%s: se trata como privado" % fuente
        viejo = "; el permiso que tenía es de otra versión del archivo" if rel in permitidos else ""
        inf.fail(rel, "%s y corre en runners de GitHub (%s); %s, así que cada corrida descuenta minutos del cupo%s. "
                      "Arreglo: %s" % (cuando, jobs, donde, viejo, _arreglo(rel, sha, permisos, carpetas, caminos, crons)))


def revisar(raiz, rutas, config):
    """rutas no se usa: el gasto lo produce el estado del repo, no lo que cambió."""
    permisos = (config.get("minutos") or {}).get("permitidos", "checks/minutos-permitidos.txt")
    inf = comun.Informe("minutos")
    permitidos, errores = binarios.leer_permitidos(raiz, permisos)
    for e in errores:
        inf.fail(permisos, e)
    globos = sorted(set(list((config.get("veredictos") or {}).get("recibos", []))
                        + list((config.get("evidencia") or {}).get("recibos", []))))
    try:
        archivos, carpetas = muestras(globos)
    except NoSoportado as e:
        inf.no_medido("-", str(e))
        return inf
    if not archivos:
        inf.no_medido("-", "config.json no dice dónde van los recibos (veredictos.recibos)")
        return inf
    estado, fuente, principal = visibilidad()
    workflows = {}
    for rel in comun.todos_los_archivos(raiz):
        nombre = rel[len(CARPETA):] if rel.startswith(CARPETA) else ""
        ruta = os.path.join(raiz, rel)
        if not nombre or "/" in nombre or not nombre.endswith((".yml", ".yaml")) or not os.path.isfile(ruta):
            continue
        try:
            with open(ruta, encoding="utf-8") as f:
                texto = f.read()
        except (OSError, UnicodeDecodeError):
            texto = None
        workflows[rel] = Workflow(rel, texto)
    if not workflows:
        inf.ok("-", "no hay workflows en %s: un recibo no corre nada en GitHub Actions" % CARPETA)
        return inf
    disparos = _disparos(workflows, principal, archivos)
    for rel in sorted(workflows):
        _juzgar(inf, workflows[rel], workflows, disparos.get(rel, []), raiz, permitidos, permisos, carpetas, estado, fuente)
    return inf


if __name__ == "__main__":
    sys.exit(comun.principal(revisar, descripcion=__doc__))

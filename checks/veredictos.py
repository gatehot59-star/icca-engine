"""Regla 4 · Separar PASS, FAIL y NO MEDIDO, cada uno con su instrumento.

En un recibo, un veredicto solo vale en una tabla con las columnas Afirmacion, Instrumento,
¿Podia dar rojo? y Veredicto, o en una linea de cuatro partes:
    afirmacion → instrumento → ¿podia dar rojo? → veredicto
Da rojo si el veredicto no es PASS, FAIL ni NO MEDIDO; si PASS o FAIL no nombran su instrumento; si
el instrumento no podia dar rojo y el veredicto no es NO MEDIDO; si podia dar rojo y el veredicto
es NO MEDIDO; o si aparece un veredicto suelto, o un "dio verde", fuera de esas filas. Para nombrar
el esquema sin afirmar nada, va entre comillas o en codigo. Solo revisa recibos con fecha igual o
posterior a "desde" en checks/config.json: los anteriores no se reescriben.

    python3 checks/veredictos.py --base origin/main
"""
import os
import re
import sys
import unicodedata

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comun  # noqa: E402

TOKENS = ("PASS", "FAIL", "NO MEDIDO")
FLECHA = u"\u2192"
SUELTO = re.compile(u"(?<![\\w\u00ab\"'\u201c\u2018])(PASS|FAIL|NO MEDIDO)(?![\\w\u00bb\"'\u201d\u2019])")
VERDE = re.compile(r"\b(esta|estan|quedo|quedaron|dio|dieron|da|dan|salio|salieron)\s+(en\s+)?verdes?\b")
VACIOS = set(["", "-", "--", "?", u"\u2014", u"\u2013", "n/a", "na"])
SIN_INSTRUMENTO = re.compile(r"(ninguno|ninguna|nada|sin instrumento|no hubo)\b")
SEPARADOR = re.compile(r"^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$")
FECHA = re.compile(r"(\d{4}-\d{2}-\d{2})(?:-(\d{2})(?!\d))?")


def plano(s):
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if unicodedata.category(c) != "Mn").lower().strip()


def limpiar(celda):
    return celda.replace("**", "").replace("__", "").replace("`", "").strip().strip("*_").strip()


def token(celda):
    t = " ".join(limpiar(celda).upper().split()).rstrip(".;:,")
    return t if t in TOKENS else None


def podia(celda):
    m = re.match(u"[\u00bf\\s*_]*(si|no)\\b", plano(celda))
    return m.group(1) if m else None


def sin_instrumento(celda):
    t = plano(limpiar(celda)).strip(" .:;,")
    return t in VACIOS or SIN_INSTRUMENTO.match(t) is not None


def validar(afirmacion, instrumento, podia_celda, veredicto_celda):
    v = token(veredicto_celda)
    if v is None:
        return "el veredicto '%s' no es PASS, FAIL ni NO MEDIDO" % limpiar(veredicto_celda)
    if not limpiar(afirmacion):
        return "falta la afirmación"
    p = podia(podia_celda)
    if p is None:
        return "en ¿podía dar rojo? va sí o no, y dice '%s'" % limpiar(podia_celda)
    if v != "NO MEDIDO" and sin_instrumento(instrumento):
        return "%s sin instrumento: nombrá qué lo midió" % v
    if p == "no" and v != "NO MEDIDO":
        return "el instrumento no podía dar rojo: el veredicto es NO MEDIDO, no %s" % v
    if p == "si" and v == "NO MEDIDO":
        return "si podía dar rojo y corrió, el veredicto es PASS o FAIL; si no corrió, no podía dar rojo"
    return None


def celdas(linea):
    s = linea.strip().replace("\\|", "\0")
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|"):
        s = s[:-1]
    return [c.replace("\0", "|").strip() for c in s.split("|")]


def columnas(cabecera):
    idx = {}
    for i, c in enumerate(cabecera):
        p = plano(limpiar(c))
        for clave, texto in (("veredicto", "veredicto"), ("instrumento", "instrumento"),
                             ("podia", "podia dar rojo"), ("afirmacion", "afirmacion")):
            if texto in p and clave not in idx:
                idx[clave] = i
                break
    return idx


def sueltos(n, linea):
    texto = re.sub(r"`[^`]*`", "", linea)
    res = []
    m = SUELTO.search(texto)
    if m:
        res.append((n, "veredicto suelto (%s): va en la tabla Afirmación | Instrumento | ¿Podía dar rojo? | Veredicto; "
                       "para nombrar el esquema, entre comillas" % m.group(1)))
    if VERDE.search(plano(texto)):
        res.append((n, "dice que algo dio o está verde fuera de la tabla de veredictos: pasalo a una fila con su instrumento"))
    return res


def analizar(texto):
    """Devuelve (veredictos validos, [(linea, error)])."""
    lineas = texto.splitlines()
    errores, validos, en_codigo, i = [], 0, False, 0
    while i < len(lineas):
        s = lineas[i].strip()
        if s.startswith("```") or s.startswith("~~~"):
            en_codigo, i = not en_codigo, i + 1
            continue
        if not en_codigo and s.startswith("|") and i + 1 < len(lineas) and SEPARADOR.match(lineas[i + 1].strip()):
            cabecera, filas, j = celdas(s), [], i + 2
            while j < len(lineas) and lineas[j].strip().startswith("|"):
                filas.append((j + 1, celdas(lineas[j])))
                j += 1
            idx = columnas(cabecera)
            faltan = [nombre for clave, nombre in (("instrumento", "Instrumento"), ("podia", "¿Podía dar rojo?"))
                      if clave not in idx]
            if "veredicto" not in idx:
                for n, c in [(i + 1, cabecera)] + filas:
                    errores.extend(sueltos(n, " | ".join(c)))
            elif faltan:
                errores.append((i + 1, "tabla con Veredicto sin la columna %s" % " ni ".join(faltan)))
            else:
                for n, c in filas:
                    c = c + [""] * (len(cabecera) - len(c))
                    e = validar(c[idx.get("afirmacion", 0)], c[idx["instrumento"]], c[idx["podia"]], c[idx["veredicto"]])
                    if e:
                        errores.append((n, e))
                    else:
                        validos += 1
            i = j
            continue
        if FLECHA in s:
            partes = [p.strip() for p in s.strip("`").split(FLECHA)]
            if token(partes[-1]):
                if len(partes) != 4:
                    errores.append((i + 1, "línea de veredicto con %d partes: van afirmación, instrumento, ¿podía dar rojo? y veredicto"
                                    % len(partes)))
                else:
                    e = validar(*partes)
                    if e:
                        errores.append((i + 1, e))
                    else:
                        validos += 1
                i += 1
                continue
        if not en_codigo:
            errores.extend(sueltos(i + 1, lineas[i]))
        i += 1
    return validos, errores


def clave_fecha(rel):
    m = FECHA.match(os.path.basename(rel))
    return None if m is None else "%s-%s" % (m.group(1), m.group(2) or "99")


def revisar(raiz, rutas, config):
    cfg = config["veredictos"]
    inf = comun.Informe("veredictos")
    for rel in rutas:
        clave = clave_fecha(rel)
        if not comun.coincide(rel, cfg["recibos"]) or clave is None or clave < cfg["desde"]:
            continue
        ruta = os.path.join(raiz, rel)
        if not os.path.isfile(ruta):
            continue
        try:
            with open(ruta, encoding="utf-8") as f:
                validos, errores = analizar(f.read())
        except UnicodeDecodeError:
            inf.fail(rel, "no es UTF-8")
            continue
        for n, e in errores:
            inf.fail("%s:%d" % (rel, n), e)
        if not errores:
            inf.ok(rel, "%d veredictos, todos con instrumento" % validos)
    if not inf.filas:
        inf.ok("-", "sin recibos nuevos para revisar")
    return inf


if __name__ == "__main__":
    sys.exit(comun.principal(revisar, descripcion=__doc__))

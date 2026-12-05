"""Corre las reglas del flujo sobre los mismos archivos y devuelve el peor resultado.

minutos no mira la lista de archivos: revisa todos los workflows, porque el gasto lo produce el
estado del repo.

    python3 checks/todos.py --base origin/main   # lo que cambio desde main
    python3 checks/todos.py --todo               # todo el arbol (auditoria)
Salida: 0 PASS · 1 FAIL · 3 NO MEDIDO.
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import binarios  # noqa: E402
import brazos  # noqa: E402
import comun  # noqa: E402
import ejecutado  # noqa: E402
import evidencia  # noqa: E402
import minutos  # noqa: E402
import veredictos  # noqa: E402

REGLAS = (binarios, ejecutado, brazos, veredictos, evidencia, minutos)


def main(argv=None):
    try:
        raiz, rutas, config = comun.parsear(argv, __doc__)
    except (OSError, ValueError, RuntimeError) as e:
        sys.stdout.write("NO MEDIDO: %s\n" % e)
        return comun.NO_MEDIDO
    sys.stdout.write("%d archivos en revisión\n" % len(rutas))
    codigos = [regla.revisar(raiz, rutas, config).imprimir() for regla in REGLAS]
    total = comun.peor(codigos)
    sys.stdout.write("== %s todos: %s\n" % (comun.NOMBRE[total], ", ".join(
        "%s %s" % (regla.__name__, comun.NOMBRE[c]) for regla, c in zip(REGLAS, codigos))))
    return total


if __name__ == "__main__":
    sys.exit(main())

# checks: las seis reglas como chequeos que pueden dar rojo

Cada regla que vivía en prosa (la memoria de BRAIN y las skills) es acá un programa con salida fija:
0 PASS, 1 FAIL, 3 NO MEDIDO. Python 3 sin dependencias. Miran lo que se agrega o se modifica, porque lo
que ya estaba en el repo no se reescribe. La excepción es `minutos`, que revisa todos los workflows: el
gasto lo produce el estado del repo.

| Regla | Programa | Da rojo cuando | Lo que no ve |
|---|---|---|---|
| No commitear binarios derivados | `binarios.py` | un archivo nuevo o cambiado tiene un byte nulo, una extensión de artefacto (`.npy`, `.pt`, `.so`, `.zip`...) o más de 1 MiB, y no está declarado con su sha256 en `binarios-permitidos.txt` | texto derivado chico: un CSV de 500 KB pasa |
| Ningún script sin ejecutar | `ejecutado.py` | un script nuevo o cambiado no tiene recibo de ejecución con su sha256 actual, o la salida que cita falta o cambió; con `"ci": true`, si al reejecutarlo el exit o la salida no coinciden | que una corrida sin `"ci"` haya ocurrido: prueba que el recibo es de esta versión, no que alguien lo corrió |
| Los brazos de un A/B no son la misma función | `brazos.py` | dos brazos son la misma función con los mismos parámetros, o dan lo mismo en todas las sondas | diferencias que sólo aparecen fuera de las sondas; un brazo que no repite su salida queda NO MEDIDO |
| Veredictos con instrumento | `veredictos.py` | en un recibo nuevo, un veredicto sin instrumento, uno que contradice «¿podía dar rojo?», o un veredicto suelto o un «dio verde» fuera de la tabla | afirmaciones de estado escritas con otras palabras |
| La evidencia nombrada está en el commit | `evidencia.py` | un recibo nuevo nombra en su sección «Evidencia» un archivo que no está, o la sección no nombra carpeta y archivos | que la evidencia diga lo que el recibo dice que dice |
| Lo que un recibo dispara en runners de GitHub está declarado | `minutos.py` | un recibo y su evidencia que llegan a main (push directo, push a una rama de trabajo, PR o `workflow_run` encadenado), o el reloj (`schedule`), disparan un workflow con un job en un runner de GitHub que no figura en `minutos-permitidos.txt` con su sha256; si el evento de GitHub dice que el repo es público, pasa | un job salteado por su `if:`; ramas de trabajo que no sean `trabajo/` ni `titan/`; eventos que no trae un recibo (a mano, issues, releases); runners grandes de GitHub en un repo público; fuera de Actions no sabe si el repo es público y lo trata como privado |

## Correrlos

    python3 checks/todos.py --base origin/main    # lo que cambió desde main
    python3 checks/todos.py --todo                # todo el árbol, para auditar
    python3 checks/autoprueba.py                  # las seis todavía dan rojo donde tienen que darlo
    CHECKS_VISIBILIDAD=publico python3 checks/todos.py --base origin/main   # en un repo público, fuera de Actions

Con `--todo` revisa lo versionado; si git no lista nada bajo la raíz (no es un repo, o es una
carpeta sin versionar dentro de otro), recorre el árbol entero para no pasar en vacío.

La autoprueba arma repos de juguete con casos buenos y malos, y al final sabotea cada check: si
ningún caso se da vuelta, la autoprueba misma da rojo.

## Recibo de ejecución

    python3 checks/ejecutado.py correr --salida tools/x/salida.out -- python3 tools/x/medir.py --semillas 10

Escribe `tools/x/salida.recibo.json` con el comando, el exit, la máquina, la fecha, el sha256 de la
salida y el de cada script cubierto. `--cubre 'tools/x/*.py'` suma los módulos que el script importa.
`--ci --determinista` pide que el check lo reejecute y compare la salida byte a byte: sólo para
corridas cortas, sin red y sin rutas temporales en la salida.

## Manifiesto de A/B

    {"modulo": "tools/x/experimento.py",
     "brazos": {"sin_gate": {"funcion": "correr", "kwargs": {"gate": "none"}},
                "scalar":   {"funcion": "correr", "kwargs": {"gate": "scalar"}}},
     "sondas": "sondas", "semilla": 0}

Se guarda como `*.brazos.json`. Cada sonda es la lista de argumentos de una llamada; tienen que ser
chicas, porque cada brazo corre dos veces por sonda. Si el módulo necesita numpy u otra cosa en CI,
va en `requisitos-ci.txt`. Desde el experimento, antes de gastar cómputo, `brazos.exigir_brazos_distintos`
corta con `BrazosIguales` si los brazos no difieren.

## Tabla de veredictos

    | Afirmación | Instrumento | ¿Podía dar rojo? | Veredicto |
    |---|---|---|---|
    | compila | cmake --build, exit 0 | sí | PASS |
    | la app arranca | ninguno: no corrió | no | NO MEDIDO |

También vale una línea `afirmación → instrumento → ¿podía dar rojo? → veredicto`. Rige para los recibos
con fecha igual o posterior a `veredictos.desde` en `config.json`. Para nombrar el esquema sin afirmar
nada, va entre comillas o en código.

## Binarios declarados

    <sha256>  ruta/archivo.png  # captura de la verificación del 4-dic

Si el archivo cambia, el permiso deja de valer. El permiso también es una puerta: que lo decida una
persona, no el agente que commitea el binario.

## Workflows declarados

    <sha256>  .github/workflows/ci.yml  # motivo

Van en `minutos-permitidos.txt`, con el mismo formato. La plantilla trae una sola línea, la de la
compuerta: tiene que correr en cada PR, también en los que sólo traen un recibo, y un filtro de rutas la
dejaría pendiente y bloquearía el merge. Si `flujo.yml` cambia, su permiso deja de valer y `minutos` da
rojo hasta que se vuelva a declarar. Los demás permisos los decide una persona en el PR de migración.

## CI

`.github/workflows/flujo.yml` corre en cada PR y en cada push a `main`, en un solo job de Python sin
dependencias: la autoprueba, las pruebas del registro del Nexus y del arranque, y las seis reglas sobre
lo que cambió, en el job `reglas-del-flujo`. Dónde corre lo decide la variable `FLUJO_RUNNER` del repo: vacía usa `ubuntu-latest`
(minutos del plan en repos privados); con un runner propio registrado para el repo no gasta minutos.
La regla `minutos` igual la cuenta como runner de GitHub, porque la variable no se lee desde el repo:
por eso la compuerta lleva su permiso.
Para que frene un merge hace falta marcarlo como check obligatorio en la protección de `main`, y que
Actions corra en el repo.

## Sección de evidencia de un recibo

    ## Evidencia

    En `respuestas/2026-12-05-01-evidencia/`:

    - `corrida.out` y `script.py.txt`: la corrida y el script que la hizo.
    - `blobs.txt`: la comparación contra GitHub.

La carpeta es la primera ruta entre backticks que termina en `/`; los archivos son los nombres entre
backticks antes del primer `: ` de cada ítem. Un nombre con `/` se busca desde la raíz.

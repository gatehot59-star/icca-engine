# 2026-12-04-09 · icca-engine entra al flujo: la migración pasa las seis reglas y deja a la vista dos deudas viejas

- **Pedido** (4-dic-2026, 23:47 ART): «Prepará la migración de icca-engine antes del PR de la web».
- **Acción delicada:** no. Rama local en brain-env, sin subir: brain-env no tiene credencial de escritura en GitHub.
- **Máquinas:** el sandbox de ClickUp Brain armó el paquete de la plantilla; brain-env (Python 3.12.14) armó la rama y corrió las reglas.
- **Reanudación:** icca-engine se retomó en el turno 2026-12-04-08 (la mejora de la web) sin migrar antes; esta migración va antes de ese PR, como pide Reanudar un Proyecto.

## Qué trae

La carpeta `checks/` entera y la compuerta `.github/workflows/flujo.yml`, copiadas de la plantilla de la entrega 2026-12-04-07 del repo del flujo, con tres cambios que están en `cambios-sobre-la-plantilla.txt`:

- **La compuerta** corre las pruebas del Nexus y del arranque sólo si el repo las trae. Copiada sin cambios fallaba: esos archivos viven sólo en el repo del flujo.
- **El permiso de minutos** de la compuerta va con su sha256 nuevo. En un repo público no hace falta, pero queda por si cambia la visibilidad.
- **`config.json`**: los recibos rigen desde este turno, y el código de `sitio/src/` no cuenta como script suelto, porque son módulos que arma vite y los cubren el build y las pruebas.

## Veredictos

| Afirmación | Instrumento | ¿Podía dar rojo? | Veredicto |
|---|---|---|---|
| La autoprueba de los chequeos pasa dentro de icca-engine | `python3 checks/autoprueba.py` en brain-env: 108 de 108, salida byte a byte igual a `checks/recibos/autoprueba.out` | sí | PASS |
| Este commit pasa las seis reglas | `checks/todos.py --base be229f6` sobre la rama, a punto fijo; control: sin el permiso de la compuerta y sin evento, minutos da rojo | sí | PASS |
| Con el evento de un repo público, la regla de minutos pasa sin mirar el permiso | la misma corrida con un evento simulado de GitHub, `repository.private` en falso, y sin la línea del permiso | sí | PASS |
| La deuda vieja del repo son dos archivos sin recibo de ejecución: `sitio/tests/puertas.test.mjs` y `sitio/vite.config.js` | `checks/todos.py --todo` (`deuda.txt`) | sí | PASS |
| La compuerta corre en GitHub con este commit | ninguno todavía: la rama no está subida | no | NO MEDIDO |
| icca-engine figura como migrado en el registro | ninguno: se anota cuando mergees la migración | no | NO MEDIDO |

## Límites

- La plantilla copiada es la de la entrega 2026-12-04-07, que todavía no está en el repo del flujo: este PR depende de subir esa entrega al PR #1.
- Reanudar y Nacer dicen que la compuerta se copia sin cambios. Eso falla en cualquier repo que no sea el del flujo; el arreglo de acá tiene que volver a la plantilla.
- El arreglo que sugiere la regla de ejecución para un `.mjs` o un `.js` es correrlo con python3, y está mal: hay que correrlo con node. `vite.config.js` es configuración, no un script.
- Que `sitio/src/` no cuente como script es una propuesta mía; la decidís vos al revisar el PR.
- La deuda informa y no frena: no se arregla en este PR.

## Evidencia

En `respuestas/2026-12-04-09-evidencia/`:

- `deuda.txt`: el inventario de deuda sobre todo lo versionado.
- `reglas.txt`: las seis reglas sobre esta rama, el evento público simulado y el control.
- `cambios-sobre-la-plantilla.txt`: los tres cambios respecto de la plantilla del flujo.

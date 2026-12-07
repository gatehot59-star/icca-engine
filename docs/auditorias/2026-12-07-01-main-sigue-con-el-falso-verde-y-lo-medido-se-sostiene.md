# Auditoría 2026-12-07-01 · ICCA: lo medido se sostiene, pero `main` sigue con el verde falso conocido y el retiro de los USD 490 no quedó escrito

7 de diciembre de 2026 (hora argentina). Auditor: auditor-fable (Claude Fable 5.2). Pedido de Abraham: «audita todo el trabajo de esta instancia, lo trabajó Astra y algunas versiones de Opus».

Doc de ClickUp: https://app.clickup.com/90171457413/docs/2kza6fw5-31977 . Pizarrón: fila 186 de `reportes`.

**Alcance.** La línea del motor ICCA del 5 y 6 de diciembre: los PR [#16](https://github.com/gatehot59-star/icca-engine/pull/16) y [#17](https://github.com/gatehot59-star/icca-engine/pull/17), los 16 archivos que esta instancia dejó en `main`, sus Docs, las seis tareas, la demo de venta y el piloto en la tienda demo. Quedó afuera lo anterior de la misma conversación (sitio v9 y v10, mercado de Bolivia, OCR, n8n).

**Independencia.** Audito desde la misma conversación, con su resumen a la vista. Por eso no tomé ningún número de ese resumen: cada CONFIRMADO sale de un clon nuevo del repositorio, de las máquinas o de la fuente original. Desde Git no se puede saber qué modelo hizo cada commit, porque todos salen de la misma cuenta.

## Veredicto

1. **Las mediciones técnicas se sostienen.** Repetí las suites en copias limpias y dieron lo que dicen los recibos. Ninguna cifra técnica resultó falsa.
2. **Rojo principal: `main` sigue dando el verde falso conocido.** Con las mismas 60 respuestas, el motor que está en `main` (v0.2.0) da 38 aciertos, 21 para revisar y 1 verde falso (fila 57, derivación a una persona). El arreglo da 40, 20 y 0, pero vive sólo en el PR #16, sin merge desde el 5 de diciembre. Nadie más leyó ese código: el PR #17 tiene 0 revisiones, 0 comentarios y 0 chequeos automáticos.
3. **Rojo comercial: el retiro de los USD 490 sólo existe en el chat.** La [demo de venta](https://app.clickup.com/90171457413/artifact/2kza6fw5-31657) sigue ofreciendo «Piloto de aceptación · USD 490» y no hay decisión escrita de qué precio lo reemplaza.
4. **Rojo de método.** Ninguno de los 16 commits trae el bloque de método completo y el pizarrón compartido no tiene ningún registro de este trabajo.
5. **Prioridad (O-01).** 16 documentos en unas diez horas y el objetivo pedido (un servicio programado para un primer cliente) no se movió: no hay cliente ni dato real.

## Confirmado: lo volví a medir

Máquina: brain-env (contenedor en la notebook), Python 3.12.14, Node v24.22.3, clon nuevo con una copia por commit en `/workspace/icca-auditoria-fable-20261207`.

- **`main`.** 16 commits desde `3a572d9`; cada uno agrega un solo archivo Markdown bajo `docs/`. Cero código y cero merges (`git log --name-status` y `--merges`).
- **Estado de los PR.** #16 abierto en `29cd5dc`, #17 abierto en `1f6e65e` sobre la rama del #16. Ninguno mergeado.
- **PR #17, rojo y después verde.** En `934e330`: 9 pruebas, 0 pasan, exit 1 (una por un defecto real de cobertura duplicada, ocho porque faltaba el comando `presentar`). En `1f6e65e`: 9 de 9 y 33 de 33.
- **Suite completa, que los recibos declaraban sin correr.** `main` 38 de 38; v0.3.0 original 51 de 51; `68ccea0` 69 de 69; `29cd5dc` 84 de 84; `1f6e65e` 93 de 93. Todas con exit 0.
- **Las 60 respuestas.** Mismo archivo (SHA-256 `a578a83b773bcbccaa3f8740525aa84ef3936f7e4c09ca2246f26d972d52d2ff`, 60 filas). Antes 38, 21 y 1; después 40, 20 y 0, con el mismo desglose por categoría que el recibo.
- **Acta en vivo.** SHA-256 `c9b9641716dc586955cf3315cec43c9b07900791eb850202ff761a1f9963c549`; verifica con la clave pública; el publicador responde HISTORICA con la referencia `a34c9662…7867`, la misma del ensayo sin Cloudflare. Sin acta responde PENDIENTE.
- **Las 85 pruebas.** Flujo 28 y PostgreSQL 15, corridos de nuevo desde un clon limpio de `6f905ea`: OK. Las 11 huellas de los registros guardados coinciden con el recibo.
- **Sujeto exacto (E-01).** La copia de laboratorio usada para la matriz es idéntica, blob por blob, a la cabeza del PR #12 (cuatro archivos).
- **Matriz de 3.240 escenarios.** Corrida de nuevo contra el clon limpio: exit 0 y el CSV de 16.200 filas con la misma huella `88a24dd091fcb09e057f8f36eb150dbe9f2cd28ec77849771bd8ce035d931ee2`.
- **Ensayo sin Cloudflare y workerd.** Las huellas de la salida, del paquete y de los dos archivos guardados coinciden. No los volví a ejecutar.
- **Datos externos.** 30 afirmaciones contra su fuente oficial: 29 confirmadas, 1 vencida por el tiempo (ya hay una versión más nueva de workerd), 0 refutadas. La moneda AUD de MemberFlow la releí en el HTML oficial (`"priceCurrency":"AUD","price":"199"`).
- **Docs.** Las 15 páginas existen y se leen; 14 dicen lo mismo que su archivo de Git.
- **Notebook.** 0 temporizadores; ningún servicio recurrente quedó activo.

## Refutado o vencido

- **El motor mergeado sigue fallando** (punto 2 del veredicto).
- **USD 490 en tres lugares.** La demo de venta, el recibo `2026-12-05-01` como precio de ejemplo y el sitio público, que hoy publica «Prueba de 50: USD 490 los tres primeros, después USD 950».
- **Bloque de método (M-03).** 0 de 16 commits lo traen completo; 11 traen una versión recortada y 5 no traen nada. Los 15 archivos de Git no nombran su Doc. El PR #17 no declara como deuda que la revisión automática nunca llegó (K-02).
- **Pizarrón compartido.** El último registro de ICCA es la medición 89, del 5 de diciembre a las 14:45 UTC (v0.2.0). De la v0.3.0, los dos PR, la tienda y la matriz no hay nada: ni `reportes`, ni `mediciones`, ni `entregas`. El proyecto figura como `anterior` en `proyectos` y se lo cambió sin el paso de reanudación del Flujo Pirámide; existe la rama `titan/migracion-flujo-2026-12-04` sin PR.
- **Sitio.** El inventario `2026-12-06-02` dejó «publicación no confirmada». Medido hoy: la portada responde 200 con fecha del 5 de diciembre, `/motor/` responde 200 con código del PR #13 y `/bo/` con el del PR #15, los dos sin merge. El pizarrón ya tenía anotada la publicación (medición 87): canal sin leer.
- **Tienda demo.** El recibo `2026-12-05-08` dice que no hubo más envíos del formulario. Los marcadores de la notebook muestran cinco envíos en total: cuatro rechazados y uno que creó el pedido #100. El recibo `2026-12-05-09` cuenta los reintentos, no la cantidad.
- **Restos.** Quedaron dos unidades de systemd en estado fallido y la evidencia del piloto sigue en `/tmp` del host, que se borra al reiniciar.
- **Títulos y tareas viejos.** La página del piloto todavía se titula «primer pedido todavía sin comprobante». Las seis tareas siguen en bandeja, sin responsable, aunque la urgente ya tiene su PR.
- **Un Doc más fuerte que su archivo.** Según el cotejo, el Doc de la auditoría del PR #16 presenta los 47 sabotajes con menos reservas que Git. No lo releí yo.
- **De paso, de instancias anteriores.** `motor/package.json` no declara dependencias y cuatro archivos de prueba necesitan paquetes de OpenTelemetry: en un clon limpio no corren (`adaptador-otel.test.mjs` en `main`, y tres en el árbol del PR #12). El laboratorio del 2 de diciembre los pasó porque su copia tenía `node_modules` puesto a mano.

## No medido por mí

- **Los 47 sabotajes sobre el código corregido.** Los lancé sobre `1f6e65e` con un corredor más estricto (guarda exit, señal y conteos, y separa aserción de error de carga). Parcial leído a las 19:31:44 UTC: base 93 de 93; 7 de 47 hechos; 7 aplicados, 7 cazados por una aserción, 0 sin cazar. Los otros 40 no habían terminado al cerrar. Resultado en `/workspace/icca-auditoria-fable-20261207/salidas/sabotajes-pr17.json`.
- El estado actual de la tienda (pedidos, cupo de exportación, si llegó el correo): no manejé el Chrome de Abraham.
- La ejecución del ensayo sin Cloudflare, de workerd y de los tres falsadores de la matriz: sólo cotejé sus huellas.
- El dibujo del HTML en un navegador.
- Si se cambió la contraseña que se pegó en el chat.

## Lo que no se midió y era lo que importaba

Ningún dato real pasó por el motor. Todo número de ICCA sale de datos ficticios o de respuestas que el propio proyecto ya usó para ajustar reglas. El trabajo midió muy bien lo que tenía a mano y dejó quieta la única medición que cambia la decisión: un comercio real, con cobros y entregas de una fuente distinta de los pedidos.

## Lo que espera la decisión de Abraham

1. Mergear o no el #16 y después el #17. A favor: 84 de 84, 93 de 93 y 40, 20 y 0. En contra: nadie más leyó el código.
2. Escribir qué precio reemplaza a los USD 490 y corregir la demo.
3. Cambiar la contraseña del correo si todavía no se hizo.
4. Si se limpian los dos restos de la notebook y se copia la evidencia de `/tmp` a un lugar que no se borre.

## Evidencia cruda (verbatim)

Suites del motor, una copia limpia por commit:

```text
pr17rojo 934e33069a limpio publicacion exit 1 tests 9 pass 0 fail 9 skip 0 cancel 0 1.3 s
pr17 1f6e65e8c6 limpio publicacion exit 0 tests 9 pass 9 fail 0 skip 0 cancel 0 3.3 s
pr17 1f6e65e8c6 limpio acta-proyeccion exit 0 tests 33 pass 33 fail 0 skip 0 cancel 0 0.5 s
pr17 1f6e65e8c6 limpio suite-npm-test exit 0 tests 93 pass 93 fail 0 skip 0 cancel 0 20.7 s
pr17 1f6e65e8c6 limpio adaptador-otel exit 1 tests 1 pass 0 fail 1 skip 0 cancel 0 0.4 s
pr16 29cd5dca75 limpio suite-npm-test exit 0 tests 84 pass 84 fail 0 skip 0 cancel 0 13.6 s
pr16fix1 68ccea0597 limpio suite-npm-test exit 0 tests 69 pass 69 fail 0 skip 0 cancel 0 17.2 s
v030orig 5c1378e9c5 limpio suite-npm-test exit 0 tests 51 pass 51 fail 0 skip 0 cancel 0 14.6 s
main 036e88b9f6 limpio suite-npm-test exit 0 tests 38 pass 38 fail 0 skip 0 cancel 0 14.6 s
```

Commit rojo del PR #17, motivo por prueba:

```text
1 | asercion | esperado: SIN_ROJOS_E_INCOMPLETO | obtenido: SIN_ROJOS_EN_ESTA_BATERIA
2 a 8 | falta el comando | esperado: 0 | obtenido: 2
9 | asercion | esperado: 1 | obtenido: 2
```

Árbol del PR #12 (`6f905ea`), matriz, 60 respuestas y acta:

```text
pr12--auditar_flujo_test | exit 0 | 16.6 s | ['Ran 28 tests in 15.703s', 'OK']
pr12--fuente_postgres_test | exit 0 | 53.9 s | ['Ran 15 tests in 47.471s', 'OK']
pr12--observar_test | exit 0 | 18.9 s | ['Ran 31 tests in 13.512s', 'OK']
pr12--comprobante_reservas_test | exit 1 | 29.7 s | ['FAIL: test_12_ambos_productores_reales_y_misma_traza', 'Ran 12 tests in 25.090s', 'FAILED (failures=1)']
pr12--caso_observar_test | exit 1 | 7.2 s | ['FAIL: test_12_punta_a_punta_del_registro_al_recibo', 'Ran 14 tests in 2.262s', 'FAILED (failures=1)']
pr12--testigo-intento | exit 1 | 0.4 s | ['not ok 1 - tests/testigo-intento.test.mjs', '# tests 1', '# pass 0', '# fail 1', '# skipped 0']
Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@opentelemetry/sdk-trace'
matriz--banco | exit 0 | 15.7 s
matriz--csv_sha256 = 88a24dd091fcb09e057f8f36eb150dbe9f2cd28ec77849771bd8ce035d931ee2
ciego--filas = 60
main y 5c1378e: ERROR fila 57 (persona): era ROJO y la regla dijo VERDE
main y 5c1378e: TOTAL: 38 aciertos, 21 para revisar, 1 verdes falsos y 0 rojos falsos, sobre 60
29cd5dc y 1f6e65e: TOTAL: 40 aciertos, 20 para revisar, 0 verdes falsos y 0 rojos falsos, sobre 60
{"estado":"HISTORICA","referencia":"a34c966296589178d0756a2ef40c7291052eead57a5f4ffc0681b61ee9557867","mensaje":"Acta histórica: conservada sin emitir un dictamen nuevo."}
DICTAMEN: PENDIENTE
```

GitHub, PR #17: `get_reviews` devolvió `[]`; `get_review_comments` devolvió `totalCount 0`; `get_check_runs` devolvió `total_count 0`; `get_comments` devolvió `[]`.

Notebook (host), sólo lectura:

```text
0 timers listed.
icca-demo100-qa-1796516745.service loaded failed failed /usr/bin/python3 /tmp/icca-tn100-qa-tkfheJG2/lectura.py
icca-demo100-r2-1796516916.service loaded failed failed /usr/bin/python3 /tmp/icca-tn100-relectura-s10DRmT3/lectura.py
12-05_20:33 envio-orden
12-05_20:35 confirmacion-visible
12-05_21:00 preorden-controlada-sin-pago
12-05_21:04 medir-respuesta-tras-422
12-05_21:07 envio-con-correo-corregido
12-05_21:39 csv100_intento_autorizado
12-05_21:42 csv100_reintento_filtrado
```

Sitio público:

```text
https://icca-engine.com/ HTTP 200 | last-modified Sat, 05 Dec 2026 03:55:08 GMT
https://icca-engine.com/motor/ HTTP 200 | last-modified Wed, 02 Dec 2026 18:46:32 GMT
https://icca-engine.com/bo/ HTTP 200 | last-modified Sat, 05 Dec 2026 04:15:09 GMT
"offers":{"@type":"Offer","price":"490","priceCurrency":"USD","description":"Los tres primeros a USD 490; después USD 950. Re-corrida mensual USD 290."}
```

Pizarrón (servicio sqlite): `proyectos` tiene `gatehot59-star/icca-engine | anterior | se migra cuando se reanude`; `entregas` devolvió `[]`; en `reportes` desde el 5 de diciembre sólo estaban las filas 183 a 185, de otra instancia y sobre Kaggle.

Sabotajes, parcial:

```text
utc 19:31:44 | a04 listo: False
base {'exit': 0, 'senal': None, 'tests': 93, 'pass': 93, 'fail': 0, 'cancelled': 0, 'seg': 22.2, 'fallan': []}
hechas 7 de 47
aplicadas 7 | cazadas por asercion 7 | no cazadas [] | no aplicadas [] | sin asercion clara []
```

## Método de esta auditoría

Instrumentos: clon por HTTPS, `git log --name-status`, `node --test` con salida TAP, `unittest` de Python, PostgreSQL 16.16 del banco, SHA-256, lectura del pizarrón por su servicio, lectura del sitio público y dos verificadores de sólo lectura (cotejo de Docs y datos externos). Lo que escribí: una carpeta de trabajo propia en la notebook, este archivo, su Doc y la fila 186 del pizarrón. No toqué ramas, PR, la tienda ni el escritorio.

Rúbrica sobre los criterios que aplican a una auditoría: completitud 11 de 15, razonamiento 9 de 10, documentación 8 de 10, innovación 4 de 5, proceso 4 de 5. Total 36 de 45, o sea 80 de 100: **no llega al umbral de 90**. Deuda mía: los sabotajes sin terminar, mi salida cruda completa quedó en la notebook y no en Git, la tienda sin releer y la primera mitad de la conversación sin auditar.

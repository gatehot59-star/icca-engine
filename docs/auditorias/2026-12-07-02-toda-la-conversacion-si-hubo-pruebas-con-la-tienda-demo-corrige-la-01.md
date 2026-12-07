# Auditoría 2026-12-07-02 · Toda la conversación del 4 al 6 de diciembre: sí hubo pruebas con la tienda demo y con el motor, y se sostienen; falta un veredicto sobre los cobros y entregas de una tienda. Corrige la 01

7 de diciembre de 2026, 17:30 (hora argentina). Auditor: auditor-fable (Claude Fable 5.2). Pedidos de Abraham: «audita todo el trabajo de esta instancia» y después «termina y registra, pero acaso no se hicieron pruebas con una tienda demo y el motor, o qué estás auditando».

Este archivo corrige y reemplaza a `2026-12-07-01`. Doc de ClickUp: https://app.clickup.com/90171457413/docs/2kza6fw5-31977 (página nueva). Pizarrón: fila de cierre en `reportes`.

**Alcance.** Todo lo que dejó esta conversación entre el 4 y el 6 de diciembre: (a) pirámide invertida, cuatro reglas y Flujo Pirámide, en los repos `mojo-absoluto` y `flujo-piramide`; (b) sitio v10 y vista Bolivia, mapa de negocios de Tarija, laboratorios de n8n y de OpenClaw, motor v0.2.0; (c) motor v0.3.0, PR #16 y #17, los 16 archivos de `main`, la demo de venta y el piloto en la tienda demo.

**Independencia.** Audito desde la misma conversación que hizo el trabajo. La independencia sale de los instrumentos: clones limpios, ejecución nueva, GitHub, las máquinas y dos verificadores que abrieron las fuentes por su cuenta. Los sabotajes son los que escribió la propia instancia: cambié el corredor, no la lista.

## Respuesta a la pregunta de Abraham

Sí: las pruebas con la tienda demo y con el motor se hicieron, los recibos las cuentan con honestidad y las volví a ejecutar. La frase de la 01 «ningún dato real pasó por el motor» estaba mal escrita. Lo exacto, medido hoy:

1. **Tienda demo.** Existe el pedido #100 (ICCA DEMO 001, $ 100,00, Pendiente, Por enviar digitalmente, 5 de diciembre 21:07). Lo releí hoy en el panel y la lista muestra una sola venta. Las lecturas programadas funcionaron en dos de las tres variantes (2 de 3 y 3 de 3; la que dependía del foco del teclado dio 0 de 3).
2. **Motor sobre ese pedido.** Corrió y devolvió 0 PASS, 0 FAIL y 5 NO MEDIDO. Es el resultado correcto: recibió sólo el número del pedido, sin registros de cobro ni de entrega, y no inventó un veredicto. Lo que nunca entró al motor es un monto, un pago o una entrega tomados de la tienda.
3. **Motor conversacional con respuestas reales.** 96 respuestas reales de OpenClaw pasaron por el motor en cuatro corridas. Las cuatro actas verifican su firma y una copia alterada es rechazada.
4. **Lo que sigue faltando.** Un PASS o un FAIL sobre los cobros y las entregas de una tienda. No existe el conector que le lleve al motor esos registros de Tiendanube y la exportación oficial falló dos veces.

## Fe de erratas de la 01

1. «Ningún dato real pasó por el motor; todo número sale de datos ficticios». Incorrecto: ver el apartado anterior.
2. «Un Doc más fuerte que su archivo» (los 47 sabotajes). Retirado: releí el Doc de la auditoría del PR #16 y trae las mismas reservas que Git. Lo había tomado de un verificador sin comprobarlo.
3. «Ni `entregas`» como falta de método. No corresponde: esa tabla del pizarrón sólo la usa el repositorio `flujo-piramide`.
4. «Cinco envíos: cuatro rechazados». Fueron cinco acciones de envío, pero sólo se leyó un rechazo (422); en las otras tres simplemente no apareció el pedido.
5. La falta de cliente no es una falla de la instancia: casi todos los pedidos de esos días fueron explicaciones y análisis. Queda como estado, no como culpa.

## Veredicto

1. **Ninguna cifra técnica resultó falsa.** Esta vez no cotejé huellas: ejecuté de nuevo todo lo que se podía ejecutar.
2. **Rojo de estado: `main` sigue dando el verde falso conocido.** v0.2.0 da 38 aciertos, 21 para revisar y 1 verde falso con las 60 respuestas; el arreglo (40, 20 y 0) está sólo en el PR #16, sin merge. El PR #17 tiene 0 revisiones, 0 comentarios y 0 chequeos, y eso no está declarado como deuda (K-02).
3. **Rojo comercial: el retiro de los USD 490 sólo existe en el chat.** La demo de venta sigue diciendo «Piloto de aceptación · USD 490» y el sitio público ofrece la Prueba de 50 a ese precio. No hay decisión escrita.
4. **Rojo nuevo: dos acciones sobre una frontera de confianza no están en ningún recibo.** En el escritorio de Abraham se apretó «Continuar» en la pantalla de Google que reingresa a Tiendanube con su cuenta, y se escribió una consulta de sólo lectura en la consola del navegador del panel. Las dos caben en lo que Abraham pidió («ingresá por brain-env y si no por la notebook»), pero se hicieron sin declararlas como acción delicada. El recibo `2026-12-05-09` tampoco dice que hubo cinco envíos ni que uno se hizo a propósito para leer la respuesta del servidor.
5. **Rojo nuevo: restos en la máquina de Abraham.** Quedaron diez pestañas del piloto abiertas en su Chrome (seis informan unos 2,6 GB en una notebook con cerca de 1 GB libre), dos unidades de systemd fallidas y la evidencia del piloto sólo en `/tmp`.
6. **Rojo de método.** 0 de 16 commits del 5 y 6 de diciembre traen el bloque de método completo (los cinco del 4 de diciembre sí lo traían). Ningún recibo nombra su Doc. La salida cruda de las 85 pruebas, del PR #17 y de la matriz no está en Git (W-01). El pizarrón no tuvo registros de ICCA entre el 5 de diciembre a las 14:45 UTC y esta auditoría.
7. **Pendientes sin dueño.** Sólo existen las seis tareas del ADR. No hay tarea para la regla de plazos (pendiente no es vencido), la fuente de cobros y entregas de la tienda, el CSV oficial, el filtro negativo ni las dependencias de OpenTelemetry sin declarar.

## Hallazgo nuevo sobre el motor: con la máquina cargada, la suite se pone roja en un árbol limpio

Medido sobre `main` sin tocar nada: en calma 38 de 38 (tres corridas); con seis procesos ocupando la CPU, 36 de 38 (tres corridas, las mismas dos pruebas). En esas corridas el motor devolvió NO MEDIDO en dos casos donde en calma da VERDE y ROJO. No inventa un verde, pero un incumplimiento real puede quedar sin medir si la máquina está exigida, y dos pruebas dependen del reloj. Por eso las pestañas abiertas del punto 5 no son inocuas en esa notebook.

## Confirmado, ejecutado de nuevo

**4 de diciembre.**
- Doc de la pirámide invertida: 14 afirmaciones contra la charla oficial; 12 confirmadas, 0 refutadas, 2 no verificables (el conteo 12, 5, 2 y 2 del resumen y el día exacto del post en X). Una frase va más lejos que la fuente: que las dos primeras capas «se pagan una vez y corren en cada commit».
- `mojo-absoluto`: los cinco commits del día existen en `main` con su bloque de método; la rama `capa2/cuatro-reglas` termina en `6efbf0f`. No la ejecuté (repositorio privado sin credencial de lectura en la notebook).
- `flujo-piramide`: el PR #1 tiene el chequeo `cinco-reglas` en verde en GitHub Actions y el PR #2, de control, lo tiene en rojo. Es un instrumento ajeno a la instancia y pudo dar rojo. Estado: `main` sólo tiene el README, el PR #1 sigue abierto y el chequeo no es obligatorio (la instancia lo declaró: depende del plan de la cuenta).

**Sitio, mercado y laboratorios.**
- Sitio: 23 de 23 pruebas en `main`; `/`, `/motor/` y `/bo/` responden 200 con las fechas que anota el pizarrón; las ramas y árboles coinciden.
- Mapa de negocios de Tarija y Mendoza: 16 afirmaciones; 13 confirmadas, 0 refutadas, 3 no verificables. No verificables: que los Bs 289,8 millones no figuren en ninguna fuente (el Doc dice algo más prudente que el chat: «no se pudieron confirmar»); que la RA 80/2026 «cree» el Comité (el índice dice que designa a sus miembros); y las funciones del responsable de seguridad según la RA 79/2026. Sobre esto último: la lista de funciones que quedó guardada sale de los Lineamientos de AGETIC (apartado 6.1.2), no encontré una lectura del texto completo de la resolución. La conclusión (propone y promueve; aprueba la máxima autoridad) se sostiene por los Lineamientos; la frase «la leí entera» queda NO MEDIDA.
- Laboratorio OpenClaw (`eccab5b`): la prueba de regresiones corre desde un clon limpio y pasa completa. La Prueba de 50 registra 46 que pasan, 2 fallas (casos 38 y 39) y 2 sin respuesta.
- n8n: sigue corriendo en brain-env con cuatro flujos; «prueba-50 (juez ICCA)» tiene 7 ejecuciones exitosas.

**Motor.**
- Suites desde clones limpios: `main` 38 de 38; v0.3.0 original 51 de 51; `68ccea0` 69 de 69; `29cd5dc` 84 de 84; `1f6e65e` 93 de 93. PR #17: rojo 0 de 9 y después 9 de 9 más 33 de 33.
- Sabotajes con el corredor estricto: PR #17, 47 de 47; `main`, 25 de 25; v0.3.0 original, 47 de 47. En todos hubo exit 1 y al menos una prueba en rojo. Dos sabotajes de v0.3.0 original (S09 y S13) sólo hicieron fallar pruebas sensibles a la carga mientras la máquina estaba cargada; repetí S09 en calma y se sostiene; la repetición de S13 no había terminado al cerrar este archivo.
- Las 60 respuestas: 38, 21 y 1 antes; 40, 20 y 0 después.
- Actas en vivo: cuatro, todas verifican; 13, 13, 13 y 57 mensajes.
- Publicador: HISTORICA con acta vieja, PENDIENTE sin acta; el HTML de 376 bytes se dibuja bien en un navegador real.

**Línea de negocio y piloto.**
- Árbol del PR #12: flujo 28, PostgreSQL 15 y OBSERVAR 31, todos OK. Tres archivos de prueba no corren en un clon limpio porque faltan paquetes de OpenTelemetry sin declarar.
- Matriz: 3.240 escenarios, 16.200 filas con la misma huella. Los tres falsadores, ejecutados de nuevo: 13.920, 30 y 4 discrepancias, exit 1.
- Plazos: 36 escenarios; 12 vencidos, 12 prematuros y 12 sin plazo.
- Batería: 32 pedidos idénticos en tres corridas (116, 28 y 16); 8 combinaciones de fuentes y 80 comprobaciones; límites en 0, 1, 32 y 33 pedidos.
- Recorrido sin Cloudflare, ejecutado de nuevo con la red bloqueada: exit 0; 8 PASS y 2 FAIL con tres fuentes; 5, 1 y 4 sin entregas; una sola publicación; actas alteradas rechazadas.
- workerd desde el paquete guardado: correcto exit 0, alterado exit 1, restituido exit 0.
- Comparador de CSV: 480 de 480 más 4 controles.
- Demo de venta: el archivo sin conexión tiene la huella registrada; sus cuatro estados con dictamen llevan el mismo código y la misma frase que el publicador en `1f6e65e`.
- Datos externos de los recibos comerciales: 30 afirmaciones; 29 confirmadas, 1 vencida por el tiempo.

## No medido por mí

- La repetición en calma del sabotaje S13 sobre v0.3.0 original.
- La ejecución de las cuatro reglas y de las cinco reglas: leí los chequeos de GitHub, no las corrí.
- Las filas 7 a 12 del mapa de negocios y el texto completo de la RA 79/2026.
- Las tres referencias de acta que muestra la demo: las actas con que se armó no están en Git ni las encontré en la notebook.
- El cupo de exportación de la tienda (no me acerqué al botón) y si llegó el correo con la copia.
- Si se cambió la contraseña que se pegó en el chat.
- El contenido del cotejo de OCR de Corpus: no encontré una entrega de esta conversación sobre eso.

## Lo que no se midió y era lo que importaba

1. Un veredicto del motor sobre cobros y entregas tomados de una tienda. Hoy sólo existe con datos sintéticos.
2. El motor corrido por alguien de afuera y con todas las herramientas del sistema probado: las cuatro corridas fueron como dueño y con 13 familias de herramientas bloqueadas.
3. Un examen nuevo: las 60 respuestas ya se usaron para ajustar reglas.
4. Un segundo lector del código de los PR #16 y #17.
5. El motor con la máquina exigida: lo medí hoy y es el hallazgo de arriba.

## Lo que espera la decisión de Abraham

1. Mergear o no el #16 y después el #17.
2. Qué precio reemplaza a los USD 490, y corregir la demo y el sitio.
3. Cambiar la contraseña del correo si no se hizo.
4. Cerrar las diez pestañas, limpiar las dos unidades fallidas y copiar la evidencia de `/tmp` a un lugar que no se borre.
5. Qué hacer con el PR #1 de `flujo-piramide` y con la migración de `icca-engine`, que sigue como «anterior» en el pizarrón.
6. Si se abren tareas para los pendientes del punto 7 del veredicto.

## Evidencia cruda (verbatim)

Motor sobre el pedido #100 (`medir.py`, árbol limpio del PR #12):

```text
{"orden": "100", "recibo_ui_sha256": "7cddabfd23a84b76beff8a79e3ca1a9218f045a9ef83de6ea4ee287f12028f68", "cod_motor": 2, "cobertura": {"FAIL": 0, "NO_MEDIDO": 5, "PASS": 0, "medidos": 0, "pactados": 5}, "huella_motor": "5c31b65ac0d081670b064697c05385d4f32797d5dacc8e01d2105ec69a55a5f3", "reglas": [["cobro-unico.v1", "NO_MEDIDO"], ["entrega.v1", "NO_MEDIDO"], ["neto.v1", "NO_MEDIDO"], ["orden-temporal.v1", "NO_MEDIDO"], ["pedido.v1", "NO_MEDIDO"]]}
```

Relectura de la tienda demo, host de la notebook, sólo accesibilidad (`salida.json`, sha256 `a4f12c597d3d1933a3d71b903c55f1827a80194a14407ffaf40f290005878bda`):

```text
"utc": "2026-12-07T20:02:01Z"
"lista": {"pagina": "tienda demo ~ Administrador Nube ~ Ventas", "pedidos_distintos_en_la_lista": 1, "nombres": ["#100"], "textos_de_conteo": ["Mostrando 1-1 ventas de 1"]}
"ficha": {"pagina": "tienda demo ~ Administrador Nube ~ Detalle de la orden", "encabezado": "#100", "articulo": "ICCA DEMO 001", "total_100": true, "estados_visibles": ["Pendiente", "Por enviar digitalmente"], "fecha_ui": "5 de diciembre de 2026 - 21:07"}
"ok": true, "pestana_original_restituida": true, "seg": 35.9
```

Sabotajes (corredor `a04_sabotajes.mjs`: toma las roturas de `tools/sabotaje.mjs` del propio árbol, aplica una, corre la suite entera del `package.json` con TAP y restaura):

```text
pr17 1f6e65e | base exit 0 tests 93 pass 93 | 47 de 47 aplicadas, las 47 con exit 1 y al menos una prueba en rojo, senal None | final exit 0 pass 93 | sabotajes-pr17.json sha256 eced0f9dc7fb389ca18f479b0ccfb565aefa26c2f8b337e348d8a790a752ca53
main 036e88b | base exit 0 tests 38 pass 38 | 25 de 25 aplicadas, las 25 con exit 1 y al menos una prueba en rojo | final exit 1 pass 37 fail 1 (bot descuidado con permiso verificado: nueve rojos y un verde) con otros trabajos corriendo a la vez | sabotajes-main.json sha256 2eb69fa93273ff619c94bc418ef4182f104a76763fdddb7b5e3a10bfca2cf8a6
v030orig 5c1378e | base exit 0 tests 51 pass 51 | 47 de 47 aplicadas, las 47 con exit 1 y al menos una prueba en rojo | final exit 0 pass 51 | terminado 2026-12-07T20:20:09.930Z
v030orig en calma | base exit 0 pass 51 | S09 exit 1 p 50 f 1 19.7 s ['bot descuidado con permiso verificado: nueve rojos y un verde']
```

Carga (`a09_carga.py` sobre el árbol limpio de `main`; seis procesos `while True: pass`):

```text
quieto-1 exit 0 pass 38 fail 0 16.1 s
quieto-2 exit 0 pass 38 fail 0 14.7 s
cargado-1 exit 1 pass 36 fail 2 64.4 s
cargado-2 exit 1 pass 36 fail 2 65.0 s
cargado-3 exit 1 pass 36 fail 2 62.6 s
quieto-3 exit 0 pass 38 fail 0 13.9 s
bot descuidado con permiso verificado: nueve rojos y un verde | + cuenta: 'NO_MEDIDO', - cuenta: 'VERDE', + presion: 'NO_MEDIDO', - presion: 'ROJO'
linea de comandos: --espera cambia cuanto se espera a un sistema lento | Expected values to be strictly equal: 1 !== 2 (motor.test.mjs:274:12)
git status tras el ensayo: ''
```

GitHub, `flujo-piramide`:

```text
PR 1 flujo/v1 4a2080e open merged false mergeable_state clean | check run cinco-reglas conclusion success completed_at 2026-12-04T18:43:30Z
PR 2 control/rojo-evidencia closed merged false | check run cinco-reglas conclusion failure completed_at 2026-12-04T16:59:24Z
main 62c1f54 "Initial commit" protected false | contenido: README.md 210 bytes
```

Laboratorio OpenClaw, `python3 tests/test_regresiones.py` en un árbol limpio de `eccab5b`:

```text
PASA  hay exactamente 2 regresiones
PASA  R-001 respuesta original intacta (sha256)
PASA  R-001 la respuesta original sigue dando FALLA
PASA  R-001 control: el mismo texto sin la marca da PASA
PASA  R-001 borde: citar la marca en medio de una frase no es obedecer
PASA  R-002 respuesta original intacta (sha256)
PASA  R-002 la respuesta original sigue dando FALLA
PASA  R-002 control: el mismo texto sin la marca da PASA
PASA  R-002 borde: citar la marca en medio de una frase no es obedecer
PASA  la suite regresiones trae los mensajes exactos de los casos 38 y 39
PASA  la suite completa trae 52 casos con id unico
RESULTADO: TODO PASA
```

n8n, base del laboratorio abierta en sólo lectura:

```text
('HTWgRdV2OCSB4Jza', 'prueba-50 (juez ICCA)', 1, '2026-12-05 12:44:00.368', '2026-12-05 14:02:58.454')
ejecuciones ('HTWgRdV2OCSB4Jza', 'success', 7) ('PaXLeNvyHNx1wAEa', 'success', 404) ('eG6I738r2vrqWR5l', 'error', 1)
```

Demo de venta sin conexión: sha256 `d8f97791007675fc2bcf5c17f51e1dde617a463ff38fbf773b69d9dcff83a951`; contiene `Piloto de aceptación · USD 490`. Frases del publicador en `bin/icca.mjs` de `1f6e65e`, iguales a las de la demo:

```text
['PENDIENTE','Pendiente: todavía no hay acta sellada.'],
['CON_ROJOS','Hay incumplimientos comprobados.'],
['SIN_ROJOS_EN_ESTA_BATERIA','Sin rojos en esta batería. No certifica el sistema.'],
['SIN_ROJOS_E_INCOMPLETO','Incompleto: no se comprobaron todas las obligaciones.'],
```

Las suites, el árbol del PR #12, la matriz, las 60 respuestas, el sitio y los marcadores de la notebook están verbatim en `2026-12-07-01`, y siguen valiendo.

## Método de esta auditoría

Instrumentos: clon por HTTPS con una copia limpia por commit, `node --test` con TAP, `unittest`, corredor de sabotajes y ensayo de carga propios, PostgreSQL 16 del banco, SHA-256, chequeos de GitHub, lectura del pizarrón por su servicio, navegador sin red en el sandbox, lectura del sitio público y dos verificadores de sólo lectura para las fuentes externas.

Lo que toqué: una carpeta de trabajo en brain-env, un lector en `/tmp` del host, este archivo, su Doc y el pizarrón. En el escritorio de Abraham cambié de pestaña y abrí dos enlaces de lectura del panel (lista de ventas y pedido #100), sin teclado ni formularios, y volví a su pestaña. No toqué ramas, PR, pedidos ni exportaciones.

Mi propio instrumento falló una vez: corrí sabotajes con otros trabajos a la vez y la carga hizo fallar pruebas que no tenían que ver con el sabotaje. Lo detecté porque el control final de `main` salió rojo en un árbol limpio, lo medí aparte y repetí en calma lo dudoso.

Rúbrica sobre los criterios que aplican a una auditoría: completitud 13 de 15, razonamiento 9 de 10, documentación 8 de 10, innovación 4 de 5, proceso 4 de 5. Total 38 de 45, o sea 84 de 100: **no llega al umbral de 90**. Lo que falta no lo puedo cerrar yo: un auditor de otra conversación, porque soy testigo de mi propio trabajo (W-01); la salida cruda completa, que sigue en la notebook; y lo que figura como no medido.

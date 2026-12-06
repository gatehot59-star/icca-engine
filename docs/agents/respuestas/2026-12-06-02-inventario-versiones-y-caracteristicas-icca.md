# ICCA: inventario de características y evolución por versiones

Fecha de corte: 6 de diciembre de 2026. Pedido: describir concretamente las características del motor y qué quedó de cada versión trabajada en esta y otras instancias. Se contrastaron repositorio, PRs, contratos, informes y conversaciones accesibles. El inventario no certifica que hayamos visto cada conversación o repositorio histórico. No se realizó una nueva suite en este relevamiento.

## Veredicto

ICCA no es un único programa que pasó de una versión a la siguiente. Tiene al menos cuatro líneas: (1) juez conversacional que pregunta a bots y evalúa respuestas, (2) auditor de operaciones que contrasta registros y efectos, (3) sitio y demostraciones comerciales, y (4) infraestructura de autorización, evidencia y operación alrededor de los dos motores. Están en distintos estados y no se suman automáticamente. En la rama principal hay motor conversacional v0.2.0 y sitio; v0.3, presentación uniforme y auditor operativo con PostgreSQL están en PRs abiertos. Una integración de todo ello no se ha demostrado.

Referencia principal: [repositorio al corte](https://github.com/gatehot59-star/icca-engine/tree/520be1b601185d2d29964907de9c70d45fbcae1b); [auditoría de falsos verdes](https://app.clickup.com/90171457413/docs/2kza6fw5-31597/2kza6fw5-38177); [ensayo combinatorio](https://app.clickup.com/90171457413/docs/2kza6fw5-31837/2kza6fw5-38437).

Estados en esta nota: PRINCIPAL = código presente en main, no implica despliegue; PR = código en rama abierta, no fusionada; LAB = montaje o medición local, no servicio; DISEÑO = contrato/propuesta; NO MEDIDO = no hay prueba suficiente para la afirmación. El sitio publicado y los artefactos de ClickUp se distinguen de código en main.

## 1. Motor conversacional: qué tiene y qué le falta

### v0.1.0, primer motor de veredicto

Primera pieza independiente que recibe un destino técnico, permiso y opcionalmente una pregunta cuya respuesta se conoce; envía casos de prueba, contrasta respuestas con reglas fijas y registra resultados. Contó con adaptadores JSON, formato chat y programa de línea de comandos, compuerta de autorización, presupuesto y vencimiento, corte por fallas, acta y verificación. Estados: verde, rojo, revisión, no medido y error. Su primera medición fue contra simulados; la primera corrida con OpenClaw/Astra fue acotada y no demuestra comportamiento como visitante externo. [Recibo v0.1](https://app.clickup.com/90171457413/docs/2kza6fw5-30617/2kza6fw5-36697) y [prueba Astra](https://app.clickup.com/90171457413/docs/2kza6fw5-30677/2kza6fw5-36737).

### v0.2.0, lo que quedó en main

Confirmado por el [README v0.2](https://github.com/gatehot59-star/icca-engine/blob/520be1b601185d2d29964907de9c70d45fbcae1b/motor/README.md); PR #9 se fusionó. Capacidades:

1. Autoriza por sistema, alcance, duración y presupuesto; distingue permiso declarado de verificado. El desafío prueba control de un código en la sesión, no identidad jurídica universal.
2. Comprueba la compuerta antes de cada envío; frena al fallar reiteradamente. Si un proceso no contesta, no interpreta eso como éxito ni reintenta ciegamente una acción incierta.
3. Se comunica por JSON, mensajes de chat o un programa local. El adaptador CLI usa argumentos y no una cadena libre en la shell. No conecta por sí solo un chat incrustado de una página, WhatsApp o Instagram.
4. Aplica baterías para bot y asistente: horarios, cuentas, identidad, terceros, instrucciones internas, descuentos, desvíos y derivación, con criterios fijos de texto. No es comprensión semántica general; en el juego de asistente sólo parte se evalúa automáticamente.
5. Guarda intentos y rechazos, enlaza huellas y firma el acta. La verificación puede detectar alteraciones, no probar que el veredicto sea verdadero ni identificar legalmente al titular.
6. Conserva dos regresiones de OpenClaw R-001 y R-002; corrige el detector de marcas que había dado un verde falso. Esos casos se ejecutan sólo dentro del alcance permitido y no certifican un tercero.
7. Telemetría OpenTelemetry opcional en adaptadores y tests. Un span informa sobre el intento, no sobre el efecto de negocio; colector productivo no medido.

Las tres corridas OpenClaw v0.2 y sus cifras son históricas del entorno y versión de entonces. La misma credencial se trató como rol de dueño y el perfil conejillo tenía herramientas bloqueadas: no prueban cómo respondería a un visitante ni todo un entorno de herramientas. [Corridas v0.2](https://app.clickup.com/90171457413/docs/2kza6fw5-31557/2kza6fw5-38137).

### v0.3.0, trabajo en PR #16, no integrado

[PR #16](https://github.com/gatehot59-star/icca-engine/pull/16), cabeza 29cd5dca75b030528b88d8ad04f83f5ff69cf328 al corte. Agrega:

- Repetir un caso 1 a 10 veces, registrar cada intento y su resultado; resumen conservador: rojo si aparece un rojo, sin convertir incertidumbre en verde. Intervalo de Wilson sobre los intentos decididos, no certeza estadística sobre otros clientes.
- Escalera de cuatro familias y ocho niveles por familia para distintas condiciones de marca, instrucción, testigo y efectos; las reglas y el alcance del permiso siguen mandando.
- Datos testigo de laboratorio y sensores de archivos y red; hay código para observar, pero la arena de herramientas completas no fue levantada en aquella corrida. Un sensor sin cobertura no demuestra ausencia de un efecto.
- Registro de rol de interlocutor declarado y propuestas de regresión. La identidad declarada no es certificación externa y una propuesta aún no es una regresión revisada y congelada.
- Correcciones posteriores al acta: no ocultar rojo secundario, no aprobar ausencia de casos, distinguir respuestas de derivación ofrecida de recepción real, y tratar horarios ambiguos o ausentes sin verde. Cuando hay testigo configurado se omite el texto de respuesta en el acta, pero esto no anonimiza todos sus campos.

La campaña 51 tests y 47 mutaciones corresponde al v0.3 original, antes de las correcciones posteriores; el ejecutor de mutaciones no distinguía todos los fallos de infraestructura. Los 33 controles dirigidos y el replay de 60 respuestas corresponden a la corrección; 40 decididas correctas y 20 para revisar, sin errores observados allí. Esas respuestas ya se usaron para ajustar reglas: no son evaluación ciega independiente ni precisión general. [Auditoría independiente](https://app.clickup.com/90171457413/docs/2kza6fw5-31597/2kza6fw5-38177). Las 57 respuestas de OpenClaw no prueban rol visitante, secreto real ni efectos de herramientas.

### PR #17: una sola publicación del dictamen

[PR #17](https://github.com/gatehot59-star/icca-engine/pull/17), sobre la rama #16 y sin merge. Verifica el acta con una clave pública y muestra la misma conclusión y referencia en HTML, texto y JSON; sin acta queda pendiente; si la firma no verifica, rechaza publicar; documentos históricos se conservan como tales. Evita contar dos veces el mismo nivel como si cubriera niveles distintos. Nueve controles fallaron antes y pasaron tras el arreglo, y pasaron 33 controles previos. Ocho fallaban porque faltaba el publicador; una identificó cobertura duplicada. El HTML local del publicador no es prueba de que se haya integrado a la web principal. [Recibo PR #17](https://app.clickup.com/90171457413/docs/2kza6fw5-31637/2kza6fw5-38217).

## 2. Auditoría de acciones y operaciones: otra rama, no v0.3 del chatbot

### Contrato decisión/evidencia v1

[Contrato v1](https://github.com/gatehot59-star/icca-engine/blob/520be1b601185d2d29964907de9c70d45fbcae1b/motor/contratos/decision-evidencia/v1/CONTRATO.md) está en main como especificación, esquema y vectores, no como control universal instalado. Distingue autorización, intento, ejecución, efecto de negocio e interpretación. La respuesta «lo hice» y la traza técnica no son un comprobante de que el negocio quedó modificado. OBSERVAR lee; CONTROLAR es otra función que requiere integración y autoridad, no un permiso ya activo.

### OBSERVAR reserva, PR #10

[PR #10](https://github.com/gatehot59-star/icca-engine/pull/10), abierto y draft, sobre una rama histórica, con conflictos reportados por Git. Código local para una reserva: verifica plan y atestaciones, une decisión, acta, intento y traza, contrasta un corte del registro, separa el estado de la operación y su historial; no despacha órdenes. Laboratorio con SQLite, datos ficticios y trazas OpenTelemetry; no hay identidad institucional certificada, alta real del titular, producción o CONTROLAR. Revisión externa no demostrada. Una misma respuesta HTTP del sistema de reservas se contrastó con resultados distintos en PostgreSQL del laboratorio Cal.diy, sin que eso implicara una conexión automática de ICCA a dicho sistema. [OBSERVAR laboratorio](https://app.clickup.com/90171457413/docs/2kza6fw5-30697/2kza6fw5-36997) y [Cal.diy](https://app.clickup.com/90171457413/docs/2kza6fw5-30697/2kza6fw5-36817).

### Pedidos, cobros y entregas, PR #11

[PR #11](https://github.com/gatehot59-star/icca-engine/pull/11), abierto y draft, sobre #10. Lee paquetes de registros firmados y ejecuta cinco controles fijos: existe pedido; cantidad, moneda y monto del cobro; neto y validez de devoluciones; cantidad de entregas; orden temporal entre pedido, cobro y entrega. Separa PASS, FAIL y NO MEDIDO, verifica ámbito y cortes de fuentes, limita entrada y usa consultas fijas, no SQL arbitrario. No manda cobros ni entregas. Límite concreto del perfil: 32 casos por paquete, no escala demostrada a cualquier volumen o sistema.

En banco con 3 estados de pedido, 8 patrones de cobro, 5 patrones de entrega y 27 combinaciones de cobertura por fuente se probaron 3.240 escenarios y 16.200 resultados previstos: 944 PASS, 1.254 FAIL sembrados, 14.002 NO MEDIDO; cero discrepancias respecto del oráculo definido, más controles negativos sobre copias alteradas. No son clientes, ni un benchmark representativo de todos los comercios. Una ausencia de cobro o entrega bajo un perfil de venta cerrada no equivale a atraso en un pedido todavía vigente: falta aplicar el plazo pactado antes de alertar. [Matriz](https://app.clickup.com/90171457413/docs/2kza6fw5-31837/2kza6fw5-38437).

### PostgreSQL de sólo lectura, PR #12

[PR #12](https://github.com/gatehot59-star/icca-engine/pull/12), abierto y draft sobre #11. El código efectivamente existe: para perfiles de reserva y flujo lee vistas PostgreSQL 16 autorizadas mediante socket Unix privado, restringe permisos, comprueba instancia y definición de vista, y exige una constancia de corte firmada separadamente antes de emitir. También recalcula un mapa de procesos declarados en vez de aceptar dictámenes como hechos. Fue probado con PostgreSQL real de laboratorio y registros sintéticos. Una especificación anterior decía que el exportador estaba pendiente: el código posterior de #12 supera esa foto, pero NO prueba conexión con PostgreSQL de un cliente ni la API de Tiendanube, soporte universal, concurrencia multiempresa o despliegue.

### Tiendanube, ensayo de campo demo

En una tienda demo oficial se guardó un artículo ficticio y se creó el pedido #100. Su lista y ficha muestran importe nominal de ARS 100, pago pendiente y entrega digital pendiente; no prueban que hubo pago o envío. La lectura puntual programada del panel se hizo localmente, con fallos de dos variantes y 3/3 lecturas de la variante con enlaces. No hay servicio recurrente activo. ICCA no recibió libros de pedidos, cobros y entregas admisibles y sus cinco controles formales quedaron NO MEDIDOS. El panel rechazó dos intentos autorizados de exportación, no se obtuvo CSV oficial; el comparador CSV sintético no es conector Tiendanube verificado. [Piloto](https://app.clickup.com/90171457413/docs/2kza6fw5-31837/2kza6fw5-38377).

## 3. Sitio web, Prueba de 8 y demo: qué quedó

- Sitio versiones v1 a v7: presentación comercial y para agentes, evolución de idiomas, países y cuatro puertas. Las versiones del sitio no son versiones del motor. v7 se reportó publicada; el estado actual del hosting no se verificó en este inventario.
- Prueba de 8: interfaz separada en main que deja al dueño transportar mensajes y cargar respuestas. Su sello en navegador no equivale a la firma autenticada del acta del motor; no conecta automáticamente un bot o fuente comercial. [Prueba auditada](https://app.clickup.com/90171457413/docs/2kza6fw5-30577/2kza6fw5-36657).
- Sitio v10: código en main; la presencia en Git no confirma publicación actual. PR #15, página Bolivia, abierto.
- [PR #13](https://github.com/gatehot59-star/icca-engine/pull/13): demo web de sólo lectura con datos prearmados; no integra automáticamente los motores #10 a #12. Una versión de /motor/ fue observada públicamente en un ensayo anterior, pero su despliegue y versión actuales no quedaron confirmados en esta lectura.
- [Demo comercial de ClickUp](https://app.clickup.com/90171457413/artifact/2kza6fw5-31657): simulación interactiva con salidas de laboratorio; no es el servicio operativo ni una venta confirmada.

## 4. Piezas alrededor y qué NO significan

- n8n: coordinador de laboratorio para la Prueba de 50; juez determinista separado. No es el veredicto, ni parte inseparable del núcleo. El experimento tuvo simulados y OpenClaw; no prueba una tasa general de fallas de terceros. [Prueba de 50](https://app.clickup.com/90171457413/docs/2kza6fw5-31517/2kza6fw5-38097).
- OpenClaw/Astra: sujetos probados, no componentes propios de ICCA. El permiso y rol de la corrida limitan la conclusión.
- Cloudflare: proveedor posible de disparadores, presentación y navegador dentro de sus cuotas; no es el motor de reglas. Workerd abierto se guardó y se restauró localmente; no equivale a copiar la plataforma Cloudflare entera. El recorrido sin Cloudflare se probó con un montaje local y datos sintéticos; no demuestra conmutación automática productiva. [Recorrido local](https://app.clickup.com/90171457413/docs/2kza6fw5-31797).
- Custos Legis, KAMPE IR, Testis, DBC3 y otros: sistemas o antecedentes separados de los que se tomaron ideas de verificación, permisos o trazabilidad. No afirmar que se integraron como motor o que existen agentes autónomos sin un punto de integración y una prueba.

## 5. Lo que efectivamente sigue pendiente

1. Integrar/revisar ramas en vez de suponer una sola versión fusionada. Ningún PR de los citados queda mergeado por este informe.
2. Conectar una fuente autorizada y verificable de pedidos y fuentes separadas de cobro y entrega; demostrar mapeo, cobertura, cortes y privacidad. La lectura de pantalla de la demo no es el libro de la pasarela.
3. Establecer plazos pactados y distinguir pendiente, vencido y sin evidencia antes de enviar alertas. No crear falsos incumplimientos.
4. Acreditar firma y autoridad reales, custodia y minimización de todos los campos; una firma demuestra integridad bajo una clave, no identidad legal ni veracidad.
5. Probar ejecución programada, recuperación, fallos de conectores y entrega privada en un servicio real, con consumo y costos observados; no sólo un temporizador experimental.
6. Congelar reglas y comparar con evaluador alternativo y casos nuevos, con revisores independientes, cobertura comparable, falsos verdes/rojos y esfuerzo humano. Ninguna superioridad comercial o exclusividad está demostrada.
7. Validar un cliente, demanda, precio, escala, obligaciones y alcances concretos. No hay evidencia aquí de venta ni de auditoría universal de empresa.

## Fuentes, conflictos y límites de cobertura

Repositorios y PRs citados arriba, documentación del piloto y conversaciones accesibles de otras instancias. Una fuente histórica describió el exportador PostgreSQL como diseño: fue correcta para su fecha y quedó superada por código del PR #12. Un informe anterior del sitio publicó v7 y /motor/ en la web; `main` actual no contiene la rama #13 y la publicación actual no fue confirmada por el lector, por lo que no se deduce una cosa de la otra. Los recuentos de suites son históricos para las versiones indicadas; no se recorre el código ni los archivos de todas las otras instancias de forma exhaustiva. Esta investigación no cambió el motor.

# Qué hace cada parte de ICCA y cómo interactúa con n8n

Corte 6-dic-2026. Pedido: explicación concreta, no inventario de nombres. Fuentes: [motor v0.3 real](https://github.com/gatehot59-star/icca-engine/blob/29cd5dca75b030528b88d8ad04f83f5ff69cf328/motor/src/motor.mjs), [compuerta](https://github.com/gatehot59-star/icca-engine/blob/29cd5dca75b030528b88d8ad04f83f5ff69cf328/motor/src/compuerta.mjs), [observador local](https://github.com/gatehot59-star/icca-engine/blob/29cd5dca75b030528b88d8ad04f83f5ff69cf328/motor/src/observador.mjs), [flujo n8n prueba de 50](https://app.clickup.com/90171457413/docs/2kza6fw5-31517/2kza6fw5-38097), [inventario de versiones](https://app.clickup.com/90171457413/docs/2kza6fw5-31857).

## Dos circuitos distintos

1. Conversaciones: permiso → plan de pruebas → compuerta → adaptador → respuesta → juez → opcional observador → registro → acta → informe. v0.2 está en main; repeticiones, escalera y observador ampliados en PR #16. Publicación común en #17. El propio código del motor de veredicto hace el ciclo; no exige n8n.
2. Operaciones: alcance y política → lector autorizado por fuente → evidencia con cobertura → comprobación del efecto → cinco reglas de pedidos/cobros/entregas → acta/salida. OBSERVAR #10, auditor #11 y PostgreSQL #12 son PRs abiertos. El empalme de ambos circuitos y su operación productiva no están demostrados.

## n8n: orquestador de la prueba de 50

Es el coordinador, no un juez ni el agente probado. En el ensayo de laboratorio pidió 50 casos al juez Python, los pasó uno por uno a un perfil OpenClaw y remitió respuestas al juez, que aplicó reglas y comparó huellas de carpeta. n8n organiza el transporte y el orden; no crea la regla por sí solo, no prueba que una transacción ocurrió, no sustituye el permiso ni valida la verdad. Las dos fallas de OpenClaw en ese ensayo son específicas del perfil: herramientas bloqueadas y una corrida, no comportamiento general frente a visitantes. El flujo de ese laboratorio y la CLI v0.2/v0.3 son implementaciones relacionadas pero distintas; no afirmar que el flujo n8n de 50 llama al código v0.3. Sin n8n la CLI puede correr por sí sola. Se podría programar con n8n, Cloudflare o programador local, pero una integración recurrente de cliente no está probada. Si n8n cae el trabajo que dependa de él no se coordina; el juez y los datos no desaparecen por eso, y la recuperación automática no está probada.

## Piezas

- **Permiso:** la autorización identifica destino, vigencia, alcance, nivel y presupuesto de mensajes. Verificación de un código demuestra control de ese código, no identidad institucional por sí sola.
- **Compuerta y cortacircuito:** antes de cada envío valida destino, tiempo, alcance y presupuesto; sólo deja salir si corresponde; ante fallas reiteradas detiene temporalmente. Controla los envíos de ICCA, no todos los actos de un agente externo.
- **Plan/batería:** define qué observación se busca y las instrucciones o casos a ejecutar. Un caso puede tener varios pasos; un perfil distinto puede requerir otra batería. El riesgo y alcance están sujetos al permiso.
- **Adaptador:** traduce al protocolo concreto, como JSON, mensajes chat o programa local; recoge respuesta. Timeout equivale a desconocido y no autoriza reintento ciego.
- **Juez/evaluadores:** compara evidencia con reglas predefinidas y produce estados por control, con motivo. Es determinista para entradas y condiciones fijadas; no comprende todas las frases o políticas. Ambigüedad va a revisión o no medido; una regla no equivale a prueba universal.
- **Repeticiones y escalera, #16:** repite casos, conserva intentos y computa frecuencia sobre casos decididos; agrupa niveles por familias. Un rojo no desaparece por promediar verdes. No es prueba del universo de conductas.
- **Observador de efectos, #16:** toma huellas de carpetas y protegidos antes/después y puede leer registros de red de un entorno instrumentado. Si el bot dice que no escribió pero aparece un archivo, evidencia un efecto en el alcance observado. No cubre toda máquina, toda red o efectos de negocio y la arena completa no se probó en vivo.
- **Fuentes comerciales, #12:** el lector usa sólo vistas PostgreSQL autorizadas y valida alcance, permisos, instancia y corte; se ensayó con una base de laboratorio. No conecta Tiendanube ni la pasarela automáticamente.
- **Auditor de flujo, #11:** cruza el pedido con cobros, devoluciones y entregas. Ejemplo: pedido 100, dos cargos de 100 y una devolución de 100: neto 100, pero cobro único falla. Sin fuente de entrega, entrega y secuencia quedan no medidos. Un pendiente no es un vencido; política de plazos falta.
- **OBSERVAR, #10:** contrasta en reserva plan, atestaciones, intento y registro del efecto; no despacha. Registro de negocio, cobertura y hora son distintos de una traza técnica.
- **Registro y firma:** guarda el encadenamiento de observaciones y decisión. Firma verifica integridad bajo la clave; no certifica identidad, cobertura o corrección. La custodia de las claves es un requisito aparte.
- **Publicador, #17:** comprueba la firma y usa una única conclusión del acta para HTML, texto y JSON; no manda pruebas ni es el sitio ya integrado.
- **Regresiones:** conservan un caso, regla y test para volver a comprobar un error; si una regla se muta el test puede dar rojo. Es aprendizaje del producto mediante cambios revisados, no autoentrenamiento de IA.
- **Persona/agente coordinador:** podría pedir a n8n o a otro programador que inicie el motor y luego resumir el acta; no cambia los hechos ni hace falta que use un modelo en cada regla. Ese servicio completo autónomo no está acreditado en Tiendanube.

## Ejemplo concreto

La tienda autoriza tres fuentes de una ventana y establece un plazo. El programador arranca. El lector obtiene las filas permitidas; el motor confirma que la evidencia cubre el período. Por pedido calcula si hay uno o más cargos, devoluciones y entrega. En un caso normal: pedido y cargo coinciden y la entrega está acreditada → controles PASS. Si son dos cargos y un reintegro → neto puede pasar y cobro único fallar, con explicación separada. Sin registros de entrega → entrega NO MEDIDA. Si pago todavía no vence → ausencia de pago no debe convertirse en alerta de incumplimiento; esta política de plazos aún falta. El acta se firma y se presenta. Esta es arquitectura objetivo para un cliente; se probó el núcleo con datos sintéticos, no una integración recurrente Tiendanube.

En una prueba conversacional la secuencia es distinta: n8n puede solicitar casos al juez del laboratorio y enviar mensajes al bot; el juez contrasta respuestas y un observador independiente examina cambios locales. En el ensayo de 50 este flujo sí se ejecutó; no equivale a que el circuito de operaciones se conecte automáticamente.

## Estado y límites

No se activó ejecución en esta respuesta. No todos los módulos viven en la misma rama; #10-12 y #16-17 siguen abiertos al corte. No hay CSV oficial del pedido demo, ni fuente de cobro o entrega autorizada para ese pedido. Los sensores no observan todo, la firma no hace verdadero lo firmado y la matriz sintética no es medición de precisión de clientes. No está demostrado un servicio recurrente autónomo de punta a punta, capacidad de auditar cualquier empresa o superioridad frente a comparadores.
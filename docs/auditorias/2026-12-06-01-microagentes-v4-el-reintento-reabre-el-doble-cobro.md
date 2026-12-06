# Microagentes v4, auditado como pieza nueva: el reintento ante timeout puede pagar dos veces

**Corrección del 6 de diciembre, 10:45.** La primera versión de este archivo (commit `26975c9`) auditó el documento contra material previo del workspace y contra una implementación anterior. Abraham señaló que no correspondía: esta especificación es un trabajo nuevo y se audita sola. Reescrito entero. Los hallazgos de arquitectura se sostienen por sí mismos; las referencias cruzadas se retiraron y las cifras se volvieron a contar (antes dije «8 de 10» cuando eran 14 filas; el conteo correcto está abajo).

**6 de diciembre de 2026.** Sujeto: «Especificación Técnica: Arquitectura de Microagentes por Subproceso, Doble Control y Orquestación Asimétrica (v4)». 10 secciones, 31.886 caracteres de texto, dos esquemas JSON y varias tablas. No trae código ejecutable: es una especificación.

**Decisión recomendada:** como marco de diseño es bueno y se sostiene. Como especificación para construir encima, le faltan cinco cosas que están listadas en la sección 5; sin ellas deja tres caminos por donde se paga dos veces, se ejecuta una aprobación vencida y se escala tarde a un humano.

## Cómo se leyó

El documento pide cuenta de Google y la sesión del navegador no tenía credenciales guardadas. Abraham lo entregó como snapshot MHTML tomado desde su propio navegador: se leyó el texto renderizado completo, sin comentarios ni historial de cambios. Es el texto, no el documento vivo, y esa diferencia importa para una sola cosa: no se ven las marcas de revisión.

Instrumentos: búsqueda web para las catorce afirmaciones externas, Python para la aritmética de las tres tablas numéricas. No se ejecutó nada del documento porque no trae nada que ejecutar.

## Veredicto en cinco líneas

1. **La tesis central es correcta**: el código determinista decide reglas, permisos, invariantes y efectos; el modelo propone con evidencia; el humano resuelve lo ambiguo y lo de alto impacto.
2. **Catorce afirmaciones verificables: once confirmadas, una falsa, una ambigua y una sin fuente localizable.** La falsa es de lectura, no de cifra, y es la que más caro sale.
3. **La tabla de aceptación reintenta una escritura cuyo resultado desconoce.** Es el camino más corto al doble cobro y no tiene defensa en el texto.
4. **El contrato no tiene versión de caso, ni camino de error, ni nivel de impacto.** Las tres ausencias rompen cosas que el propio documento exige en prosa.
5. **La capa determinista no se controla a sí misma.** Se dobla el control sobre el modelo y se deja al validador como único testigo de su propia corrección.

## 1. Las catorce afirmaciones, una por una

| # | Lo que afirma el documento | Lo que dice la fuente | Veredicto |
|---|---|---|---|
| 1 | FinCEN registró 4,8 millones de SAR en el año fiscal 2025 | [FinCEN Year in Review FY2025](https://www.fincen.gov/system/files/2026-05/FinCEN-Year-in-Review-2025.pdf): 4,8M de SAR (FY24: 4,7M) | CONFIRMADO |
| 2 | «en 2,8 millones de instituciones depositarias» | El 2,8M son **SAR presentados por** instituciones depositarias, no instituciones. Mismo informe, gráfico «FY25 SARs by Type of Financial Institution»: 2.8M Depository Institutions. Las depositarias registradas son ~4.500 y el universo total de declarantes ~335.000 | **FALSO** |
| 3 | El CFPB recibió unas 67.900 reclamaciones de cuentas corrientes o de ahorro en 2024; en 93% el consumidor había intentado resolver antes | [Consumer Response Annual Report 2024](https://files-prod.consumerfinance.gov/f/documents/cfpb_cr-annual-report_2025-05.pdf), punto 4.4 | CONFIRMADO |
| 4 | La OMS estimó una escasez mundial de 5,8 millones de enfermeras en 2023 | State of the World's Nursing 2025: bajó de 6,2M en 2020 a 5,8M en 2023, con proyección de 4,1M a 2030 | CONFIRMADO |
| 5 | Desde el 1 de enero de 2026 rigen 72 horas para urgentes y 7 días naturales para estándar; interfaces electrónicas al 1 de enero de 2027 | [CMS-0057-F](https://www.cms.gov/initiatives/burden-reduction/overview/interoperability/frequently-asked-questions/improving-prior-authorization-processes) | CONFIRMADO |
| 6 | Las personas de bajos ingresos no recibieron ayuda suficiente para el 92% de sus problemas civiles | The Justice Gap (LSC), publicado en 2022 sobre encuesta de 2021 | CONFIRMADO |
| 7 | «en 2026 LSC reportó un aumento del 13,7% en casos de consumo y finanzas atendidos frente a 2024» | [LSC 2025 Annual Report](https://www.lsc.gov/annual-report-2025): el +13,7% es 2025 contra 2024, publicado en 2026 | **AMBIGUO**: corregir el año base |
| 8 | La FTC reportó 3.500 millones de dólares en estafas de suplantación en 2025 | Anuncio del 15 de junio de 2026: ~1M de reportes, 20% con pérdida, USD 3.500M. Sin Data Book 2025 publicado | CONFIRMADO |
| 9 | IFR para 2025: 603.000 robots industriales instalados y parque operativo de 5,079 millones | [World Robotics 2026](https://ifr.org/worldrobotics/report-2026): 603.307 instalados (+11%) y 5.079.078 en operación (+9%) | CONFIRMADO |
| 10 | Variantes MiniMind: 26M en 512/8; 64M en 768/8 con GQA de 8 cabezas Q y 4 KV; 104M en 768/16; 198M totales con 64M activos y 4 expertos top-1 | Repo oficial y model card: coincide en todo | CONFIRMADO. Omite `minimind2-moe` (145M) |
| 11 | El MoE «en su implementación PyTorch reporta ~50% menor velocidad en ese perfil» | No encontré la cifra publicada. Lo que el proyecto publica es memoria: ~1,0 GB contra ~0,5 GB | **NO VERIFICADO** |
| 12 | Pesos por cuantización: 52/26/13 MB, 128/64/32 MB, 208/104/52 MB | 26M, 64M y 104M por 2, 1 y 0,5 bytes por peso. Coincide exacto | CONFIRMADO |
| 13 | Q4_K_M ronda 4,58 bits por peso, ~36,6 MB para 64M | 64M × 4,58 / 8 = 36,64 MB | CONFIRMADO |
| 14 | Caché KV de minimind-3 a 32.768 tokens: ~403 MB teóricos | 2 × 8 capas × 4 cabezas KV × 96 × 32.768 × 2 bytes = 402.653.184 bytes = 402,7 MB | CONFIRMADO. Es el techo del modelo, no un caso típico |

**La línea que hay que corregir antes de mostrar el documento:** «4,8 millones de SAR en 2,8 millones de instituciones depositarias». El 2,8M es el conteo de SAR por tipo de institución, y el documento lo convirtió en cantidad de instituciones. Quien lea ese párrafo sabiendo del tema lo detecta en diez segundos y descuenta el resto del documento sin leerlo. Es una palabra, y es la palabra que decide si el texto se lee como trabajo propio o como armado con un asistente que no abrió la fuente.

Lo demás está bien usado, y en varios casos mejor que el promedio: la mayoría de las cifras trae su límite al lado («sin que eso implique que todo sea trabajo manual ni automatizable», «no un censo exhaustivo del mercado»). Eso no lo hace casi nadie.

## 2. Lo que está bien y conviene no tocar

- **La regla de aceptación es un AND estricto, sin promedio ni mayoría**: `ACEPTAR(i) = V(i) == PASS Y R(i) == PASS Y D_ORQ autoriza`. Un `PASS` del revisor nunca anula un fallo determinista. Es la decisión correcta, y la mayoría de los diseños comparables la equivocan promediando señales.
- **Validez estructural contra exactitud semántica**: el cumplimiento del esquema es condición necesaria y nunca suficiente. Está dicho antes de que ocurra, que es cuando sirve.
- **La honestidad sobre la independencia del revisor**: «puede aportar diversidad de revisión, pero no garantiza independencia estadística ni elimina errores (dos modelos pueden coincidir en el mismo error)». Casi nadie escribe eso, y es verdad.
- **La matriz de cambio por impacto**: si cambia una regla de negocio, se toca el validador y sus pruebas, no se reentrena al modelo para que la memorice. Y desconfía explícitamente del reentrenamiento ante un cambio de esquema.
- **La frontera física industrial**: supervisión y coordinación, nunca en el lazo de control, nunca emitiendo comandos de motores, nunca sustituyendo paradas de emergencia. Es la frase que separa un producto vendible de un juicio.
- **Los límites por sector están escritos** (no congelar fondos, no diagnosticar, no resolver cobertura, no suspender cuentas sin supervisión). En un documento que se va a mostrar afuera, eso es activo comercial, no adorno.

## 3. Hallazgos de arquitectura

### Críticos

**C-01. Reintenta una escritura cuyo resultado desconoce.** Sección 3, última fila de la tabla: «Sin resultado (Timeout / Error) → Reintenta con backoff exponencial o escala a H». Un timeout no es un fallo: es una respuesta que no llegó. La escritura pudo aplicarse. Reintentar entonces produce el efecto dos veces, y en un pago, una reserva o una baja de cuenta eso no se deshace con un segundo mensaje. La regla general está en RFC 9110 §9.2.2: solo se reintenta con seguridad lo que es idempotente, y una acción con efectos externos no lo es por sí sola. **Arreglo:** cuarta salida `INDETERMINADA` que no envía; el reintento se habilita solo en lecturas o cuando el proveedor ofrece una precondición verificable (consulta de estado, clave natural, If-Match).

**C-02. La idempotencia se enuncia, no se asigna.** Sección 5: «Toda acción con efectos externos exige autorización explícita del motor y protección mediante claves de idempotencia». No dice quién genera la clave ni sobre qué se calcula. Si la propone el agente, no protege nada: dos pedidos del mismo pago con dos claves distintas entran los dos y el proveedor cobra dos veces. Una clave de idempotencia solo vale si la deriva el mismo componente que decide, sobre una huella que el modelo no puede variar. **Arreglo:** clave derivada por `D_ORQ` de `(case_id, process_id, action_hash)`, con el `action_hash` calculado en servidor sobre la acción estructurada.

**C-03. No hay versión del caso, así que una aprobación puede ejecutarse sobre un estado que ya cambió.** El contrato de la sección 4 no tiene campo de versión ni de revisión. Con eso, la secuencia «se aprueba pagar la factura → la factura se anula → llega el despacho» termina pagando. No es un caso raro: es el caso normal de cualquier cola con latencia. **Arreglo:** contador de versión del caso, comparado y subido en la misma transacción que encola el efecto externo.

**C-04. La capa determinista es testigo único de sí misma.** El diseño pone dos controles sobre el componente probabilístico (`V` y `R`) y ninguno sobre `V`. Es simétrico al revés de lo que conviene: un error del modelo es aleatorio, acotado y visible en una muestra; un invariante mal escrito en código es sistemático, silencioso y se aplica a todos los casos a la vez. El validador es el punto único de falla de todo el edificio y el documento no le pide una sola prueba. **Arreglo:** pruebas de mutación sobre `V` (romper cada invariante y verificar que el caso de rechazo se pone rojo), invariantes versionados con su caso de aceptación y su caso de rechazo, y un verificador de cobertura que diga qué campos del esquema quedan sin regla.

**C-05. El alto impacto se escala en el principio y se ejecuta en el mecanismo.** Sección 1: ante decisiones de alto impacto regulatorio, financiero, clínico, jurídico o físico «el sistema impone el escalamiento obligatorio a intervención humana experta». Sección 3: «ACEPTADO: avanza o ejecuta acción idempotente». Entre esas dos frases no hay nada: `impact_level` no existe en `process-result-v1`, así que la política no tiene el dato y `D_ORQ` no puede decidir. Un pago, una denegación de cobertura o un reporte de operación sospechosa salen sin humano si `V` y `R` dieron `PASS`. **Arreglo:** `impact_level` en el contrato y una tabla política que ate cada nivel a `REQUERIR_APROBACION`.

### Altos

**A-01. El contrato no tiene camino de error.** `process-result-v1` muestra `"status": "ok"` y nada más. No hay forma para error, parcial o tiempo agotado, ni esquema para `failed_checks` ni para `findings`. Un validador determinista no se puede escribir contra hallazgos en prosa: o el hallazgo tiene forma, o el validador termina interpretando lenguaje natural, que es exactamente lo que el documento prohíbe.

**A-02. La métrica principal no tiene instrumento.** Sección 9 nombra «errores críticos aceptados por el motor» como métrica principal de seguridad. Es la métrica correcta y la que decide si el sistema sirve. Pero no dice sobre qué conjunto se mide, quién adjudica, cuántos casos, cómo se trata el desacuerdo ni cuál es la tasa base. Sin set adjudicado y protocolo de desacuerdo, esa métrica no existe: existe la sensación de haberla medido.

**A-03. La verificación de evidencia sobre escaneos es circular.** Sección 4: para documentos e imágenes, la evidencia se contrasta «frente a la capa OCR/visual». Si el OCR inventó el texto, la cita coincide con el invento y da `PASS`. Verificar un extracto contra el mismo instrumento que lo produjo no es un control, es un espejo. **Arreglo:** muestreo humano con tasa declarada sobre el tramo OCR y un umbral de resolución por debajo del cual el caso es `NO MEDIDO`, no `PASS`.

**A-04. La independencia del revisor se nombra y no se resuelve.** El párrafo es honesto, pero no hay mecanismo detrás. Se puede medir: acuerdo entre `M` y `R` sobre un set etiquetado, separando acuerdos en acierto de acuerdos en error. Si coinciden sobre todo en los errores, el doble control es decoración con dos facturas.

**A-05. No hay control de concurrencia sobre el estado del caso.** Dos subprocesos que pueden avanzar leen el mismo estado, pasan los dos y se aceptan los dos. `D_ORQ` «mantiene el estado del caso» pero no se dice con qué garantía. Es el mismo agujero que C-03 un piso más abajo.

**A-06. No hay política de truncamiento.** Un expediente real no entra en el contexto. Troceado, resolución de referencias entre trozos y, sobre todo, qué pasa con los offsets y los bounding boxes de evidencia después del corte: no está. Para un documento cuyo caso de uso central es armar expedientes, es el agujero más grande que no aparece en ninguna tabla.

**A-07. «Según el riesgo y umbral», dos veces, sin valores.** No hay escala, no hay dueño y no hay procedimiento de calibración. Es justo el parámetro que decide cuánto se escala a una persona, y queda como variable libre.

**A-08. Se contradice en diagnósticos.** Sección 1 admite «sugerencia de planes, expedientes o diagnósticos». Sección 7 dice que gestionar el trámite «no equivale a diagnosticar, priorizar tratamientos ni decidir necesidad médica». Una sugerencia de diagnóstico es un diagnóstico con otro nombre, y el sector donde eso se lee es el que tiene abogados.

**A-09. Los rechazos no tienen dónde vivir.** El documento no dice dónde queda el registro de un dictamen rechazado ni que sobreviva a la transacción que lo rechazó. Un sistema de doble control que no registra sus rechazos no puede defenderse de nada: no puede mostrar que frenó.

**A-10. No hay criterio para partir en microagentes.** Sección 1: se separa en varios agentes «solo cuando el dominio o una evaluación controlada lo justifique en calidad, costo o latencia». Es circular: sin línea base de una sola llamada, sin ablación y sin umbral, nunca hay evaluación que justifique nada, y el sistema nace partido por preferencia. **Arreglo:** baseline de una llamada, evidencia de que partir baja el error crítico en X% con costo menor a Y, y si no, se queda en una.

### Medios

**M-01. v4 sin changelog.** No se declara qué cambió respecto de la versión anterior. Un revisor no puede evaluar el cambio: solo aceptar o rechazar el conjunto.

**M-02. La sección 10 no tiene un solo falsador.** Seis escenarios a 2030, cero condiciones que los desmientan. Es la sección que un comprador serio va a saltear; conviene sacarla o mandarla a anexo.

**M-03. MiniMind no tiene barra mínima.** Sección 9 propone la familia como base y es honesta sobre sus riesgos (tokenización en español, distribución chino-inglés del corpus de entrenamiento). Falta lo único que la vuelve decisión y no preferencia: qué número de acierto en el set adjudicado la descarta.

**M-04. Faltan dos dependencias del sistema de control.** No se dice dónde vive el registro de auditoría ni quién lo puede leer, y no se dice qué pasa si `D_ORQ` cae a mitad de una transición de estado. La recuperación tras caída es justo el escenario donde el doble cobro vuelve a aparecer.

## 4. Rúbrica

Fila aplicada: auditoría / especificación técnica. Cinco criterios, 45 puntos.

| Criterio | Puntos | Evidencia |
|---|---:|---|
| Completitud | 9/15 | Cubre arquitectura, contratos, seguridad, cambio y sectores. Faltan esquema de error, versión del caso, política de reintento, truncamiento y umbrales |
| Arquitectura del razonamiento | 7/10 | Tesis y regla de aceptación correctas. Se contradice en alto impacto y no resuelve la independencia que nombra |
| Documentación | 9/10 | Claro, bien seccionado, tablas útiles, límites declarados. Un dato mal leído y sin changelog |
| Innovación | 3/5 | No hay mecanismo nuevo; el valor está en la síntesis y en acotar la revisión concurrente a lo que cambia estado |
| Proceso QA | 2/5 | No hay una sola corrida, ni evidencia, ni falsador |

**Total: 30/45 = 67/100.** Umbral: 90. `N/A` declarados: 40 puntos (Seguridad 15, Testing 15, DevOps 10) porque es una especificación y no hay código que correr.

**No apto para construir encima tal como está.** Como borrador de arquitectura es bueno; como especificación para implementar o para mostrar a un comprador técnico, no.

## 5. Los cinco cambios que lo vuelven apto

1. Sacar el reintento ante timeout y reemplazarlo por `INDETERMINADA` sin envío, con consulta de estado como única acción permitida (cierra C-01).
2. Clave de idempotencia derivada por `D_ORQ` sobre un `action_hash` calculado en servidor (cierra C-02).
3. Contador de versión del caso, comparado y subido en la misma transacción que encola el efecto (cierra C-03 y A-05).
4. `impact_level` en el contrato y tabla política que ate nivel a aprobación humana (cierra C-05).
5. Esquema de error del contrato, con `failed_checks` y `findings` tipados, y bitácora de rechazos en su propia transacción (cierra A-01 y A-09).

Con esos cinco, el documento queda por encima del estándar habitual de una especificación de agentes con efectos externos. Ninguno es una idea nueva: son los cuatro invariantes clásicos de idempotencia, versión optimista, separación de bitácora y compuerta de aprobación, aplicados donde el documento todavía no los tiene.

## 6. Lo que no se midió

- **No se ejecutó nada del documento.** No trae código: los dos esquemas son prosa y las tablas no tienen sentencias.
- **El delta respecto de la versión anterior**, por falta de changelog.
- **El «~50% menor velocidad» del MoE**, que no encontré publicado.
- **El sistema descrito no existe**: no hay una corrida, ni una latencia, ni una tasa de error.
- **Los comentarios de Google**, que el snapshot no trae.
- **Si las cifras de la sección 7 sostienen la tesis comercial o solo ilustran su escala.** El documento lo aclara parcialmente, pero no hay análisis de tamaño de mercado y no me consta que se haya hecho.

---

```plain
--- METODO TITAN ---
Accion delicada: NO (lectura del documento y escritura en rama nueva, sin tocar main)
Modo aplicado:   TITAN FULL
Rubrica:         30/45 -> 67/100 (esta auditoría, fila auditoría/especificación)
N/A declarados:  40 puntos (Seguridad 15, Testing 15, DevOps 10: no hay código que correr)
Review externo:  no aplica (documento, no código)
Instrumento:     brain-env; search_web sobre 14 afirmaciones con fuente por fila y Python 3
                 para la aritmética de pesos, Q4_K_M y caché KV. Evidencia cruda:
                 tabla de la sección 1 y cuentas de la sección 6, reproducibles.
```

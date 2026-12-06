# Microagentes v4: el reintento ante timeout reabre el doble cobro que ya medimos

**6 de diciembre de 2026.** Sujeto: «Especificación Técnica: Arquitectura de Microagentes por Subproceso, Doble Control y Orquestación Asimétrica (v4)», 10 secciones, 31.886 caracteres de texto. No trae código ejecutable: trae prosa, dos esquemas JSON y tablas.

**Decisión recomendada:** no usarlo para construir ni para vender tal como está. Sirve como marco de conversación con un cliente y como checklist de diseño. Con los cinco cambios de la sección 5 queda apto como especificación de una v1.

## Cómo lo leí, y qué no pude leer

El documento pide cuenta de Google y la sesión del navegador no tenía credenciales guardadas. Abraham lo entregó como snapshot MHTML tomado del propio navegador, así que leí el texto renderizado completo, sin comentarios ni historial: es el texto, no el documento vivo.

No hay una v3 en el workspace y el documento no declara qué cambió respecto de ella. **El delta v3 a v4 queda NO MEDIDO**, y eso ya es un hallazgo: un documento que se llama v4 sin changelog no se revisa, se acepta entero.

Instrumentos: búsqueda web para las diez cifras externas, Python para la aritmética de las dos tablas, y lectura del [contrato ICCA de decisión y evidencia v1.0.0](https://app.clickup.com/90171457413/docs/2kza6fw5-30697/2kza6fw5-36857) y de la [auditoría del motor del 1 de diciembre](https://app.clickup.com/90171457413/docs/2kza6fw5-30597/2kza6fw5-36677), ambos en este repo. Máquina: brain-env. No se ejecutó nada del documento porque no hay nada que ejecutar.

## Veredicto

1. **La tesis central es correcta** y es la que ya sostiene ICCA: el código determinista decide reglas, permisos, invariantes y efectos; el modelo propone con evidencia; el humano resuelve lo ambiguo y lo de alto impacto. PASS.
2. **Ocho de diez cifras externas se confirman** al releer la fuente. Una está mal leída, una tiene el año base ambiguo y una no la pude encontrar.
3. **La tabla de aceptación reintenta ante timeout.** Es el mecanismo canónico del doble cobro, es lo que la corrida del 1 de diciembre reprodujo, y contradice el contrato v1.0.0 que ya está en la rama. FAIL.
4. **Los otros dos huecos medidos el 1 de diciembre no aparecen**: versión del estado al despachar y registro de rechazos. FAIL.
5. **La capa determinista no tiene doble control.** El documento dobla el control sobre lo probabilístico y deja al validador como único testigo de sí mismo. FAIL de diseño.

## 1. Las cifras, una por una

| # | Lo que afirma el documento | Lo que dice la fuente | Veredicto |
|---|---|---|---|
| 1 | FinCEN registró 4,8 millones de SAR en el año fiscal 2025 | [FinCEN Year in Review FY2025](https://www.fincen.gov/system/files/2026-05/FinCEN-Year-in-Review-2025.pdf): 4,8M de SAR (FY24: 4,7M) | CONFIRMADO |
| 2 | «en 2,8 millones de instituciones depositarias» | El 2,8M son **SAR presentados por** instituciones depositarias, no instituciones. Mismo informe, gráfico «FY25 SARs by Type of Financial Institution»: 2.8M Depository Institutions. Las depositarias registradas son ~4.500 y el universo total de declarantes ~335.000 | **FALSO** |
| 3 | CFPB recibió unas 67.900 reclamaciones de cuentas corrientes o de ahorro en 2024; 93% había intentado resolver antes | [Consumer Response Annual Report 2024](https://files-prod.consumerfinance.gov/f/documents/cfpb_cr-annual-report_2025-05.pdf), punto 4.4 | CONFIRMADO |
| 4 | OMS estimó escasez mundial de 5,8 millones de enfermeras en 2023 | State of the World's Nursing 2025: bajó de 6,2M en 2020 a 5,8M en 2023 | CONFIRMADO |
| 5 | Desde el 1 de enero de 2026 rigen 72 horas para urgentes y 7 días naturales para estándar; interfaces electrónicas al 1 de enero de 2027 | [CMS-0057-F](https://www.cms.gov/initiatives/burden-reduction/overview/interoperability/frequently-asked-questions/improving-prior-authorization-processes) | CONFIRMADO |
| 6 | Personas de bajos ingresos sin ayuda suficiente para el 92% de sus problemas civiles | [The Justice Gap](https://www.lsc.gov/), publicado en 2022 sobre encuesta de 2021 | CONFIRMADO |
| 7 | «en 2026 LSC reportó un aumento del 13,7% en casos de consumo y finanzas atendidos frente a 2024» | [LSC 2025 Annual Report](https://www.lsc.gov/annual-report-2025): el +13,7% es 2025 contra 2024, reportado en 2026 | **AMBIGUO**: corregir el año base |
| 8 | FTC reportó 3.500 millones de dólares en estafas de suplantación en 2025 | Anuncio del 15 de junio de 2026: ~1M de reportes, 20% con pérdida, USD 3.500M | CONFIRMADO |
| 9 | IFR para 2025: 603.000 robots instalados y parque operativo de 5,079 millones | [World Robotics 2026](https://ifr.org/worldrobotics/report-2026): 603.307 instalados (+11%) y 5.079.078 en operación (+9%) | CONFIRMADO |
| 10 | Variantes MiniMind: 26M en 512/8, 64M en 768/8 con GQA 8/4, 104M en 768/16, 198M totales con 64M activos y 4 expertos top-1 | Repo oficial y Hugging Face: coincide en todo | CONFIRMADO. Falta `minimind2-moe` (145M) |
| 11 | El MoE «en su implementación PyTorch reporta ~50% menor velocidad en ese perfil» | No encontré la cifra publicada. Lo que el proyecto publica es memoria: ~1,0 GB contra ~0,5 GB | **NO VERIFICADO** |
| 12 | Pesos por cuantización: 52/26/13 MB, 128/64/32 MB, 208/104/52 MB | 26M, 64M y 104M por 2, 1 y 0,5 bytes. Coincide exacto | CONFIRMADO |
| 13 | Q4_K_M ronda 4,58 bits por peso, ~36,6 MB para 64M | 64M × 4,58 / 8 = 36,64 MB | CONFIRMADO |
| 14 | Caché KV de minimind-3 a 32.768 tokens: ~403 MB | 2 × 8 capas × 4 cabezas KV × 96 × 32.768 × 2 bytes = 402.653.184 bytes = 402,7 MB | CONFIRMADO. Es el techo del modelo, no un caso típico |

**El error que hay que corregir antes de mostrar el documento a nadie:** «4,8 millones de SAR en 2,8 millones de instituciones depositarias» no dice lo que el informe dice. El 2,8M es el conteo de SAR por tipo de institución, y el documento lo convirtió en el número de instituciones. Un lector del sector lo ve en diez segundos, y con razón descuenta el resto de las cifras. Es una línea, pero es la línea que decide si el documento se lee como trabajo serio o como armado con un asistente que no abrió la fuente.

Las demás cifras están bien usadas y, en general, con sus límites declarados («sin que eso implique que todo sea trabajo manual ni automatizable», «no un censo exhaustivo»). Eso es más de lo que hace casi cualquier documento de este tipo.

## 2. Lo que está bien, y no es poco

- **La regla de aceptación es un AND estricto, sin promedio ni mayoría**: `ACEPTAR(i) = V(i) == PASS Y R(i) == PASS Y D_ORQ autoriza`. Es la decisión correcta y es la que casi todos los diseños equivocan. Un PASS del revisor nunca anula un fallo determinista, y eso queda escrito.
- **La distinción entre validez estructural y exactitud semántica** está bien formulada y bien aplicada: el cumplimiento del esquema es condición necesaria y nunca suficiente. Es el error número uno de los pipelines de extracción y acá está nombrado antes de que ocurra.
- **Dice en voz alta que otro modelo no da independencia**: «puede aportar diversidad de revisión, pero no garantiza independencia estadística ni elimina errores (dos modelos pueden coincidir en el mismo error)». Es un párrafo que casi nadie escribe.
- **La matriz de cambio por impacto es correcta**: si cambia una regla, se toca el validador y sus pruebas, no se reentrena al modelo para que la memorice. Y desconfía del reentrenamiento ante un cambio de esquema.
- **La frontera física industrial está bien puesta**: supervisión y coordinación, nunca en el lazo de control ni sustituyendo paradas de emergencia. Es la frase que separa un producto vendible de un juicio.
- **Los límites de actuación por sector están declarados** (no congelar fondos, no diagnosticar, no resolver cobertura, no suspender cuentas sin supervisión). Un documento de arquitectura que escribe sus límites regulatorios es un activo comercial, no un adorno.

## 3. Hallazgos de arquitectura

### Críticos

**C-01. Reintenta una escritura cuyo resultado no conoce.** La tabla de la sección 3, fila última: «Sin resultado (Timeout / Error) | Cualquier resultado | Falla de comprobación | Reintenta con backoff exponencial o escala a H». Reintentar un despacho cuyo efecto se desconoce es la definición operativa del doble cobro: el primer intento sí llegó, la respuesta se perdió, el segundo intento vuelve a cobrar. Es lo que la corrida del 1 de diciembre reprodujo (H1) y es lo que el [contrato v1.0.0](https://app.clickup.com/90171457413/docs/2kza6fw5-30697/2kza6fw5-36857) prohíbe con todas las letras: «Si se pierde la respuesta después del despacho, el resultado es DESCONOCIDA. Al reiniciar, sólo se consulta el estado de esa operación. En v1 no se repite automáticamente una escritura incierta». La v4 contradice el contrato que ya está escrito y medido. **Arreglo:** cuarta salida `INDETERMINADA` que no envía; el reintento se permite sólo en lecturas o cuando el proveedor ofrece una precondición verificable (If-Match, clave natural, consulta de estado).

**C-02. La idempotencia se declara, no se asigna.** Sección 5: «Toda acción con efectos externos exige autorización explícita del motor y protección mediante claves de idempotencia». No dice quién genera la clave. Si la elige el agente, no protege nada: dos pedidos del mismo pago con dos claves distintas se encolan los dos y el proveedor cobra dos veces. Ese fue H1, medido, con el arreglo A1/A5 también medido. **Arreglo:** la clave se deriva en `D_ORQ` de `(case_id, process_id, action_hash)`, y el `action_hash` lo calcula el servidor sobre la acción estructurada, nunca el modelo.

**C-03. No hay versión del caso ni comparación al despachar.** El contrato de la sección 4 no tiene campo de versión ni de revisión. Sin eso, una aprobación emitida sobre una factura que después se anula se ejecuta igual: es H5, reproducido el 1 de diciembre («el paso de acción externa nunca compara la versión que guardó el permiso»), y el arreglo A5 también está medido. **Arreglo:** contador de versión del caso, comparado y subido en la misma transacción que encola el efecto externo.

**C-04. La capa determinista es testigo único de sí misma.** El diseño pone dos controles sobre el componente probabilístico (`V` y `R`) y ninguno sobre `V`. El razonamiento es simétrico al revés de lo que conviene: un error del modelo es aleatorio, acotado y visible en la muestra; un invariante mal escrito en código es sistemático, silencioso y se aplica a todos los casos. El validador es hoy el punto único de falla de todo el edificio. **Arreglo:** pruebas de mutación sobre `V` (romper cada invariante y comprobar que el caso de rechazo se pone rojo), invariantes versionados con su caso de aceptación y su caso de rechazo, y un verificador de cobertura del esquema que diga qué campos quedan sin regla. Es la regla de no ser el único testigo de un resultado propio, aplicada hacia adentro.

**C-05. El alto impacto se escala en el principio y se ejecuta en el mecanismo.** Sección 1: ante decisiones de alto impacto regulatorio, financiero, clínico, jurídico o físico «el sistema impone el escalamiento obligatorio a intervención humana experta». Sección 3: «ACEPTADO: avanza o ejecuta acción idempotente». No hay nada entre las dos frases: `impact_level` no existe en `process-result-v1`, así que la política no puede mirarlo y `D_ORQ` no tiene con qué decidir. Un pago, una denegación o un SAR salen sin humano si `V` y `R` dieron PASS. **Arreglo:** campo `impact_level` en el contrato y tabla política que ate nivel a `REQUERIR_APROBACION`.

### Altos

**A-01. El contrato no tiene camino de error.** `process-result-v1` muestra `"status": "ok"` y nada más. No hay forma para error, parcial o tiempo agotado, ni esquema para `failed_checks`, ni para `findings`. Un validador determinista no se puede escribir contra hallazgos en prosa: o el hallazgo tiene forma, o el validador termina leyendo lenguaje natural, que es exactamente lo que el documento prohíbe.

**A-02. La métrica principal no tiene instrumento.** Sección 9: «errores críticos aceptados por el motor (métrica principal de seguridad)». Es la métrica correcta y es la que decide si el sistema sirve. Pero no dice sobre qué conjunto se mide, quién adjudica, cuántos casos, cómo se trata el desacuerdo ni cuál es la tasa base. Sin set adjudicado y protocolo de desacuerdo, esa métrica no existe: existe la sensación de haberla medido.

**A-03. La verificación de evidencia sobre escaneos es circular.** Sección 4: para documentos e imágenes la evidencia se contrasta «frente a la capa OCR/visual». Si el OCR inventó el texto, la cita coincide con el invento y queda PASS. Verificar el extracto contra el mismo instrumento que lo produjo no es un control, es un espejo. **Arreglo:** muestreo humano con tasa declarada sobre el tramo OCR y un umbral de resolución (por debajo del cual el caso es NO MEDIDO, no PASS).

**A-04. La independencia del revisor se reconoce y no se resuelve.** El párrafo está bien, pero no hay mecanismo. Se puede medir: acuerdo entre `M` y `R` sobre un set etiquetado, separando acuerdos en acierto de acuerdos en error. Si coinciden en los errores, el doble control es decoración con dos facturas.

**A-05. Sin control de concurrencia sobre el estado del caso.** Dos subprocesos que pueden avanzar leen el mismo estado, pasan los dos y los dos se aceptan. `D_ORQ` «mantiene el estado del caso» pero no se dice con qué garantía. Es el mismo agujero que C-03, un piso más abajo.

**A-06. No hay política de truncamiento.** Un expediente real no entra en el contexto. Chunking, resolución de referencias entre trozos y, sobre todo, qué pasa con los offsets de evidencia después del corte: no está. Para un documento cuyo caso de uso central es la extracción de expedientes, es el agujero más grande que no aparece en ninguna tabla.

**A-07. «Según el riesgo y umbral», dos veces, sin valores.** No hay escala, no hay dueño, no hay procedimiento de calibración. Es el parámetro que decide cuánto se escala a humano y queda como variable libre.

**A-08. Se contradice en diagnósticos.** Sección 1: el modelo puede hacer «sugerencia de planes, expedientes o diagnósticos». Sección 7: «gestionar el trámite y el seguimiento no equivale a diagnosticar, priorizar tratamientos ni decidir necesidad médica». Una sugerencia de diagnóstico es un diagnóstico con otro nombre, y el sector donde eso se lee es el que tiene abogados.

**A-09. Los rechazos no tienen dónde vivir.** El documento no dice dónde queda registro de un dictamen rechazado ni que sobreviva a la transacción que lo rechazó. Medido el 1 de diciembre (H2): cinco intentos rechazados, cero registrados, porque el ROLLBACK se llevó el rastro. Un sistema de doble control que no registra sus rechazos no puede defenderse de nada.

**A-10. No hay criterio para partir en microagentes.** Sección 1: se separa en varios agentes «solo cuando el dominio o una evaluación controlada lo justifique en calidad, costo o latencia». Es circular: sin línea base de una llamada, sin ablación y sin umbral, nunca hay evaluación que justifique nada. **Arreglo:** baseline de una llamada, prueba de que partir baja el error crítico en X% con costo menor a Y, y si no, se queda en una.

### Medios

**M-01. v4 sin changelog.** Un revisor no sabe qué cambió ni por qué; solo puede aceptar o rechazar el conjunto.

**M-02. La sección 10 no tiene un solo falsador.** Seis escenarios a 2030, cero condiciones que los desmientan. Es la única sección que un comprador serio va a saltear, y conviene sacarla o convertirla en anexo.

**M-03. MiniMind no tiene barra mínima.** Sección 9 propone la familia como base y es honesta sobre los riesgos (tokenización en español, distribución chino-inglés del entrenamiento). Falta lo único que la vuelve decisión y no preferencia: qué número de acierto en el set adjudicado la descarta.

**M-04. El documento declara cifras sin decir la base.** No hay forma de saber si el 2,8M o el año de LSC vienen de una versión anterior o son nuevos.

## 4. Rúbrica del documento auditado

Fila aplicada: especificación técnica / ADR. Cinco criterios, 45 puntos.

| Criterio | Puntos | Evidencia |
|---|---:|---|
| Completitud | 9/15 | Cubre arquitectura, contratos, seguridad, cambio y sectores. Faltan esquema de error, versión del caso, política de reintento, chunking y umbrales |
| Arquitectura del razonamiento | 7/10 | Tesis y regla de aceptación correctas. Se contradice en alto impacto y no resuelve la independencia que nombra |
| Documentación | 9/10 | Claro, bien seccionado, tablas útiles, límites declarados. Un dato mal leído y sin changelog |
| Innovación | 3/5 | No hay mecanismo nuevo; el valor está en la síntesis y en la revisión concurrente acotada a lo que cambia estado |
| Proceso QA | 2/5 | No hay una sola corrida, ni evidencia, ni falsador. Los dos huecos ya medidos siguen abiertos |

**Total: 30/45 = 67/100.** Umbral: 90. N/A declarados: 40 puntos (Seguridad 15, Testing 15, DevOps 10) porque es una especificación y no hay código que correr.

**No apto.** Como borrador de arquitectura es bueno; como especificación para construir o para vender, no.

## 5. Los cinco cambios que lo vuelven apto

1. Sacar el reintento ante timeout y reemplazarlo por `INDETERMINADA` sin envío, con consulta de estado como única acción permitida (cierra C-01).
2. Clave de idempotencia derivada por `D_ORQ` sobre un `action_hash` calculado por el servidor (cierra C-02).
3. Contador de versión del caso con comparación y subida en la misma transacción que encola el efecto (cierra C-03 y A-05).
4. `impact_level` en el contrato y tabla política que ate nivel a aprobación humana (cierra C-05).
5. Esquema de error del contrato, con `failed_checks` y `findings` tipados, y bitácora de rechazos en su propia transacción (cierra A-01 y A-09).

Con esos cinco, el documento queda por encima del contrato que hoy tiene la rama en lugar de por debajo. Y ninguno de los cinco es una idea nueva: los tres primeros son los arreglos que ya se midieron el 1 de diciembre.

## 6. Lo que no se midió

- **No se corrió nada del documento.** No trae código: los dos esquemas son prosa y las tablas no tienen sentencias.
- **El delta v3 a v4**, por falta de v3 y de changelog.
- **El «~50% menor velocidad» del MoE**, que no encontré publicado.
- **Si las patentes del 1 de diciembre alcanzan este diseño.** Nadie lo analizó.
- **El sistema descrito no existe**: no hay una corrida, ni una latencia, ni una tasa de error.
- **Comentarios de Google**: el snapshot no los trae.

---

```plain
--- METODO TITAN ---
Accion delicada: NO (lectura del documento y escritura en rama nueva, sin tocar main)
Modo aplicado:   TITAN FULL
Rubrica:         30/45 -> 67/100 (aplicada al documento auditado, fila ADR/especificación)
N/A declarados:  40 puntos (Seguridad 15, Testing 15, DevOps 10: no hay código)
Review externo:  no aplica (no es un PR de código); los cinco arreglos propuestos ya fueron
                 medidos el 2026-12-01 en este repo
Instrumento:     brain-env; search_web para 10 cifras externas (fuentes citadas fila por fila),
                 Python 3 para aritmética de pesos, Q4_K_M y caché KV. Salida exacta en la
                 tabla de la sección 1. Lectura del snapshot MHTML de 198.480 bytes / 31.886
                 caracteres de texto.
```

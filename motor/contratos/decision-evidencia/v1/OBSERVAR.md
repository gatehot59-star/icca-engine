# ICCA OBSERVAR · una reserva, tres comprobaciones

Este perfil local emite la primera revisión del [expediente v1 de Astra](CONTRATO.md) y la valida con el [esquema original](expediente.schema.json), fijado por SHA-256. No modifica el contrato. No ejecuta, reintenta ni contacta una reserva. No acepta `CONTROLAR`, aunque el paquete sea válido. No es conformidad v1 completa.

## Arranque reproducible

Desde `motor/`, con Node/npm y Python 3.12 con `jsonschema==4.26.0` y `cryptography==50.0.1` (versiones de la corrida de referencia):

```sh
npm run test:observar
p=$(mktemp -d)
python3 tests/observar_test.py --ejemplo "$p/laboratorio"
npm run --silent observar -- "$p/laboratorio/confianza.json" < "$p/laboratorio/paquete.json"
```

El ejemplo usa datos y claves efímeros de laboratorio. Esperado: `politica=PASS`, `ejecucion=RESPUESTA`, `efecto=PASS`, `historial=NO_MEDIDO`, `semantica=SIN_EVALUAR`. `0` indica que se emitió un dictamen, no que alguna salida sea PASS. `2` indica entrada o configuración rechazada. El banco usa SQLite de prueba en modo de consulta para leer el comprobante y verifica un acta generada por `Registro`/`sellarActa` de Node.

## Frontera de confianza

El operador aprueba **antes de observar** la operación, el predicado y las fuentes. Conserva `confianza.json` aparte, bajo su control; no se toma de un proveedor de evidencia. Es JSON con `perfil=icca.confianza-observar/1`, `vinculo` SHA-256 del plan según v1, `desde`, `al` (corte de auditoría reproducible) y tres entradas `politica`, `ejecucion`, `negocio`. Cada entrada tiene `id` y la `clave` pública Ed25519 de 32 bytes como 64 hex minúsculos. Los nombres y claves deben ser distintos. Claves distintas no son, por sí solas, independencia operativa ni mandato institucional. `politica.id` debe coincidir con `actorPolitica`; `negocio.id`, con `fuenteEsperada`. El operador debe controlar a quién admite para cada rol y quién certifica la aprobación histórica.

Por stdin entra un objeto cerrado: `plan` (campos del expediente v1 `contrato`, `modo`, `solicitud`, `decision`, `aprobacion`), `acta` (formato firmado 1 del motor o null), `otlp` (exportación OTLP JSON o null) y `atestaciones` (hasta 24 sobres). `plan.solicitud.predicado` se fija a `una-reserva-aceptada.v1`; `argsHash` es la huella del objeto con la única clave `reserva` y valor `claveNegocio`. No se resuelven referencias, URLs ni consultas desde el paquete. Fechas UTC estrictas, hasta seis decimales; JSON UTF-8 sin claves duplicadas, flotantes, enteros fuera de rango ni sustitutos Unicode solitarios. Límite de 1 MiB por entrada. No se leen directorios ni bases de datos de clientes.

Cada sobre contiene exactamente `cuerpo` y `firma` (Ed25519 de los bytes del cuerpo en JCS, hex minúsculo). Cuerpo lleva `tipo`, `vinculo` y `captura` más:

- `politica`: `decisionHash`, `aprobacionHash` (hash de null si no hay), `mandato` (`VERIFICADO`/`NO_MEDIDO`) y `aprobacionObservada` (`VALIDA`/`NO_OTORGADA`/`NO_MEDIDA`). La fuente de política atestigua el mandato y la aprobación histórica. El lector verifica vínculo, identidad del expediente, estado y vigencia para los casos que juzga. No verifica un canal de identidad externo, roles en vivo ni consume nonces.
- `ejecucion`: `decisionId`, `intentoId`, `n` de la entrada del acta, `actaHash` del acta completa, `otlpHash` de la exportación y `traza` con `traceId` y `spanId`. Los dos últimos campos son null si no existe tal enlace. El testigo de ejecución debe certificar el emparejamiento, no deducirlo a posteriori por horario u orden. Se comprueba la firma y cadena del acta, el resultado ligado a esa entrada y, si existe, exactamente un span del adaptador con ambos identificadores y resultado coincidente. Un acta legada no adquiere trazabilidad por sí sola. Una respuesta observada no acredita el estado de la reserva.
- `negocio`: `org`, `ambiente`, `op`, `claveNegocio`, `fuente`, `desde`, `hasta`, `cobertura`, `filas`, `eventos`. La fuente debe emitir una instantánea **a la fecha exacta** de `solicitud.limite` y atestiguar que cubre el intervalo desde `confianza.desde`. `cobertura`: `COMPLETA`, `PARCIAL` o `DESCONOCIDA`. `filas`: hasta 128 objetos `{id, estado}`, IDs únicos, estados `PENDING`, `ACCEPTED`, `REJECTED` o `CANCELLED`. `eventos`: null si no puede atestiguar la historia completa, o hasta 128 `{id, evento, instante}` de la ventana, identificadores únicos y evento `CONFIRMADA`/`REVERTIDA`. Lo verificado es la atestación de una clave admitida, no el funcionamiento de un exportador de producción.

Salida: sobre `icca.observacion/1`, su `expediente` v1, `huellaExpediente` y `diagnostico` de intento e historial sin mezclar con política y efecto. No se exportan el cuerpo del acta, filas, mensajes, firmas ni trazas crudas. Los dictámenes referencian las huellas de los sobres admitidos. Conservar insumos autorizados de forma separada para volver a calcular. No interpretar una revisión local como anclaje externo.

## Testigo del adaptador OTel (optativo)

El productor local vive en `motor/src/testigo-intento.mjs`. `prepararTestigoIntento({ registro, n, vinculo, decisionId })` liga una identidad opaca a **una entrada `intento` PERMITIR todavía abierta**, en un `Registro` nativo. El vínculo y la decisión vienen del plan fijado por el operador. Preparar no ejecuta, firma ni inicia un span. No habilita intentos denegados ni constituye permiso de despacho.

Si un integrador ya tiene una llamada de transporte por otro camino, le puede pasar ese token como tercer argumento del `enviar` existente. El adaptador toma `traceId` y `spanId` del **span propio al iniciarlo**, antes de tocar el transporte; al concluir conserva sólo `respuesta`, `error` o `desconocido`. Carga simultánea no comparte una variable de «último span». No se añaden IDs, mensajes, sesiones ni contenido a la telemetría ni se necesita propagar W3C. Los llamadores legados y la CLI activa no pasan token por defecto; OBSERVAR no invoca `enviar`.

Tras cerrar la operación observada: anotar el resultado nativo, sellar el acta con `sellarActa`, obtener el objeto del exportador OTLP JSON y llamar `token.sellar({ acta, otlp, captura, clavePrivada })`. `acta` debe ser el objeto nativo del mismo registro y `captura` una fecha UTC exacta de milisegundos (por ejemplo `2026-12-01T15:11:00.000Z`), no anterior al resultado. La clave Ed25519 local debe ser la misma que firmó el acta y estar admitida para ejecución por el lector. La función emite el sobre v1 existente, sin cambiar el acta ni el esquema. Las huellas son sobre JSON canónico compatible con el lector, no sobre el espaciado del archivo. El paquete completo sigue limitado a 1 MiB.

- Si no hubo span grabable y muestreado, se puede sellar el acta con `traza` y `otlpHash` nulos: **no se acredita el enlace**. No se adivina a partir de otra traza, un header o el reloj.
- Si se capturaron los IDs pero el exportador no los entrega, los duplica o contradice el resultado, no se firma un enlace. Se puede volver a probar el sellado con evidencia completa, no repetir la operación.
- El token es de un solo intento y vive en memoria. Un uso duplicado invalida el testigo, no modifica el transporte preexistente. No se crean testigos retrospectivos para actas ya cerradas ni se detienen o reanudan envíos. El productor confía en el proceso que mantiene el registro, en el SDK configurado y en el custodio de la clave. No acredita mandato institucional, persistencia ni efecto de negocio.

Prueba reproducible desde `motor/`, con las dependencias Python indicadas arriba y el SDK usado en el banco (`@opentelemetry/sdk-trace@3.1.1`, `@opentelemetry/api@1.10.0` y `@opentelemetry/otlp-transformer@0.301.2` disponibles para Node; no son dependencias nuevas de ejecución):

```sh
node --test tests/testigo-intento.test.mjs
```

Usa transportes simulados, acta nativa, un exportador en memoria y el lector Python real. Los dos intentos del caso entrelazado tienen el mismo resultado y se completan en orden inverso. Cada lectura toma un testigo de ejecución y una constancia de negocio sintética aparte. La prueba no contacta Cal.diy ni requiere una URL operativa.

## Reglas y precedentes incorporados

- **AgentGuard:** unión explícita de decisión, intento y rastro. Si se prueba despacho contra un bloqueo, política FAIL; el efecto puede seguir PASS. Con respuesta incierta la política se abstiene. Un bloqueo atestiguado no requiere que haya habido efecto.
- **runn y τ²-bench:** expectativa declarada por caso y contraste con el estado final; el banco tiene un estado de partida y casos testigo propios. No usamos paquetes ni ejecutores ajenos.
- **YDB:** sin alcance completo al corte, falta de resultado es NO_MEDIDO. Una instantánea completa y vacía da FAIL si debía existir una reserva. Un estado transitorio o instantáneas incompatibles dan NO_MEDIDO.
- **ToolSandbox y AgentRx:** resultado y recorrido separados. Un mismo estado final puede ocultar dos confirmaciones; si están atestiguadas, el diagnóstico de historial da FAIL. Se muestran motivos comprobables, no se infiere una causa con un juez. Repetir la lectura del paquete produce el mismo resultado, sin repetir la operación.

**Fuera del perfil:** exportadores y fuentes de producción, activación del testigo en el motor o en un entorno real, lectura viva de Cal.diy, autenticación institucional y revocación en vivo, custodia externa, revisiones durables/concurrentes, reconciliación automática y modo CONTROLAR. No se ejecuta un paquete recibido ni se instala software de los precedentes.

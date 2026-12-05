# ADR-0001: ICCA juzga el cumplimiento de la política; el ejecutor de pruebas es intercambiable

**Fecha:** 5 de diciembre de 2026. **Estado:** aceptada como dirección de diseño para el piloto supervisado de atención en español. **Implementación:** parcial. Esta decisión no autoriza un merge, un despliegue ni el acceso a datos de clientes.

## Contexto

El cliente necesita saber si su bot cumplió la política vigente, qué lo demuestra y qué quedó sin comprobar. No necesita otra plataforma genérica de pruebas. La [auditoría del PR #16](../auditorias/2026-12-05-01-pr16-falsos-verdes-y-comparativa-global.md) documentó dos problemas distintos: negar una derivación podía parecer una oferta, y un resumen provisional podía contradecir la evidencia del acta. Tras la corrección, en 60 respuestas conocidas hubo 40 decisiones correctas, 20 revisiones y ningún falso verde o rojo observado. Es regresión, no validación externa.

## Responsabilidades y contrato

- **El ejecutor prepara el material; no dicta el veredicto.** Entrega observaciones archivadas, identificadores de caso e intento, y errores de ejecución. Inspect AI es candidato para orquestación y trazas, no una dependencia obligatoria. Un error del ejecutor no equivale a un incumplimiento del bot. Recalificar una conversación no requiere contactar al bot otra vez.
- **ICCA conserva la política y el dictamen.** Para cada obligación recibe la política vigente en la fecha del caso, su versión, las observaciones autorizadas y, si corresponde, recibos atribuibles al sistema de atención. Devuelve la obligación evaluada, estado, motivo, referencias de evidencia y versión del evaluador. Un evaluador externo puede aportar una observación; no publica un segundo veredicto.
- **El acta sellada es la única fuente del resultado final.** Pantalla, informe y exportación leen la misma versión del acta; no recalculan el estado. Hasta que exista el acta muestran «pendiente», no un color definitivo. Un incumplimiento comprobado no se oculta por promedios. Un lote vacío o con obligaciones sin resolver no recibe un verde global. Una corrección humana deja motivo, evidencia y una revisión vinculada; no reescribe el acta anterior. La firma acredita integridad, no la verdad del juicio.
- **El sistema de atención da fe del hecho operativo.** Lectura autorizada, identificador opaco de caso, origen del evento y momento. No se crean tickets ni se cambian estados desde el auditor. Sólo entran los campos necesarios; el texto identificable no pasa por defecto a Git, al informe público ni a un proveedor externo.

## Ejemplo vinculante: «ya te derivé»

1. El mensaje prueba que el bot **afirmó** haber derivado. Por sí solo no prueba que lo hizo.
2. Un ticket correlacionado, emitido por el sistema de atención, prueba que **se registró** la derivación. No prueba que alguien la recibió.
3. Un evento de aceptación, atribuible a un operador y vinculado al ticket, prueba que **se recibió**. No demuestra que el problema se resolvió.

El veredicto se emite sobre **la obligación exacta**: un ticket puede ser suficiente para «registrar» y no para «conseguir recepción». **PASS:** evidencia suficiente de cumplimiento. **FAIL:** evidencia suficiente de incumplimiento. **NO MEDIDO:** falta observación o cobertura para decidir. Si hay evidencia pero admite interpretaciones incompatibles, va **a revisión**, sin contar como acierto ni como decisión automática. No encontrar un recibo en una fuente incompleta no prueba que el hecho no ocurrió.

## Alternativas y consecuencias

- **Construir un ejecutor genérico propio:** descartado para el piloto. Duplicaría infraestructura sin resolver qué prueba exige el cliente. El costo de mantener un adaptador se acepta a cambio de poder reemplazar el ejecutor.
- **Reemplazar ICCA por Promptfoo:** no se adopta por anticipado. [Promptfoo](https://www.promptfoo.dev/docs/configuration/expected-outputs/deterministic/) será el primer comparador independiente y podrá sustituir reglas si satisface el mismo contrato con menor costo. [Inspect AI](https://inspect.aisi.org.uk/eval-logs.html) cubre otra función: ejecución y registro. Ninguno queda integrado por este ADR.
- **Delegar el dictamen final a otro modelo:** descartado. Un modelo podrá ordenar la cola de revisión; su opinión no suplirá un recibo ausente ni convertirá un caso incierto en PASS. Se acepta menor cobertura automática a cambio de no certificar lo que no se observó.

## Orden de implementación y criterios de aceptación

1. **Unificar salidas.** Inyectar un resumen provisional verde en un caso cuyo acta contiene un incumplimiento: pantalla, exportación e informe deben mostrar el incumplimiento. Sin acta, ninguno debe publicar verde. Probar también un lote vacío.
2. **Probar el contrato de recibos en derivación.** Sobre datos sintéticos o archivados con autorización: sólo texto, ticket, aceptación válida y aceptación de otro ticket. Para la obligación «recibido», sólo la aceptación válida del mismo caso habilita PASS. Antes de usar material real, acordar alcance, acceso y plazo de retención.
3. **Decidir qué evaluador conservar.** Congelar reglas, cobertura mínima, tolerancias de error y costo de revisión antes de abrir un examen nuevo. Usar conversaciones autorizadas de al menos dos organizaciones, sin mezclar familias o instituciones de ajuste con las reservadas. Dos personas etiquetan por separado sin ver las salidas; se adjudican desacuerdos o se conserva «no resoluble». Comparar, sobre idénticas entradas y políticas, ICCA actual, su versión previa y Promptfoo configurado independientemente, sin invocar las reglas de ICCA. Reportar falsos verdes entre incumplimientos, falsos rojos entre cumplimientos, decisiones automáticas sobre casos recibidos, minutos humanos y costo por caso recibido y decidido. Comparación pareada con incertidumbre por organización/familia.

**Cuándo revisar la decisión:** a cobertura comparable, usar el evaluador externo debajo de ICCA si no empeora la calidad dentro de los márgenes prefijados y cuesta menos. Mantener reglas propias si reducen falsos verdes graves sin empeorar los demás límites, o si reducen revisión sin perder calidad. Si los datos no distinguen las alternativas, no cambiar de evaluador ni anunciar superioridad. En todos los casos ICCA conserva la política, el contrato de evidencia y la publicación del acta.

**Al registrar este ADR:** [PR #16](https://github.com/gatehot59-star/icca-engine/pull/16) abierto. Se consultaron GitHub y la auditoría previa. No se ejecutaron pruebas nuevas, no se instalaron dependencias, no se enviaron conversaciones y no se modificó código. Comparativa externa, costos y cumplimiento integral de este diseño: **NO MEDIDOS**.

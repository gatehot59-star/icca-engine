# Contrato del exportador PostgreSQL de solo lectura para reservas

**Perfil local:** `icca.exportador-postgres-reservas/1`. **Estado:** especificación para implementar, no conector ejecutado ni permiso habilitado. **Alcance:** Cal.diy autohospedado en una VM privada de laboratorio, un ambiente, una organización y una reserva ficticia previamente registrada. Referencia: Cal.diy `ae027bb70e694e2d2c44569f398d6cbcee0389b1`, PostgreSQL mayor 16 (16.16 en el ensayo anterior). Cada instancia y versión efectiva debe admitirse expresamente. No es Cal.com SaaS ni el servicio público. No modifica el [contrato de Astra](CONTRATO.md), su esquema ni el [lector del perfil OBSERVAR](CIERRE_OBSERVAR.md).

## 1. Contrato de ingreso y responsabilidad

El exportador corre **del lado del dueño de la fuente**, sin entrada pública. Separa la autorización para leer, la prueba temporal de lo leído y la firma de negocio. Una firma válida no determina por sí sola que alguien represente a una organización; esa autoridad se admite previamente por un canal independiente del paquete.

| Ingreso | Campos y reglas |
|---|---|
| Plan OBSERVAR v1 | `contrato`, `modo`, `solicitud`, `decision`, `aprobacion`. Se valida con el lector v1, se recalculan `argsHash` y `vinculo` y se exige `una-reserva-aceptada.v1`. Nunca provee socket, SQL, clave, rutas ni autoridad. |
| Confianza OBSERVAR v1 | Archivo local seleccionado por el operador, con ventana `desde/al` y tres roles públicos. `negocio.id` coincide con `solicitud.fuenteEsperada`; una clave privada admitida para negocio se usa sólo al sellar. |
| Alta local verificada | Registro administrativo fijado fuera del plan: `autorizacionId`, `instancia`, `base`, `rol`, `socketLocal`, `revCal`, `versionPg`, `vistaHash`, `org`, `ambiente`, `op`, `claveNegocio`, `vinculo`, `fuente`, `corte`, `desdePermiso`, `vencePermiso`, `custodio`, `clavePublicaCustodio`, `retenerHasta`. Vínculos e IDs en el perfil v1. `corte` coincide con `solicitud.limite`; titular/delegación, origen del alta y alcance de solo lectura se verifican fuera del exportador. El dueño registra aparte qué UID físico corresponde al alias; no se deriva del plan ni se publica. |
| Constancia de corte | Sobre local exacto `{cuerpo,firma}`, verificado con Ed25519 de custodia admitida fuera del paquete. El cuerpo tiene `tipo` fijo `icca.corte-postgres/1`, `autorizacionId`, `custodio`, `lecturaHash`, `desdeCobertura`, `estableDesde`, `estableHasta`, `refRegistro`. La firma es hex minúsculo sobre el JSON canónico del cuerpo. `refRegistro` identifica evidencia local auditable de la ventana estable y de la cobertura; no es una URL que el exportador deba seguir. |

`alta` se trata como configuración administrativa admitida, no como JSON autoautorizado. Si falta, está vencida o no coincide para **cada** campo de sujeto, vínculo y corte, detener antes de conectar. Se verifica vigencia/revocación bajo control del custodio antes de leer y de sellar. No se fija ningún secreto en el plan, repositorio o log. La clave privada de negocio no se entrega a ICCA ni coincide con las de política, ejecución o custodia. El permiso no vale para otra instalación, otra reserva ni otra fecha. Todos los tiempos son UTC del perfil v1, comparados como instantes, sin redondear; todos los hashes de JSON se calculan como v1.

## 2. Frontera de PostgreSQL y proyección mínima

En el código upstream fijado, `Booking.uid` es único y `Booking.status` es `BookingStatus`. Se comprobó el índice único en la migración y el mapeo PostgreSQL en el esquema Prisma. Para este perfil el administrador prepara, **fuera del runtime**, una vista fija `icca_export.reserva_autorizada (clave_opaca text, estado_pg text)` con `security_barrier=true`. Su definición exacta filtra `"Booking"` por el **único UID admitido** con igualdad exacta, devuelve el alias de `solicitud.claveNegocio` y el estado convertido a texto. No usa otras tablas, funciones propias, joins ni datos personales. Se registra en `vistaHash` SHA-256 de los bytes UTF-8 de `pg_get_viewdef(oid, false)` de esa vista, en la versión aprobada; se verifica identidad y que la definición no cambió. El UID y el texto de esa definición no salen de la fuente. Las pruebas deben demostrar que la vista no mezcla reservas; que se llame así no alcanza. `security_barrier` no concede ni retira privilegios.

- Usuario dedicado, sin superusuario, `BYPASSRLS`, propiedad de objetos ni membresías que amplíen acceso. USAGE del esquema y SELECT de esa vista únicamente para datos de negocio, sin privilegio sobre `Booking` ni sobre otras vistas o tablas de negocio. Sin permisos efectivos de escritura, DDL, cambio de rol, esquemas/temporales, ejecución de funciones propias con efectos, ni lecturas conferidas por `PUBLIC` o roles heredados. El DBA valida los permisos efectivos del login, no sólo el GRANT que acaba de ejecutar. La vista se aísla en el entorno de laboratorio, no se aplica DDL a una base externa mediante ICCA.
- Una conexión nueva por Unix socket privado fijado en el alta, sin descubrimiento, redirección ni fallback a otro servidor. Coincidencia de base, rol efectivo/inicial y versión; sólo el primario aprobado, no una réplica con retraso ni un servidor distinto. Cualquier diferencia corta la lectura y no se firma. Nada de endpoints de aceptación/rechazo, filas bloqueadas por `FOR UPDATE/SHARE`, DML, DDL, extensiones, `COPY` o SQL recibido del plan.
- Una única transacción `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY`; verificar `transaction_read_only=on` y `transaction_isolation=repeatable read`. Configuración fija y cualificada (`search_path=pg_catalog`). Presupuesto inicial de contrato, no medido: conexión 3 s, sentencia 2 s, espera de bloqueo 500 ms, inactividad en transacción 5 s, lectura hasta 10 s de pared. Una sola tentativa por invocación. Si vence o falla, no reutilizar filas ni correr la misma lectura como si fuera el mismo corte. La comprobación de modo no reemplaza los permisos en servidor; `READ ONLY` no es promesa de cero escrituras internas del propio PostgreSQL en disco.

Consulta de negocio, con parámetro del alias previamente validado, nunca interpolado:

```sql
SELECT estado_pg
FROM icca_export.reserva_autorizada
WHERE clave_opaca COLLATE pg_catalog."C" = $1::text
LIMIT 2;
```

Exactamente una fila con un estado admitido; la segunda se detecta, no se trunca a una. Para esta primera versión, cero filas no acredita una baja ni produce FAIL, incluso si el lector base admite otras fuentes con ausencia certificada. El alias de salida es ese identificador opaco, no el UID de Cal.diy, su PK, correo, título ni nombre. Mapeo cerrado: `accepted → ACCEPTED`, `rejected → REJECTED`, `cancelled → CANCELLED`, `pending → PENDING`, `awaiting_host → PENDING` (ambos no terminales, no son equivalentes en Cal.diy). `NULL` o cualquier etiqueta diferente: no emitir. No se infiere historia de `createdAt`, `updatedAt` o del estado actual.

## 3. Captura y prueba temporal

Dos etapas. **Leer** devuelve sólo al custodio una muestra privada con campos exactos: `tipo=icca.lectura-postgres/1`, `autorizacionId`, `instancia`, `fuente`, `org`, `ambiente`, `op`, `claveNegocio`, `vinculo`, `corteSolicitado`, `vistaHash`, `versionPg`, `inicio`, `fin`, `filas`. Forma de `filas`: lista única de `{id,estado}`. Se obtiene `inicio` con el reloj del servidor aprobado inmediatamente antes de la transacción y `fin` después de cerrarla en la misma conexión; deben acotar toda la transacción, incluido el punto de adquisición del snapshot. Si el cierre de la transacción no fue satisfactorio, no hay muestra. Son un acotamiento, **no** el timestamp exacto del snapshot. `lecturaHash = SHA-256(JCS(muestra))`. No se corrige una hora a mano.

**Sellar** usa esa muestra fija y la constancia autenticada que cita su `lecturaHash`. El custodio debe poder respaldar con su registro que el sujeto estuvo cubierto desde `desdeCobertura`, y que no hubo cambios de estado ni de visibilidad del registro entre el corte acordado y el fin de la lectura. Para el primer piloto sólo se admite una **ventana estable acreditada** en la instancia controlada: el responsable registra que no quedaron escritores o trabajos que puedan modificar esa reserva durante el intervalo y conserva el soporte que permite comprobarlo. El exportador no congela ni bloquea escritores. Una atestación sobre un intervalo que incluye el corte y la lectura no equivale a certificar el historial de eventos.

La condición de cierre es la conjunción de identidad, autoridad, filas y tiempos:

- `corteSolicitado` igual a `solicitud.limite`; `desdeCobertura <= confianza.desde <= corteSolicitado`.
- `estableDesde <= corteSolicitado <= inicio <= fin <= estableHasta` y `fin <= confianza.al`.
- Constancia íntegra y admitida, vinculada al mismo `autorizacionId`, custodio, muestra y alcance; permiso vigente y no revocado al usarlo. Prueba de estabilidad y cobertura conservada por el custodio y susceptible de contradicción. Sin reloj confiable o con retroceso, no cerrar.

`REPEATABLE READ` mantiene la misma imagen entre consultas, desde la primera consulta que fija el snapshot. No reconstruye el estado pasado ni prueba completitud de negocio. No sirve usar la hora de `BEGIN`, `NOW()`, el timestamp de actualización, un ID de snapshot, un WAL/LSN o un hash como prueba suficiente del corte. Por ejemplo, leer a las 15:10:01 un estado que cambió después del corte de 15:10:00 no se puede etiquetar como válido a las 15:10:00. Si falta la constancia, no cubre el corte/lectura o se perdió el registro que la sustenta, **no emitir comprobante** en este perfil. No usar un `ABIERTO` firmado como sustituto automático. No se añade un procedimiento retrospectivo de recuperación, CDC o PITR en esta versión.

## 4. Salida y errores

En éxito se materializa localmente y en forma autocontenida **sólo** la proyección `cortes`, `estados`, `eventos`, con el DDL exacto del perfil: una fila de `cortes` para el vínculo, `desde=desdeCobertura`, `corte=solicitud.limite`, `captura=fin`, `cierre=CERRADO`, `filas=1`, `eventos=NULL`; una fila de `estados` con alias y estado normalizado; ninguna fila de `eventos`. Límite de copia 8 MiB. Sellar la copia local y entregar su SHA-256 por el canal protegido de custodia; no poner el archivo PostgreSQL a disposición de ICCA. El productor existente `caso_observar.py fuente` emite el sobre `negocio` con la clave de negocio admitida. Verificar que se corresponda con la muestra antes de publicarlo.

Única salida para ICCA: `{cuerpo,firma}` del perfil existente. `cuerpo` contiene exactamente `tipo=negocio`, `vinculo`, `captura`, `org`, `ambiente`, `op`, `claveNegocio`, `fuente`, `desde`, `hasta=solicitud.limite`, `cobertura=COMPLETA`, `filas=[{id,estado}]`, `eventos=null`. Firma Ed25519 sobre JSON canónico, hex minúsculo. No contiene `lecturaHash`, firma de custodia, hash de SQLite ni traza: v1 cubre los campos de negocio, no la copia cruda. Esos registros se conservan **por separado** bajo control del titular, con permisos privados, sólo hasta el plazo del alta. No hay copia pública ni archivo de error con campos de reserva, SQL, DSN o respuesta cruda. Nunca reinterpretar `eventos=null` como `[]`.

Salida de proceso futura: `0` sólo con el sobre emitido, **no** significa PASS. `2` sin sobre; un único `{estado:"NO_EMITIDO",motivo}` en stderr. Motivos estables según primera etapa que falla: `permiso_no_admitido`, `plan_fuera_de_perfil`, `instancia_o_vista_no_admitida`, `lectura_no_completada`, `fila_ausente`, `fila_ambigua`, `estado_no_mapeado`, `corte_no_acreditado`, `emision_no_disponible`. No imprimir excepciones crudas. Si no hay otro comprobante admisible, OBSERVAR deja **efecto NO MEDIDO**; no deduce un rechazo del exportador. El exportador no emite evaluación de política, ejecución, efecto o semántica.

## 5. Aceptación de la futura implementación

| Caso en laboratorio autorizado | Instrumento y resultado exigido |
|---|---|
| Misma reserva y corte acreditado; fixture `accepted` / `rejected` / `cancelled` | Comparar con una lectura de referencia independiente de la función exportadora, sobre el mismo registro durante la misma ventana estable. Emitir tres comprobantes separados: efecto PASS / FAIL / FAIL, según el estado y la regla acordada, no como un juicio sobre Cal.diy. |
| `pending` o `awaiting_host` | Emitir un comprobante íntegro de estado no terminal; el lector debe dar NO MEDIDO de efecto y NO MEDIDO de historial. |
| Permiso vencido, otra reserva o vínculo | Rechazar antes de conexión. Contador de conexiones del banco = 0. Probar además que con el rol contratado una fila ficticia fuera de la vista no aparece. |
| Permisos de lectura solamente | Sobre fixtures desechables, verificar privilegios efectivos y que un control de escritura inocuo sea denegado por la instancia; comprobar que los registros quedan intactos. Medir escritura de negocio y despacho por separado: ambos 0. |
| Vista o firma cambiada; captura tardía; contraprueba con una reserva cuyo estado cambió después del corte | Rechazar la evidencia; no firmar un cierre por copiar la fecha pactada ni por contar filas. El oráculo de corte no puede ser el mismo metadato que produce el exportador. |
| Sin fila, segunda fila, etiqueta desconocida, error de conexión o timeout | Sin sobre, ni PASS ni FAIL de efecto sin otra evidencia. Verificar que limitación de consulta nunca se presenta como exhaustividad. |
| Volver a verificar el sobre | Mismo vínculo, evidencia y dictamen desde OBSERVAR sin reconectar, sin pedir la clave privada y sin ejecutar la reserva. Si falta constancia de historia, NO MEDIDO de historial. |

Flujo: **alta admitida → vista acotada y transacción → muestra privada → prueba de corte y sellado → negocio v1 → OBSERVAR**. No hace falta tocar el adaptador, instalar un recolector ni habilitar CONTROLAR para medir este exportador. No se acepta una implementación que sólo pase con filas inyectadas dentro de ICCA: debe correr contra el PostgreSQL de prueba con la vista y el rol definitivos del piloto.

## Referencias y estado

- [Decisión de primera fuente](https://app.clickup.com/90171457413/docs/2kza6fw5-30697/2kza6fw5-37037) y [ensayo 55](https://app.clickup.com/90171457413/docs/2kza6fw5-30697/2kza6fw5-36817), aplicación real con datos sintéticos; las capturas de ese ensayo no son un cierre temporal v1.
- [Esquema Prisma del commit fijado](https://github.com/calcom/cal.diy/blob/ae027bb70e694e2d2c44569f398d6cbcee0389b1/packages/prisma/schema.prisma) y [migración de índice único](https://github.com/calcom/cal.diy/blob/ae027bb70e694e2d2c44569f398d6cbcee0389b1/packages/prisma/migrations/20210606013704_made_booking_uid_unique/migration.sql), consultados el 2 de diciembre de 2026.
- PostgreSQL 16: [aislamiento](https://www.postgresql.org/docs/16/transaction-iso.html), [modo de transacción](https://www.postgresql.org/docs/16/sql-set-transaction.html), [permisos y barrera en vistas](https://www.postgresql.org/docs/16/sql-createview.html).

**Verificado:** contrato y campos del consumidor existentes, campos upstream y cuatro casos de regresión del lector local en brain-env. **NO MEDIDO:** exportador, rol y vista instalados, conexión, ventana de una reserva, carga y despliegue. No se ejecutaron sentencias PostgreSQL en este turno. [Espejo en ClickUp](https://app.clickup.com/90171457413/docs/2kza6fw5-30697/2kza6fw5-37057).

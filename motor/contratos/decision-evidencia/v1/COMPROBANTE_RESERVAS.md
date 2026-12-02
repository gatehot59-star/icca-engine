# Comprobante de negocio v1: una reserva, una instantánea, sin despacho

Este productor opcional deja de pedir que el banco construya a mano el sobre `negocio` de [OBSERVAR](OBSERVAR.md). Consulta una **copia SQLite local autocontenida**, ya depositada por un custodio autorizado. No se conecta a Cal.diy, PostgreSQL ni API alguna. No cambia el contrato v1, el lector, el adaptador ni la compuerta. No trata un traceId, HTTP 200/303 ni una respuesta del bot como resultado de negocio.

## Insumos y separación de funciones

| Ingreso | Quién lo selecciona | Qué acredita |
| --- | --- | --- |
| Plan v1 por stdin | Operador de OBSERVAR | Sujeto, condición esperada y corte. No elige archivos, claves ni SQL. |
| `confianza.json` del perfil | Operador, fuera del paquete | Fuente de negocio admitida, su clave pública, vínculo y ventana. Debe conservar los otros roles separados. |
| `custodia.json` | Custodio de la fuente, fuera del paquete | SHA-256 de los bytes exactos de la copia y el alcance temporal que pudo acreditar. Debe conservarse bajo control independiente del plan y del archivo de datos. |
| Copia SQLite | Fuente que tiene autoridad sobre el registro | Filas de la proyección definida abajo. Sin adjuntos, datos personales, WAL ni dependencia de otra base. |
| PEM PKCS#8 Ed25519 local | Emisor de negocio | Debe corresponder a la clave pública de negocio admitida. Archivo del usuario efectivo, sin permisos de grupo u otros. No va en el paquete. |

`custodia.json` tiene exactamente `perfil` (`icca.custodia-reservas/1`), `vinculo` (huella v1), `fuente` (ID admitido), `sha256` (64 hex minúsculas), `desde`, `corte`, `captura` (UTC del perfil v1), y `cierre` (`VERIFICADO` o `SIN_VERIFICAR`). `corte` es el momento al que pertenece el estado de la copia, no el momento en que ICCA vuelve a leerla. `captura` es el momento acreditado de la captura en custodia, no el de la firma al reproducirla. Se exige `desde <= corte <= captura` y captura en la ventana de confianza.

**No generes la custodia desde el propio archivo recibido y la marques verificada.** Una coincidencia de hash prueba identidad de bytes, no autoridad, frescura ni exhaustividad. `VERIFICADO` supone que el custodio ya comprobó, fuera de ICCA, que el conjunto cubre la operación desde el inicio indicado y que el estado pertenece exactamente al corte, sin omisiones. Un exportador de campo tendría que demostrar esa cobertura con evidencia del origen. Conservá la copia, la custodia y el sobre juntos en almacenamiento restringido. En v1 el sobre firma las filas, el sujeto, la ventana y la cobertura; no lleva el hash de la copia original.

## Proyección y consulta

```sql
CREATE TABLE reservas (
 org TEXT NOT NULL, ambiente TEXT NOT NULL, op TEXT NOT NULL, clave_negocio TEXT NOT NULL,
 id TEXT NOT NULL, estado TEXT NOT NULL,
 PRIMARY KEY(org, ambiente, op, clave_negocio, id)
) WITHOUT ROWID, STRICT;
```

El custodio materializa esa proyección desde su fuente de registro. `id` es un identificador opaco estable de fila, no un nombre ni un correo. Mapeo aceptado: `ACCEPTED`, `REJECTED`, `CANCELLED`, `PENDING`; un estado desconocido no se traduce automáticamente. El programa comprueba el SHA-256 **antes** de deserializar. Lee los bytes una sola vez a una base privada en memoria, comprueba esquema e integridad y ejecuta un SELECT fijo con parámetros, con igualdad binaria de **organización, ambiente, operación y clave de negocio**. Se limita a 8 MiB y como máximo 128 coincidencias; el exceso no se convierte en un extracto completo truncado. Se usa `query_only` y un autorizador que deniega otras consultas, sin modificar la copia ni crear archivos de diario. No se ejecuta SQL suministrado por el usuario o por el paquete.

**COMPLETA** sólo si hay cierre verificado, la ventana cubre desde el inicio requerido y el corte coincide exactamente con el del plan. Si no, **PARCIAL**, incluso si encontró una fila aceptada o cero filas. Un corte posterior no sustituye al anterior. La instantánea no prueba la historia de eventos: `eventos` siempre es null. El lector, no el exportador, da PASS para una aceptada, FAIL para el predicado terminal contradicho con cobertura completa, y NO MEDIDO para pendiente o cobertura insuficiente.

## Uso y verificación

Desde `motor/`, Linux, Python 3.12 con SQLite 3.46.1 (incluye deserialize y configuración defensiva), `jsonschema==4.26.0` y `cryptography==50.0.1`, mismas dependencias que OBSERVAR. No se instaló un driver nuevo. Tras seleccionar insumos admitidos:

```sh
python3 -E -s -B bin/comprobante_reservas.py confianza.json custodia.json reservas.sqlite emisor.pem < plan.json
```

Salida estándar: un solo sobre `{cuerpo,firma}` listo para `paquete.atestaciones`. `0` significa emisión, no PASS. Con `2` no hay sobre y stderr da un motivo estable. No hay otra escritura. Incluir el sobre en el paquete existente y pasar la misma confianza por separado a OBSERVAR. Firmar debe ocurrir en el lado del custodio de negocio; el testigo del adaptador usa otra clave. `CONTROLAR` no se admite.

Banco autocontenido con archivos y claves efímeros, desde `motor/`:

```sh
python3 -B tests/comprobante_reservas_test.py
```

La prueba compuesta usa Node y el SDK OTel ya usado en [OBSERVAR](OBSERVAR.md): API 1.10.0, sdk-trace 3.1.1 y otlp-transformer 0.301.2. Pasa **la misma acta, traza y decisión** al lector para dos copias de laboratorio que difieren en el estado de su fila: el efecto cambia de PASS a FAIL. El productor de negocio no recibe el acta ni la traza. El productor de ejecución no recibe las filas. La política del caso sigue siendo sintética y el historial no se mide. No hay contactos externos, reintentos, merge ni despliegue.

**Nota de navegación:** el punto «fuera del perfil» de OBSERVAR mantiene fuera los exportadores y fuentes de producción. Esta extensión es sólo para la copia local normalizada.

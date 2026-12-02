# ICCA OBSERVAR: del cierre de la fuente al recibo reproducible

Flujo local para **una operación de reserva**. El sistema de registro deposita una copia acotada y acredita su corte; el adaptador aporta el testigo de ejecución; una autoridad de política aporta su atestación por separado. ICCA cruza lo que se pudo acreditar, conserva revisiones y las vuelve a verificar sin repetir la operación. No recibe URL, DSN, comandos, SQL del plan ni instrucciones de escritura. No habilita CONTROLAR. El [contrato v1](CONTRATO.md), su esquema y el [lector base](OBSERVAR.md) no cambian.

## Arranque de laboratorio

Desde `motor/`, en Linux con Python 3.12, SQLite 3.46.1 con `deserialize` y configuración defensiva, `jsonschema==4.26.0` y `cryptography==50.0.1`. La demostración usa además Node 24 y las dependencias de prueba OTel existentes: `@opentelemetry/api@1.10.0`, `@opentelemetry/sdk-trace@3.1.1` y `@opentelemetry/otlp-transformer@0.301.2`. Las versiones son las medidas, no un requerimiento de actualización del entorno.

```sh
python3 -B tests/caso_observar_test.py --demo
python3 -B tests/caso_observar_test.py
```

La demo crea un directorio privado y claves efímeras, produce el testigo con el adaptador y un exportador OTel en memoria, y llama al CLI real para recibir, archivar y reabrir dos revisiones. No contacta a Cal.diy ni a ningún cliente. Debe mostrar efecto `["NO_MEDIDO","PASS"]`, `historial="FAIL"` por dos confirmaciones registradas, y `despachos_reales=0`. Un resultado favorable no oculta el duplicado. La atestación de política de la demo es de laboratorio, no acredita a una institución.

## 1. En la fuente de negocio

El dueño del registro materializa su **proyección**, no una base de cliente completa. El DDL exacto se obtiene con `python3 -E -s -B bin/caso_observar.py esquema-fuente`. Contiene sólo tres tablas: `cortes` (una marca por vínculo v1), `estados` (filas al corte) y `eventos` (historia opcional). Conservá el DDL tal como sale. No incluir vistas, índices adicionales, disparadores, WAL ni datos personales. La operación y sus hijos se publican juntos en una transacción del origen; luego se exporta una copia autocontenida. No hay un importador para un schema comercial específico.

- `cortes` fija vínculo, fuente, organización, ambiente, operación, clave de reserva, `desde`, `corte`, `captura`, `cierre` y los conteos de filas y eventos. Todos los tiempos usan UTC del perfil v1. `CERRADO` exige constancia del emisor de que la proyección representa el corte acordado y cubre la ventana. `ABIERTO` no permite un resultado terminal. Una copia de hoy no reconstruye la de ayer.
- `filas` cuenta registros del sujeto, incluso cero si el lote cerrado realmente quedó vacío. Los estados aceptados son `PENDING`, `ACCEPTED`, `REJECTED` y `CANCELLED`. El identificador de fila es opaco y estable, no nombre ni correo.
- `eventos` en `cortes` es nulo si no hay historia suficiente, o el conteo certificado si la historia cubre la ventana. Cero certificado no es lo mismo que historia ausente. Los únicos eventos son `CONFIRMADA` y `REVERTIDA`. No se convierten filas actuales en eventos. Un faltante respecto de los conteos declarados no se firma.

La fuente entrega por canal protegido la huella SHA-256 de la copia exportada. El emisor la contrasta antes de deserializar, selecciona sólo el vínculo y sujeto autorizados y firma **negocio v1**, sin recibir acta ni traza. La clave Ed25519 PKCS#8 coincide con la clave pública enrollada para negocio y debe quedar del lado del emisor, en archivo 0600 del usuario del proceso. El firmante selecciona confianza, copia, huella y clave por fuera del plan:

```sh
python3 -E -s -B bin/caso_observar.py fuente confianza.json libro.sqlite "$HUELLA_DE_LA_FUENTE" negocio.pem < plan.json > negocio.json
```

Sólo compartí `negocio.json` y los insumos expresamente autorizados. La firma v1 cubre sujeto, corte, cobertura, filas y eventos; **no** incorpora la huella del archivo SQLite. Conservá copia y huella juntas en el lado de la fuente. Una coincidencia de hashes y conteos detecta sustitución y truncamiento respecto de lo sellado; no prueba por sí sola que el origen registró todos los hechos. No fabriques un corte cerrado a partir de una descarga no acreditada. La vía anterior de [copia normalizada](COMPROBANTE_RESERVAS.md) sigue siendo compatible como emisor de otro sobre v1.

## 2. En el operador, sin clave privada de negocio

Prepará un directorio privado por operación. En `insumos/` van nombres fijos: `plan.json` (obligatorio), `acta.json`, `otlp.json`, `politica.json`, `ejecucion.json` y `negocio.json`. Cada archivo de atestación admite un sobre o una lista del rol indicado. La ausencia de evidencia no impide registrar el caso: se conserva NO MEDIDO. El lector usa firmas y la confianza seleccionada fuera del paquete; no ejecuta datos ni abre rutas referidas desde ellos. La semántica auxiliar no participa del dictamen.

En un directorio privado nuevo (modo 0700, del mismo usuario), con la carpeta de insumos abastecida y `confianza.json` admitido:

```sh
python3 -E -s -B bin/caso_observar.py iniciar privado/archivo.sqlite
python3 -E -s -B bin/caso_observar.py registrar privado/archivo.sqlite confianza.json insumos - inicial > privado/recibo-1.json
```

Guardá la `huellaRecibo` fuera del archivo, en un sistema separado con acceso protegido. Cuando llega evidencia legítima, podés agregarla a `insumos` y volver a registrar con esa huella y motivo `nueva-evidencia` o `rectificacion`. Suministrá todos los insumos de esa nueva revisión; no se arrastran los sobres anteriores en silencio. El CLI conserva la primera revisión intacta. `registrar` no inicializa ni pisa archivos, rechaza un predecesor viejo y sólo permite avanzar a un escritor que parte del mismo predecesor. El plan, organización, ambiente, operación, ventana inicial y claves de los tres roles quedan fijados. El corte de revisión puede conservarse o avanzar, **no** cambia el corte de negocio del plan. La rotación de fuentes o un cambio de regla requiere nuevo expediente con su propio archivo; no reemplaza el histórico.

## 3. Reabrir y verificar, sin volver a la fuente

```sh
python3 -E -s -B bin/caso_observar.py verificar privado/archivo.sqlite "$ULTIMA_HUELLA_CONSERVADA_APARTE"
```

Lee el archivo en modo ro, vuelve a verificar las firmas y decisiones archivadas, compara todos los eslabones y la huella externa final. `previo` vincula expedientes v1; `anteriorRecibo` vincula además motivos, salida y hashes de los insumos. El recibo por stdout no vuelca el acta, los spans crudos ni los comprobantes. El archivo privado sí retiene insumos y confianza para reproducirlos: protegelo, respaldalo y aplicá tu política de retención. No uses como ancla una huella recién leída del mismo archivo. La cadena no reemplaza un anclaje institucional firmado, un sello de tiempo externo ni un respaldo.

`0` es emisión o lectura válida, **no** un PASS. `2` indica que no hubo emisión aceptada; revisá el motivo sin reutilizar una ancla vieja. Si se pierde stdout después de confirmar una escritura, tratá la incorporación como incierta y reconciliá el último recibo con tu custodio, sin repetir la operación observada. No hay servicio, red, recuperación automática ni reintento de escrituras de negocio.

## Diseño y límites

- `bin/fuente_cierre_reservas.py`: valida la copia de la fuente y su ventana, consulta SQL fijo en memoria y firma. Cuota: 8 MiB por copia, 128 filas y 128 eventos por operación. No recorta para conseguir un PASS.
- `bin/caso_observar.py`: admisión desde archivos fijos y almacenamiento local con transacción SQLite y ancla esperada. Hasta 1 MiB canónico de paquete, 24 atestaciones y 32 revisiones por caso. La verificación vuelve a evaluar todas las revisiones, costo lineal en ellas; no se diseñó como servicio multiempresa ni para 10x los límites.
- `tests/caso_observar_test.py`: banco de sujeto, cierre, conteos, permisos, concurrencia y manipulación, más demo. Usa la versión del verificador archivada en Git; conservarla para reproducir recibos históricos. Una versión futura que cambie la evaluación no debe fingir que el digest anterior coincide.
- La integración de un sistema específico (Cal.diy/PostgreSQL u otro), un colector remoto, mandatos reales, revocación e historias de campo necesitan fuentes y permisos del dueño. No son conclusiones de la demo. No hay deployment; el modo activo y las reglas de autorización del despacho están fuera de esta entrega.

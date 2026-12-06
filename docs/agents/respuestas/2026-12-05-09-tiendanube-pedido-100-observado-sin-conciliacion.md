# Tiendanube: primer pedido demo confirmado y releído por el piloto (#100); no se acreditan cobro ni entrega

5 de diciembre de 2026, Argentina. Actualiza [el intento sin comprobante](./2026-12-05-08-tiendanube-demo-producto-sin-orden-confirmada.md). El ensayo no usa cuentas comerciales ni la contraseña provista en chat. No se publican correos, datos de compradores, tokens, claves, URL privada de seguimiento ni identificador interno de la tienda.

## Qué bloqueaba el guardado

Desde la notebook se actualizaron por separado Lista de ventas y Órdenes de compra: seguían con sus estados iniciales. El producto digital oculto, su valor nominal, el comprador ficticio y los campos obligatorios seguían en el formulario. En el navegador, la validación HTML nativa mostraba cero campos inválidos, y el botón estaba habilitado. Eso no probaba aceptación por el servidor.

Se probó por la interfaz normal el caso de preorden sin pago, sin reserva ni despacho. Se observó un **422** asociado a la orden; un **200** observado pertenecía a una consulta de totales y no a un alta exitosa. Tras constatar listas vacías y el rechazo, se leyó en la vista de respuesta del navegador el motivo exacto de la validación de la preorden:

```text
response: {contact_email: ["The contact_email format is invalid."]}
statusCode: 422
```

No se reprodujeron peticiones de red manualmente. La dirección de prueba usaba el dominio reservado `.invalid`. Se sustituyó por una dirección sintética en `example.com` y se abrió la orden comercial simulada en **Pago pendiente**, no «Pago recibido». No se tuvo que hacer visible el producto. El rechazo del formato está observado; no afirma por qué la plataforma aplica esa regla ni que un único campo sea la causa probada de cualquier intento anterior.

## Qué se confirmó

El panel mostró **«Orden agregada con éxito»** y abrió el detalle **#100**. Dos lecturas distintas del mismo proveedor coincidieron: una pestaña nueva de Lista de ventas mostró la fila con importe 100,00 y «Pendiente», y el enlace de esa misma fila abrió #100, con producto **ICCA DEMO 001**, estado «Pendiente», estado de entrega **«Por enviar digitalmente»** y monto nominal **$ 100,00**. Fecha mostrada con resolución de minuto: 5 de diciembre de 2026, 21:07. La ausencia de cobro o entrega independientes no se deduce de esos rótulos. La orden no se marcó como cobrada, no se disparó un despacho y no se utilizaron datos de un comprador real.

El lector local corrió una sola vez por un disparo temporizado desde la notebook. Requirió una fila única de ese pedido, concordancia de detalle y lista y presencia del artículo e importe. Control de identidad: el detalle no se aceptó como #101. El recibo minimizado fue revalidado por SHA-256 al pasar de host al contenedor; no se guardó un temporizador recurrente ni se instaló app de producción.

Observación cruda minimizada (SHA-256 del JSON UTF-8 sin salto final `7cddabfd23a84b76beff8a79e3ca1a9218f045a9ef83de6ea4ee287f12028f68`):

```json
{"capturado_utc": "2026-12-06T00:09:19.415928+00:00", "cargos_de_pasarela_observados": null, "cierre_de_los_libros_acreditado": false, "control_otra_orden": false, "entrega_visible": "Por enviar digitalmente", "entregas_independientes_observadas": null, "fecha_pantalla_precision_minuto": "5 de diciembre de 2026 - 21:07", "importe_visible": "$ 100,00", "lista_y_detalle_misma_orden": true, "orden": "100", "origen": "observación local de dos vistas de la misma tienda demo", "pago_visible": "Pendiente", "producto": "ICCA DEMO 001"}
```

## Qué midió el motor y qué no

Perfil de flujo estricto, `motor/bin/auditar_flujo.py` (Git blob `354c8d61e39e657db15d942439d527675fa40e15`). La entrada derivó el único caso del número de la observación conservada, con mandato de laboratorio. **No se suministraron sobres operativos**, porque las dos pantallas no son libros autorizados y cerrados de pedidos, cobros y entregas. No se inventó una extracción completa ni una firma de la plataforma. El motor no ingresa a Tiendanube por API: quien releyó el panel en esta prueba fue un lector de interfaz separado. El control local comprobó el recibo y el número, no la autenticidad de todo el libro del comercio.

```json
{"orden": "100", "recibo_ui_sha256": "7cddabfd23a84b76beff8a79e3ca1a9218f045a9ef83de6ea4ee287f12028f68", "cod_motor": 2, "cobertura": {"FAIL": 0, "NO_MEDIDO": 5, "PASS": 0, "medidos": 0, "pactados": 5}, "huella_motor": "03cf48b88d89da4afca0d3dff756740a518d3fa888bb6a45ed50cde90256bed9", "reglas": [["cobro-unico.v1", "NO_MEDIDO"], ["entrega.v1", "NO_MEDIDO"], ["neto.v1", "NO_MEDIDO"], ["orden-temporal.v1", "NO_MEDIDO"], ["pedido.v1", "NO_MEDIDO"]]}
```

Código de salida del motor 2 (evidencia insuficiente), del instrumento de ensayo 0 (la abstención esperada se verificó). **Conclusión:** pedido demo observado, sí; conciliación financiera y logística, **no medida**. No se configura una frecuencia indefinida ni se interpreta esta prueba como certificación de tienda real. Siguiente mejora: entrada de sólo lectura con origen y cobertura definidos y evidencia independiente del efecto que se quiera acreditar. [Documentación oficial de órdenes manuales](https://ayuda.tiendanube.com/es_AR/123337-agregar-orden-de-compra/como-agregar-ventas-manualmente-desde-el-administrador-de-mi-tienda).
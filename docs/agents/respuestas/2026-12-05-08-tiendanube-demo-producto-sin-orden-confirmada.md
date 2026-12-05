# Primer ensayo sobre una tienda demo oficial de Tiendanube

5-dic-2026, Argentina. Objetivo: recuperar el panel después del alta de una tienda demo y obtener una orden de prueba para ICCA. **Resultado parcial. No hay identificador de orden confirmado ni integración de pedidos validada.** No se configuró una ejecución periódica con datos de tienda.

## Evidencia observable

Instrumento: Chrome del escritorio de la notebook, sobre la sesión autorizada, con lectura de los controles visibles y navegación por el Portal de Socios. No se extrajeron cookies ni credenciales. Nueva pestaña para verificar el alta del usuario sin reenviar el formulario de creación anterior. El panel mostró «1 tiendas vinculadas»; la única fila tenía estado «Demo», país «Argentina» y estaba vinculada. El administrador abrió por «Acceder al admin (SSO)».

Antes del ensayo Ventas mostraba «¡Tu primera venta está por llegar!» y el selector de productos de una orden nueva mostraba «¡Nada por aqui!». Se creó **un artículo digital ficticio**: ICCA DEMO 001, ARS 100 nominales, visibilidad Oculto. Confirmación posterior independiente de la acción: la página cambió de Nuevo producto a Editar producto; encabezado «ICCA DEMO 001», botones «Producto guardado». Después, el selector de la orden mostró exactamente ese producto y su etiqueta «Oculto».

En la orden manual se seleccionó una unidad, se verificó total «$ 100,00» y se usó un comprador ficticio con dirección electrónica en el dominio reservado .invalid, sin datos reales. Estado seleccionado «Pago pendiente»; «Pago recibido» no se seleccionó. No se inició una operación de pasarela ni se compró una etiqueta de envío. Se intentó registrar la orden; después del primer intento se contrastaron por separado Ventas y Órdenes de compra, ambas sin orden visible. Se hizo una confirmación con el botón a la vista y se repitió el control de lectura en ambas listas. La pantalla del formulario no aportó número ni aviso de alta completada. No se hicieron más envíos de ese formulario.

Lecturas finales:

```text
Lista de ventas: ¡Tu primera venta está por llegar!
Órdenes de compra: ¡Más control de tus ventas!
Números de orden visibles en el listado consultado: []
```

La ausencia de una fila observada no demuestra que el backend no la guardara, ni establece la causa del problema. Un formulario completado no es un comprobante de pedido. Artículo guardado: comprobado. Pedido, cobro, entrega y lectura automática por ICCA: no acreditados. No se usaron ventas de una tienda comercial para suplirlos ni se tomó el banco sintético local como si fuera evidencia de Tiendanube.

**Siguiente paso:** primera acción de sólo lectura: volver a contrastar la fuente con un número o constancia original. Si sigue sin aparecer, diagnosticar el motivo de la falta de confirmación antes de otro envío; si aparece, usar sólo metadatos mínimos del pedido de demostración para el adaptador. [Guía oficial de órdenes manuales](https://ayuda.tiendanube.com/es_AR/123337-agregar-orden-de-compra/como-agregar-ventas-manualmente-desde-el-administrador-de-mi-tienda).
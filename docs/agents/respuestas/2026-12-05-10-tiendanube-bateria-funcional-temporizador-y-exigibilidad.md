# Tiendanube: batería del piloto sobre orden demo #100 y controles locales

5 de diciembre de 2026. Pedido: continuar todas las pruebas aplicables al flujo de pedidos. Alcance: lecturas autorizadas de la demo, programación local acotada, lógica determinista de pedido/cobro/entrega, documentos firmados y recuperación. No son pruebas sobre la seguridad de Tiendanube ni una certificación de todo su servicio. No se creó ni modificó una venta. No se usaron transacciones reales, envío, correo, app de terceros ni servicios de IA para evaluar registros.

## Lo que pasó sobre la plataforma

El temporizador real del sistema de la notebook lanzó una vez cada variante; cada una pidió tres lecturas de la lista y la ficha por procesos separados sobre la misma sesión autenticada. Se exigió **una fila** del pedido correcto, destino exacto del enlace, importe 100,00 y concordancia de estados. No se abrió una sesión independiente de Tiendanube en cada intento.

| Variante | Resultados por intento | Tiempo de lecturas terminadas (segundos) |
|---|---|---|
| Abrir una pestaña por vuelta | OK, OK, error (no se verificó la pantalla en plazo) | 28,672; 42,951 |
| Reusar pestaña con teclado, exigiendo foco | error, error, error: la pestaña no tenía el foco esperado | ninguno |
| Reusar el enlace verificado en el panel, sin teclado global | OK, OK, OK | 9,775; 12,175; 13,668 |

Las lecturas correctas dieron **#100 · ICCA DEMO 001 · $100,00 nominales · Pendiente · Por enviar digitalmente**, lista y ficha concordantes. Ningún intento fallido produjo un dictamen verde. La última variante también cambió tiempos de espera: la mejora observada no aísla el efecto causal de un cambio específico. Los tres timers quedaron inactivos, sin siguiente activación; no se activó servicio periódico. Un arranque exitoso del programador no prueba que se pueda leer con sesión vencida o después de reiniciar la notebook.

**Exportación:** seleccionar la fila para acciones masivas abrió el aviso «Para realizar acciones masivas, necesitás subir de plan». Se salió sin contratar nada. «Exportar lista» sí abrió la pantalla previa: «Total de ventas abiertas» = 1 y «Te queda 1 descarga este mes». No se pulsó el botón final. Según la [guía oficial](https://ayuda.tiendanube.com/es_AR/123338-exportar-lista-de-ventas/como-exportar-mi-lista-de-ventas), genera el CSV y envía una copia por e-mail. CSV generado, columnas efectivas y conciliación con un movimiento de pasarela: **no medidos**. El cupo es un dato observado en esta tienda, no una regla general de Tiendanube.

## Laboratorio, datos ficticios y red IP bloqueada

No sumar los resultados de negocio y las aserciones como si fueran auditorías independientes. **85 casos de regresión:** 28 de flujo + 15 de PostgreSQL + 9 de publicación + 33 de actas. Todos pasaron (exit 0 en cada suite). [Lector y motor](https://github.com/gatehot59-star/icca-engine/pull/12) y [publicador](https://github.com/gatehot59-star/icca-engine/pull/17) se ejecutaron desde las copias del ensayo anterior. Publicador fijado a `1f6e65e8c6516daba7b629e927004256da35e06f`; blobs de los tests Python `bdf1535fc147892ab95ba8b9615d20242cc23ec8` y `f6a8f780712bbfcc0c626e5d6b6a39a3c11853c3`. Controles sobre los sockets del proceso: AF_INET y AF_INET6 denegados, PostgreSQL desechable por Unix.

**Matriz completa de presencia/ausencia de tres fuentes**, con dos casos × cinco reglas por combinación; los 80 resultados coincidieron con la tabla de dependencias y las etiquetas esperadas declaradas aparte del motor.

| Fuentes disponibles | PASS | FAIL | NO MEDIDO |
|---|---:|---:|---:|
| Ninguna | 0 | 0 | 10 |
| Sólo entregas | 0 | 0 | 10 |
| Sólo cobros | 0 | 0 | 10 |
| Cobros y entregas | 0 | 0 | 10 |
| Sólo pedidos | 2 | 0 | 8 |
| Pedidos y entregas | 4 | 0 | 6 |
| Pedidos y cobros | 5 | 1 | 4 |
| Las tres | 8 | 2 | 0 |

**32 pedidos, ocho patrones:** normal, cargo doble devuelto, entrega antes del cobro, falta de entrega, ausencia de cobro y entrega, eventos a la misma hora, anulación sin actividad y entrega duplicada. Resultados por regla contrastados con etiquetas independientes de la ejecución: 160 controles por vuelta (116 PASS, 28 FAIL previstos y 16 NO MEDIDO previstos). El CLI produjo el mismo recibo byte por byte en tres procesos contra las mismas entradas firmadas, en 2,392 / 1,619 / 1,645 s. No son 480 ventas distintas. Con 0 o 33 pedidos no se emitió dictamen (exit 3); con 1 o 32 y sin fuentes hubo 5 o 160 NO MEDIDO respectivamente (exit 2).

**Recuperación:** se repitió la misma orden de laboratorio y quedó un solo trabajo publicado. Una alteración posterior al sello fue rechazada en los dos escenarios. Los seis informes nuevos se regeneraron idénticos; se verificó además un acta histórica. Recuperación local: 1,644 s en este ensayo, no un compromiso operativo.

## La limitación que importa para vender

En un caso sintético controlado, un pedido vigente figuraba en el registro cerrado de pedidos y los registros cerrados de cobros y entregas estaban vacíos. La regla actual dio: pedido PASS, cobro único FAIL, neto FAIL, entrega FAIL, orden temporal NO MEDIDO. Es coherente con un contrato para ventas que **ya debían** estar cobradas y entregadas. Si se aplica ese contrato a un pedido que **todavía está a tiempo**, los tres rojos pueden ser indebidos. Desde el punto de vista del comercio, pendiente no significa vencido. El perfil no distingue por sí mismo ambas situaciones. Recomendación: acordar vencimientos de pago y entrega, aplicar reglas sólo cuando correspondan, y separar «no exigible aún» de «falta evidencia» y «falló». No se cambió la política para forzar un resultado.

**El #100 no recibió esos tres rojos.** Se repitió el control del [recibo de interfaz ya conservado](./2026-12-05-09-tiendanube-pedido-100-observado-sin-conciliacion.md), con alcance de laboratorio nuevo y sin sobres de negocio: motor exit 2, 0 PASS, 0 FAIL, 5 NO MEDIDO. Su existencia en dos vistas del mismo proveedor no constituye tres fuentes independientes. Sin datos de pasarela ni despacho, no se puede probar cobro, devolución o entrega del #100.

## Evidencia y reproducción

Desde `motor` en las versiones indicadas: `python3 -B tests/auditar_flujo_test.py`, `python3 -B tests/fuente_postgres_test.py` (dependencias fijadas y PostgreSQL 16.16 del banco), `node --test --test-reporter=tap tests/publicacion.test.mjs`, `node --test --test-reporter=tap tests/acta-proyeccion.test.mjs`. Se conservan los instrumentos de matriz, lote, límites y los tres lectores programados junto a sus registros originales en la notebook. El archivo local `evidencia-pruebas-icca-tn100.zip` está en `/workspace/icca-tn-bateria-pi31yu5u/`, 27 entradas, comprobación ZIP correcta, SHA-256 `afffa7620b45c3cdcbe0a7b3570907426e945dc104724857dd92febb82837ea2`. No se publican el perfil de Chrome, credenciales ni datos de compradores.

Huellas SHA-256 verificadas contra los bytes de los logs: flujo `3892b974c3d8eebc4c73083cc07d7f8ce0a57065fa837c8ef12cae232f0d3d23`; PostgreSQL `6096983947dce3a71f22bd69e92d09b90db257b81cd9f744cf25eab3ee81a001`; publicación `e6d9e6bb58205769c32d5091e9fcd9300f591d6c5aee562d3b97140efc883a51`; actas `a424fb94db35dfda7fb9b6bb651ec2c3f29d8d163ff3b4a2f81a90de3bad7626`; matriz `46c9e427841b51b0858524e145ea52e89bb757fab10d12abedc6f1919d8f7628`; lote `9062e3c7633b191a4d10d584232cc2746958d04fc5ecd24f5f0c2a3a323857a3`; temporizadores V1 `0608f53d3947d6798a7c295ccf0dfed0f3d0f558605514a2f4122250fb088aca`, V2 `4966f1e7984b74baa7e99e23f361bd146c3113ee16e686f61b7a5e7d47bfc663`, V3 `b3c06393f3640b7038afa486c62217c23ebd1df907de62f7fd58029e06ebccfd`.
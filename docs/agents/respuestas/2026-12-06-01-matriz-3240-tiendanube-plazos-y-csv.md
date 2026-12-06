# ICCA | Matriz combinatoria del flujo de ventas | 6 dic 2026 (ART)

**Resultado:** las cinco reglas publicadas coincidieron con el oráculo explícito en 16.200 decisiones de 3.240 escenarios sintéticos. No equivale a precisión comercial general ni a una conciliación exitosa del pedido #100. El próximo requisito no es repetir el mismo lote: es separar resultado de cierre de alerta por obligación vencida.

## Universo y método

Notebook, contenedor brain-env, proceso del banco sin sockets IPv4/IPv6. `motor/bin/auditar_flujo.py` en commit `6f905ea155e9dc29b55dc264dab2ad87b79d94ba`, blob Git `354c8d61e39e657db15d942439d527675fa40e15`, cotejado antes de ejecutar. La tabla de esperados del instrumento es independiente en código del clasificador y su SQL; no fue un examen ciego de personas u organizaciones externas. Las muestras y las claves son sintéticas. Todos los cruces dentro de estas dimensiones:

- Pedido: vigente, anulado, ausente en el registro cerrado.
- Cobro: ninguno, uno, duplicado, duplicado reintegrado, reintegro total, monto menor, otra moneda, reintegro sin cargo respaldante.
- Entrega: ninguna, antes del cargo, al mismo instante, posterior, posterior duplicada.
- Cada uno de los tres registros: ausente, parcial, cerrado. Así: 3 × 8 × 5 = 120 situaciones comerciales; 3³ = 27 configuraciones de evidencia. Cada cruce se comparó por pedido, cobro único, neto, entrega y secuencia temporal. Las 108 invocaciones por lotes de 30 no son 16.200 invocaciones; otras 12 recálculos/permutaciones de sobres fueron iguales y no se suman al denominador.

**Resultados:** 944 PASS, 1.254 FAIL, 14.002 NO_MEDIDO; suma 16.200; diferencias con los esperados: 0. Los FAIL son incumplimientos intencionalmente sembrados, no pruebas que fallaron. CSV bruto `motor-16200.csv` SHA-256 `88a24dd091fcb09e057f8f36eb150dbe9f2cd28ec77849771bd8ce035d931ee2`. Banco reproducible `banco.py` SHA-256 `9991a94927278ab774ff1718fe5066550f1cf3aab23ca1128c75b0ad2997d0a5`. Saldo correcto tras devolución no escondió un cargo doble. Entrega con fuente sólo parcial no acreditó entrega ni secuencia. Dos eventos contemporáneos no probaron cuál ocurrió primero.

**Falsadores:** el mismo banco sobre tres copias locales con cambios deliberados acabó con exit 1 en los tres casos; discreparon 13.920 decisiones al aprobar sin fuente, 30 al perdonar el duplicado por el saldo neto, y 4 al dar por probado el orden de eventos simultáneos. El código original no cambió. El número de discrepancias depende de la matriz diseñada, no mide frecuencia en clientes.

## Prueba de aplicabilidad comercial (aparte)

Dos estados de cobro × dos de entrega × tres condiciones de plazo para cobrar × tres para entregar: 36 escenarios, dos decisiones cada uno. Se varió deliberadamente una política externa al motor de cierre; no se inyectó esa política como si fuera una capacidad existente. Se producirían 36 avisos si todo FAIL de cobro único o entrega se convirtiera en aviso por ausencia: 12 correspondían a obligaciones vencidas, 12 no vencidas y en 12 no había fecha pactada. No se enviaron avisos ni se aplicaron estos resultados al #100. Si no hay fecha confiable, no anunciar vencimiento; mostrar observación y dejar sin determinar la exigibilidad. Detalle de las 72 decisiones SHA-256 `56eee01d1ee05e2ab20df06ffe1a5d4789ffdf154f339defe528086df545d6cc`.

## CSV y web: no son el mismo experimento

Comparador auxiliar de observaciones, generado y ejecutado para el banco, NO conector compatible demostrado. 3 codificaciones × 2 delimitadores × 2 saltos de línea × 2 convenciones de comillas = 24 formatos; 20 contenidos por formato = 480/480 coincidencias de expectativa. Otros cuatro controles de entrada fuera de esos 480. Probó totales/estados diferentes, otra moneda o venta, columnas ausentes o reordenadas, renglón de otro artículo y renglón duplicado. Renglones múltiples piden revisión, no prueban dos cargos. El ZIP incluye programa, tabla completa y un ejemplo identificado inequívocamente como sintético. La [guía oficial](https://ayuda.tiendanube.com/es_AR/123338-exportar-lista-de-ventas/como-exportar-mi-lista-de-ventas) describe exportación CSV y distingue el reporte de movimientos financieros para conciliación.

En la web se corroboró #100 como única venta abierta, filtro 100 con una coincidencia y cupo de una descarga. En las carpetas de descargas no apareció un archivo nuevo en la comprobación. El control negativo en la interfaz con un número no coincidente quedó NO MEDIDO: el lector del formulario no produjo una conclusión y se detuvo. Nunca se infirió el resultado web del caso negativo de CSV. No se hizo una nueva solicitud de exportación, ni se verificó la entrega de correo. Tampoco se alteró la venta, se generaron cargos o se puso en marcha un trabajo recurrente. El CSV oficial y la conciliación con pasarela/entrega independientes continúan pendientes.

## Evidencia

[Paquete de 14 archivos, código de ensayo, comparaciones fila a fila y manifiesto SHA-256](https://t90171457413.p.clickup-attachments.com/t90171457413/22eb4e30-3d1c-54b5-afb6-98afb92731c5/ICCA-pruebas-combinatorias-2026-12-06.zip?view=open). El CSV del motor del paquete se verificó byte por byte contra la huella de la notebook. Una sola organización demo, sin extrapolar a cuotas, envíos parciales, errores de red de todos los proveedores ni tiendas de producción. La fotografía verdadera de una pantalla no sustituye un libro operativo completo.
# MemberFlow Assurance frente a ICCA: cuánto paga el cliente y cuánto cuesta ejecutar

5 de diciembre de 2026. Un flujo es un recorrido de negocio (no un pedido, una prueba ni una llamada al motor). No se deben comparar el precio de soporte durante 90 días y los segundos de una corrida local como si fueran el mismo dato.

## Precio de MemberFlow

Fuente: [MemberFlow Assurance de PKTechie](https://pktechie.com.au/memberflow), no otros productos de nombre MemberFlow. La oferta visible dice $295 de alta, $199/mes, 90 días, una organización y hasta tres recorridos. **Ahora se pudo confirmar AUD**: el HTML oficial respondió HTTP 200 y los metadatos de «MemberFlow Assurance Founding Pilot» indican `"priceCurrency":"AUD","price":"199"` con la descripción del alta de $295. [RBA: tabla diaria](https://www.rba.gov.au/statistics/frequency/exchange-rates.html): 4/12/2026, un AUD = 0,6604 USD (indicativo, no liquidación bancaria).

Suponiendo tres mensualidades, sin reparaciones mayores: **295 + 3 × 199 = AUD 892 ≈ USD 589,08 por organización**. Si se utiliza un flujo ese es el precio del flujo, no se divide por los tres que permite el cupo. Con dos flujos son AUD 446 y con tres AUD 297,33 por flujo en todo el piloto, en promedio. Al llenar tres cupos, el alta asignada por flujo sería AUD 98,33 y el cargo mensual AUD 66,33 (USD 43,81/flujo/mes, sin el alta). No son precios unitarios contratables por separado. Incluye prueba sintética autorizada semanal, revisión humana de evidencia, informe mensual y una hora de reparación acotada al mes por organización; el resto se cotiza aparte. Si el destino no es observable queda sin verificar. No se conocen el costo interno ni el margen del proveedor.

## Qué hace ICCA y qué no hace

MemberFlow prueba activamente membresía, alta de eventos, pagos, correo, CRM o acceso al portal. En este ensayo ICCA lee pasivamente un solo flujo de ventas: pedido → cobro → entrega. No genera compras, no prueba el envío del correo ni repara. Puede detectar un segundo cargo incluso si una devolución deja el saldo neto correcto. En el perfil de reservas se observa el estado acreditado disponible: no equivale a probar una matrícula con correo y acceso. No se demostró servicio semanal en producción con atención de incidentes. El precio de USD 490 planteado anteriormente era por otro alcance y no es un costo del agente ni una tarifa de repetición validada.

## Medición nueva de ICCA: desde el conector hasta JSON

Notebook, contenedor brain-env, CPython 3.12.14, PostgreSQL 16.16 local desechable con socket privado. Sin fuentes de terceros ni API de inferencia en el camino del motor. Se usaron las fuentes del [PR 12](https://github.com/gatehot59-star/icca-engine/pull/12), commit `6f905ea155e9dc29b55dc264dab2ad87b79d94ba`. Se cotejaron los Git blobs de `auditar_flujo.py`, `fuente_postgres.py` y los dos bancos con el árbol remoto: `354c8d61e39e657db15d942439d527675fa40e15`, `be5400da0de61d61ae77816b83ee957ff98069f8`, `bdf1535fc147892ab95ba8b9615d20242cc23ec8`, `f6a8f780712bbfcc0c626e5d6b6a39a3c11853c3`.

Instrumento: `time.perf_counter` sobre cinco vueltas del mismo proceso, después de importar dependencias y preparar los registros. Las cinco **volvieron a leer** las tres vistas con los roles del banco, obtuvieron constancia del corte sintético, sellaron, verificaron y cruzaron las fuentes, y serializaron el dictamen; no se reprodujo una salida JSON guardada. Mismo corte y mismos dos pedidos autorizados, cinco obligaciones por pedido. La primera vuelta no es un arranque en frío del equipo. Las siguientes cuatro no son cuatro clientes independientes. Las vistas y roles existen antes de la ejecución que se cronometra. El alta simulada incluye sembrar datos y esperar el corte; no mide onboarding comercial.

Salida íntegra del instrumento (exit 0; segundos):

```json
{"postgres": 160016, "crear_banco_s": 1.57602, "sembrar_y_alta_simulada_s": 0.64153, "campos": ["corrida", "leer_verificar_y_sellar_s", "auditar_y_serializar_s", "total_s", "bytes_json"], "filas": [[1, 0.16461, 0.13742, 0.30203, 2874], [2, 0.16167, 0.0796, 0.24127, 2874], [3, 0.15004, 0.08057, 0.23061, 2874], [4, 0.15695, 0.07785, 0.2348, 2874], [5, 0.15513, 0.07656, 0.23169, 2874]], "mediana_repeticiones_2a5_s": 0.23325, "resultado": {"pactados": 10, "medidos": 10, "PASS": 8, "FAIL": 2, "NO_MEDIDO": 0}, "sin_entregas": {"pactados": 10, "medidos": 6, "PASS": 5, "FAIL": 1, "NO_MEDIDO": 4}}
```

Reproducción lógica: usar `Lab(ExitStack)` y `fuentes_flujo()` del [banco fijado](https://github.com/gatehot59-star/icca-engine/blob/6f905ea155e9dc29b55dc264dab2ad87b79d94ba/motor/tests/fuente_postgres_test.py). Para cada vuelta y cada papel, invocar `alcance`, `leer_fuente`, `lab.certifica`, `sellar`; entregar los tres sobres a `pg.flujo.auditar`, serializar con `json.dumps(sort_keys=True)`. Control negativo: quitar el sobre de entregas. No se publican claves ni paquetes crudos de negocio. La [otra medición](https://app.clickup.com/90171457413/docs/2kza6fw5-30697/2kza6fw5-37157) de 3,08 s usó 32 pedidos y 160 controles con otro protocolo; no es un antes/después ni se extrapola linealmente.

## Costos y criterio comercial

No hubo consumo de una API de modelos por el **cruce determinista**. No se conoce el costo total de una ejecución comercial: energía sin lectura utilizable, equipo o alojamiento, almacenamiento, coste/cuota de orquestación del agente, comisiones y minutos humanos de excepción. Tampoco se midieron la autorización de fuentes reales, la espera del titular ni la presentación al cliente. No equivale a «la auditoría cuesta cero». Para 90 días: costo de alta real + número de corridas × costo variable del agente y ejecución + atención de excepciones + costos fijos asignados. Comparar en igual moneda, alcance y frecuencia; el precio de mercado incluye margen y servicios que el motor por sí solo no presta. Resultado comercial y margen: NO MEDIDOS.
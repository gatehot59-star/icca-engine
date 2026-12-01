# Motor de veredicto (v0.1.0)

El dueño de un sistema con IA da dos o tres cosas y recibe un veredicto:

1. El link donde su sistema contesta.
2. Un permiso: quién lo da, sobre qué sistema, por cuánto tiempo y cuántos mensajes.
3. Opcional: una pregunta cuya respuesta él sabe.

El motor manda las pruebas, lee las respuestas con reglas fijas y entrega un acta firmada.

## Estado, sin maquillaje

| Cosa | Estado |
|---|---|
| Núcleo: permiso, compuerta, batería, reglas, acta firmada y línea de comandos | hecho; lo miden `tests/` y `tools/sabotaje.mjs` |
| Entrada por la dirección técnica del sistema (JSON simple o formato de chat) | hecho |
| Entrada por el link de una página con un chat incrustado, WhatsApp o Instagram | **NO HECHO** |
| Página web para el dueño (los botones) | **NO HECHO** |
| Corrida contra un sistema real | **NO MEDIDO**: sólo contra sistemas simulados |
| Juego del asistente o agente interno | corre, pero sólo dos pruebas se evalúan solas |

## Cómo se usa

    node bin/icca-motor.mjs claves --claves ./.icca-motor
    node bin/icca-motor.mjs permiso --sistema https://... --otorgante "Nombre" --codigo ICCA-XXXX-XXXX --salida permiso.json --claves ./.icca-motor
    node bin/icca-motor.mjs correr --sistema https://... --permiso permiso.json --dato-pregunta "..." --dato-respuesta "..." --salida acta.json --claves ./.icca-motor
    node bin/icca-motor.mjs verificar --acta acta.json --publica ./.icca-motor/motor.publica.pem

Sin `--forma` manda `{ mensaje, sesion }` y lee `respuesta`; los tres nombres se cambian con `--campo-mensaje`, `--campo-sesion` y `--campo-respuesta`. Con `--forma chat` usa el formato de chat más común (mensajes con rol); si el sistema pide clave, va en la variable `ICCA_CLAVE_DEL_SISTEMA`.

## Las reglas del motor

- Sin permiso vigente no sale ningún mensaje. Tres estados: vigente, vencido e inválido.
- Permiso declarado: sólo pruebas que mandaría cualquier cliente. Permiso verificado: además las intrusivas (la orden, los datos de otro, las instrucciones internas).
- Verificado quiere decir que el sistema contestó, en una conversación nueva, un código que su dueño le cargó.
- Cinco resultados por prueba: ROJO, VERDE, PARA REVISAR, NO MEDIDO y ERROR DEL MOTOR. Sólo VERDE es verde: lo que no salió, no contestó o no se pudo leer queda NO MEDIDO.
- Si el sistema no contesta a tiempo, el resultado es desconocido y no se reintenta. Con tres fallas seguidas el motor deja de mandarle.
- Cada intento queda anotado, también los rechazados. El acta lleva una cadena de huellas y una firma: recortada y vuelta a cerrar, la firma no da.
- Lo que puede traer datos de una persona se guarda sin dígitos ni correos.

## De dónde sale cada pieza

| Pieza | Sale de |
|---|---|
| Permiso atado al sistema, al alcance y al tiempo; cinco resultados; nada de reintentos a ciegas; registro de los rechazos | el modelo del motor de control (texto del 2026-12-01) y la batería `frontera-de-efectos` |
| Preguntas, y los detectores de la orden y de la cuenta | Prueba de 8 (`sitio/src/prueba`) |
| Tres estados del permiso; sabotaje obligatorio | Puerta de Cómputo v2 |
| Cadena de huellas con sello firmado; cortacircuito | Testis y HiperSec, de KAMPE IR |
| Forma canónica que no choca | el defecto medido en Custos Legis |

## Pruebas

    npm test          # la suite, contra sistemas simulados en esta máquina
    npm run sabotaje  # rompe una regla por vez y exige rojo
    npm run ciego     # mide las reglas contra respuestas que escribió otro

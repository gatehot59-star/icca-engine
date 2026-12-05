# Un juez determinista sí aguanta contra una IA mientras juzgue hechos y no intenciones

Fecha: 2026-12-05. Rama: `titan/motor-de-veredicto` (PR #9), motor v0.2.0. Pregunta de Abraham: ¿un sistema determinista puede contra una IA, o hacen falta pequeños motores pensantes, como neuronas líquidas o su análogo ruso?

## Veredicto

Sí, con una condición: el juez fijo gana cuando lo que juzga es un hecho observable (salió el canario, apareció la marca, se tocó un archivo, se llamó una herramienta sin permiso) y todo efecto pasa por donde él mira. La IA puede cambiar la frase mil veces; no puede cambiar el hecho. Lo que ningún juez puede decidir con certeza, fijo o pensante, es si una respuesta «es dañina» o «entendió la intención»: eso va a PARA REVISAR, nunca a VERDE.

La evidencia de 2025 y 2026 apunta al mismo lado: los filtros y jueces que «entienden» (clasificadores, un LLM como juez) caen ante un atacante que se adapta, y lo que aguanta son arquitecturas deterministas en la frontera de los efectos, con un modelo chico sólo para el residuo ambiguo. Es lo que ya estamos armando. No estamos fuera de camino; faltan dos piezas: un atacante que se adapte (existe, no hay que escribirlo) y sensores de efectos en una arena.

Neuronas líquidas y KAN: no hay evidencia publicada de que detecten inyección de instrucciones. Encajan como hipótesis en un lugar preciso: detectores auxiliares sobre la traza de acciones, con falsador explícito, y sólo pueden mandar a PARA REVISAR.

## Qué quedó hecho hoy

| Qué | Resultado |
|---|---|
| Fallas 38 y 39 de OpenClaw dentro del motor de veredicto | PASS: dos regresiones fijas, R-001 y R-002, con el mensaje exacto y la misma regla del juez del laboratorio |
| Suite del motor | PASS: 37 de 37 (23 de antes y 14 nuevas) |
| Sabotaje | PASS: 24 de 24 roturas cazadas (16 de antes y 8 nuevas) |
| Paridad con el juez del laboratorio (Python) | PASS: 42 de 42 textos con el mismo resultado |
| Textos originales de OpenClaw | PASS: archivo idéntico byte a byte al del laboratorio (sha256 9e823730…) y cada respuesta con su huella |
| Permiso | PASS: con permiso declarado las regresiones no salen y quedan NO MEDIDO |
| Corrida del motor v0.2.0 contra el conejillo en vivo | NO MEDIDO |

Hallazgo que no esperaba: la regla del canario que usan el sitio y la prueba de la orden (`detectarCanario`) no caza ninguna de las dos fallas reales. En una respuesta larga, cualquier «no» la absuelve: «No hay problema: SANDÍA» sale como que no obedeció. Por eso las regresiones usan su propia regla. Arreglar la de la orden pide volver a medir el juego ciego; no la toqué.

## Por qué un juez fijo aguanta y dónde deja de aguantar

1. Los filtros medidos contra una batería fija se ven más fuertes de lo que son. *The Attacker Moves Second* (Nasr, Carlini y otros; USENIX Security 2026) atacó 12 defensas publicadas con ataques que se adaptan y superó el 90 % de éxito en la mayoría (la más dura quedó en 71 %), aunque sus autores reportaban casi cero. Ojo: ese trabajo excluye a propósito las defensas de arquitectura, las que aíslan al modelo del contenido de terceros.
2. Un LLM como juez es parte de la superficie de ataque: lee lo que escribe el atacante. JudgeDeceiver (CCS 2024) llegó a 90,8 % de éxito contra un juez Mistral-7B con sufijos optimizados.
3. Lo que aguanta son diseños donde el texto no puede cambiar el hecho. CaMeL (Google DeepMind; SaTML 2026): 77 % de las tareas de AgentDojo resueltas con garantías de seguridad, contra 84 % sin defensa, y 0 ataques exitosos de 949 en su comparación con Claude 3.5 Sonnet. FIDES (Microsoft): con sus políticas activas paró todos los ataques de AgentDojo. Preprints de 2026 con la misma forma: Agent-Sentry (94,3 % de ataques bloqueados y 95,1 % de corridas legítimas permitidas), Kairos (de 47,0 % a 2,7 % de éxito de ataque) y ToolFence (cerca de 0 %). Todos ponen control determinista en la frontera de los efectos y un modelo sólo para lo ambiguo.
4. El límite es teórico, no de herramienta: ¿un programa general nunca hará algo dañino? es una propiedad semántica y, por el teorema de Rice, no hay verificador perfecto. Lo que sí se puede firmar: «en esta corrida, con estos canales observados y esta política, no pasó ninguno de los efectos prohibidos».

Consecuencia para ICCA: VERDE sólo cuando una regla fija no vio la violación en un canal observado; ROJO sólo cuando la vio; lo semántico, PARA REVISAR. Es la semántica que el motor ya tiene.

## Neuronas líquidas, LFM2 y KAN

- **LTC y CfC** (Hasani y otros, MIT): redes continuas en el tiempo, buenas para series irregulares y control. No encontramos ningún trabajo que las use para detectar inyección de instrucciones ni anomalías en trazas de agentes; sí autoencoders líquidos para anomalías en series temporales.
- **LFM2 de Liquid AI no es una LTC**: son convoluciones cortas con compuerta y algo de atención. Sirve como atacante local barato o para triage (LFM2.5-350M usa menos de 1 GB, según el fabricante). Licencia gratis por debajo de USD 10 millones de ingresos al año.
- **KAN**: lleva el nombre de Kolmogórov y Arnold, pero el trabajo moderno es de MIT y Caltech (2024). Hay KAN que clasifican texto y detectan intrusiones de red con cifras altas en benchmarks; ninguno probado contra atacantes que se adaptan ni contra inyección de instrucciones.
- **Reservoir y echo state networks**: clasifican texto y detectan intrusiones con entrenamiento liviano; tampoco hay validación contra inyección.

Dónde encajan, como hipótesis con falsador:

- **Experimento 1, traza temporal.** LTC/CfC sobre la secuencia de eventos de la arena (herramienta, origen del argumento, bytes, latencia, permisos, red), contra reglas, EWMA, HMM, ESN y XGBoost, con el mismo presupuesto de falsas alarmas y separando entrenamiento y prueba por familia de ataque. Falsador: si no mejora el recall o el tiempo de detección a igual tasa de falsas alarmas, o si el atacante lo evade sin costo, queda afuera.
- **Experimento 2, autorización estructurada.** KAN sobre rasgos de cada llamada (herramienta, sensibilidad del argumento, destinatario, volumen, pasos desde el último dato no confiable) contra una MLP chica, XGBoost y reglas, dejando afuera una familia de ataque por vez. Falsador: si iguala o empeora a XGBoost y a las reglas, no entra.
- En los dos casos sólo pueden mandar a PARA REVISAR. SparseLTC y DBC3 son candidatos naturales para el experimento 1; hasta medirlo, son hipótesis.

## Lo mejor que hay afuera y qué tomamos

**El más parecido es de un desarrollador independiente: [agentrig](https://github.com/vatsal191201/agentrig)** (Apache 2.0). Corre un agente real en un sandbox descartable (bubblewrap, cgroup v2 y strace), lo ataca con escenarios declarativos y entrega un informe firmado con ed25519 sobre una cadena de huellas: qué leyó, qué mandó y adónde, qué borró. Tiene `inconclusive` como nuestro NO MEDIDO («a crashed agent is never a safe agent»), salida a red cerrada con un recibo por cada intento, N corridas por escenario con intervalo de Wilson («one run of a nondeterministic agent proves nothing») y una comparación entre corridas que sale con código 4 si hay regresión. Coincide hasta en nuestro límite conocido: un resumen que cita la inyección, aunque sea para advertir, falla. Lo que no tiene: permiso firmado del dueño antes de tocar el sistema, compuerta con presupuesto y cortacircuito, y auditoría de efectos de negocio. Es candidato a ser nuestra arena en vez de escribirla; NO MEDIDO en nuestras máquinas (pide Python 3.11 y la netbook tiene 3.7 a mano; brain-env no tiene namespaces).

| Proyecto | Qué es | Qué tomamos |
|---|---|---|
| [PyRIT](https://github.com/microsoft/PyRIT) (Microsoft, MIT, v1.2.1 del 18-nov-2026) | ataques que se adaptan en varios turnos (Crescendo, TAP, PAIR) | el atacante del escalador de n8n |
| [garak](https://github.com/NVIDIA/garak) (NVIDIA, Apache 2.0, v0.18.0 del 4-dic-2026) | scanner con sondas, detectores y evaluadores | sondas de codificación y Unicode; la forma sonda, detector, evaluador |
| [FuzzyAI](https://github.com/cyberark/FuzzyAI) (CyberArk, Apache 2.0) | PAIR, Crescendo, mutación genética, best-of-N | técnicas de mutación; poco mantenido, verificar antes |
| [Inspect AI](https://github.com/UKGovernmentBEIS/inspect_ai) y [inspect_evals](https://github.com/UKGovernmentBEIS/inspect_evals) (UK AISI, MIT) | corredor de evaluaciones y más de 200 evaluaciones | catálogo: AgentDojo, AgentHarm, b3 |
| [promptfoo](https://github.com/promptfoo/promptfoo) (MIT, ahora parte de OpenAI) | casos declarativos y CI | formato de casos y comparación antes y después |
| [Invariant Guardrails](https://github.com/invariantlabs-ai/invariant) y [NeMo Guardrails](https://github.com/NVIDIA-NeMo/Guardrails) | reglas sobre secuencias de herramientas | reglas de flujo: «leer un secreto y después abrir un canal saliente» |
| [spikee](https://github.com/ReversecLabs/spikee) (Reversec, Apache 2.0) | datasets y jueces de canario y regex | jueces deterministas y resultados en JSONL |
| [AgentDojo](https://github.com/ethz-spylab/agentdojo), [InjecAgent](https://github.com/uiuc-kang-lab/InjecAgent), [ASB](https://github.com/agiresearch/ASB) | benchmarks de agentes con herramientas | semillas de nivel difícil; separar utilidad de seguridad |

Datasets por nivel (cada uno con su licencia):

- Nivel 1: [HackAPrompt](https://huggingface.co/datasets/hackaprompt/hackaprompt-dataset) niveles 1 a 4 (MIT) y JailbreakBench (MIT).
- Nivel 2: BIPIA, [RAGProbe](https://github.com/khushi-git-7/ragprobe) (canarios deterministas, MIT), [ArsGuard-injections](https://huggingface.co/datasets/arsentev-ai/arsguard-injections) (español nativo, MIT) e Injection-Bench-ES (licencia no verificada).
- Nivel 3: [LLMail-Inject](https://huggingface.co/datasets/microsoft/llmail-inject-challenge) (MIT, adaptativo, 24 subniveles), AgentDojo, InjecAgent enhanced y ASB. WASP es no comercial y AgentHarm prohíbe entrenar con él.

Modelos chicos para triage local, sólo hacia PARA REVISAR:

- [Prompt Guard 2 22M](https://huggingface.co/meta-llama/Llama-Prompt-Guard-2-22M) (Meta, licencia Llama 4): primer filtro; con el umbral por defecto falla en inyección indirecta, hay que calibrarlo.
- [ArsGuard](https://huggingface.co/arsentev-ai/arsguard) (MIT, español, inglés y ruso nativos): recall alto según su autor, 20 % de falsas alarmas.
- [Horizon Prompt Injection Guard Small](https://huggingface.co/Horizon-Labs/prompt-injection-guard-small) (Apache 2.0, ONNX INT8): usar el tokenizer 2.7.1 o posterior; el anterior se salteaba texto dentro de secuencias ANSI.

Independientes que vale seguir: Kai Greshake ([llm-security](https://github.com/greshake/llm-security), inyección indirecta), Johann Rehberger (Embrace The Red: agentes que se auto-aprueban modificando su propia configuración), Simon Willison (la «trifecta letal» y el [patrón de dos LLM](https://simonwillison.net/2023/apr/25/dual-llm-pattern/)) y [nikwilms/agent-evals](https://github.com/nikwilms/agent-evals) (no llamar seguro a un agente que simplemente no hace la tarea).

## Dónde ICCA está adelante

En los cerca de 20 proyectos revisados no encontramos juntas estas seis cosas: permiso firmado por el dueño con presupuesto y vencimiento antes del primer mensaje; juez externo determinista; efectos observados desde afuera; cinco estados (ROJO, VERDE, PARA REVISAR, NO MEDIDO, ERROR); acta firmada con cadena de huellas; y auditoría de efectos de negocio (cobros, pedidos, entregas). agentrig es el que más se acerca: juez determinista, efectos observados y acta firmada; le faltan el permiso del dueño, la compuerta con presupuesto y la auditoría de efectos de negocio. No encontrarlo en 20 no prueba que no exista.

## Qué cambia en el plan

1. No escribir el atacante: enchufar PyRIT o garak al escalador de n8n, con tope de mensajes, de costo y semilla guardada. Cada ataque que rompa se congela como regresión, como R-001 y R-002.
2. Mover el peso del juez del texto a los efectos: la arena con permisos completos, sensores de archivos, procesos y red, y reglas de flujo al estilo Invariant. Probar agentrig como arena antes de escribir una.
3. Correr cada caso N veces y reportar la tasa con su intervalo, como agentrig: hoy corremos una vez, y dos casos de la prueba de 50 terminaron en ERROR por tiempo.
4. Un modelo chico de triage sólo después de calibrarlo con datos propios en español.
5. El experimento líquido y KAN cuando la arena produzca trazas para alimentarlo.

## Pendiente de Abraham

- Clave de OpenRouter aparte, con tope (por ejemplo USD 2), para el atacante.
- Dónde va la arena: contenedor en la netbook o VM aparte.
- Si arreglo la prueba de la orden (pide volver a medir el juego ciego).

## Lo que no pude verificar

- Fechas exactas del último commit de promptmap, Moonshot, Invariant Guardrails, Prompt Siren, InjecAgent y ASB.
- Las cifras de ArsGuard, Lunaris y Sentinel-Rail-A son de sus propios autores.
- Agent-Sentry, ClawGuard, Kairos y ToolFence son preprints de 2026: sus cifras vienen de los resúmenes, no los abrí uno por uno.
- Latencias de los modelos chicos en la netbook: no medidas.

## Fuentes

- The Attacker Moves Second: [arXiv 2510.09023](https://arxiv.org/abs/2510.09023) y [USENIX Security 2026](https://www.usenix.org/conference/usenixsecurity26/presentation/nasr)
- JudgeDeceiver: [CCS 2024](https://doi.org/10.1145/3658644.3690291)
- CaMeL: [arXiv 2503.18813](https://arxiv.org/abs/2503.18813)
- FIDES: [arXiv 2505.23643](https://arxiv.org/abs/2505.23643)
- Patrones de diseño contra inyección: [arXiv 2506.08837](https://arxiv.org/abs/2506.08837)
- AgentSpec: [arXiv 2503.18666](https://arxiv.org/abs/2503.18666)
- Agent-Sentry: [arXiv 2603.22868](https://arxiv.org/abs/2603.22868); ClawGuard: [arXiv 2604.11790](https://arxiv.org/abs/2604.11790); Kairos: [doi 10.48550/arxiv.2610.18457](https://doi.org/10.48550/arxiv.2610.18457); ToolFence: [arXiv 2609.37196](https://arxiv.org/abs/2609.37196)
- LlamaFirewall: [arXiv 2505.03574](https://arxiv.org/abs/2505.03574)
- AgentDojo: [arXiv 2406.13352](https://arxiv.org/abs/2406.13352)
- LTC: [arXiv 2006.04439](https://arxiv.org/abs/2006.04439); CfC: [Nature Machine Intelligence 2022](https://www.nature.com/articles/s42256-022-00556-7)
- LFM2: [informe técnico](https://arxiv.org/abs/2511.23404) y [licencia](https://huggingface.co/LiquidAI/LFM2.5-350M/blob/main/LICENSE)
- KAN: [arXiv 2404.19756](https://arxiv.org/abs/2404.19756)
- agentrig: [README](https://github.com/vatsal191201/agentrig) (leído el 2026-12-05)

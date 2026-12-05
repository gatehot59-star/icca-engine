# n8n + n8n-MCP aislado en brain-env · 5-dic-2026

**Pregunta:** ¿n8n con n8n-MCP corre aislado en brain-env y cuánto consume?

**Veredicto:** corre. El agente, por MCP, creó, validó, activó y ejecutó un flujo de punta a punta. n8n ocupa unos 630 MB de RAM en reposo y unos 800 MB bajo carga; n8n-MCP suma unos 300 MB mientras se usa. En disco son 3,1 GB. Techo medido: 5,6 ejecuciones por segundo con 20 clientes en paralelo, sin fallos.

## Entorno

- brain-env: 2 vCPU, 7,8 GB de RAM compartida con el resto del host, sin Docker y sin namespaces (unshare: Operation not permitted).
- Node v24.22.3, n8n 2.50.7, n8n-mcp 2.106.0.

## Aislamiento aplicado (start_n8n.sh)

- Entorno vacío (env -i): n8n no hereda variables ni tokens de brain-env.
- Escucha solo en 127.0.0.1 (5678 y el broker interno 5679). Carpeta de datos propia.
- Telemetría, avisos de versión, plantillas y paquetes comunitarios apagados.
- Nodos Execute Command y Local File Trigger excluidos. Acceso a variables de entorno bloqueado. Archivos limitados a data/files.
- Memoria de Node limitada a 1 GB y prioridad baja (nice 10).
- Efecto colateral: el nodo de código Python no arranca (no hay python3 en el PATH vacío). Menos superficie.
- **Límite:** no es un contenedor. El aislamiento es por configuración, no por sistema operativo: corre con el mismo usuario de brain-env.

## Resultados

| Medición | Resultado | Estado |
|---|---|---|
| Instalación n8n | 2.250 paquetes, 16 min, 2,9 GB, 296.377 archivos | PASS |
| Instalación n8n-mcp | 116 paquetes, 47 s, 164 MB | PASS |
| Primer arranque | /healthz a 19,6 s; listo a 67,2 s (incluye crear la base) | PASS |
| Rearranque | listo a 23,5 s | PASS |
| n8n en reposo (2 procesos) | RSS 630 MB, USS 527 MB, CPU 0,7 % promedio (máx 6,9 %); pico 974 MB al arrancar | PASS |
| n8n-MCP en reposo | RSS 313 MB, USS 260 MB | PASS |
| Flujo por MCP | inicio 1,29 s; 29 herramientas; crear 0,33 s; validar 0,16 s (válido); activar 1,07 s; webhook 200 con eco correcto; sobrevive al rearranque | PASS |
| Carga secuencial (200) | 0 fallos; p50 222 ms; p95 378 ms; máx 707 ms | PASS |
| Carga paralela (200, 20 hilos) | 0 fallos; 5,6 req/s; p50 4,2 s; p95 5,3 s; RSS máx 797 MB; CPU prom 29 %, máx 128 % | PASS |
| Datos tras unas 400 ejecuciones | 59 MB (n8n guarda cada ejecución por defecto) | PASS |
| Apagado | 0,6 s | PASS |

## Controles negativos

| Control | Esperado | Obtenido | Estado |
|---|---|---|---|
| Webhook inexistente | 404 | 404 | PASS |
| API pública con llave falsa | 401 | 401 | PASS |
| Puertos solo en 127.0.0.1 | sí | 5678 y 5679 en 127.0.0.1 | PASS |
| Flujo con Execute Command | no ejecuta | se guarda (200) pero no se activa: 400 «Unrecognized node type» | PASS, con matiz: el flujo se puede guardar |
| Leer $env.PATH desde un flujo | bloqueado | 1.er intento NO MEDIDO (webhook llamado antes de quedar registrado, 404). Repetido tras rearranque con 4 s de espera: 500, ejecución con «access to env vars denied», nada filtrado | PASS |

## Lo que corrige el texto original

- n8n-MCP sí gestiona credenciales (herramienta n8n_manage_credentials). También puede borrar flujos (n8n_delete_workflow) y auditar la instancia (n8n_audit_instance).
- n8n dejó de informar su versión a clientes de la API desde 1.119.0 (lo dice el propio health check de n8n-MCP).

## NO MEDIDO

- Webhooks llamados desde internet (brain-env no tiene túnel propio).
- Credenciales OAuth reales, nodos de IA y costo en tokens del modelo que arma los flujos.
- Si un nodo de código JavaScript puede leer archivos del usuario de brain-env.
- Consumo con historial de ejecuciones de semanas.
- Comportamiento con la memoria del host bajo presión.

## Lectura para decidir (estimación, no medida)

En producción no hace falta n8n-MCP corriendo: solo n8n, unos 0,8 GB bajo carga. Una VM chica aparte de 2 GB de RAM, 2 vCPU y 5 GB de disco alcanza para empezar. En la VM de Corpus no, mientras el OCR use 6 GB.

## Archivos

- start_n8n.sh: arranque aislado tal como se ejecutó.
- resultados.json: todas las mediciones crudas.
- Scripts de medición ejecutados, en brain-env /workspace/n8n-lab (no subidos; sha256 en resultados.json): medidor.py, phase1.py, phase2.py, control_env.py.
- La llave de API y la contraseña del laboratorio quedaron en un archivo 600 en brain-env; no están en este repo.

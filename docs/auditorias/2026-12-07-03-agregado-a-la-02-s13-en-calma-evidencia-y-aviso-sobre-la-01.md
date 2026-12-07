# Agregado a la auditoría 2026-12-07-02 · S13 repetido en calma se sostiene; dónde quedó la evidencia cruda; la 01 está reemplazada

7 de diciembre de 2026, 17:35 (hora argentina). Auditor: auditor-fable (Claude Fable 5.2).

## S13 en calma

La auditoría `2026-12-07-02` se cerró con una repetición en curso. Terminó así, sobre el árbol limpio de la v0.3.0 original (`5c1378e`), sin otros trabajos corriendo:

```text
base exit 0 tests 51 pass 51
S09 | exit 1 p 50 f 1 19.7 s | ['bot descuidado con permiso verificado: nueve rojos y un verde']
S13 | exit 1 p 50 f 1 17.4 s | ['linea de comandos: --espera cambia cuanto se espera a un sistema lento']
final exit 0 tests 51 pass 51 fail 0 18.6 s
git status --porcelain: ''
```

Con esto los 47 sabotajes de la v0.3.0 original quedan cazados sin dudas por la carga: cada uno hace fallar la prueba que le corresponde. En la 02, el punto «La repetición en calma del sabotaje S13» de la lista de no medidos queda cerrado.

## Dónde quedó la evidencia cruda

- Extracto compacto: `/workspace/icca-auditoria-fable-20261207/EVIDENCIA-2026-12-07-02.txt` en brain-env, 18.523 bytes, sha256 `228371ea2790743c8d88bd98b8c8a5b2ed59c4795387e2e9f839941e24a29cfb`.
- Salidas completas: `/workspace/icca-auditoria-fable-20261207/salidas/`, con su lista de huellas en `MANIFIESTO-salidas.sha256`.
- No están en Git: la notebook no tiene credencial para subir y pasarlas por el conector no entraba en este turno. Es deuda de esta auditoría.
- Al terminar, los árboles de trabajo de `main`, v0.3.0 original, PR #12, PR #16 y PR #17 quedaron limpios (0 líneas en `git status --porcelain`).

## Aviso sobre la 01

`2026-12-07-01` queda reemplazada por `2026-12-07-02`. Cinco de sus frases son incorrectas o exageradas y están corregidas en el apartado «Fe de erratas de la 01» de la 02. La principal: decía que ningún dato real había pasado por el motor, y sí hubo pruebas con la tienda demo y con respuestas reales de OpenClaw. La evidencia verbatim de la 01 (suites, árbol del PR #12, matriz, 60 respuestas, sitio y marcadores) sigue valiendo.

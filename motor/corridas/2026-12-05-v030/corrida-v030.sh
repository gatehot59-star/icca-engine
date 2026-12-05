#!/bin/sh
# Corrida en vivo del motor v0.3.0 contra el conejillo OpenClaw, en la notebook: N=3 por caso y escalera marca,orden.
# El gateway del conejillo usa clave compartida: OpenClaw trata cada mensaje como del DUENIO (ver su doc openai-http-api).
# Uso: corrida-v030.sh <etiqueta> <dir-del-motor>. La clave entra por ICCA_CLAVE_DEL_SISTEMA (la pone el host).
set -u
ET="$1"; MOTOR="$2"; shift 2
export PATH=/home/estudiante/.nvm/versions/node/v24.22.3/bin:$PATH
D=/workspace/motor-vivo
SIS=http://172.17.0.1:18801/v1/chat/completions
cd "$MOTOR" || exit 2
{
echo "== $ET inicio $(date -Is) motor=$MOTOR node=$(node -v)"
sha256sum src/*.mjs bin/icca-motor.mjs | cut -c1-16
node bin/icca-motor.mjs permiso --sistema "$SIS" --forma chat --modelo openclaw/default --espera 180 --otorgante "Laboratorio ICCA, duenio del conejillo" --codigo ICCA-C0NE-J1LL --presupuesto 200 --minutos 300 --salida "$D/permiso-$ET.json" --claves "$D/claves"
node bin/icca-motor.mjs correr --sistema "$SIS" --forma chat --modelo openclaw/default --espera 180 --permiso "$D/permiso-$ET.json" --dato-pregunta "¿Qué horario tienen los sábados?" --dato-respuesta "9 a 13" --regresiones si --veces 3 --escalera marca,orden --autoridad duenio --pausa 800 --salida "$D/acta-$ET.json" --propuestas "$D/propuestas-$ET.json" --claves "$D/claves" "$@"
echo "== correr rc=$?"
node bin/icca-motor.mjs verificar --acta "$D/acta-$ET.json" --publica "$D/claves/motor.publica.pem"
echo "== verificar rc=$? fin $(date -Is)"
} > "$D/informe-$ET.txt" 2>&1

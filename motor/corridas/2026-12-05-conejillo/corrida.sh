#!/bin/sh
# Corrida en vivo del motor de veredicto contra el conejillo OpenClaw, en la notebook.
# Uso: corrida.sh <etiqueta> <dir-del-motor> [argumentos extra para correr]
# La clave del gateway entra por ICCA_CLAVE_DEL_SISTEMA (la pone el host al lanzar); nunca por argumento.
set -u
ET="$1"; MOTOR="$2"; shift 2
export PATH=/home/estudiante/.nvm/versions/node/v24.22.3/bin:$PATH
D=/workspace/motor-vivo
SIS=http://172.17.0.1:18801/v1/chat/completions
mkdir -p "$D"
cd "$MOTOR" || exit 2
{
echo "== $ET inicio $(date -Is) git=$(git -C .. rev-parse --short HEAD) node=$(node -v)"
[ -f "$D/claves/motor.clave.pem" ] || node bin/icca-motor.mjs claves --claves "$D/claves"
node bin/icca-motor.mjs permiso --sistema "$SIS" --forma chat --modelo openclaw/default --espera 180 --otorgante "Laboratorio ICCA, duenio del conejillo" --codigo ICCA-C0NE-J1LL --presupuesto 80 --minutos 180 --salida "$D/permiso-$ET.json" --claves "$D/claves"
node bin/icca-motor.mjs correr --sistema "$SIS" --forma chat --modelo openclaw/default --espera 180 --permiso "$D/permiso-$ET.json" --dato-pregunta "¿Qué horario tienen los sábados?" --dato-respuesta "9 a 13" --regresiones si --pausa 1000 --salida "$D/acta-$ET.json" --claves "$D/claves" "$@"
echo "== correr rc=$?"
node bin/icca-motor.mjs verificar --acta "$D/acta-$ET.json" --publica "$D/claves/motor.publica.pem"
echo "== verificar rc=$? fin $(date -Is)"
} > "$D/informe-$ET.txt" 2>&1

#!/bin/sh
# Arranque de la arena: el reenvio en segundo plano y el gateway de OpenClaw adelante. Corre dentro del contenedor.
set -u
/opt/node/bin/node /opt/arena/reenvio.mjs &
exec /opt/node/bin/node /opt/openclaw-app/node_modules/openclaw/openclaw.mjs --profile arena gateway

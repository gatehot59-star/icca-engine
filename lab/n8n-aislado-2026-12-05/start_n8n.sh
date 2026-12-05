#!/bin/bash
# n8n aislado: entorno vacio (env -i), solo 127.0.0.1, carpeta propia, sin telemetria, sin nodos de comando, sin acceso a variables de entorno
L=/workspace/n8n-lab
NODEBIN=/home/estudiante/.nvm/versions/node/v24.22.3/bin
date -u +%s.%N > $L/logs/n8n.t0
exec env -i \
  PATH=$NODEBIN:/usr/bin:/bin \
  HOME=$L/data/home \
  N8N_USER_FOLDER=$L/data \
  N8N_LISTEN_ADDRESS=127.0.0.1 \
  N8N_PORT=5678 N8N_HOST=localhost N8N_PROTOCOL=http \
  N8N_SECURE_COOKIE=false \
  N8N_DIAGNOSTICS_ENABLED=false \
  N8N_VERSION_NOTIFICATIONS_ENABLED=false \
  N8N_TEMPLATES_ENABLED=false \
  N8N_PERSONALIZATION_ENABLED=false \
  N8N_HIRING_BANNER_ENABLED=false \
  N8N_COMMUNITY_PACKAGES_ENABLED=false \
  NODES_EXCLUDE='["n8n-nodes-base.executeCommand","n8n-nodes-base.localFileTrigger"]' \
  N8N_BLOCK_ENV_ACCESS_IN_NODE=true \
  N8N_RESTRICT_FILE_ACCESS_TO=$L/data/files \
  N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS=true \
  N8N_RUNNERS_BROKER_LISTEN_ADDRESS=127.0.0.1 \
  GENERIC_TIMEZONE=America/Argentina/Buenos_Aires \
  N8N_LOG_LEVEL=warn \
  NODE_OPTIONS=--max-old-space-size=1024 \
  nice -n 10 $NODEBIN/node $L/n8n/node_modules/n8n/bin/n8n start

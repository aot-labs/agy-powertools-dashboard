#!/bin/sh
set -eu

MOD_ID="agy-powertools-mods-web-panel"
PLUGIN_DIR="${HOME}/.gemini/config/plugins/${MOD_ID}"
DATA_DIR="${HOME}/.gemini/antigravity/plugin_data/${MOD_ID}"
KEEP_DATA=0

for arg in "$@"; do
  if [ "${arg}" = "--keep-data" ]; then
    KEEP_DATA=1
  fi
done

if [ -d "${PLUGIN_DIR}" ]; then
  rm -rf "${PLUGIN_DIR}"
  echo "Removed ${PLUGIN_DIR}"
else
  echo "Plugin directory not found: ${PLUGIN_DIR}"
fi

if [ "${KEEP_DATA}" -eq 0 ] && [ -d "${DATA_DIR}" ]; then
  rm -rf "${DATA_DIR}"
  echo "Removed ${DATA_DIR}"
elif [ "${KEEP_DATA}" -eq 1 ]; then
  echo "Preserved data directory: ${DATA_DIR}"
fi

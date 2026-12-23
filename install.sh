#!/bin/sh
set -eu

MOD_ID="agy-powertools-dashboard"
SRC_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)"
DEST_DIR="${HOME}/.gemini/config/plugins/${MOD_ID}"

mkdir -p "${HOME}/.gemini/config/plugins"
if [ -d "${DEST_DIR}" ]; then
  REAL_DEST="$(CDPATH= cd -- "${DEST_DIR}" && pwd -P)"
  if [ "${SRC_DIR}" = "${REAL_DEST}" ]; then
    echo "${MOD_ID} is already installed at ${DEST_DIR}"
    exit 0
  fi
fi

mkdir -p "${DEST_DIR}"
for item in plugin.json mcp_config.json README.md LICENSE assets server ui; do
  if [ -e "${SRC_DIR}/${item}" ]; then
    rm -rf "${DEST_DIR}/${item}"
    cp -R "${SRC_DIR}/${item}" "${DEST_DIR}/${item}"
  fi
done

echo "Installed ${MOD_ID} to ${DEST_DIR}"
echo "Open 'Powertools Dashboard' from the sidebar or side pane '+' menu (refresh/restart Antigravity if not shown yet)."

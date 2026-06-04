#!/bin/bash
# Picks a whitelist of safe keys from the host's Claude settings.json
# (bind-mounted at /tmp/host-claude-settings.json) and writes them to
# the container's /home/node/.claude/settings.json.
#
# Keys excluded on purpose:
#   - hooks                   (host-specific, gated on $SUPERSET_HOME_DIR)
#   - enabledPlugins          (no plugins/ in container)
#   - extraKnownMarketplaces  (host SSH keys / network not reachable)
set -euo pipefail

SRC=/tmp/host-claude-settings.json
DST=/home/node/.claude/settings.json

if [ ! -f "$SRC" ]; then
  echo "Host settings.json not mounted at $SRC — skipping" >&2
  exit 0
fi

jq '{
  theme,
  effortLevel,
  skipDangerousModePermissionPrompt,
  skipAutoPermissionPrompt,
  remoteControlAtStartup,
  agentPushNotifEnabled,
  voiceEnabled,
  statusLine
} | with_entries(select(.value != null))' "$SRC" > "$DST"

echo "Wrote $DST"

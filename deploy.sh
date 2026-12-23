#!/usr/bin/env bash
set -Eeuo pipefail
echo "BLOCKED: native SQLite transition requires approved migration and new VPS backup/monitoring/restart runbook."
echo "Read RELEASE-V2.md. Do not overwrite the hardened VPS-local deploy script."
exit 1

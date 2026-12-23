#!/bin/sh
# Installs openclaw-run-receipts as two OpenClaw cron jobs.
# Run it where the `openclaw` CLI works (inside the OpenClaw container if you use Docker).
#   RECEIPTS_TO=you@example.com RECEIPTS_TZ=Asia/Kolkata sh install.sh
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
: "${RECEIPTS_TO:?Set RECEIPTS_TO to the address that should get the emails}"
TZ_NAME="${RECEIPTS_TZ:-UTC}"
command -v himalaya >/dev/null || { echo "himalaya is not installed. Install and configure it first (OpenClaw has a himalaya skill)."; exit 1; }
command -v jq >/dev/null || echo "Note: jq is missing; the health check needs it."

set -- --command-env "RECEIPTS_TO=$RECEIPTS_TO" --command-env "RECEIPTS_TZ=$TZ_NAME" \
       --command-env "RECEIPTS_TRIAGE=${RECEIPTS_TRIAGE:-1}"
[ -n "$RECEIPTS_TRIAGE_MODEL" ] && set -- "$@" --command-env "RECEIPTS_TRIAGE_MODEL=$RECEIPTS_TRIAGE_MODEL"
[ -n "$RECEIPTS_BACKUP_GLOB" ] && set -- "$@" --command-env "RECEIPTS_BACKUP_GLOB=$RECEIPTS_BACKUP_GLOB"

openclaw cron add --name openclaw-run-receipts \
  --cron "*/10 * * * *" --tz "$TZ_NAME" --no-deliver --timeout-seconds 300 \
  --command-argv "[\"node\",\"$DIR/receipts/run-emails.js\"]" "$@"

openclaw cron add --name openclaw-health-check \
  --cron "0 8,20 * * *" --tz "$TZ_NAME" --no-deliver --timeout-seconds 300 \
  --command-argv "[\"sh\",\"$DIR/receipts/health-check.sh\"]" "$@"

echo "Installed. First run only records the current time; receipts start with the next finished run."
echo "Send yourself a test alert: RECEIPTS_TO=$RECEIPTS_TO HC_TEST=1 sh $DIR/receipts/health-check.sh"

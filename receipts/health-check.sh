#!/bin/sh
# Twice-daily OpenClaw health check. Emails you only when something is wrong.
# Checks: gateway answers, every enabled job's last run, backup age, disk use.
#   RECEIPTS_TO          who gets the alert
#   RECEIPTS_BACKUP_GLOB newest file matching this must be < 26 hours old (optional)
#   RECEIPTS_DISK_PATH   disk to watch (default /)
#   HC_TEST=1            send a test alert
#   DRY_RUN=1            print instead of sending
PATH=/usr/local/bin:/usr/bin:/bin:$PATH
DIR=$(cd "$(dirname "$0")" && pwd)
OC="${OPENCLAW_BIN:-openclaw}"
P=""
add() { P="$P
- $1"; }
NOW=$(date +%s)

[ "${HC_TEST:-0}" = 1 ] && add "Test alert only. Nothing is wrong."
"$OC" health >/dev/null 2>&1 || add "OpenClaw gateway did not answer its health check"

J=$("$OC" cron list --json 2>/dev/null)
if [ -z "$J" ]; then
  add "Could not read OpenClaw's scheduled jobs"
else
  T=$(mktemp)
  echo "$J" | jq -r '.jobs[] | select(.enabled == true and .name != "openclaw-health-check")
    | select((.state.lastRunStatus // "ok") as $s | ($s != "ok" and $s != "skipped"))
    | "Job \(.name): last run \(.state.lastRunStatus) \((.state.lastError // "") | .[0:150])"' > "$T" 2>/dev/null
  while IFS= read -r l; do [ -n "$l" ] && add "$l"; done < "$T"
  rm -f "$T"
fi

if [ -n "$RECEIPTS_BACKUP_GLOB" ]; then
  # shellcheck disable=SC2086
  L=$(ls -t $RECEIPTS_BACKUP_GLOB 2>/dev/null | head -1)
  if [ -z "$L" ]; then add "No backup file found"; else
    AGE=$(( (NOW - $(stat -c %Y "$L")) / 3600 ))
    [ "$AGE" -gt 26 ] && add "Newest backup is $AGE hours old (it should be under 26)"
  fi
fi

U=$(df -P "${RECEIPTS_DISK_PATH:-/}" | awk 'NR==2 {gsub("%","",$5); print $5}')
[ "${U:-0}" -ge 85 ] && add "Server disk is ${U}% full"

if [ -n "$P" ]; then
  BODY="The OpenClaw health check found:$P

Checked $(date '+%d %b %Y, %H:%M %Z')."
  if [ "${DRY_RUN:-0}" = 1 ]; then
    printf '\n----- email to %s -----\nSubject: ALERT: OpenClaw needs a look\n\n%s\n' "${RECEIPTS_TO:-(you)}" "$BODY"
  else
    sh "$DIR/mail.sh" "$RECEIPTS_TO" "ALERT: OpenClaw needs a look" "$BODY" && echo "ALERT_EMAILED" || echo "ALERT_EMAIL_FAILED"
  fi
else
  echo "HEALTH_OK"
fi
exit 0

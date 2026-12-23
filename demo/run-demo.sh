#!/bin/sh
# Runs openclaw-run-receipts against a fake OpenClaw with made-up data.
# Prints the emails it would send. No server, model, or mailbox needed.
cd "$(dirname "$0")/.." || exit 1
export OPENCLAW_BIN="$PWD/demo/bin/openclaw"
export RECEIPTS_STATE="$(mktemp)"
export RECEIPTS_TO="you@example.com" RECEIPTS_TZ="Asia/Kolkata" RECEIPTS_TRIAGE=1 DRY_RUN=1
# Pretend the last check was 2 hours ago.
node -e "console.log(Date.now() - 2*3600*1000)" > "$RECEIPTS_STATE"
echo "== openclaw-run-receipts (demo, made-up data) =="
node receipts/run-emails.js
echo
echo "== health check (demo) =="
sh receipts/health-check.sh
rm -f "$RECEIPTS_STATE"

---
name: run-receipts
description: Set up, check or explain "run receipts" - one plain email for every finished OpenClaw cron run, an agent-written explanation when a run fails, and a twice-daily health check. Use when the owner asks why they didn't hear from an automation, wants every automation to email its result, or asks whether their jobs are healthy.
metadata: {"openclaw": {"requires": {"bins": ["himalaya", "node", "jq"]}}}
---

# Run receipts

Every scheduled OpenClaw job should end with a receipt in the owner's inbox, so a
silent failure never goes unnoticed.

## What is installed

- `openclaw-run-receipts` cron job, every 10 minutes: `receipts/run-emails.js`
  emails one receipt per finished run. Runs whose summary says the agent could not
  finish are labelled FAILED even when the run status is `ok`.
- `openclaw-health-check` cron job, 08:00 and 20:00: `receipts/health-check.sh`
  emails an alert only when the gateway, a job, the backup or the disk needs a look.

## Install

1. Make sure `himalaya` can send mail (`himalaya account list`).
2. `RECEIPTS_TO=<owner address> RECEIPTS_TZ=<IANA zone> sh install.sh`
3. Test: `RECEIPTS_TO=<owner address> HC_TEST=1 sh receipts/health-check.sh`

## When the owner asks "did my automation run?"

1. `openclaw cron runs --all --limit 20 --json` and find the job.
2. Read the newest finished entry: `status`, `error`, and the first and last lines of `summary`.
3. Answer in one or two sentences: did it run, did it really finish, and what to check if not.

## Rules

- Only email the owner's own address unless they name someone else.
- Never put API keys, passwords or tokens in a receipt.
- When triaging a failure, do not run tools or change anything; only explain.

# openclaw-run-receipts

**One plain email for every finished OpenClaw automation run. When a run fails, your OpenClaw agent explains why, in the same email.**

I run about a dozen scheduled OpenClaw jobs on one small server: blog drafts, a weekly traffic report for a client, a leads check, nightly backups. In one week three of them stopped working and I heard nothing:

- the traffic report's browser agent got stuck in a login loop, finished with status `ok`, and sent nobody anything;
- a plugin update renamed an admin page, so the leads check hit a 404 every run;
- the weekly blog batch "finished" with an empty summary and zero drafts, two weeks in a row.

The dashboard looked green. The only way to know was to log in and read run logs. So now every run sends a receipt.

## What you get

1. **A receipt per run.** Every 10 minutes an OpenClaw cron job reads the run history and emails one short message per finished run: job name, result, start, finish, duration, error, and the run's own summary.
2. **Honest labels.** A run marked `ok` whose summary says *"I was unable to..."* or *"no email was sent"* is labelled **FAILED**. That one rule caught the silent failures above.
3. **Agent triage.** For a failed run, an OpenClaw agent reads the error and summary and writes 2-4 plain sentences: what most likely went wrong and what to check first. It is told not to run tools or change anything.
4. **A health check** at 08:00 and 20:00 that only emails when something needs a look: gateway down, a job's last run failed, backup older than 26 hours, disk over 85%.

Example receipt (made-up data, from `npm run demo`):

```
Subject: OpenClaw: weekly-traffic-report - FAILED

Automation: weekly-traffic-report
Result: FAILED (the run says it could not finish)
Started: 23 Dec 2026, 16:03 GMT+5:30
Finished: 23 Dec 2026, 16:09 GMT+5:30
Took: 371 seconds

What went wrong (written by your OpenClaw agent):
The agent reached the login page but every sign-in attempt sent it back to the
same page, so it never saw the traffic numbers. Most likely the site changed its
login form or a security plugin is rejecting the automated browser. Check the
security plugin login log for this server first.

Summary from the run:
I was unable to log in to the site dashboard: the login page kept reloading.
No email was sent.
```

## How it works

```
OpenClaw cron (every 10 min)
  └─ receipts/run-emails.js
       ├─ openclaw cron list --json         job names
       ├─ openclaw cron runs --all --json   finished runs since last check (state file)
       ├─ classify.js                       OK / FAILED / TIMEOUT, reads the summary
       ├─ triage.js (failed runs only)      openclaw agent --message "...explain..."
       └─ mail.sh                           himalaya message send
OpenClaw cron (08:00, 20:00)
  └─ receipts/health-check.sh              openclaw health + job states + backup age + disk
```

OpenClaw does the scheduling, keeps the run history, runs the agent jobs being reported on, and writes the failure explanations. The scripts only glue those parts together and send mail.

## Try it without a server

```
git clone <this repo> && cd openclaw-run-receipts
npm test        # 9 tests, no dependencies
npm run demo    # fake OpenClaw CLI + made-up runs, prints the emails
```

The demo uses `demo/bin/openclaw`, a fake CLI that returns made-up jobs, runs and agent replies. Nothing is sent.

## Install on your OpenClaw

Requirements: OpenClaw 2026.12 or newer, Node 18+, `jq`, and [himalaya](https://github.com/pimalaya/himalaya) able to send mail (OpenClaw's bundled himalaya skill sets it up).

Run where the `openclaw` CLI works (inside the container if you use Docker):

```
RECEIPTS_TO=you@example.com RECEIPTS_TZ=Asia/Kolkata sh install.sh
RECEIPTS_TO=you@example.com HC_TEST=1 sh receipts/health-check.sh   # test alert
```

The first run only records the current time, so you don't get your whole history by email.

| Setting | Default | Meaning |
|---|---|---|
| `RECEIPTS_TO` | (required) | who gets the emails |
| `RECEIPTS_TZ` | `UTC` | time zone for times in emails |
| `RECEIPTS_TRIAGE` | `1` from install.sh | `1` = agent explains failed runs |
| `RECEIPTS_TRIAGE_AGENT` | `main` | which agent explains them |
| `RECEIPTS_TRIAGE_MODEL` | (agent default) | model override for triage, e.g. a cheap non-reasoning model |
| `RECEIPTS_SKIP` | `^(heartbeat.*\|openclaw-run-receipts)$` | job names that never get receipts |
| `RECEIPTS_BACKUP_GLOB` | (off) | backup files to check for age |
| `RECEIPTS_DISK_PATH` | `/` | disk to watch |
| `DRY_RUN` | `0` | `1` = print instead of send |

Tip: if your default model is a reasoning-only model, triage can come back empty. Set `RECEIPTS_TRIAGE_MODEL` to a non-reasoning model (I use `ollama-cloud/deepseek-v4.1-flash:1214`). If triage fails for any reason, the receipt still goes out without it.

There is also an OpenClaw skill in `skill/SKILL.md` so your agent can answer "did my automation run?" the same way.

## Disclosures

- Tested on OpenClaw 2026.12.13 (Docker on a small VPS): the agent triage step returned a real explanation for a made-up failed run in under 30 seconds.
- Built during the OpenClaw Challenge Round 2 (Dec 2026). An earlier private version ran on my own server from Dec 19; this repo is a clean rewrite with settings, tests, the agent triage step and a demo.
- Failure explanations use whatever model your OpenClaw agent is set to. On my server that is Ollama Cloud (Nemotron 3 Super, DeepSeek V4.1 Flash as fallback), which bills per token; a triage call is a few hundred tokens.
- Uses himalaya for sending mail. No other third-party code.
- Code written with help from Claude (Anthropic).
- No real data, credentials or addresses are in this repo.

## License

MIT

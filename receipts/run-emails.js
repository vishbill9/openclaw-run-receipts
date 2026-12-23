#!/usr/bin/env node
// openclaw-run-receipts: one plain email for every finished OpenClaw automation run.
//
// Runs as an OpenClaw cron job itself (every 10 minutes). Each time it:
//   1. reads the job list and the run history from the OpenClaw CLI,
//   2. picks the runs that finished since the last check,
//   3. labels each one OK / FAILED (see classify.js),
//   4. for a FAILED run, optionally asks an OpenClaw agent to explain why (triage.js),
//   5. emails one short "receipt" per run through himalaya (mail.sh).
//
// Settings come from environment variables (see README):
//   RECEIPTS_TO          address that gets the receipts (required unless DRY_RUN=1)
//   RECEIPTS_STATE       state file (default: ~/.openclaw-run-receipts.state)
//   RECEIPTS_SKIP        regex of job names to skip (default: heartbeat|openclaw-run-receipts)
//   RECEIPTS_TZ          time zone for times in the email (default: UTC)
//   RECEIPTS_TRIAGE      1 = ask an agent to explain failures (default: 0)
//   RECEIPTS_TRIAGE_AGENT  agent id for triage (default: main)
//   RECEIPTS_TRIAGE_MODEL  model override for triage (optional)
//   OPENCLAW_BIN         openclaw binary (default: openclaw)
//   DRY_RUN              1 = print the emails instead of sending them

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { classify, isFailure } = require('./classify');
const { triage } = require('./triage');

const env = process.env;
const BIN = env.OPENCLAW_BIN || 'openclaw';
const STATE = env.RECEIPTS_STATE || path.join(os.homedir(), '.openclaw-run-receipts.state');
const SKIP = new RegExp(env.RECEIPTS_SKIP || '^(heartbeat.*|openclaw-run-receipts)$');
const TZ = env.RECEIPTS_TZ || 'UTC';
const DRY = env.DRY_RUN === '1';
const TO = env.RECEIPTS_TO || '';

function oc(args) {
  return JSON.parse(execFileSync(BIN, args, { encoding: 'utf8', maxBuffer: 5e7, timeout: 90000 }));
}

function fmtTime(ms) {
  if (!ms) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short',
  }).format(new Date(ms));
}

function buildEmail(name, label, e, explanation) {
  const subject = `OpenClaw: ${name} - ${label.split(' ')[0]}`.replace(/[^\x20-\x7e]/g, '-');
  const lines = [
    `Automation: ${name}`,
    `Result: ${label}`,
    `Started: ${fmtTime(e.runAtMs || e.ts)}`,
    `Finished: ${fmtTime(e.ts)}`,
    e.durationMs ? `Took: ${Math.round(e.durationMs / 1000)} seconds` : '',
    e.error ? `Error: ${String(e.error).slice(0, 1500)}` : '',
    '',
    explanation ? 'What went wrong (written by your OpenClaw agent):' : '',
    explanation ? explanation.slice(0, 2000) : '',
    explanation ? '' : '',
    'Summary from the run:',
    String(e.summary || '(no summary)').slice(0, 3000),
    '',
    'Sent by openclaw-run-receipts on your OpenClaw server.',
  ];
  // drop empty lines that would double up
  const body = lines.filter((x, i, a) => x !== '' || (i > 0 && a[i - 1] !== '')).join('\n');
  return { subject, body };
}

function send(subject, body) {
  if (DRY) {
    process.stdout.write(`\n----- email to ${TO || '(you)'} -----\nSubject: ${subject}\n\n${body}\n`);
    return;
  }
  if (!TO) throw new Error('RECEIPTS_TO is not set');
  execFileSync('sh', [path.join(__dirname, 'mail.sh'), TO, subject, body], { timeout: 60000 });
}

function main() {
  const jobs = oc(['cron', 'list', '--json']).jobs || [];
  const names = {};
  for (const j of jobs) names[j.id] = j.name;
  const skip = new Set(jobs.filter((j) => SKIP.test(j.name)).map((j) => j.id));

  const runs = oc(['cron', 'runs', '--all', '--limit', '100', '--json']);
  const finished = (runs.entries || []).filter((e) => e.action === 'finished' || e.status);

  const last = fs.existsSync(STATE) ? Number(fs.readFileSync(STATE, 'utf8')) || 0 : 0;
  if (!last) {
    // First run: start from now, so we don't email the whole history.
    const newest = Math.max(Date.now() - 60000, ...finished.map((e) => e.ts || 0));
    fs.writeFileSync(STATE, String(newest));
    console.log('STATE_INIT');
    return;
  }

  const fresh = finished.filter((e) => (e.ts || 0) > last).sort((a, b) => a.ts - b.ts);
  let sent = 0;
  for (const e of fresh) {
    if (!skip.has(e.jobId)) {
      const name = names[e.jobId] || e.jobId;
      const label = classify(e);
      const explanation = isFailure(label) && env.RECEIPTS_TRIAGE === '1' ? triage(name, e) : '';
      const { subject, body } = buildEmail(name, label, e, explanation);
      try {
        send(subject, body);
      } catch (err) {
        // Save progress up to the run before this one, so it is retried next time.
        fs.writeFileSync(STATE, String(e.ts - 1));
        console.log('SEND_FAILED ' + name + ': ' + err.message);
        process.exit(1);
      }
      sent++;
    }
    fs.writeFileSync(STATE, String(e.ts));
  }
  console.log('EMAILED ' + sent);
}

if (require.main === module) main();
module.exports = { buildEmail };

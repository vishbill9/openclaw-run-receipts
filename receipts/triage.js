// Optional: when a run fails, ask an OpenClaw agent to read the run and explain,
// in plain words, what went wrong and what to try next. The explanation goes
// into the receipt email. If the agent call fails or times out, the receipt is
// still sent without it.

const { execFileSync } = require('child_process');

function prompt(name, e) {
  return [
    `A scheduled OpenClaw automation named "${name}" just finished and was marked as failed.`,
    'Read the details below. In at most 4 short sentences, say what most likely went wrong',
    'and the one thing the owner should check first. Plain words, no markdown, no secrets.',
    'Do not run any tools and do not change anything.',
    '',
    `Status: ${e.status || 'unknown'}`,
    e.error ? `Error: ${String(e.error).slice(0, 1500)}` : '',
    'Run summary:',
    String(e.summary || '(none)').slice(0, 3000),
  ].filter(Boolean).join('\n');
}

// `openclaw agent --json` returns { status, result: { payloads: [{ text }], meta: {...} } }.
function pickText(out) {
  let j;
  try { j = JSON.parse(out); } catch (_) { return ''; }
  if (j.status && j.status !== 'ok') return '';
  const r = j.result || {};
  const fromPayloads = (r.payloads || []).map((p) => p && p.text).filter(Boolean).join('\n');
  const text = fromPayloads || (r.meta && r.meta.finalAssistantVisibleText) || '';
  return String(text).trim();
}

function triage(name, e) {
  const bin = process.env.OPENCLAW_BIN || 'openclaw';
  const agent = process.env.RECEIPTS_TRIAGE_AGENT || 'main';
  const args = ['agent', '--agent', agent,
    '--session-key', `agent:${agent}:run-receipts-triage`,
    '--timeout', '120', '--json', '--message', prompt(name, e)];
  // Optional model override, e.g. a cheap non-reasoning model just for triage.
  if (process.env.RECEIPTS_TRIAGE_MODEL) args.push('--model', process.env.RECEIPTS_TRIAGE_MODEL);
  try {
    const out = execFileSync(bin, args, { encoding: 'utf8', maxBuffer: 1e7, timeout: 150000 });
    return pickText(out).slice(0, 2000);
  } catch (err) {
    return '';
  }
}

module.exports = { triage, prompt, pickText };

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

function pickText(out) {
  try {
    const j = JSON.parse(out);
    return String(j.reply || j.text || j.result || j.output || j.message || '').trim() || out.trim();
  } catch (_) {
    return out.trim();
  }
}

function triage(name, e) {
  const bin = process.env.OPENCLAW_BIN || 'openclaw';
  const agent = process.env.RECEIPTS_TRIAGE_AGENT || 'main';
  try {
    const out = execFileSync(bin, [
      'agent', '--agent', agent,
      '--session-key', `agent:${agent}:run-receipts-triage`,
      '--thinking', 'low', '--timeout', '120', '--json',
      '--message', prompt(name, e),
    ], { encoding: 'utf8', maxBuffer: 1e7, timeout: 150000 });
    return pickText(out).slice(0, 2000);
  } catch (err) {
    return '';
  }
}

module.exports = { triage, prompt, pickText };

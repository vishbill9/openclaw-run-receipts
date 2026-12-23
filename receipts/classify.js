// Decides the result label for one finished OpenClaw run.
//
// Why this exists: an agent run can finish with status "ok" even though the
// agent's own summary says it could not do the job ("I was unable to log in",
// "no email was sent"). Those runs look green in the dashboard but did nothing.
// We read the start and end of the summary and label them FAILED too.

const FAIL = /\b(unable to|wasn.t able|was not able|could not|couldn.t|cannot|can.t proceed|failed|failure|blocked|blocker|not sent|no email was (sent|drafted)|did not (send|complete|finish)|error:)/i;
const TEST_MODE = /test[- ]mode/i;

function classify(entry) {
  if (!entry) return 'UNKNOWN';
  if (entry.status === 'error') return 'FAILED';
  if (entry.status && entry.status !== 'ok') return String(entry.status).toUpperCase();
  const summary = String(entry.summary || '');
  // Only look at the opening and closing lines: that is where agents state the outcome.
  const head = summary.slice(0, 400) + ' ' + summary.slice(-400);
  if (TEST_MODE.test(head)) return 'OK (test mode, draft only)';
  if (FAIL.test(head)) return 'FAILED (the run says it could not finish)';
  return 'OK';
}

function isFailure(label) {
  return /^(FAILED|ERROR|TIMEOUT)/.test(label);
}

module.exports = { classify, isFailure };

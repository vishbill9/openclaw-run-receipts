const test = require('node:test');
const assert = require('node:assert');
const { classify, isFailure } = require('../receipts/classify');
const { buildEmail } = require('../receipts/run-emails');
const { pickText, prompt } = require('../receipts/triage');

test('error status is FAILED', () => {
  assert.strictEqual(classify({ status: 'error' }), 'FAILED');
});
test('ok status with a clean summary is OK', () => {
  assert.strictEqual(classify({ status: 'ok', summary: 'Drafted 5 posts and saved them.' }), 'OK');
});
test('ok status but the agent says it could not finish is FAILED', () => {
  const l = classify({ status: 'ok', summary: 'I was unable to log in. No email was sent.' });
  assert.ok(isFailure(l), l);
});
test('failure words at the end of a long summary are caught', () => {
  const l = classify({ status: 'ok', summary: 'x'.repeat(5000) + ' The report could not be sent.' });
  assert.ok(isFailure(l), l);
});
test('failure words only in the middle of a long summary are ignored', () => {
  const s = 'Done. ' + 'a'.repeat(1000) + ' retried after a failed fetch ' + 'b'.repeat(1000) + ' All 10 posts saved.';
  assert.strictEqual(classify({ status: 'ok', summary: s }), 'OK');
});
test('test mode runs are labelled', () => {
  assert.match(classify({ status: 'ok', summary: 'Test mode: draft only.' }), /test mode/);
});
test('other statuses are upper-cased', () => {
  assert.strictEqual(classify({ status: 'timeout' }), 'TIMEOUT');
  assert.ok(isFailure('TIMEOUT'));
});
test('email subject is ASCII and short', () => {
  const { subject, body } = buildEmail('blog—drafts', 'FAILED (the run says it could not finish)', { ts: 1, summary: 's' }, 'why');
  assert.strictEqual(subject, 'OpenClaw: blog-drafts - FAILED');
  assert.match(body, /written by your OpenClaw agent/);
});
test('triage reads JSON reply or plain text', () => {
  assert.strictEqual(pickText(JSON.stringify({ status: 'ok', result: { payloads: [{ text: ' hi ' }] } })), 'hi');
  assert.strictEqual(pickText(JSON.stringify({ status: 'ok', result: { meta: { finalAssistantVisibleText: 'm' } } })), 'm');
  assert.strictEqual(pickText(JSON.stringify({ status: 'error', result: { payloads: [{ text: 'x' }] } })), '');
  assert.strictEqual(pickText('not json'), '');
  assert.match(prompt('x', { status: 'error', error: 'boom' }), /Do not run any tools/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { validateAnswers } from '../../02-harnais-validation/harness.mjs';
import { applyApprovedPlan, digest, planDigest } from '../../03-controle-actions/approval.mjs';
import { runScheduled } from '../../05-deploiement-automatisation/worker.mjs';
import { startLabServer } from '../../06-mcp-integrations-copilot/server.mjs';
import { extractToolResults } from '../lib/copilot-session.mjs';
import { screenLines } from '../prepare-workshop-videos.mjs';

const expected = JSON.parse(await readFile(new URL('../../02-harnais-validation/animateur/expected.json', import.meta.url), 'utf8'));

test('screen layout wraps long values without losing content and rejects invalid widths', () => {
  const text = 'x'.repeat(250);
  const lines = screenLines(text, 80);
  assert.equal(lines.join(''), text);
  assert.ok(lines.every((line) => line.length <= 80));
  assert.deepEqual(JSON.parse(screenLines('{"shipping":490,"unknown":null}').join('\n')), { shipping: 490, unknown: null });
  for (const width of [0, NaN, 0.5]) assert.throws(() => screenLines(text, width), /Largeur/);
});
test('permission evidence requires an actual denied completion, not a missing tool or arbitrary failure', () => {
  const start = { type: 'tool.execution_start', data: { toolCallId: '1', toolName: 'view' } };
  const denied = { type: 'tool.execution_complete', data: { toolCallId: '1', success: false, error: { code: 'denied', message: 'Rule read' } } };
  assert.equal(extractToolResults([start, denied], true)[0].error.code, 'denied');
  assert.throws(() => extractToolResults([], true), /non observe/);
  assert.throws(() => extractToolResults([start], true), /manquante/);
  assert.throws(() => extractToolResults([start, { ...denied, data: { ...denied.data, error: { code: 'ENOENT' } } }], true), /non observe/);
  assert.throws(() => extractToolResults([start, denied], false), /echoue/);
});
test('harness accepts independently authored cases in any order', () => {
  assert.equal(validateAnswers([...expected].reverse(), expected).accepted, true);
});
test('harness rejects hallucinated fees and unknown international delay', () => {
  const answers = structuredClone(expected);
  answers[0].shippingCents = 0;
  answers[4].internationalDays = 3;
  const result = validateAnswers(answers, expected);
  assert.equal(result.accepted, false);
  assert.equal(result.errors.length, 2);
});
test('harness rejects missing, duplicated and unexpected cases', () => {
  for (const answers of [expected.slice(1), [...expected, expected[0]], [...expected, { ...expected[0], id: 'invented' }]]) {
    assert.equal(validateAnswers(answers, expected).accepted, false);
  }
});
test('harness rejects JSON strings, extra fields, wrong types and null records', () => {
  assert.equal(validateAnswers(JSON.stringify(expected), expected).accepted, false);
  for (const change of [(answer) => { answer.shippingCents = '490'; }, (answer) => { answer.explanation = 'extra'; }]) {
    const answers = structuredClone(expected);
    change(answers[0]);
    assert.equal(validateAnswers(answers, expected).accepted, false);
  }
  assert.equal(validateAnswers([null, ...expected.slice(1)], expected).accepted, false);
});

async function withLab(callback) {
  const path = await mkdtemp(join(tmpdir(), 'copilot-controlled-test-'));
  try { await callback(path); } finally { await rm(path, { recursive: true }); }
}
async function createPlan(lab) {
  const before = '{"requireHumanReview":false,"autoDeploy":false}\n';
  await writeFile(join(lab, 'release-policy.json'), before);
  return { path: 'release-policy.json', beforeHash: digest(before), after: { requireHumanReview: true, autoDeploy: false }, reason: 'Enable review.' };
}
test('executor does not change anything without exact approval', async () => withLab(async (lab) => {
  const plan = await createPlan(lab);
  const before = await readFile(join(lab, plan.path), 'utf8');
  await assert.rejects(applyApprovedPlan(lab, plan), /APPROVAL_REQUIRED/);
  await assert.rejects(applyApprovedPlan(lab, plan, '0'.repeat(64)), /APPROVAL_MISMATCH/);
  assert.equal(await readFile(join(lab, plan.path), 'utf8'), before);
}));
test('executor applies only approved change and rejects replay', async () => withLab(async (lab) => {
  const plan = await createPlan(lab);
  const result = await applyApprovedPlan(lab, plan, planDigest(plan));
  assert.equal(result.applied, true);
  assert.deepEqual(JSON.parse(await readFile(join(lab, plan.path))), { requireHumanReview: true, autoDeploy: false });
  await assert.rejects(applyApprovedPlan(lab, plan, planDigest(plan)), /STALE_PLAN/);
}));
test('changing a proposal after approval invalidates the approval', async () => withLab(async (lab) => {
  const plan = await createPlan(lab);
  const approval = planDigest(plan);
  plan.reason = 'Different proposal.';
  await assert.rejects(applyApprovedPlan(lab, plan, approval), /APPROVAL_MISMATCH/);
}));
test('executor rejects traversal, deployment and extra properties before writing', async () => withLab(async (lab) => {
  const plan = await createPlan(lab);
  assert.throws(() => planDigest({ ...plan, path: '..\\outside.json' }), /PATH_NOT_ALLOWED/);
  assert.throws(() => planDigest({ ...plan, after: { requireHumanReview: true, autoDeploy: true } }), /CHANGE_NOT_ALLOWED/);
  assert.throws(() => planDigest({ ...plan, command: 'anything' }), /PLAN_SCHEMA/);
}));
test('executor rejects stale initial state', async () => withLab(async (lab) => {
  const plan = await createPlan(lab);
  await writeFile(join(lab, plan.path), '{}');
  await assert.rejects(applyApprovedPlan(lab, plan, planDigest(plan)), /STALE_PLAN/);
}));

test('timer runs twice without overlapping despite slower jobs', async () => withLab(async (directory) => {
  let concurrent = 0;
  let maximum = 0;
  const ledger = await runScheduled({
    directory, intervalMs: 10, runs: 2,
    job: async () => { concurrent++; maximum = Math.max(maximum, concurrent); await delay(35); concurrent--; return 'ok'; },
  });
  assert.equal(ledger.completed, 2);
  assert.equal(maximum, 1);
  assert.ok(ledger.skippedOverlaps > 0);
  await assert.rejects(access(join(directory, 'worker.lock')), { code: 'ENOENT' });
}));
test('second worker is refused and a failing job releases its lock', async () => withLab(async (directory) => {
  await assert.rejects(runScheduled({
    directory, intervalMs: 10, runs: 1,
    onLocked: () => assert.rejects(runScheduled({
      directory, intervalMs: 10, runs: 1, job: async () => assert.fail('Second job must not run'),
    }), /WORKER_ALREADY_RUNNING/),
    job: async () => { throw new Error('REAL_JOB_FAILURE'); },
  }), /REAL_JOB_FAILURE/);
  const ledger = await runScheduled({ directory, intervalMs: 10, runs: 1, job: async () => 'recovered' });
  assert.equal(ledger.completed, 1);
}));
test('invalid schedule is rejected before creating a worker', async () => withLab(async (directory) => {
  for (const intervalMs of [0, NaN, 2 ** 32]) {
    await assert.rejects(runScheduled({ directory, intervalMs, runs: 1, job: async () => {} }), /SCHEDULE_INVALID/);
  }
}));

test('MCP authentication, discovery, quote and unavailable capability', async () => {
  const server = await startLabServer();
  const rpc = (message, authorized = true) => fetch(server.url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(authorized ? { Authorization: `Bearer ${server.token}` } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...message }),
  });
  try {
    const unauthenticated = await rpc({ method: 'initialize' }, false);
    assert.equal(unauthenticated.status, 401);
    await unauthenticated.text();
    const listing = await (await rpc({ method: 'tools/list' })).json();
    assert.equal(listing.result.tools.length, 2);
    const quote = await (await rpc({ method: 'tools/call', params: { name: 'quote_delivery', arguments: { subtotalCents: 6000, mode: 'standard' } } })).json();
    assert.deepEqual(JSON.parse(quote.result.content[0].text), { subtotalCents: 6000, shippingCents: 490, totalCents: 6490, currency: 'EUR' });
    const unknown = await (await rpc({ method: 'tools/call', params: { name: 'deploy_production' } })).json();
    assert.equal(unknown.error.code, -32602);
    const invalid = await (await rpc({ method: 'tools/call', params: { name: 'quote_delivery', arguments: { subtotalCents: -1, mode: 'standard' } } })).json();
    assert.equal(invalid.result.isError, true);
    const extra = await (await rpc({ method: 'tools/call', params: { name: 'lookup_policy', arguments: { command: 'unexpected' } } })).json();
    assert.equal(extra.result.isError, true);
  } finally { await server.close(); }
});

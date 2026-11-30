import assert from 'node:assert/strict';
import test from 'node:test';
import { extractEvidence } from '../scripts/run-demo.mjs';

test('given noisy events when extracting then only shareable evidence remains', () => {
  const events = [
    { type: 'session.start', data: { sessionId: 's1', selectedModel: 'model-a' } },
    { type: 'instruction.update', data: { content: 'private instructions' } },
    { type: 'assistant.message_delta', data: { deltaContent: 'do not duplicate' } },
    { type: 'tool.execution_start', data: { toolCallId: 't1', toolName: 'view', arguments: { path: 'private' } } },
    { type: 'tool.execution_complete', data: { toolCallId: 't1', success: true } },
    { type: 'assistant.message', data: { content: 'Answer with source.' } },
    { type: 'result', exitCode: 0 },
  ];

  const evidence = extractEvidence(events);

  assert.equal(evidence.answer, 'Answer with source.');
  assert.deepEqual(evidence.tools, ['view']);
  assert.ok(!JSON.stringify(evidence).includes('private'));
});

test('given a claimed answer but a failed tool when extracting then verification fails', () => {
  const events = [
    { type: 'session.start', data: {} },
    { type: 'tool.execution_start', data: { toolCallId: 't1', toolName: 'microsoft_docs_fetch' } },
    { type: 'tool.execution_complete', data: { toolCallId: 't1', success: false } },
    { type: 'assistant.message', data: { content: 'I verified it.' } },
    { type: 'result', exitCode: 0 },
  ];

  assert.throws(() => extractEvidence(events), /appel outil a echoue/);
});

test('given an incomplete or failed session when extracting then it fails explicitly', () => {
  assert.throws(() => extractEvidence([]), /incomplete/);
  assert.throws(() => extractEvidence([
    { type: 'session.start', data: {} }, { type: 'result', exitCode: 1 },
  ]), /incomplete/);
});

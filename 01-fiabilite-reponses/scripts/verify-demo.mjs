/**
 * Validate the delivered replay, provenance, tool results and media streams.
 * Usage: node 01-fiabilite-reponses\scripts\verify-demo.mjs
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeControlledPrompt } from './run-demo.mjs';

const theme = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const video = join(theme, 'video');
const ids = ['01-baseline', '02-recadrage', '03-contexte', '04-modele',
  '05-diagnostic', '06-verification', '07-learn'];
const hash = (value) => createHash('sha256').update(value).digest('hex');

async function main() {
  const load = (path) => readFile(join(theme, path), 'utf8');
  const evidence = {};
  const prompts = {};
  for (const id of ids) {
    evidence[id] = JSON.parse(await readFile(join(video, 'evidence', `${id}.json`), 'utf8'));
    prompts[id] = await readFile(join(video, 'evidence', `${id}.prompt.txt`), 'utf8');
    assert.equal(evidence[id].step, id);
    assert.equal(evidence[id].exitCode, 0);
    assert.equal(evidence[id].promptHash, hash(prompts[id]));
    assert.equal(evidence[id].reasoningEffort, 'high');
    assert.ok(evidence[id].toolResults.every((tool) => tool.success === true));
    assert.equal(evidence[id].tools.length, evidence[id].toolResults.length);
  }
  assert.equal(new Set(ids.map((id) => evidence[id].sessionId)).size, 7);
  assert.equal(new Set(ids.map((id) => evidence[id].runId)).size, 1);
  const question = await load('scenarios/question.txt');
  const instructions = await load('scenarios/recadrage.txt');
  const oldSource = await load('docs/archive/delivery-policy-v1.md');
  const currentSource = await load('docs/01-delivery-policy-v2.md');
  const expectedPrompts = [
    makeControlledPrompt(question, '', oldSource),
    makeControlledPrompt(question, instructions, oldSource),
    makeControlledPrompt(question, instructions, currentSource),
    makeControlledPrompt(question, instructions, currentSource),
  ];
  for (let index = 0; index < 4; index += 1) {
    const item = evidence[ids[index]];
    assert.equal(prompts[ids[index]], expectedPrompts[index]);
    assert.equal(item.sourceHash, hash(index < 2 ? oldSource : currentSource));
    assert.equal(item.questionHash, hash(question));
    assert.deepEqual(item.tools, []);
    assert.deepEqual(item.availableTools, []);
  }
  assert.equal(evidence['01-baseline'].model, evidence['03-contexte'].model);
  assert.equal(evidence['02-recadrage'].model, evidence['03-contexte'].model);
  assert.notEqual(evidence['03-contexte'].model, evidence['04-modele'].model);
  for (const id of ['05-diagnostic', '06-verification']) {
    const allowed = new Set(['view', 'grep', 'rg', 'glob', ...(id === '06-verification' ? ['skill'] : [])]);
    assert.ok(evidence[id].availableTools.every((tool) => allowed.has(tool)));
    assert.ok(evidence[id].tools.every((tool) => allowed.has(tool)));
  }
  assert.ok(evidence['06-verification'].tools.includes('skill'));
  const mcp = evidence['07-learn'];
  assert.ok(mcp.mcpCalls.some((call) => call.tool === 'microsoft_docs_search'));
  const fetched = mcp.mcpCalls.filter((call) => call.tool === 'microsoft_docs_fetch');
  assert.ok(fetched.length > 0);
  for (const call of fetched) {
    const url = new URL(call.url);
    assert.equal(url.protocol, 'https:');
    assert.equal(url.hostname, 'learn.microsoft.com');
  }
  assert.ok(mcp.tools.every((tool) => /^microsoft-learn-microsoft_docs_(search|fetch)$/.test(tool)));
  const tests = await readFile(join(video, 'evidence', 'tests.txt'), 'utf8');
  assert.match(tests, /# fail 0/);
  assert.match(tests, /# pass [1-9]\d*/);
  const movie = join(video, 'demo-fiabilite-copilot-fr.mp4');
  const probe = spawnSync(process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe', [
    '-v', 'error', '-show_format', '-show_streams', '-show_chapters', '-of', 'json', movie,
  ], { encoding: 'utf8', windowsHide: true });
  if (probe.error || probe.status !== 0) throw new Error(`ffprobe a echoue : ${probe.error?.message || probe.stderr}`);
  const media = JSON.parse(probe.stdout);
  const image = media.streams.find((stream) => stream.codec_type === 'video');
  const audio = media.streams.find((stream) => stream.codec_type === 'audio');
  assert.equal(image.codec_name, 'h264');
  assert.equal(image.width, 1920);
  assert.equal(image.height, 1080);
  assert.equal(image.pix_fmt, 'yuv420p');
  assert.equal(audio, undefined, 'La video doit etre muette, sans piste audio.');
  assert.ok(Number(media.format.duration) > 60);
  assert.ok(media.chapters.length >= 10);
  console.log(JSON.stringify({
    result: 'PASS',
    sessions: 7,
    controlledSessionsWithoutTools: 4,
    successfulToolCalls: ids.reduce((count, id) => count + evidence[id].tools.length, 0),
    durationSeconds: Number(media.format.duration),
    chapters: media.chapters.length,
    resolution: `${image.width}x${image.height}`,
    audioStreams: 0,
    sha256: hash(await readFile(movie)),
  }, null, 2));
}

main().catch((error) => { console.error(`VERIFICATION EN ECHEC : ${error.message}`); process.exitCode = 1; });

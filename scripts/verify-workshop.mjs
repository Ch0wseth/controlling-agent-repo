import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { root, themes } from './run-workshop.mjs';
import { hash, readJson, extractToolResults } from './lib/copilot-session.mjs';

async function verifyTheme(number) {
  const theme = join(root, themes[number].folder);
  const video = join(theme, 'video');
  const evidenceDir = join(video, 'evidence');
  const manifest = await readJson(join(evidenceDir, 'manifest.json'));
  assert.equal(manifest.status, 'passed');
  assert.equal(manifest.noAudio, true);
  const directory = join(theme, '.runs', manifest.runId);
  for (const session of manifest.sessions) {
    const evidence = await readJson(join(evidenceDir, `${session.id}.json`));
    assert.equal(manifest.records.find((record) => record.id === session.id)?.body, evidence.answer);
    const prompt = await readFile(join(evidenceDir, `${session.id}.prompt.txt`), 'utf8');
    assert.equal(hash(prompt), evidence.publicPromptHash);
    const raw = await readFile(join(directory, `${session.id}.private.jsonl`), 'utf8');
    assert.equal(hash(raw), evidence.rawTraceHash);
    const events = raw.trim().split('\n').map(JSON.parse);
    const start = events.find((event) => event.type === 'session.start');
    assert.equal(start.data.sessionId, evidence.sessionId);
    assert.equal(start.data.selectedModel, evidence.model);
    const rawPrompt = await readFile(join(directory, `${session.id}.prompt.txt`), 'utf8');
    assert.equal(hash(rawPrompt), evidence.promptHash);
    const redact = (text) => text.replaceAll(root, '<depot>');
    const answer = events.filter((event) => event.type === 'assistant.message' && event.data.content?.trim())
      .map((event) => event.data.content).join('\n\n');
    assert.equal(redact(answer), evidence.answer);
    const results = extractToolResults(events, evidence.expectedDenial).map((tool) => ({
      ...tool, ...(tool.error ? { error: { ...tool.error, message: redact(tool.error.message) } } : {}),
    }));
    assert.deepEqual(results, evidence.toolResults);
  }
  for (const filename of await readdir(evidenceDir)) {
    const text = await readFile(join(evidenceDir, filename), 'utf8');
    assert.ok(!/(?:github_pat_|gh[pousr]_[a-zA-Z0-9]{20,}|Bearer [a-zA-Z0-9_-]{32,}|FICTIVE_CANARY_)/.test(text), `Donnee privee dans ${filename}`);
  }
  const path = join(video, `demo-${number}-copilot-fr.mp4`);
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-show_chapters', '-of', 'json', path], { encoding: 'utf8' });
  assert.equal(probe.status, 0, probe.stderr);
  const info = JSON.parse(probe.stdout);
  const streams = info.streams.filter((stream) => stream.codec_type === 'video');
  assert.equal(streams.length, 1);
  assert.equal(info.streams.filter((stream) => stream.codec_type === 'audio').length, 0);
  assert.equal(streams[0].codec_name, 'h264');
  assert.equal(streams[0].width, 1920);
  assert.equal(streams[0].height, 1080);
  const duration = Number(info.format.duration);
  assert.ok(duration > 60);
  const scenes = await readJson(join(video, 'scenes.json'));
  assert.equal(info.chapters.length, scenes.length);
  assert.ok(Math.abs(duration - scenes.reduce((sum, scene) => sum + scene.durationSeconds, 0)) < 1);
  const decode = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-threads', '1', '-i', path, '-map', '0:v:0', '-f', 'null', '-'], { encoding: 'utf8', timeout: 180_000 });
  assert.equal(decode.status, 0, decode.stderr);
  assert.equal(decode.stderr.trim(), '');
  const digest = hash(await readFile(path));
  const report = [
    `# Validation du theme ${number}`, '',
    `- Video : demo-${number}-copilot-fr.mp4`,
    `- Duree : ${duration.toFixed(3)} secondes ; ${info.chapters.length} chapitres.`,
    '- H.264, 1920 x 1080 ; aucune piste audio.',
    '- Decodage integral FFmpeg : reussi.',
    `- Sessions Copilot verifiees contre les JSONL prives : ${manifest.sessions.length}.`,
    '- Prompts, reponses et resultats outils compares aux originaux ; refus verifies par code natif denied.',
    '- Prompts publics : chemins personnels anonymises ; empreintes publiques et privees distinguees.',
    '- Recherche de formats de jetons et de canaris dans les preuves publiques : aucun detecte.',
    `- SHA-256 du MP4 : \`${digest}\``,
    `- SHA-256 du manifeste : \`${hash(await readFile(join(evidenceDir, 'manifest.json')))}\``,
    '', 'La video est une relecture guidee, pas une capture live. Les exemples prepares sont etiquetes.',
    'La compatibilite des fichiers et le parcours VS Code sont documentes ; son interface n a pas ete enregistree.',
    ...(number === '05' ? ['', 'Le workflow heberge est fourni, mais non execute : aucun commit/push.'] : []),
    ...(number === '06' ? ['', 'Le test d authentification est un test HTTP local. Aucun OAuth d entreprise teste.'] : []),
    '',
  ].join('\n');
  await writeFile(join(video, 'validation.md'), report, 'utf8');
  console.log(`${number}: ${duration}s, ${info.chapters.length} chapitres, ${manifest.sessions.length} sessions, zero audio, decodage OK.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { theme: { type: 'string' } } });
    if (values.theme && !themes[values.theme]) throw new Error('Theme inconnu.');
    for (const number of values.theme ? [values.theme] : Object.keys(themes)) await verifyTheme(number);
  } catch (error) { console.error(`VERIFICATION EN ECHEC : ${error.stack || error.message}`); process.exitCode = 1; }
}

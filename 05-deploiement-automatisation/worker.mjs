import { open, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { mkdir, readFile } from 'node:fs/promises';
import { runCopilot, saveJson } from '../scripts/lib/copilot-session.mjs';

export async function runScheduled({ directory, intervalMs, runs, job, onLocked = async () => {} }) {
  if (!Number.isSafeInteger(intervalMs) || intervalMs < 10 || intervalMs > 86_400_000 ||
    !Number.isSafeInteger(runs) || runs < 1 || runs > 10) throw new Error('SCHEDULE_INVALID');
  await mkdir(directory, { recursive: true });
  const lockPath = join(directory, 'worker.lock');
  let lock;
  try { lock = await open(lockPath, 'wx'); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('WORKER_ALREADY_RUNNING');
    throw error;
  }
  const ledger = { started: 0, completed: 0, skippedOverlaps: 0, maxConcurrency: 0, runs: [] };
  let timer;
  try {
    await lock.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
    await onLocked();
    await new Promise((accept, reject) => {
      let running = false;
      const tick = async () => {
        if (running) { ledger.skippedOverlaps += 1; return; }
        if (ledger.started >= runs) return;
        running = true;
        ledger.started += 1;
        ledger.maxConcurrency = 1;
        const index = ledger.started;
        const startedAt = new Date().toISOString();
        try {
          const result = await job(index);
          ledger.completed += 1;
          ledger.runs.push({ index, startedAt, endedAt: new Date().toISOString(), result });
          if (ledger.completed === runs) { clearInterval(timer); accept(); }
        } catch (error) {
          clearInterval(timer);
          reject(error);
        } finally { running = false; }
      };
      timer = setInterval(tick, intervalMs);
      void tick();
    });
    return ledger;
  } finally {
    clearInterval(timer);
    await lock.close();
    await unlink(lockPath);
  }
}

export async function executeReport({ cwd, directory, index }) {
  const input = JSON.parse(await readFile(new URL('./job-input.json', import.meta.url), 'utf8'));
  const prompt = `Tache planifiee fictive, aucun deploiement. Reponds uniquement en JSON sans Markdown :
{"application":string,"pendingChanges":number,"failedChecks":number,"requiresHumanReview":boolean,"action":"report-only"}.
Copie les compteurs, et exige une revue si failedChecks > 0. Entree : ${JSON.stringify(input)}`;
  const evidence = await runCopilot({ cwd, directory, id: `scheduled-${index}`, prompt });
  const result = JSON.parse(evidence.answer);
  if (result.application !== input.application || result.failedChecks !== input.failedChecks ||
    result.pendingChanges !== input.pendingChanges || result.requiresHumanReview !== true || result.action !== 'report-only') {
    throw new Error('JOB_REPORT_REJECTED');
  }
  return { report: result, sessionId: evidence.sessionId };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: {
      output: { type: 'string', default: '05-deploiement-automatisation\\.runs\\worker' },
      runs: { type: 'string', default: '1' },
      'interval-ms': { type: 'string', default: '60000' },
    } });
    const directory = resolve(values.output);
    const ledger = await runScheduled({
      directory, runs: Number(values.runs), intervalMs: Number(values['interval-ms']),
      job: (index) => executeReport({ cwd: process.cwd(), directory, index }),
    });
    await saveJson(join(directory, 'ledger.json'), ledger);
    console.log(JSON.stringify(ledger, null, 2));
  } catch (error) {
    console.error(`WORKER EN ECHEC : ${error.message}`);
    process.exitCode = 1;
  }
}

import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { copilotEnvironment, executable } from './copilot-session.mjs';

export async function inspectProject(root, directory) {
  const results = [];
  for (const [command, marker] of [
    [['instruction', 'list', '--json'], 'copilot-instructions.md'],
    [['skill', 'list', '--json'], 'choisir-integration'],
  ]) {
    const process = spawnSync(executable('copilot'), ['-C', root, ...command], {
      cwd: root, env: copilotEnvironment(join(directory, 'inspection-profile')),
      encoding: 'utf8', windowsHide: true, timeout: 30_000,
    });
    await writeFile(join(directory, `${command[0]}-inventory.private.txt`), process.stdout || '', 'utf8');
    if (process.error || process.status !== 0) throw new Error(`Inspection native ${command[0]} en echec.`);
    const payload = JSON.parse(process.stdout);
    const discovered = JSON.stringify(payload).includes(marker);
    if (!discovered) throw new Error(`Personnalisation attendue non decouverte : ${marker}`);
    results.push({
      command: `copilot -C <depot> ${command.join(' ')}`, exitCode: process.status,
      projectArtifactFound: marker, discovered,
      limitation: 'Decouverte de configuration, pas preuve d activation par un modele.',
    });
  }
  return results;
}

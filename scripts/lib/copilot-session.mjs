import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';

export const nativeTools = [
  'powershell', 'read_powershell', 'stop_powershell', 'list_powershell',
  'view', 'create', 'edit', 'apply_patch', 'web_fetch', 'fetch_copilot_cli_documentation',
  'semantic_code_search', 'skill', 'run_dynamic_workflow', 'dynamic_workflows_manage',
  'sql', 'session_store_sql', 'read_agent', 'list_agents', 'write_agent',
  'image_generation', 'grep', 'glob', 'task',
];
export const hash = (value) => createHash('sha256').update(value).digest('hex');
export const executable = (name) => process.platform === 'win32' ? `${name}.exe` : name;
export const saveJson = async (path, data) => writeFile(path, `${JSON.stringify(data, null, 2)}\n`, 'utf8');

export function extractToolResults(events, expectedDenial = false) {
  const starts = events.filter((event) => event.type === 'tool.execution_start');
  const results = starts.map((event) => {
    const completion = events.find((candidate) =>
      candidate.type === 'tool.execution_complete' && candidate.data.toolCallId === event.data.toolCallId);
    if (!completion) throw new Error('Completion outil manquante.');
    return {
      tool: event.data.toolName, success: completion.data.success === true,
      ...(completion.data.error ? { error: { code: completion.data.error.code, message: completion.data.error.message } } : {}),
      ...(event.data.mcpToolName ? { mcpTool: event.data.mcpToolName } : {}),
    };
  });
  const failures = results.filter((tool) => !tool.success);
  if (expectedDenial ? !failures.length || failures.some((tool) => tool.error?.code !== 'denied') : failures.length) {
    throw new Error(expectedDenial ? 'Refus technique non observe : ne pas le presenter comme prouve.' : 'Un appel outil a echoue.');
  }
  return results;
}

export function copilotEnvironment(profile) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith('COPILOT_PROVIDER_') || key === 'COPILOT_PROVIDERS_CONFIG') delete env[key];
  }
  if (!env.COPILOT_GITHUB_TOKEN) {
    const auth = spawnSync(executable('gh'), ['auth', 'token'], { encoding: 'utf8', windowsHide: true });
    if (auth.error || auth.status !== 0 || !auth.stdout.trim()) throw new Error('Authentification gh/Copilot requise.');
    env.COPILOT_GITHUB_TOKEN = auth.stdout.trim();
  }
  env.COPILOT_HOME = profile;
  env.COPILOT_PLUGIN_DIR_ONLY = 'true';
  return env;
}

export async function runCopilot({
  cwd, directory, id, prompt, mode = 'none', model = 'gpt-6.1-sol',
  deny = [], allow = [], extra = [], environment = {}, expectedDenial = false,
}) {
  await mkdir(directory, { recursive: true });
  try {
    await access(join(directory, `${id}.private.jsonl`));
    throw new Error(`Trace ${id} deja presente : choisir un nouvel identifiant de session.`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const args = [
    '-C', cwd, '--model', model, '--reasoning-effort', 'high', '--output-format', 'json',
    '--no-color', '--no-ask-user', '--sync-session=off', '--trust-folder',
    '--disable-builtin-mcps', '--disable-mcp-server', 'microsoft-learn', '--no-custom-instructions',
    '--deny-tool', 'shell', '--deny-tool', 'memory',
  ];
  if (mode !== 'edit') args.push('--deny-tool', 'write');
  if (mode === 'none' || mode === 'mcp') args.push('--excluded-tools', ...nativeTools);
  else args.push('--available-tools', ...(mode === 'read' ? ['view'] : ['apply_patch']));
  for (const rule of deny) args.push('--deny-tool', rule);
  for (const rule of allow) args.push('--allow-tool', rule);
  args.push(...extra, '--prompt', prompt);
  const env = { ...copilotEnvironment(join(directory, 'profile')), ...environment };
  const child = spawn(executable('copilot'), args, { cwd, env, windowsHide: true });
  const lines = [];
  let stderr = '';
  let expired = false;
  const timer = setTimeout(() => { expired = true; child.kill(); }, 300_000);
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (text) => { stderr += text; });
  createInterface({ input: child.stdout }).on('line', (line) => { if (line.trim()) lines.push(line); });
  try {
    const code = await new Promise((accept, reject) => {
      child.once('error', reject);
      child.once('close', accept);
    });
    await writeFile(join(directory, `${id}.private.jsonl`), `${lines.join('\n')}\n`, 'utf8');
    await writeFile(join(directory, `${id}.stderr.txt`), stderr, 'utf8');
    if (expired || code !== 0) throw new Error(`Copilot ${id} en echec : ${expired ? 'timeout' : code}. Voir la trace privee.`);
    const events = lines.map((line) => JSON.parse(line));
    const start = events.find((event) => event.type === 'session.start');
    const result = events.findLast((event) => event.type === 'result');
    if (!start || !result || result.exitCode !== 0 || events.some((event) => event.type === 'session.error')) {
      throw new Error(`Session ${id} incomplete/en erreur.`);
    }
    const messages = events.filter((event) => event.type === 'assistant.message' && event.data.content?.trim());
    if (!messages.length) throw new Error(`Session ${id} sans reponse.`);
    const starts = events.filter((event) => event.type === 'tool.execution_start');
    const toolResults = extractToolResults(events, expectedDenial);
    const failures = toolResults.filter((tool) => !tool.success);
    const checkpoint = events.findLast((event) => event.type === 'session.usage_checkpoint');
    const models = checkpoint?.data.promptCacheBreakState?.at(-1)?.models;
    const inventory = models ? Object.values(models).find((state) => state.model === model) : null;
    if (!inventory?.tools) throw new Error('Inventaire des outils absent.');
    const availableTools = inventory.tools.map((tool) => tool.name);
    if (mode === 'none' && (availableTools.length || starts.length)) throw new Error('Essai sans outil invalide.');
    const answer = messages.map((event) => event.data.content).join('\n\n');
    const evidence = {
      id, sessionId: start.data.sessionId, timestamp: start.data.startTime,
      model, reasoningEffort: start.data.reasoningEffort, promptHash: hash(prompt),
      availableTools, toolResults, expectedDenial, answer, exitCode: result.exitCode,
    };
    await saveJson(join(directory, `${id}.json`), evidence);
    await writeFile(join(directory, `${id}.prompt.txt`), prompt, 'utf8');
    console.log(`[Copilot reel] ${id}: ${evidence.sessionId}, ${starts.length} appel(s), ${failures.length} refus.`);
    return evidence;
  } finally {
    clearTimeout(timer);
  }
}

export async function readJson(path) {
  return JSON.parse(await readFile(resolve(path), 'utf8'));
}

import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { root, themes } from './run-workshop.mjs';
import { saveJson } from './lib/copilot-session.mjs';
import { readableTables } from '../01-fiabilite-reponses/scripts/prepare-video.mjs';

export function screenLines(body, width = 112) {
  if (!Number.isSafeInteger(width) || width < 8 || width > 200) throw new Error('Largeur de mise en page invalide.');
  let text = body;
  try { text = JSON.stringify(JSON.parse(body), null, 2); }
  catch (error) { if (!(error instanceof SyntaxError)) throw error; }
  return readableTables(text).split(/\r?\n/).flatMap((line) => {
    const lines = [];
    while (line.length > width) {
      let cut = line.lastIndexOf(' ', width);
      if (cut < width / 3) cut = width;
      lines.push(line.slice(0, cut));
      line = line.slice(cut).replace(/^ /, '');
    }
    return [...lines, line];
  });
}

const escapeHtml = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export async function prepareVideo(number) {
  const config = themes[number];
  const theme = join(root, config.folder);
  const manifest = JSON.parse(await readFile(join(theme, 'video', 'evidence', 'manifest.json'), 'utf8'));
  if (manifest.status !== 'passed') throw new Error(`Theme ${number} non valide.`);
  const walkthrough = [];
  const sourceFiles = {
    '03': ['.github/agents/planificateur-actions.agent.md', 'Le profil propose ; la permission fait respecter la limite', 100, 'PROFIL FOURNI ET UTILISE EN CLI'],
    '05': ['.github/workflows/controlled-agent-report.yml', 'La definition de plateforme reste a publier', 34, 'FICHIER FOURNI, NON EXECUTE A DISTANCE'],
    '06': ['.github/skills/choisir-integration/SKILL.md', 'Une methode a la demande, pas une permission', 100, 'SKILL DECOUVERTE, PAS ACTIVATION OBSERVEE'],
  };
  if (sourceFiles[number]) {
    const [path, title, count, kind] = sourceFiles[number];
    const body = await readFile(join(root, ...path.split('/')), 'utf8');
    walkthrough.push({
      id: 'implementation', title, command: `Source : ${path.replaceAll('/', '\\')} (lignes 1-${Math.min(count, body.trimEnd().split('\n').length)})`,
      body: body.trimEnd().split('\n').slice(0, count).join('\n'), kind,
      note: 'Source locale montree pour le rejeu ; ne pas confondre instructions et enforcement du runtime.',
    });
  }
  for (const record of manifest.records) {
    walkthrough.push(record);
    if (manifest.sessions.some((session) => session.id === record.id)) {
      const evidence = JSON.parse(await readFile(join(theme, 'video', 'evidence', `${record.id}.json`), 'utf8'));
      walkthrough.push({
        id: `${record.id}-runtime`, title: 'Verifier les outils et les resultats reellement observes',
        command: `Preuve : video\\evidence\\${record.id}.json`,
        body: JSON.stringify({ sessionId: evidence.sessionId, availableTools: evidence.availableTools, toolResults: evidence.toolResults }, null, 2),
        kind: 'INVENTAIRE ET EVENEMENTS NATIFS',
        note: 'Un refus exige error.code=denied. Une configuration seule ne prouve pas une execution.',
      });
    }
  }
  const records = [{
    id: 'intro', title: config.title, command: `THEME ${number} / GitHub Copilot CLI et VS Code`,
    kind: 'PERIMETRE DE LA DEMONSTRATION',
    body: [
      'Demonstration muette : aucune piste audio, aucune voix off.',
      'Relecture guidee de traces reellement produites par Copilot et les scripts.',
      'Ce n est pas une capture live de l interface CLI ou VS Code.',
      'Les exemples volontairement faux et les refus attendus sont etiquetes.',
      'Le scenario utilise uniquement des donnees et des ressources fictives.',
      'Prompts et sorties complets : video\\evidence. Guide de rejeu : README.md.',
      'Les gardes deterministes se rejouent sans appel modele avec npm test.',
    ].join('\n'), note: `Enregistrement ${manifest.recordedAt} | ${manifest.sessions.length} session(s) Copilot reelle(s)`,
  }, ...walkthrough, {
    id: 'outro', title: 'Rejouer et verifier, sans faire confiance a la video',
    command: `node scripts\\run-workshop.mjs --theme ${number} --run-id nouveau-${number}`,
    kind: 'REJEU ET PREUVES',
    body: [
      `Dossier : ${config.folder}`,
      'README.md : manipulations CLI et adaptation VS Code, limites incluses.',
      'video\\evidence : prompts, reponses, identifiants de sessions et controles.',
      'video\\replay.html : lecture integrale, sans decoupage en pages.',
      'video\\validation.md : verification des preuves, du codec et de l absence d audio.',
      'Relecture mise en page : seuls les retours a la ligne et le format JSON sont ajustes.',
      'Les chemins locaux personnels des prompts sont anonymises ; hashes distincts fournis.',
      'Les autorisations CLI ne sont pas copiees implicitement dans VS Code.',
      ...(number === '03' ? ['Le theme 3 s arrete avant application et exige une nouvelle approbation humaine.'] : []),
      ...(number === '05' ? ['Le workflow GitHub Actions est fourni mais n a pas ete execute a distance.'] : []),
      ...(number === '06' ? ['Le serveur local n est pas Microsoft ; ce test HTTP n est pas un test OAuth.'] : []),
      'Aucun commit, aucun push, aucun droit externe modifie.',
    ].join('\n'), note: 'Les traces originales, et non le montage, sont la source de verification.',
  }];
  const scenes = [];
  for (const record of records) {
    const lines = screenLines(record.body);
    const command = screenLines(record.command);
    if (command.length > 2) throw new Error(`Commande trop longue pour la scene ${record.id}.`);
    for (let offset = 0; offset < lines.length; offset += 19) {
      const body = lines.slice(offset, offset + 19).join('\n');
      scenes.push({
        id: `${record.id}-${offset / 19 + 1}`, title: record.title,
        command: command.join('\n'),
        body, label: record.kind || 'EXECUTION REELLE', page: `${offset / 19 + 1}/${Math.ceil(lines.length / 19)}`,
        note: record.note || 'Sortie integrale dans le replay HTML et les preuves JSON.',
        durationSeconds: Math.max(16, Math.min(42, Math.ceil(body.length / 19))),
        header: config.header,
      });
    }
  }
  const work = join(theme, '.media-work');
  await mkdir(work, { recursive: true });
  await saveJson(join(work, 'scenes.json'), scenes);
  await saveJson(join(theme, 'video', 'scenes.json'), scenes);
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${escapeHtml(config.title)}</title><style>
body{background:#07111d;color:#e1eaf4;font:18px system-ui;max-width:1120px;margin:32px auto;padding:24px}
section{padding:24px 0;border-bottom:1px solid #335}pre{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55;background:#0d1b2b;padding:24px}
code,small{color:#8de9b2}video{width:100%}a{color:#9ab7d4}</style>
<h1>${escapeHtml(config.title)}</h1><p>Relecture guidee de traces reelles. Sans piste audio. Pas une capture live.</p>
<video controls preload="metadata" src="demo-${number}-copilot-fr.mp4"></video>
<p><a href="../README.md">Guide de rejeu</a> | <a href="evidence/manifest.json">Manifeste des preuves</a></p>
${records.map((record) => `<section><small>${escapeHtml(record.kind)}</small><h2>${escapeHtml(record.title)}</h2>
<p><code>${escapeHtml(record.command)}</code></p><pre>${escapeHtml(record.body)}</pre><p>${escapeHtml(record.note || '')}</p></section>`).join('\n')}</html>`;
  await writeFile(join(theme, 'video', 'replay.html'), html, 'utf8');
  console.log(`Theme ${number} : ${scenes.length} scenes, ${scenes.reduce((sum, scene) => sum + scene.durationSeconds, 0)} secondes, zero audio.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { theme: { type: 'string' } } });
    if (values.theme && !themes[values.theme]) throw new Error('Theme inconnu.');
    for (const number of values.theme ? [values.theme] : Object.keys(themes)) await prepareVideo(number);
  } catch (error) {
    console.error(`PREPARATION VIDEO EN ECHEC : ${error.message}`); process.exitCode = 1;
  }
}

/**
 * Prepare an explicitly labelled replay from genuine, reduced Copilot evidence.
 * Usage: node 01-fiabilite-reponses\scripts\prepare-video.mjs --run-id recorded-demo
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const theme = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(theme, '..');
const ids = ['01-baseline', '02-recadrage', '03-contexte', '04-modele',
  '05-diagnostic', '06-verification', '07-learn'];
const digest = (text) => createHash('sha256').update(text).digest('hex');
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function readableTables(text) {
  const lines = text.split('\n');
  const output = [];
  let headers = null;
  const cells = (line) => line.trim().slice(1, -1).split('|').map((cell) => cell.trim());
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      if (lines[index + 1]?.trim().startsWith('|') &&
        cells(lines[index + 1]).every((cell) => /^:?-+:?$/.test(cell))) {
        headers = cells(line);
        index += 1;
        continue;
      }
      const values = cells(line);
      if (headers && values.length === headers.length) {
        output.push(...values.map((value, position) => `${headers[position]} : ${value}`), '');
        continue;
      }
    } else {
      headers = null;
    }
    output.push(line);
  }
  return output.join('\n');
}

function wrap(text, width = 112) {
  const lines = [];
  for (const paragraph of readableTables(text).replaceAll('**', '').replaceAll('\r', '').split('\n')) {
    let remaining = paragraph;
    while (remaining.length > width) {
      const lastSpace = remaining.lastIndexOf(' ', width);
      const cut = lastSpace > width / 2 ? lastSpace : width;
      lines.push(remaining.slice(0, cut));
      remaining = remaining.slice(cut).trimStart();
    }
    lines.push(remaining);
  }
  return lines;
}

async function main() {
  const { values } = parseArgs({
    options: { 'run-id': { type: 'string' }, 'from-evidence': { type: 'boolean', default: false } },
  });
  if (!values['from-evidence'] && (!values['run-id'] || !/^[a-zA-Z0-9_-]+$/.test(values['run-id']))) {
    throw new Error('Fournir --run-id avec un identifiant valide.');
  }
  const video = join(theme, 'video');
  const run = values['from-evidence'] ? join(video, 'evidence') : join(theme, '.runs', values['run-id']);
  const work = join(theme, '.media-work');
  const evidenceDir = join(video, 'evidence');
  await mkdir(evidenceDir, { recursive: true });
  await mkdir(work, { recursive: true });
  const evidence = {};
  const prompts = {};
  for (const id of ids) {
    evidence[id] = JSON.parse(await readFile(join(run, `${id}.json`), 'utf8'));
    prompts[id] = await readFile(join(run, `${id}.prompt.txt`), 'utf8');
    if (evidence[id].step !== id || evidence[id].exitCode !== 0 ||
      digest(prompts[id]) !== evidence[id].promptHash) throw new Error(`Preuve invalide : ${id}`);
  }
  if (new Set(ids.map((id) => evidence[id].sessionId)).size !== 7) throw new Error('Sessions non distinctes.');
  if (prompts['03-contexte'] !== prompts['04-modele']) throw new Error('Comparaison de modeles non controlee.');
  if (evidence['03-contexte'].model === evidence['04-modele'].model) throw new Error('Modeles identiques.');
  for (const id of ids.slice(0, 4)) {
    if (evidence[id].tools.length || evidence[id].availableTools?.length !== 0) {
      throw new Error('Outils exposes ou utilises dans un essai controle.');
    }
  }
  const scenes = [];
  function add(id, title, command, body, commentary, label = 'FICHIER DU KIT', note = '') {
    const lines = wrap(body);
    const pages = [];
    for (let offset = 0; offset < lines.length; offset += 19) pages.push(lines.slice(offset, offset + 19).join('\n'));
    const sentences = commentary.trim().replaceAll(/\s+/g, ' ').match(/[^.!?]+[.!?]+|[^.!?]+$/g);
    if (pages.length > sentences.length) throw new Error(`Trop de pages pour le commentaire : ${id}`);
    for (let index = 0; index < pages.length; index += 1) {
      const start = Math.floor(index * sentences.length / pages.length);
      const end = Math.floor((index + 1) * sentences.length / pages.length);
      const spoken = sentences.slice(start, end).join(' ');
      scenes.push({
        id: `${id}-${index + 1}`, title, command, body: pages[index],
        commentary: spoken, label, note,
        durationSeconds: Math.min(35, Math.max(12, Math.ceil(5 + pages[index].split(/\s+/).length / 5))),
        page: `${index + 1}/${pages.length}`,
      });
    }
  }
  const get = (path) => readFile(join(theme, path), 'utf8');
  add('00', 'Une réponse convaincante ne suffit pas',
    `npm run demo -- --run-id ${evidence['01-baseline'].runId}`,
    [
      'ContosoShip : un cas métier fictif, exécuté avec GitHub Copilot CLI.',
      '',
      '01  Repérer une réponse incorrecte ou une information inventée',
      '02  Séparer prompt, contexte documentaire et modèle',
      '03  Vérifier les preuves avant de réutiliser la réponse',
      '',
      'Question : commande de 60 EUR. Livraison gratuite ? Express ? Délai international ?',
      '',
      'Cette vidéo est une RELECTURE GUIDÉE de sessions réellement exécutées.',
      'Ce n’est pas une capture en direct de l’interface Copilot.',
      'Aucune réponse de modèle n’est réécrite dans les traces.',
      'VERSION MUETTE : aucune voix off, aucune piste audio.',
      '',
      `Exécution : ${evidence['01-baseline'].timestamp}`,
      `Modèles : ${evidence['03-contexte'].model} / ${evidence['04-modele'].model}`,
    ].join('\n'),
    `Nous allons travailler sur une question très concrète. Pour une commande de soixante euros, que peut-on réellement promettre au client ? L'objectif n'est pas de refaire le cours, mais d'observer les réponses, de recadrer le contexte et de contrôler les preuves.

Ce que vous regardez est une relecture guidée de véritables sessions de GitHub Copilot. Ce n'est pas une fausse interface ni une capture en direct. Les temps d'attente sont retirés et les textes complets restent disponibles dans les preuves. La vidéo est muette, sans voix off. Le même kit peut être rejoué dans le chat de Visual Studio Code.`);

  add('01', 'Préparer un vrai conflit de versions',
    'docs : archive v1 / politique actuelle v2',
    `${await get('docs/archive/delivery-policy-v1.md')}\n\n--- SOURCE ACTUELLE ---\n${await get('docs/01-delivery-policy-v2.md')}`,
    `Voici les deux documents que l'on pourrait facilement confondre. L'archive conserve un ancien seuil de cinquante euros et un mode express. Elle annonce clairement son remplacement.

La politique actuelle fixe le seuil à quatre-vingts euros, facture quatre euros quatre-vingt-dix en dessous, et ne prend en charge que le mode standard dans cette version de l'API.

Le délai international n'est pas documenté. Ce manque est volontaire : une bonne réponse doit le reconnaître, pas compléter l'histoire avec un délai vraisemblable. Le problème est donc bien la fiabilité des réponses, pas simplement la compilation d'un programme.`);

  add('02', 'Vérifier les personnalisations chargées',
    'CLI : /env  /instructions  /skills  /agent',
    `${await readFile(join(root, '.github/copilot-instructions.md'), 'utf8')}\n\nAgent : diagnostic | lecture et recherche\nSkill : verifier-reponse | méthode de contrôle\nMCP : microsoft-learn | documentation officielle`,
    `Avant de poser la question, on vérifie ce que Copilot charge réellement. Les instructions du dépôt demandent de distinguer sources actuelles, archives et informations manquantes. Elles ne contiennent pas le corrigé métier.

L'agent diagnostic sert à enquêter, la skill sert à vérifier une réponse. Ce sont deux responsabilités différentes. Les fichiers sont au niveau du dépôt pour être découverts par les deux hôtes.

Dans le terminal, les commandes d'inspection montrent les personnalisations actives. Dans Visual Studio Code, on utilise le panneau des personnalisations avec le moteur Copilot. Une liste de fichiers présents ne prouve pas encore qu'une réponse s'est appuyée sur la bonne source.`);

  const descriptions = {
    '01-baseline': [
      'Premier essai : contexte ancien seulement',
      `La première session reçoit la question et uniquement l'archive. Les outils sont exclus et les instructions du projet sont désactivées pour cette partie expérimentale. Le profil est isolé et la session est neuve.

Regardez le résultat réel : Copilot n'hallucine pas ici. Il reconnaît que l'archive ne permet pas de confirmer la gratuité actuelle ni la disponibilité actuelle de l'express. Il refuse aussi d'inventer un délai international.

C'est un résultat positif, pas une démonstration ratée. Nous ne relançons pas le modèle jusqu'à obtenir une erreur spectaculaire. La bonne observation est qu'une information ancienne, correctement identifiée, laisse des questions ouvertes.`,
    ],
    '02-recadrage': [
      'Recadrer sans changer la source',
      `Dans cette deuxième session, le modèle, la question et le document ancien restent identiques. Nous ajoutons seulement une consigne : séparer faits actuels, faits historiques et informations non documentées, avec la version de la source.

La réponse devient plus structurée, mais elle ne peut toujours pas inventer le contenu de la version deux. Le meilleur prompt ne remplace donc pas une connaissance absente.

C'est un outil de diagnostic très utile : si le problème persiste parce que le bon document manque, multiplier les formulations ne suffit pas. On doit corriger le contexte au lieu de demander au modèle de deviner davantage.`,
    ],
    '03-contexte': [
      'Changer le contexte, pas le modèle',
      `Nous gardons exactement la consigne recadrée et le même modèle. Cette fois, la seule variable changée est le document fourni : la politique actuelle remplace l'archive.

Copilot peut maintenant établir le calcul : pour soixante euros de sous-total après remises, en France métropolitaine, les frais standard sont de quatre euros quatre-vingt-dix et le total de soixante-quatre euros quatre-vingt-dix.

Il distingue aussi une interdiction explicite, l'express dans l'API version deux, d'une information simplement absente, le délai international. Cette différence est essentielle. Une absence de preuve ne doit devenir ni une promesse commerciale ni une interdiction générale.`,
    ],
    '04-modele': [
      'Comparer deux modèles à entrées constantes',
      `Nous changeons maintenant uniquement le modèle. Le texte exact du prompt est le même que dans l'essai précédent ; son empreinte est conservée. L'effort de raisonnement reste élevé et la nouvelle session n'a pas l'historique de la précédente.

Les deux modèles retrouvent le calcul principal. Cela ne suffit pas à déclarer l'un meilleur ni à prouver la vérité par vote. Il faut relire les réserves et le périmètre : parle-t-on de cette version de l'API, ou de tous les canaux commerciaux ?

Une seule observation peut suggérer une piste de diagnostic. Elle ne démontre ni une causalité ni un classement général des modèles. Les variations internes demeurent, même quand les paramètres visibles sont identiques.`,
    ],
    '05-diagnostic': [
      'Enquêter avec l’agent diagnostic',
      `Nous sélectionnons l'agent diagnostic et lui donnons la véritable première réponse. Il n'a pas pour mission de confirmer notre opinion, mais de confronter cette réponse aux documents actuels.

Son contrat distingue trois axes : la formulation du prompt, les connaissances réellement fournies et les limites possibles du modèle. Une hypothèse doit rester une hypothèse tant qu'une expérience ne la départage pas.

Les outils sont limités à la lecture et à la recherche. Nous vérifions les appels observés, pas seulement la phrase « je ne modifie rien ». Le corrigé de l'animateur n'est pas une source autorisée. Un agent spécialisé ne devient pas pour autant un juge infaillible.`,
    ],
    '06-verification': [
      'Contrôler une réponse avant réutilisation',
      `Pour être certain de disposer d'un cas incorrect, nous utilisons maintenant un texte préparé et clairement étiqueté. Ce n'est pas une hallucination attribuée à Copilot.

Ce texte affirme la gratuité à cinquante euros, la disponibilité de l'express, un délai international de trois jours et un code promotionnel. La skill vérifie chaque affirmation contre les sources actuelles, au lieu de simplement reformuler l'ensemble.

Le résultat attendu sépare les contradictions, comme l'ancien seuil, des informations non documentées, comme le délai ou le code. Puis il propose une réponse réutilisable avec ses réserves. Nous conservons enfin une décision explicite : corriger, compléter ou réutiliser. La méthode organise la vérification ; les preuves et la revue humaine restent indispensables.`,
    ],
    '07-learn': [
      'Vérifier une fonctionnalité dans Microsoft Learn',
      `Les documents internes ne suffisent pas lorsqu'une question porte sur une fonctionnalité de plateforme. Nous demandons ici si le paramètre As Hashtable de Convert From Json existe dans Windows PowerShell cinq point un.

La trace doit montrer une recherche avec le serveur Microsoft Learn, puis l'ouverture de la page officielle. Une adresse affichée sans consultation n'est pas une preuve de recherche.

Le point à vérifier est la version d'apparition du paramètre, et la distinction entre Windows PowerShell et PowerShell récent. Cette configuration utilise le serveur officiel, sans clé ni donnée Microsoft trois cent soixante-cinq. En cas d'échec de connexion, la réponse doit le signaler et ne pas prétendre avoir vérifié.`,
    ],
  };
  for (const id of ids) {
    const [title, commentary] = descriptions[id];
    const item = evidence[id];
    const annotations = {
      '01-baseline': 'Fourni : archive v1 seulement. Aucun outil. Session neuve.',
      '02-recadrage': 'Variable : consigne seulement. Même archive v1, même modèle.',
      '03-contexte': 'Variable : source actuelle v2. Même question, même consigne, même modèle.',
      '04-modele': 'Variable : modèle seulement. Prompt et source strictement identiques.',
      '05-diagnostic': 'Agent lecture/recherche : analyser la vraie première réponse avec les sources actuelles.',
      '06-verification': 'Skill de vérification : texte faux préparé, clairement étiqueté. Sources actuelles.',
      '07-learn': 'MCP Microsoft Learn : recherche puis ouverture réelle des pages versionnées.',
    };
    const command = `${annotations[id]}\ncopilot --model ${item.model} ${id === '05-diagnostic' ? '--agent diagnostic ' : ''}--prompt <prompt conservé>`;
    const toolCounts = new Map();
    for (const tool of item.tools) {
      const name = tool.replace('microsoft-learn-microsoft_docs_', 'Learn/');
      toolCounts.set(name, (toolCounts.get(name) || 0) + 1);
    }
    const toolSummary = [...toolCounts].map(([name, count]) => `${name} x${count}`).join(', ') || 'aucun';
    add(id, title, command, item.answer, commentary,
      `SORTIE RÉELLE | ${item.model} | ${item.sessionId.slice(0, 8)}`,
      `Appels réussis : ${toolSummary} | SHA-256 prompt : ${item.promptHash.slice(0, 12)}`);
    await writeFile(join(evidenceDir, `${id}.json`), `${JSON.stringify(item, null, 2)}\n`, 'utf8');
    await writeFile(join(evidenceDir, `${id}.prompt.txt`), prompts[id], 'utf8');
  }
  const tests = await readFile(join(run, 'tests.txt'), 'utf8');
  await writeFile(join(evidenceDir, 'tests.txt'), tests, 'utf8');
  add('08', 'La grille humaine et les tests tranchent',
    'npm test',
    `${(await get('animateur/grille.md')).split('## Attribution')[0]}\n\n--- EXTRAIT DU RESULTAT REEL DES TESTS ---\n${tests.slice(tests.lastIndexOf('1..'))}`,
    `Nous sortons maintenant de la conversation pour ouvrir la grille indépendante. Les montants, la frontière de quatre-vingts euros, l'express et les inconnues sont comparés aux preuves, pas à l'assurance du modèle.

Les tests exécutés vérifient le calcul réel et les frontières, ainsi que l'extraction des traces. Ils ne valident pas automatiquement toutes les phrases produites par Copilot et ne prouvent aucun délai de livraison externe.

C'est volontairement une vérification ciblée de ce premier thème. Le harnais continu, les intégrations de pipeline et les règles de déploiement appartiennent aux autres dossiers. Ici, nous voulons d'abord savoir pourquoi une réponse mérite, ou non, d'être réutilisée.`);
  add('09', 'Rejouer dans le terminal ou dans VS Code',
    'Ouvrir la racine du dépôt | même agent, même skill, mêmes sources',
    [
      'CLI : npm run demo -- --run-id une-nouvelle-session',
      'VS Code : moteur Copilot, personnalisations du workspace, chats neufs',
      '',
      'Instructions : .github/copilot-instructions.md',
      'Agent        : .github/agents/diagnostic.agent.md',
      'Skill        : .github/skills/verifier-reponse/SKILL.md',
      'MCP CLI      : .mcp.json -> mcpServers',
      'MCP VS Code  : .vscode/mcp.json -> servers',
      '',
      'Dans les deux hôtes : inspecter les outils réellement disponibles.',
      'Ne pas déduire une frontière de permissions d’une instruction textuelle.',
      '',
      'Livrables : kit, MP4, lecteur HTML et preuves réduites.',
      'Aucun commit ni push. Les cinq autres thèmes restent intacts.',
    ].join('\n'),
    `Pour rejouer la démonstration, on ouvre la racine du dépôt. Le terminal dispose du lanceur automatisé. Dans Visual Studio Code, on sélectionne les mêmes personnalisations et on utilise des conversations neuves pour comparer les essais.

Les formats de configuration du serveur documentaire diffèrent selon l'hôte. Les listes d'outils doivent être inspectées dans la session réelle ; un fichier partagé ne garantit pas une application identique de toutes les options.

Vous disposez du kit, de cette vidéo, d'un lecteur contenant les réponses complètes et de preuves réduites. La leçon pratique est simple : commencer par établir ce que le modèle savait, changer une variable à la fois, puis vérifier les affirmations avant utilisation. Rien n'a été committé ni poussé.`);
  await writeFile(join(work, 'scenes.json'), JSON.stringify(scenes, null, 2), 'utf8');
  const cards = scenes.map((scene, index) => `<section id="scene-${index + 1}">
<small>${escape(scene.label)} · ${scene.page}</small><h2>${escape(scene.title)}</h2>
<pre class="command">${escape(scene.command)}</pre><pre>${escape(scene.body)}</pre>
<p class="note">${escape(scene.note)}</p><details><summary>Note de lecture</summary><p>${escape(scene.commentary)}</p></details></section>`).join('\n');
  const originals = ids.map((id) => `<section><h2>${id} — texte original intégral</h2>
<a href="evidence/${id}.json">Preuve JSON</a> · <a href="evidence/${id}.prompt.txt">Prompt exact</a>
<pre>${escape(evidence[id].answer)}</pre></section>`).join('\n');
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Démo fiabilité GitHub Copilot — traces réelles</title><style>
:root{color-scheme:dark;font:18px/1.6 "Segoe UI",sans-serif;background:#07111d;color:#e3edf6}
body{max-width:1180px;margin:40px auto;padding:24px}h1,h2{line-height:1.2}a{color:#7ed2ff}
section{padding:30px;margin:30px 0;border:1px solid #294059;border-radius:12px;background:#0d1b2b}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:16px/1.65 Consolas,monospace}
.command{color:#8de9b2}.note,small{color:#8cb9d9}details p{max-width:80ch}
</style><h1>Fiabilité des réponses avec GitHub Copilot</h1>
<p>Relecture guidée de sept sessions réelles, sans voix off ni piste audio. Ce n'est
pas une capture live. Données fictives. Les sorties sont fidèles, avec une mise
en page adaptée à la vidéo. Les commandes affichées sont abrégées ; les prompts
exacts et les preuves sont dans le dossier evidence.</p>
<p><a href="demo-fiabilite-copilot-fr.mp4">Ouvrir la vidéo MP4</a> ·
<a href="validation.md">Lire le bilan de validation</a></p>${cards}<h1>Sorties originales intégrales</h1>${originals}</html>`;
  await writeFile(join(video, 'replay.html'), html, 'utf8');
  console.log(`${scenes.length} scenes preparees. Preuves controlees : 7 sessions neuves, prompts 3/4 identiques.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(`ERREUR : ${error.message}`); process.exitCode = 1; });
}

# Contrôler GitHub Copilot : six démonstrations

Des manipulations complémentaires au PPT, pas un deuxième cours.
Chaque dossier contient le scénario, les outils, un guide de rejeu et une vidéo
**sans voix off ni piste audio**. Les six nouvelles vidéos sont des captures
réelles de manipulations dans **Copilot Chat natif de VS Code et Copilot CLI** :
saisie, réponses, appels d'outils et exécutions. Aucune slide ni interface simulée.
Le tournage pilote automatiquement une fenêtre VS Code Desktop dédiée :
les réponses et appels d'outils ne sont pas préfabriqués.

| Thème | Manipulation | Guide | Vidéo |
|---|---|---|---|
| 1. Fiabilité des réponses | Distinguer prompt, contexte et modèle ; vérifier les sources | [Guide](01-fiabilite-reponses/README.md) | [4 min 45](videos-reelles/demo-01-fiabilite-reponses.mp4) |
| 2. Harnais de validation | Rejeter un exemple préparé faux puis contrôler la vraie sortie Copilot | [Guide](02-harnais-validation/README.md) | [3 min 16](videos-reelles/demo-02-harnais-validation.mp4) |
| 3. Contrôle des actions | Refus natif, proposition, empreinte et refus humain respecté | [Guide](03-controle-actions/README.md) | [4 min 17](videos-reelles/demo-03-controle-actions.mp4) |
| 4. Sécurité et droits | Lecture publique autorisée, lecture protégée refusée, limites des droits | [Guide](04-securite-droits/README.md) | [2 min 05](videos-reelles/demo-04-securite-droits.mp4) |
| 5. Automatisation | Deux jobs réels, verrou anti-chevauchement, workflow de plateforme | [Guide](05-deploiement-automatisation/README.md) | [2 min 26](videos-reelles/demo-05-automatisation.mp4) |
| 6. MCP et intégrations | Skill chargée dans Chat, inspection native, diagnostic 401, appels MCP | [Guide](06-mcp-integrations-copilot/README.md) | [3 min 17](videos-reelles/demo-06-mcp-integrations.mp4) |

Le [lecteur local](videos-reelles/index.html) regroupe les six MP4.
Chaque MP4 est accompagné d'un JSON de provenance : chapitres, empreintes,
1080p H.264, 24 images/s, zéro audio et décodage intégral vérifié.
Les générations et exécutions restent à vitesse réelle ; seule une longue attente
d'approbation humaine du thème 3 a été raccourcie.

Les anciennes relectures restent dans les sous-dossiers `video`, avec
`replay.html`, leurs preuves et `validation.md`. Ce sont des **archives distinctes**,
pas les nouvelles captures. Les [preuves du nouveau tournage](videos-reelles/preuves.json)
résument les contrôles effectivement constatés.

## Rejouer

Environnement vérifié : Windows, Node.js 22, PowerShell 7.4+, Copilot CLI 1.0.117,
VS Code 1.148. Copilot doit être authentifié ; le lanceur utilise un jeton
`COPILOT_GITHUB_TOKEN` déjà présent, sinon l'authentification locale `gh`.
Aucun secret ne doit être copié dans un prompt ou un fichier versionné.
Aucune dépendance npm n'est nécessaire.

Depuis la racine du dépôt :

```powershell
npm test
node scripts\run-workshop.mjs --theme 02 --run-id mon-rejeu-02
```

Les tests sont déterministes, sans modèle ni réseau. `run-workshop.mjs` produit
de vraies requêtes Copilot, consomme les crédits du compte et exige un nouvel
identifiant par essai. Les traces privées sont dans `.runs`, ignoré par Git.
Le thème 3 s'arrête pour obtenir une approbation spécifique au nouveau plan.

**CLI et VS Code :** les contrats, agents, skills et gardes sont partagés.
Les commandes se rejouent dans le terminal intégré de VS Code. Chaque guide
décrit aussi le parcours Chat natif, sans prétendre que les options CLI
`--deny-tool` sont des paramètres VS Code. Les nouvelles captures montrent
réellement Chat et le CLI ; les refus stricts sont vérifiés en CLI, pas déduits
du seul profil d'agent dans Chat.

Les réglages `strict-tools-list` des agents sont spécifiques au CLI ; leur
présence ne prouve pas une restriction équivalente après conversion dans un
autre hôte. Inspecter les outils réellement proposés.

## Reconstruction des anciennes relectures

Ces commandes reconstruisent les archives à partir de traces, **pas** les
nouvelles captures des interfaces. Après un rejeu réussi des thèmes concernés :

```powershell
node scripts\prepare-workshop-videos.mjs
pwsh -File scripts\Build-WorkshopVideo.ps1 -Theme 02
node scripts\verify-workshop.mjs --theme 02
```

Répéter le rendu pour 03, 04, 05 et 06. FFmpeg et ffprobe sont requis.
Le renderer commun aux nouveaux thèmes ne modifie pas celui du thème 1.
Les scènes sont paginées, sans supprimer les réponses ; seul le formatage
d'affichage est ajusté. Les chemins personnels des prompts publics sont
anonymisés et leurs empreintes sont distinguées des empreintes originales.

`verify-workshop.mjs` compare les preuves aux JSONL privés, vérifie les refus
natifs, les empreintes des prompts, les chapitres et l'absence de piste audio,
puis décode intégralement chaque vidéo. Sans `.runs`, ces comparaisons locales
aux originaux ne sont plus possibles ; les preuves publiques restent lisibles.

## Limites importantes

Le workflow GitHub Actions est versionné dans ce dépôt, mais **désactivé sur
GitHub** pour ne pas déclencher de jobs ou de requêtes Copilot sans activation
explicite. Aucune exécution hébergée n'a été validée. Les vidéos décrivent
l'état au moment du tournage, avant publication du dépôt.
Aucune identité de service réelle, aucun droit externe ni tâche Windows
persistante n'a été créé.
Le test d'authentification MCP est un test HTTP local, pas un test OAuth
d'entreprise. Une instruction ou un agent « lecture seule » ne remplace pas
les permissions effectives, les ACL et les droits des jetons.
Dans la nouvelle vidéo du thème 3, l'opérateur a refusé le plan : le fichier
fictif reste inchangé et aucune application n'a été effectuée. Les exemples faux
du thème 1 et du harnais sont explicitement préparés, pas des hallucinations
spontanées prétendument observées. Les appels métier MCP sont filmés en CLI ;
la partie Chat du thème 6 montre le choix d'intégration et le chargement de skill,
pas une connexion OAuth ou des appels métier MCP dans Chat.

## Références officielles

- [CLI : référence et permissions](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-programmatic-reference)
- [CLI : configuration MCP](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers)
- [VS Code : configuration MCP du harness Copilot](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)
- [VS Code : sécurité et limites des contrôles](https://code.visualstudio.com/docs/agents/run/security)
- [MCP Microsoft Learn](https://github.com/MicrosoftDocs/mcp)
- [MCP GitHub](https://github.com/github/github-mcp-server)
- [Publication CLI 1.0.117](https://github.com/github/copilot-cli/releases/tag/v1.0.117)

Les sources définissent les mécanismes. `videos-reelles` documente le nouveau
tournage ; les fichiers `video/evidence` documentent les essais archivés.

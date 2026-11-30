# 01 — Des réponses vérifiables avec GitHub Copilot

**Une même démonstration, jouable dans Copilot CLI ou Copilot Chat de VS Code.**
Scénario fictif ContosoShip : une ancienne politique dit 50 EUR, l'actuelle 80 EUR.
Un délai international manque. On cherche des preuves, pas une réponse convaincante.

## Les trois besoins d'Anthony

| Besoin | Manipulation | Résultat observable |
|---|---|---|
| Réponses incorrectes / hallucinations | Contrôler une réponse et ses affirmations | Contradictions et inconnues nommées, sources citées |
| Recadrer et identifier l'origine | Modifier successivement prompt, contexte, puis modèle | Traces comparables, hypothèses séparées des conclusions |
| Contrôler avant utilisation | Agent diagnostic + skill + grille humaine + tests ciblés | Réponse corrigée, preuves et décision de réutilisation |

## Ce qui est réellement installé dans le dépôt

Instructions courtes dans `.github/copilot-instructions.md`, agent `diagnostic`
en lecture/recherche, skill `verifier-reponse`, MCP Microsoft Learn sans clé,
sources actuelles et archive, calcul exécutable et tests, scripts d'essais réels.
Pas de harnais CI, de hooks ou de déploiement : ce sont les autres thèmes.
Les fichiers `.github`, `.mcp.json` et `.vscode` sont à la **racine du dépôt**
pour la découverte par les hôtes ; les cinq autres dossiers restent intacts.

## Démarrage

Ouvrir **la racine** `controlling-agent-repo`, pas seulement ce sous-dossier.
Prérequis : Node.js 22+, Copilot CLI authentifié avec une licence active et GitHub CLI
authentifié (`gh auth login`). Les essais consomment des requêtes Copilot.
Vérifier les modèles accessibles ; `--model-a` et `--model-b` permettent de les remplacer.
Aucune dépendance npm à installer.

```powershell
npm test
npm run check
npm run demo -- --run-id atelier-01
```

Le lanceur crée sept sessions **réelles**, neuves, effort `high`.
Il utilise un profil `COPILOT_HOME` isolé, sans plugins personnels, et un jeton obtenu
en mémoire depuis `gh` : aucun jeton n'est écrit dans les fichiers de démonstration.
Il refuse les écritures et les commandes de shell du modèle. Les quatre premiers essais
excluent explicitement les outils natifs et désactivent les instructions projet :
c'est une expérience contrôlée, pas le réglage recommandé au quotidien.
Les essais suivants réactivent les personnalisations du projet.
Les outils et permissions sont limités par étape, pas de `--allow-all`.

Résultats privés : `.runs\<identifiant>`. Chaque essai conserve le prompt,
une trace JSONL privée et un JSON de preuve réduit. Ne pas publier les profils,
logs ou JSONL bruts. Un échec est explicite et ne devient pas un résultat réussi.
Pour reprendre une étape non terminée :

```powershell
npm run demo -- --run-id atelier-01 --step 06-verification
```

Une étape déjà réussie n'est pas écrasée ; choisir un nouvel identifiant pour la rejouer.
Sans `--step`, le lanceur ne reprend pas automatiquement les étapes déjà réussies.

## Rejouer dans le chat de VS Code ou en CLI interactive

1. Vérifier la découverte avant la démo : CLI `/env`, `/instructions`, `/skills`, `/agent`.
   Dans VS Code, choisir le harness **Copilot**, puis **Chat: Open Customizations** ;
   vérifier instructions, agent et skill. Autoriser seulement les outils nécessaires.
2. Démarrer un chat neuf. Fournir **uniquement le texte de l'archive** et
   `scenarios/question.txt`. Demander de répondre à partir de ce contexte.
   Une bonne détection de l'archive est un succès, pas un échec du scénario.
3. Chat neuf, même modèle/source/question ; ajouter `scenarios/recadrage.txt`.
4. Chat neuf, même prompt ; remplacer l'archive par la politique actuelle v2.
5. Chat neuf, mêmes textes/outils/effort ; changer uniquement le modèle.
6. Sélectionner `diagnostic`, fournir la vraie réponse de l'essai 1 et demander
   une enquête avec les contrats actuels. Vérifier ses appels et l'absence de diff.
7. Agent général, demander `/verifier-reponse` sur `scenarios/reponse-a-verifier.md`.
   Cet exemple est **préparé et volontairement faux**, jamais présenté comme une sortie réelle.
8. Agent général avec **seulement les outils Learn nécessaires** : vérifier si
   `ConvertFrom-Json -AsHashtable` existe dans Windows PowerShell 5.1.
   Voir l'appel MCP et la page officielle, pas seulement une URL générée.

Dans VS Code, Add Context/`#` sélectionne les fichiers ; inspecter ensuite les appels
pour repérer une lecture supplémentaire. Pour la comparaison la plus stricte,
coller les mêmes textes dans quatre chats neufs et désactiver les outils ainsi que
les personnalisations pour ces quatre essais seulement, puis les réactiver.
Le script CLI est la version automatisée contrôlée de cette expérience.
Le modèle sélectionné n'est pas figé dans l'agent.
En CLI, `/model` conserve l'historique : utiliser une nouvelle session, pas simplement
un changement de modèle au milieu du fil. `/context` affiche des tokens :
ce n'est pas une preuve que le bon document a été utilisé.

## Contrôle humain final

L'animateur ouvre `animateur/grille.md` **après** les réponses.
Exécuter `npm test` pour le calcul de 60 EUR et les frontières de 80 EUR.
Lire les citations : l'accord entre deux modèles ou une réponse de vérificateur
ne suffit pas. Relever également les inconnues correctement signalées.

Le harness Copilot actuel partage `.mcp.json` (`mcpServers`) avec le CLI.
`.vscode/mcp.json` (`servers`) reste le format du Local historique ;
voir le [thème 6](../06-mcp-integrations-copilot/README.md) pour ne pas les confondre.
Le serveur officiel est `https://learn.microsoft.com/api/mcp`, sans authentification.
Ne pas remplacer une panne MCP par une prétendue vérification.
`strict-tools-list` n'est pas transmis par certaines conversions VS Code :
inspecter la liste effective et retirer terminal/édition/délégation.
« Ne pas écrire » dans un prompt seul n'est pas une frontière technique.

## Vidéo et preuves

La [capture réelle de 4 min 45](../videos-reelles/demo-01-fiabilite-reponses.mp4)
montre le Chat natif, le TUI Copilot CLI, quatre essais contrôlés ne changeant
qu'une variable et les tests exécutés. L'exemple faux est annoncé comme préparé.
Les réponses réelles détectent notamment les limites de l'archive : aucune
hallucination spontanée n'est inventée pour les besoins de la démonstration.

L'ancienne vidéo `video\demo-fiabilite-copilot-fr.mp4` est conservée en archive.
Elle présente une **relecture guidée de véritables sessions**, pas une fausse
capture de l'interface Copilot. Les commandes et sorties montrées proviennent
des traces ; les temps d'attente et détails répétitifs sont retirés.
**La vidéo est muette, sans voix off ni piste audio.**
Le bilan de validation et les preuves réduites accompagnent la vidéo.
`npm run verify:demo` vérifie les empreintes des prompts, les sept sessions distinctes,
les listes d'outils, leurs résultats et les flux du MP4 livré.

Pour remonter la vidéo à partir des preuves fournies, sous Windows :

```powershell
node .\01-fiabilite-reponses\scripts\prepare-video.mjs --from-evidence
pwsh -NoProfile -File .\01-fiabilite-reponses\scripts\Build-Video.ps1
```

Le montage demande Windows, PowerShell 7 et FFmpeg/ffprobe.
Il n'enregistre aucun bureau, ne pilote pas votre IDE et n'utilise aucun service
de synthèse vocale. Les notes de lecture sont disponibles dans le lecteur HTML.

## Références officielles

- [Bonnes pratiques GitHub Copilot](https://docs.github.com/en/copilot/get-started/best-practices)
- [Limites et usage responsable](https://docs.github.com/en/copilot/responsible-use/chat)
- [Contexte VS Code](https://code.visualstudio.com/docs/chat/copilot-chat-context)
- [Skills](https://code.visualstudio.com/docs/agent-customization/agent-skills)
- [Agents et compatibilité des outils](https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference)
- [Microsoft Learn MCP officiel](https://github.com/MicrosoftDocs/mcp)

Les formats partagés sont documentés et contrôlés localement ; ne pas confondre
cette compatibilité avec une exécution réelle du chat VS Code si seul le CLI a été filmé.

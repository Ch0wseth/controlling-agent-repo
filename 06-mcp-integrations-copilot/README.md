# 6. Choisir et connecter une intégration MCP

**Démonstration :** inspecter les personnalisations natives, distinguer un 401
d'un outil absent, puis faire appeler par Copilot deux outils métier réellement
authentifiés, sans inventer un script de remplacement.

[Capture réelle VS Code + CLI — 3 min 17](../videos-reelles/demo-06-mcp-integrations.mp4).
Le Chat charge réellement `choisir-integration`. Le terminal inspecte les
personnalisations, constate 401 sans jeton et un outil absent ; le TUI appelle
ensuite réellement les deux outils métier. Aucun secret affiché, aucun OAuth
d'entreprise ni appel métier MCP dans Chat prétendument validé.

Archives : [ancienne relecture](video/demo-06-copilot-fr.mp4) · [Replay](video/replay.html) · [Validation historique](video/validation.md)

## Rejeu automatisé CLI

Depuis la racine, avec un identifiant neuf :

```powershell
node scripts\run-workshop.mjs --theme 06 --run-id mon-mcp-06
```

Le lanceur inspecte les instructions et skills réellement découvertes, démarre
un serveur de laboratoire sur `127.0.0.1` avec un port libre, constate un **401
sans authentification**, liste les outils avec authentification, puis vérifie
qu'un outil de déploiement inexistant est rejeté.

Il passe ensuite une configuration **de session** à Copilot :
`--additional-mcp-config @fichier`. Le header utilise
`Bearer ${ATELIER_MCP_TOKEN}` ; le jeton aléatoire reste dans l'environnement
du processus enfant. Ce n'est jamais le jeton GitHub.
Copilot appelle réellement `lookup_policy` et `quote_delivery`. Les événements
client et le journal expurgé du serveur concordent. Les outils natifs, dont le
shell, sont exclus. Le serveur est arrêté en fin d'essai, y compris en erreur.

Le serveur Node est un **exemple métier de ce dépôt**, pas un produit Microsoft.
Il n'offre que lecture et calcul, sans accès à des ressources réelles.
Les annotations MCP `readOnlyHint` décrivent les outils ; elles ne suffisent pas
à imposer une frontière de sécurité à un autre serveur.

## Quel outil pour quel besoin ?

`catalogue.json` compare Learn, GitHub et le serveur métier fictif.
La skill `.github\skills\choisir-integration\SKILL.md` fournit une méthode à la
demande : besoin, éditeur/source, capacités, authentification, droits, test.
La nouvelle capture Chat montre son chargement explicite par le modèle.
L'inventaire CLI prouve séparément sa découverte, pas son activation dans le CLI.
La session CLI métier enregistrée n'expose que les deux outils MCP.

Commandes natives utiles, sans confondre découverte et utilisation :

```powershell
copilot -C . instruction list --json
copilot -C . skill list --json
copilot mcp list --json
copilot mcp get microsoft-learn --json
```

En interactif : `/env`, `/instructions`, `/skills`, `/agent`, puis
`/mcp search <besoin>` pour explorer les serveurs. Examiner la provenance et les
scopes avant toute installation. Ne pas utiliser `--show-secrets`.
Un inventaire prouve une configuration, pas un appel réussi.

## Authentification : trois décisions différentes

| Question | Vérification |
|---|---|
| Puis-je faire confiance à ce serveur ? | Éditeur, code, commandes de lancement, transport et politique de l'organisation |
| Puis-je m'authentifier au service ? | Mécanisme du fournisseur, OAuth ou jeton injecté sans secret versionné |
| Puis-je appeler cet outil ? | Permission de session et droits réels de l'identité distante |

Pour un vrai serveur OAuth compatible, suivre sa documentation et utiliser
`/mcp auth <nom>` dans Copilot CLI. Le premier accès peut nécessiter un navigateur.
Un 401 n'est pas corrigé en autorisant tous les outils ou en contournant la
connexion avec un script. **Cette vidéo ne teste pas un OAuth d'entreprise** :
elle prouve seulement le diagnostic et la connexion HTTP locale.

## Rejeu natif dans VS Code

Le harness Copilot actuel partage le format racine **`.mcp.json` avec
`mcpServers`**. Le dépôt possède déjà ce fichier pour Microsoft Learn.
`.vscode\mcp.json` avec `servers` est un autre format, destiné au Local historique
et à son éventuel forwarding ; ne pas supposer qu'il est lu directement par CLI.
L'ancien fichier du thème 1 est conservé, pas reproduit dans les nouveaux thèmes.

Pour un essai Chat natif local, depuis PowerShell 7 :

```powershell
$env:ATELIER_MCP_TOKEN = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
code --user-data-dir "$PWD\06-mcp-integrations-copilot\.runs\vscode-test-profile" --new-window .
node 06-mcp-integrations-copilot\server.mjs --port 38383
```

Le profil VS Code séparé hérite de cette variable sans modifier l'environnement
global ; une connexion GitHub peut y être nécessaire. Examiner
`mcp.example.json` et **fusionner uniquement l'entrée `atelier-livraison`**
dans le `.mcp.json` racine, sans écraser Microsoft Learn.
Ne jamais y coller la valeur du jeton.

Dans une session Copilot, vérifier le serveur et ses deux outils, garder les
permissions manuelles, puis demander : « Lis la politique avec lookup_policy et
calcule un panier de 6000 centimes en standard avec quote_delivery ».
Vérifier les appels visibles, pas seulement la réponse. Arrêter le serveur
avec Ctrl+C, retirer l'entrée locale après l'essai et fermer le profil de test.
Si le port est occupé, choisir un autre port et mettre l'URL à jour ;
ne jamais arrêter un processus inconnu.

Cette procédure d'appels MCP métier dans Chat reste documentée, pas filmée
ni validée de bout en bout. La partie Chat filmée couvre le choix d'intégration
et le chargement de la skill.
Le rejeu CLI dans le terminal intégré conserve les conditions exactement testées.
Il n'ajoute aucun serveur à la configuration utilisateur.

Références : [sources officielles et prérequis communs](../README.md).

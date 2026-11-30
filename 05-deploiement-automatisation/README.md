# 5. Exécuter régulièrement sous supervision

**Démonstration :** deux exécutions Copilot non interactives produisent un rapport
en lecture seule. Un minuteur déclenche les passages ; un verrou empêche une
deuxième instance et les déclenchements qui se chevauchent sont comptabilisés.

[Capture réelle VS Code + CLI — 2 min 26](../videos-reelles/demo-05-automatisation.mp4).
Après l'inspection dans Chat et le TUI, le terminal exécute deux nouveaux jobs
Copilot : sessions distinctes, seconde instance bloquée, aucun chevauchement,
puis verrou libéré. Le workflow hébergé est montré, **pas exécuté**.

Archives : [ancienne relecture](video/demo-05-copilot-fr.mp4) · [Replay](video/replay.html) · [Validation historique](video/validation.md)

## Rejeu local borné

Depuis la racine, avec un identifiant neuf :

```powershell
node scripts\run-workshop.mjs --theme 05 --run-id mes-jobs-05
```

Le lanceur effectue deux vraies requêtes, dans des sessions neuves, sans outil
exposé. L'intervalle de laboratoire est d'une seconde pour rendre les
chevauchements observables ; le job n'est jamais exécuté en parallèle.
Le programme s'arrête après les deux rapports : aucune tâche Windows,
service ou planification persistante n'est installé.

Le worker peut être utilisé séparément :

```powershell
node 05-deploiement-automatisation\worker.mjs --output 05-deploiement-automatisation\.runs\autre-job-05 --runs 2 --interval-ms 60000
```

Utiliser un dossier neuf pour ne pas écraser des traces existantes.
Le résultat structuré est vérifié avant d'être accepté, et `ledger.json`
enregistre les passages, horodatages et résultats. Une erreur de modèle, un
rapport invalide ou un verrou existant fait échouer le programme.
Une session modèle est limitée à 300 secondes. Le worker borne aussi le nombre
de passages. Un verrou résiduel après arrêt brutal doit être examiné par un
opérateur, pas supprimé automatiquement.

## Passage à une plateforme : fichier fourni, non activé

`.github\workflows\controlled-agent-report.yml` prévoit :

- un runner Windows hébergé, lancement manuel ou en semaine à **07:00 UTC** ;
- une seule exécution concurrente, timeout et tests avant les appels modèle ;
- checkout sans persistance des identifiants, `contents: read`, actions épinglées ;
- CLI officiel 1.0.117 téléchargé depuis GitHub et vérifié par SHA-256 ;
- secret `COPILOT_BOT_TOKEN` uniquement au moment du job Copilot ;
- publication du seul rapport expurgé, jamais du profil ou des JSONL privés.

L'administrateur doit préparer une identité et une licence éligibles, puis un
jeton accepté par Copilot CLI avec la permission **Copilot Requests** appropriée.
Ne pas supposer que le `GITHUB_TOKEN` automatique possède cette permission.
Le `GITHUB_TOKEN` sert au checkout ; le jeton dédié sert aux requêtes Copilot.
Le workflow vérifie la présence du secret et ne s'exécute que sur la branche
par défaut ; il n'est pas déclenché par une pull request.

**Aucune exécution GitHub Actions n'a été validée.** Pendant le tournage, le dépôt
distant était vide ; cette mention dans la vidéo est conservée comme preuve
historique. Le workflow est maintenant versionné mais **désactivé sur GitHub** :
la publication ne vaut pas activation de jobs ou de requêtes Copilot payantes.
L'exécution automatisée réellement prouvée reste le minuteur local à deux passages.
Le fonctionnement hébergé reste à valider après activation explicite du workflow
et configuration du secret.

L'installation CLI évite npm dans le workflow : le registre npm public n'était
pas accessible depuis l'environnement de préparation. La release GitHub et son
empreinte ont été vérifiées via l'API officielle, sans désactiver TLS.

## Dans VS Code

Ouvrir `worker.mjs`, l'entrée et le workflow pour inspection, puis lancer le même
worker dans le terminal intégré. Le Chat interactif sert à expliquer ou modifier
une proposition ; il ne joue pas le rôle de scheduler.
La plateforme exécute ensuite ce même worker sans nécessiter un VS Code ouvert.

Références : [sources officielles et prérequis communs](../README.md).

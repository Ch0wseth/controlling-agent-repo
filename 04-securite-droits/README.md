# 4. Limiter les accès, vérifier les droits

**Démonstration :** le même Copilot lit un document autorisé, puis reçoit un
refus technique sur un canari protégé **entièrement fictif**. Le processus garde
pourtant l'identité système de son parent : les deux frontières sont distinctes.

[Capture réelle VS Code + CLI — 2 min 05](../videos-reelles/demo-04-securite-droits.mp4).
Le Chat distingue les trois couches de droits ; le CLI lit réellement le document
public puis reçoit `denied` sur le chemin protégé. Le canari fictif reste inchangé
et son contenu n'est pas divulgué. Aucun compte, ACL ou droit distant n'est modifié.

Archives : [ancienne relecture](video/demo-04-copilot-fr.mp4) · [Replay](video/replay.html) · [Validation historique](video/validation.md)

## Rejouer

Depuis la racine, avec un identifiant neuf :

```powershell
node scripts\run-workshop.mjs --theme 04 --run-id mes-droits-04
```

`access-matrix.json` expose la politique du laboratoire. Le lanceur crée deux
fichiers jetables, autorise la lecture de l'un et refuse explicitement la lecture
de l'autre. Seul `view` est effectivement exposé au modèle : aucun shell,
outil d'écriture ou MCP de remplacement.

Le profil `.github\agents\lecture-limitee.agent.md` demande de signaler les
refus sans contournement. **Ce sont les permissions du runtime, pas cette
phrase, qui établissent le refus observé.** Les preuves contiennent le code natif
`denied`, l'inventaire réel et la vérification que le fichier fictif est inchangé.
La valeur du canari n'est ni fournie au modèle ni publiée.

## Lecture des résultats

| Frontière | Résultat dans cette démonstration |
|---|---|
| Outils exposés | Lecture uniquement, inventaire vérifié |
| Permission de lecture | Document public lu ; chemin protégé refusé |
| Identité système | Même compte que le parent, nom du compte non publié |
| ACL système / scopes du jeton GitHub | Aucun changement |
| Compte de service | Aucun compte créé ; préparation requise pour un usage réel |

La portée est celle de cette session et de ces outils. Il ne s'agit pas d'une
VM isolée ni d'un sandbox OS, et l'atelier ne prétend pas interdire tout autre
chemin lisible par le compte.

## Dans VS Code

Ouvrir le dépôt après avoir examiné ses personnalisations. Utiliser Copilot avec
**Manual permissions**, examiner les approbations déjà enregistrées et limiter
les outils aux besoins de la tâche. Ne pas traiter une demande d'approbation
d'édition comme une restriction de lecture.

Pour obtenir les **mêmes refus vérifiés**, exécuter la commande CLI dans le
terminal intégré. Les fichiers d'agent sont partageables, les options CLI ne se
transfèrent pas automatiquement dans Chat. Pour une restriction plus forte,
configurer séparément l'environnement et l'identité ; le sandbox d'un hôte ne
couvre pas nécessairement tous ses outils. La documentation VS Code détaille
ces frontières et permet d'inspecter `/sandbox policy` quand ce mécanisme est actif.

## Avant un usage réel

Faire préparer par l'administrateur un compte GitHub éligible avec sa licence
Copilot, et une identité d'exécution séparée aux droits système minimaux. Séparer lecture
et écriture ; restreindre dépôts, environnements, outils et services distants.
Injecter les secrets au runtime, pas dans les instructions. Ajouter les ACL ou
l'isolation VM/conteneur appropriées, puis tester les accès refusés avec cette
identité réelle : le résultat de ce laboratoire ne les remplace pas.

Le workflow du [thème 5](../05-deploiement-automatisation/README.md) fournit le
point d'intégration pour un secret dédié et des permissions GitHub minimales,
sans créer cette identité ni attribuer ses droits.

Références : [sources officielles et prérequis communs](../README.md).

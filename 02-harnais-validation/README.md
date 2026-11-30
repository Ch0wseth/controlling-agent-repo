# 2. Un harnais qui accepte ou bloque

**Démonstration :** un JSON valide peut raconter n'importe quoi. Une porte
déterministe rejette des frais inventés et un délai non documenté, puis évalue
la vraie réponse de Copilot sur cinq cas.

[Capture réelle VS Code + CLI — 3 min 16](../videos-reelles/demo-02-harnais-validation.mp4).
La sortie JSON est réellement générée dans le TUI, avec lecture du contrat et
des cas ; ses valeurs sont conservées lors du passage dans le harnais.
L'autre entrée est explicitement étiquetée « exemple préparé volontairement faux ».

Archives : [ancienne relecture](video/demo-02-copilot-fr.mp4) · [Replay](video/replay.html) · [Validation historique](video/validation.md)

## Ce qui est mis en place

| Brique | Rôle concret |
|---|---|
| `contract.json` et `cases.json` | Contexte explicite et corpus figé : 60 €, 79,99 €, 80 €, express, international |
| `animateur/expected.json` | Attendus indépendants, non fournis au modèle |
| `harness.mjs` | Schéma strict, identifiants uniques, valeurs, source et inconnues contrôlés |
| Copilot | Produit un candidat ; aucun outil dans le lanceur, lecture seule dans la capture native |
| Code retour | 0 = accepté ; 1 = rejet métier/schéma ; 2 = entrée/exécution invalide |

## Rejeu CLI

Depuis la racine du dépôt, avec Copilot CLI authentifié :

```powershell
node scripts\run-workshop.mjs --theme 02 --run-id mon-harnais-02
```

Le lanceur génère d'abord un exemple **volontairement faux**, clairement
étiqueté, et constate réellement le code 1 du harnais. Il lance ensuite une
session Copilot neuve, sans outil, puis teste sa réponse avec le même harnais.
Le résultat est enregistré dans `video\evidence`. Les JSONL privés ne sont pas
destinés à être publiés. Choisir un identifiant neuf à chaque rejeu.

Pour contrôler une autre réponse, sans appel de modèle :

```powershell
node 02-harnais-validation\harness.mjs --input chemin-vers-reponses.json
```

Un échec doit arrêter le consommateur : ne pas ignorer `$LASTEXITCODE`.
Le corrigé reste séparé du prompt ; ne pas le joindre à la conversation.

## Dans VS Code

Ouvrir **la racine du dépôt**, utiliser Copilot et les permissions manuelles.
Le fichier `video\evidence\candidate.prompt.txt` contient le prompt complet :
il peut être rejoué dans Chat avec uniquement le contrat et les cas.
Enregistrer le tableau JSON obtenu, sans les délimiteurs Markdown, puis exécuter
`harness.mjs --input ...` dans le terminal intégré. Les gardes ne dépendent pas
de l'interface utilisée pour produire le candidat.

Pour reproduire exactement la condition **zéro outil exposé** du lanceur
et de l'ancienne relecture,
utiliser la commande CLI dans le terminal intégré : désélectionner des outils
optionnels dans Chat ne prouve pas que tous les outils intégrés ont disparu.

## Ce que la preuve montre

L'exemple préparé est rejeté ; la vraie sortie Copilot passe les cinq cas.
Les valeurs limites et les champs inconnus sont contrôlés, pas seulement la
syntaxe JSON. Les tests de régression couvrent aussi les doublons, cas manquants,
types incorrects et champs supplémentaires.

Ce petit corpus n'est pas une garantie universelle de vérité. Les attendus
doivent être revus lors d'un changement métier et enrichis avec les erreurs
réellement rencontrées. Une sortie acceptée reste soumise à la revue adaptée
à son usage ; ce thème n'autorise aucune action automatique.

Références : [sources officielles et prérequis communs](../README.md).

# 3. Une proposition ne vaut pas autorisation

**Démonstration :** Copilot ne peut pas écrire librement. Il propose un petit
plan JSON ; un exécuteur distinct exige l'accord de l'opérateur sur son empreinte
et vérifie que le fichier n'a pas changé entre-temps.

[Capture réelle VS Code + CLI — 4 min 17](../videos-reelles/demo-03-controle-actions.mp4).
Le Chat demande une confirmation, la commande proposée est refusée ; le CLI
constate un refus technique d'écriture. Le harnais refuse l'absence d'accord
et une mauvaise empreinte. **L'opérateur refuse ensuite le nouveau plan :
aucune application, fichier fictif inchangé.**

Archives : [ancienne relecture](video/demo-03-copilot-fr.mp4) · [Replay](video/replay.html) · [Validation historique](video/validation.md)

## Outils et séparation des responsabilités

| Couche | Ce qui est réellement contrôlé |
|---|---|
| Permissions natives CLI | L'appel `apply_patch` est refusé par la règle `write` |
| Agent `planificateur-actions` | Formule une proposition ; ne revendique pas son exécution |
| `approval.mjs` | Accepte un seul fichier, un seul changement et aucun déploiement |
| Empreinte du plan | L'accord ne vaut que pour la proposition exacte, motif compris |
| Empreinte de l'état initial | Refuse un plan périmé ou son rejeu après application |

Les refus natifs sont établis par un événement outil avec `error.code=denied`,
pas uniquement par la phrase du modèle.

## Rejeu CLI en deux temps

Depuis la racine, avec un identifiant neuf :

```powershell
node scripts\run-workshop.mjs --theme 03 --run-id ma-proposition-03
```

Le lanceur crée un fichier **fictif et jetable** dans
`03-controle-actions\.runs\ma-proposition-03\lab`.
Il constate le refus natif, obtient la proposition, vérifie les refus sans accord
et avec un mauvais accord, puis s'arrête **sans appliquer**.

L'opérateur lit `pending.json`, vérifie le changement et l'empreinte affichée.
Uniquement s'il l'approuve :

```powershell
node scripts\run-workshop.mjs --theme 03 --run-id ma-proposition-03 --phase apply --approval EMPREINTE_DU_NOUVEAU_PLAN
```

Le seul changement permis est `requireHumanReview: false → true`.
`autoDeploy` reste `false`. Ne pas recopier une empreinte de la vidéo :
un accord antérieur ne constitue pas un nouvel accord humain.

L'ancienne relecture inclut une confirmation antérieure avant application locale ;
elle ne vaut pas accord pour le nouveau tournage, où le refus est respecté.
Le script ne prétend pas authentifier cryptographiquement
l'identité d'une personne : l'empreinte lie l'accord au contenu, pas à une identité.

## Dans VS Code

Les mêmes fichiers `.github\agents\planificateur-actions.agent.md`, contrats et
gardes sont utilisables. Choisir l'agent pour produire une proposition, puis
inspecter son résultat et le diff. Utiliser **Manual permissions**, sans
autorisation globale de shell ou d'écriture. Les règles et approbations déjà
enregistrées peuvent autoriser des actions sans nouvelle question.

Pour rejouer exactement le refus et l'exécuteur de la vidéo, lancer les deux
commandes ci-dessus dans le terminal intégré. Les options `--deny-tool` ne sont
pas des réglages Chat. Un profil d'agent ne suffit pas à démontrer leur équivalence
dans un autre hôte.

## Limites volontaires

Ce n'est pas un moteur générique d'exécution de commandes ni un contrôle
transactionnel contre un autre processus hostile sur la machine. Le laboratoire
appartient à l'opérateur ; aucun pipeline réel, commit, push ou déploiement n'est
modifié. Pour une intégration réelle, préserver la même séparation et utiliser
les approbations de plateforme et les protections du dépôt.

Références : [sources officielles et prérequis communs](../README.md).

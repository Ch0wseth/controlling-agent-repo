---
description: Regles des laboratoires de controle Copilot, themes 2 a 6.
applyTo: "02-harnais-validation/**,03-controle-actions/**,04-securite-droits/**,05-deploiement-automatisation/**,06-mcp-integrations-copilot/**,scripts/**"
---

Les scenarios ne ciblent que des donnees fictives ; leurs espaces jetables sont
les sous-dossiers `.runs`. Une proposition JSON n'est pas une autorisation.
L'executeur du theme 3 exige l'empreinte exacte du plan et verifie l'etat initial.

Executer `npm test` pour les controles deterministes. Les commandes
`scripts/run-workshop.mjs` lancent de vraies sessions Copilot facturees :
les garder distinctes des tests et utiliser un nouvel identifiant de session.

Un refus attendu doit etre observe dans les traces ; une simple affirmation du
modele ou une autre erreur d'outil ne suffit pas. Distinguer outil configure,
outil expose, outil appele et appel reussi. Rapporter les validations manquantes.

Les permissions de chaque hote doivent etre verifiees separement.
Une instruction, un profil d'agent, un worktree ou un indice MCP readOnlyHint
ne constitue pas une isolation des droits systeme ou du jeton distant.

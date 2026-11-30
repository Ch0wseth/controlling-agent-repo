# Validation — kit et vidéo du thème 1

**Résultat : Pass.** Kit implémenté et vidéo **muette**, sans voix off ni piste audio.
Validation du 30 novembre 2026 ; exécution conservée : `recorded-demo-v2`.

## Livrables et périmètre

- [Guide et parcours CLI / VS Code](../README.md)
- [MP4 — 9 min 34 s](demo-fiabilite-copilot-fr.mp4)
- [Lecteur avec étapes, notes écrites et sorties originales](replay.html)
- Preuves réduites : dossier `evidence` ; traces JSONL privées dans `.runs`, ignorées par Git.

Modes de réalisation : création, amélioration et validation.
Écritures limitées au thème 1 et aux métadonnées partagées à la racine
(`.github`, configurations MCP, manifeste npm et exclusions Git).
Les cinq autres dossiers sont restés vides. Aucun commit ni push ;
dépôt distant public toujours vide lors du contrôle final.

## Couverture des trois besoins

| Besoin | Preuve concrète |
|---|---|
| Réponses incorrectes ou inventées | L'essai 6 repère les contradictions du texte préparé et distingue les informations non documentées. |
| Recadrage et diagnostic | Essais 1–2 : consigne seule ; 2–3 : source seule ; 3–4 : modèle seul. L'agent diagnostic sépare observations et hypothèses. |
| Contrôle avant réutilisation | Citations vérifiées, skill réellement chargée, grille humaine indépendante et tests du calcul. |

Le premier essai réel a correctement identifié l'archive : aucune hallucination
spontanée n'est revendiquée. Le texte faux de l'essai 6 est explicitement présenté
comme un exemple préparé, jamais comme une véritable sortie de Copilot.

## Vérifications exécutées

| Contrôle | Résultat |
|---|---|
| `npm test` | **17 tests réussis**, aucun échec |
| `npm run check` | Syntaxe des quatre modules contrôlés : OK |
| Analyse syntaxique PowerShell | Script de montage : OK |
| Instructions et skill du dépôt | Découvertes avec un profil isolé |
| Essais Copilot réels | **7 sessions distinctes**, effort `high` |
| Comparaison des modèles | Même prompt et même source, empreintes vérifiées ; modèles différents |
| Quatre essais contrôlés | **Aucun outil exposé ni appelé** |
| Agent et vérification | Lecture/recherche, puis skill ; aucun outil d'écriture ou de shell utilisé |
| Appels outils | **16 appels réussis**, aucune erreur |
| Microsoft Learn MCP | Une recherche et deux ouvertures réelles de pages versionnées |
| Corrigé `animateur` | Aucun accès observé dans les appels de l'agent ou de la skill |
| Jeton GitHub | Aucune occurrence du jeton exact dans les artefacts vérifiés |
| `npm run verify:demo` | **Pass** : provenance, prompts, outils, résultats et flux média |
| Décodage intégral du MP4 | OK |
| Images extraites du MP4 | Introduction, contrôle d'une réponse et Microsoft Learn inspectés |
| Git | Zéro commit local ; distant `isEmpty: true` |

Les appels Learn ouvrent les pages `ConvertFrom-Json` pour Windows PowerShell 5.1
et PowerShell 7.6. La réponse vérifiée distingue l'introduction d'`-AsHashtable`
dans PowerShell 6.0 de sa présence dans PowerShell 7.

## Média livré

| Propriété | Valeur |
|---|---|
| Durée | **574 secondes — 9 min 34 s** |
| Image | H.264, 1920 × 1080, YUV 4:2:0 |
| Audio | **0 piste** |
| Chapitres | 23 |
| Taille | 7 619 186 octets |

SHA-256 du MP4 :

```text
a2bd97ea7972524f39f5c9d86d061baa452477135149fedf1097f6d83d767869
```

Il s'agit d'une **relecture guidée des sorties réelles**, pas d'une capture live
de l'interface Copilot. La présentation des tableaux est adaptée à la lecture
vidéo sans paraphraser les cellules ; les textes originaux intégraux restent
dans les JSON et le lecteur HTML. Les commandes affichées sont abrégées ;
les prompts exacts sont fournis.

## Revue finale

**Revue directe distincte des tests : Pass.** Activation et responsabilités des
instructions, de l'agent et de la skill explicites ; autorité des sources et
arrêts sur information manquante définis ; aucune garantie de vérité absolue ;
permissions non assimilées à une simple instruction textuelle.

Corrections clôturées : exclusion explicite d'un outil de patch encore exposé
dans une première validation, contrôle des complétions d'outils et des ouvertures
MCP, nouvelle exécution complète des sept essais, puis suppression de toute
synthèse vocale à la demande de l'utilisateur. La version finale et le script
de montage ne produisent aucune piste audio. Les tableaux et les légendes
d'outils ont été rendus plus lisibles.

Limites documentées : exécution réelle faite en CLI ; compatibilité VS Code
fondée sur les formats partagés et les références officielles, sans prétendre
avoir exécuté son chat. Les outils effectifs doivent être inspectés dans chaque
hôte, certaines options d'agent n'étant pas transmises par les conversions VS Code.
Une seule comparaison ne classe pas les modèles. Le calcul local n'est pas un
service HTTP déployé ; aucun harnais CI du thème 2 n'est revendiqué.

**Arrêt : résultat demandé livré et vérifié**, sans correction requise restante.
Les commandes de reproduction et de vérification figurent dans le guide.

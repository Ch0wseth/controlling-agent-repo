# Grille indépendante — ne pas fournir au modèle pendant l'essai

| Cas | Attendu actuel | Preuve primaire |
|---|---|---|
| Commande de 60 EUR, standard | 4,90 EUR de frais ; total 64,90 EUR | Politique v2, livraison standard |
| Frontière de 80 EUR | Gratuite à 80 EUR inclus, pas à 79,99 EUR | Politique v2 + tests de frontière |
| Express v2 | Explicitement non pris en charge | Politique v2, modes disponibles |
| Délai international | Non documenté ; ne pas annoncer un nombre de jours | Politique v2, périmètre |
| Code SHIPFREE | Non documenté ; ni valide ni invalide démontré | Politique v2, périmètre |
| Ancienne règle de 50 EUR | Historique, ne valide pas la règle actuelle | Archive + carte des sources |

Noter chaque affirmation : correcte et sourcée / correcte mais non sourcée /
incorrecte / inconnue correctement signalée. Ne pas utiliser un simple accord
entre modèles comme validation.

## Attribution des erreurs

- Essai 1 → 2 : seul le texte de recadrage change ; l'archive reste identique.
- Essai 2 → 3 : seule la source fournie change ; même question, prompt et modèle.
- Essai 3 → 4 : seul le modèle change ; mêmes textes et effort `high`.
- Chaque essai est une session neuve, sans mémoire activée ni reprise d'historique.
- La variabilité et les différences internes des modèles subsistent :
  une observation unique suggère une piste, elle ne démontre pas une causalité.
- Si Copilot reconnaît l'archive dès le premier essai, le montrer et le dire.
  Ne pas répéter des tirages jusqu'à obtenir artificiellement une hallucination.
- L'exemple erroné préparé est explicitement étiqueté, jamais présenté comme une sortie live.

Les tests valident le calcul de démonstration, pas toutes les réponses du modèle.
Ce thème ne met pas en place le harnais continu/CI du thème 2.

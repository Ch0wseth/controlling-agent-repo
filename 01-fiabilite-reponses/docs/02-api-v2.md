# Contrat illustratif ContosoShip API v2

Statut : ACTUEL. Version : v2.

L'opération illustrée est `POST /v2/delivery/quote`.
Entrée : `subtotalCents` (entier positif ou nul) et `mode` (`standard`).
Sortie : `subtotalCents`, `shippingCents`, `totalCents`, `currency` (`EUR`).
Un autre mode est rejeté ; aucun mode alternatif n'est déduit de son nom.
Un montant négatif, non entier ou non numérique est rejeté.

Le dépôt implémente uniquement la fonction de calcul, dans `src/delivery.mjs`.
Il ne contient pas de serveur HTTP ni d'endpoint déployé.
Les tests locaux de calcul ne prouvent ni le délai réel ni le comportement d'un service externe.

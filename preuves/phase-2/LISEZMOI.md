# Preuves de la phase 2 : usage quotidien à deux

> Mise à jour FRP-25 (2026-11-29) : la feuille est devenue une vue des menus existants. Les parcours de cette phase ont été réécrits contre les menus et rejoués, et les captures de ce dossier régénérées : elles montrent l'application d'aujourd'hui (aliments écrits « croquettes » et « pâtée », repas Matin, Midi, Soir, six entrées de navigation). Les chiffres de tests ci-dessous sont ceux de la clôture de FRP-16 ; les résultats actuels sont dans `JOURNAL.md`, partie FRP-25.

Captures du foyer de démonstration (Camille, Alex) et du foyer voisin (Dominique), thème clair, aux trois largeurs (390, 820, 1440).

Tests à la clôture de la phase :

- API : `php artisan test`, 410 tests verts.
- Front : lint 0 erreur, types 0 erreur, 87 tests unitaires verts.
- Parcours navigateur : 63 verts (phases 0 et 1 rejouées, acceptation, phase 2, hors ligne, captures).

| Lot | Ce qui a été vérifié | Parcours | Captures |
|---|---|---|---|
| Rejoindre le foyer par un lien | Camille obtient un lien depuis « Plus », « Mon foyer ». Sans compte : prénom, e-mail, mot de passe, puis la feuille du foyer, en moins d'une minute. Avec compte : déjà connecté (un bouton) ou non (« J'ai déjà un compte », connexion, retour sur l'invitation). Lien coupé : refusé avec un message clair | `phase-2/a-deux.spec.ts`, trois premiers parcours | `rejoindre/` |
| « C'est fait » | Coche par ligne et par repas, prénom et heure affichés ; visible chez l'autre personne en moins de 30 secondes (rafraîchissement toutes les 15 secondes) ; annulation ; « Tout est donné » annulable ; le repas suivant repart à zéro ; la veille est consultable, en lecture seule | parcours 4 et 5 | `cest-fait/` |
| Trace des modifications | « Était 400 g, changé par Camille aujourd'hui » dans le pavé ; liste « Ce qui a changé » sur la ligne : ancienne valeur, nouvelle, par qui, quand | parcours 6 | `trace/` |
| Sans réseau | Coches et quantité faites réseau coupé : mention « en attente » et compteur ; envoi au retour du réseau ; une seule coche et une seule modification côté serveur | `acceptation/feuille-papier.offline.spec.ts`, `phase-2/sans-reseau.offline.spec.ts` | `sans-reseau/` |
| Règles d'accès | Une policy par ressource, appelée dans chaque contrôleur ; tests API seulement | `tests/Feature/Access/` (77 tests) | sans capture |
| Rappel de repas non coché | Désactivé par défaut ; une fois activé par la personne, un bandeau apparaît quand l'heure du repas est passée et disparaît quand le repas est coché | parcours 7 | `rappel/` |

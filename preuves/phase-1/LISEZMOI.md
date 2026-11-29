# Preuves de la phase 1 : remplacer la feuille

> Mise à jour FRP-25 (2026-11-29) : la feuille est devenue une vue des menus existants. Les parcours de cette phase ont été réécrits contre les menus et rejoués, et les captures de ce dossier régénérées : elles montrent l'application d'aujourd'hui (aliments écrits « croquettes » et « pâtée », repas Matin, Midi, Soir, six entrées de navigation). Les chiffres de tests ci-dessous sont ceux de la clôture de FRP-16 ; les résultats actuels sont dans `JOURNAL.md`, partie FRP-25.

Toutes les captures montrent le foyer de démonstration (Camille tient la feuille, Alex exécute), en thème clair.
Largeurs : téléphone 390, tablette 820, ordinateur 1440. Chaque capture existe aux trois largeurs.

Tests à la clôture de la phase :

- API : `php artisan test`, 322 tests verts.
- Front : lint 0 erreur, types 0 erreur, 80 tests unitaires verts (`src/__tests__/sheet/` pour la feuille).
- Parcours navigateur : `pnpm exec playwright test` dans `apps/web`, 46 verts (phase 0 rejouée, phase 1, acceptation, hors ligne, captures).
- Sans réseau : les parcours `*.offline.spec.ts` tournent contre l'application construite (`pnpm build && pnpm preview`, port 4481), car le service worker n'existe pas en mode développement.

La lisibilité est mesurée dans la page par les parcours (`legibilityProblems`) : tout texte visible fait au moins 16 px, toute zone tactile au moins 44 px, tout contraste de texte au moins 4,5:1. La liste des manquements doit être vide.

| Lot | Ce qui a été vérifié | Parcours | Captures |
|---|---|---|---|
| Les sept lignes | Les sept lignes viennent des menus de chaque animal : les animaux au même menu sont réunis seuls (« Pepper & Salt », « 8 chats ») ; aliment, note, ordre, suspension | `acceptation/feuille-papier.spec.ts` A2 à A6 | `ouverture/`, `lignes/` |
| Ouverture | Sans rien toucher : sept lignes visibles sans défiler sur téléphone, qui, combien, quoi ; totaux croquettes 1180 g et pâtée 600 g ; affichage en moins de 5 secondes | `phase-1/feuille.spec.ts` « à l'ouverture » | `ouverture/` |
| Changer une quantité | 3 touchers (la quantité, un pas, valider), moins de 10 secondes, pavé intégré sans clavier du téléphone, totaux mis à jour tout de suite, « Annuler » qui remet l'ancienne valeur | « changer une quantité », « taper une valeur au pavé », A8 | `quantite/` |
| Ajouter, suspendre, réordonner | Depuis le même écran ; un menu se suspend au lieu de se retirer (annulable) ; la ligne suspendue reste visible, hors totaux ; l'ordre est propre à chaque personne et tient après rechargement | « ajouter un menu, suspendre, reprendre, annuler une suspension et réordonner », « modifier l'aliment, la note et les animaux d'une ligne » | `lignes/` |
| Réglages par personne | Regroupement par animal, par aliment, par repas ; ordre ; taille du texte ; totaux et coches affichés ou non ; enregistrés sur le compte (retrouvés sur un autre appareil) ; Alex garde les siens | « réglages d'affichage » | `reglages/` |
| Lisibilité | Mesure dans la page sur la feuille, le pavé, l'éditeur, les réglages et « Plus » ; aucun reste d'anglais ni de gabarit | « lisibilité », « plus aucun reste d'anglais » | `lisibilite/`, toutes |
| Vrais états | Chargement, feuille vide, panne de réseau sans rien en mémoire, erreur du serveur et dernière feuille connue sont cinq écrans différents ; une panne ne s'affiche jamais comme une liste vide | « vrais états » | `etats/` |
| Installable, session, hors ligne | Manifeste au nom de Gaston, icônes, service worker actif ; réseau coupé puis application rouverte : session toujours ouverte, dernière feuille affichée avec sa date | `phase-1/installable.offline.spec.ts` | `etats/2-sans-reseau-derniere-feuille-connue-*` |
| 14 cas d'acceptation | A1 à A14 de l'audit qualité, tous verts. Aucun ne portait sur l'impression | `acceptation/feuille-papier.spec.ts`, `acceptation/feuille-papier.offline.spec.ts` (A12) | sans capture propre |

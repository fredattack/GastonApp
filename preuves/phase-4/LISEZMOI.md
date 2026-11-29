# Preuves de la phase 4 : ouverture, sans la vitrine

> Mise à jour FRP-25 (2026-11-29) : la feuille est devenue une vue des menus existants. Les parcours de cette phase ont été réécrits contre les menus et rejoués, et les captures de ce dossier régénérées : elles montrent l'application d'aujourd'hui (aliments écrits « croquettes » et « pâtée », repas Matin, Midi, Soir, six entrées de navigation). Les chiffres de tests ci-dessous sont ceux de la clôture de FRP-16 ; les résultats actuels sont dans `JOURNAL.md`, partie FRP-25.

Captures aux trois largeurs (390, 820, 1440), thème clair. Le foyer « Maud » est créé par le parcours lui-même.

| Lot | Ce qui a été vérifié | Parcours | Captures |
|---|---|---|---|
| Inscription d'un nouveau foyer | Depuis l'écran de connexion : trois champs, puis la feuille vide, puis trois lignes ajoutées et leurs totaux ; le tout en moins de deux minutes (le parcours automatisé le fait en quelques secondes) ; refus expliqués en français | `phase-4/ouverture.spec.ts`, deux premiers parcours | `inscription/` |
| Suppression de compte et de foyer | Mot de passe demandé ; mauvais mot de passe : rien n'est supprimé ; compte supprimé : la feuille reste aux autres ; foyer supprimé par la personne responsable : données effacées, l'autre personne garde un compte avec une feuille vide, le foyer voisin n'est pas touché ; l'appareil oublie la feuille | parcours 3, 4 et 5 ; API : `tests/Feature/Account/AccountDeletionTest.php` (8 tests) | `suppression/` |
| Revue du cloisonnement | Un cas par route de l'API (82 routes) : non connecté refusé ; une personne d'un autre foyer ne voit rien et ne change rien, vérifié par comparaison complète des données du foyer visé avant et après | API : `tests/Feature/Isolation/EveryRouteIsolationTest.php` (78 tests) ; navigateur : parcours 1 et « deux foyers en base » de la phase 0 | sans capture |

Hors périmètre, non commencé : vitrine, paiement, application mobile native, recrutement de foyers d'essai.

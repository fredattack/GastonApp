# Preuves de la phase 0 : assainir

Toutes les captures montrent le foyer de démonstration (Camille, Alex) ou le foyer voisin (Dominique), en thème clair.
Largeurs : téléphone 390, tablette 820, ordinateur 1440.

Tests à la clôture de la phase :

- API : `php artisan test` vert (voir le journal pour le décompte).
- Front : lint 0 erreur, types 0 erreur, 30 tests unitaires verts.
- Parcours navigateur : `pnpm exec playwright test` dans `apps/web`, 6 parcours et 3 séries de captures verts.

| Lot | Ce qui a été vérifié | Largeurs | Captures |
|---|---|---|---|
| Étape 0 | Application ouverte et connectée avec le compte de Camille | 390 | `etape-0/` |
| Cloisonnement par foyer | Deux foyers en base : chacun ne voit que ses repas sur toutes les pages, aucune page ne plante, cocher ou modifier la ration du voisin est refusé | parcours sur 390 | `navigation/ancien-suivi-*` |
| Foyer et propriétaire imposés | Un animal créé par le formulaire arrive dans le foyer de la personne connectée | parcours sur 390 | `animaux/liste-*` |
| Formulaire animal | Création et modification par le formulaire, nom avec accent et « & », race et date de naissance laissées vides | 390, 820, 1440 | `animaux/formulaire-*`, `animaux/liste-*` |
| Connexion | Connexion par le formulaire, message en français si le mot de passe est faux | 390, 820, 1440 | `connexion/` |
| Navigation réduite | Deux entrées : « La feuille » (d'abord « Repas », avant la phase 1) et « Plus ». Assistant, micro, calendrier, santé et page de démonstration sont derrière « Plus » ; plus de champ de recherche ni de micro sur l'écran d'ouverture ; rien ne déborde | 390, 820, 1440 | `navigation/` |
| Routes absentes | En parcourant toutes les pages, aucun appel à l'API ne reçoit 404 ou 405 | parcours sur 390 | sans capture |

Limite connue de l'outil : le Chromium sans écran affiche le champ date natif au format `mm/dd/yyyy` quel que soit le réglage de langue. Sur un vrai téléphone, ce champ suit la langue de l'appareil.

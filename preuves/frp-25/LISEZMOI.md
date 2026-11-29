# Preuves FRP-25 : la feuille comme vue des menus existants

Captures prises par `apps/web/tests/e2e/frp-25/preuves.captures.spec.ts`, aux trois largeurs (téléphone 390, tablette 820, ordinateur 1440), thème clair, foyer de démonstration. Chaque capture a été regardée ; rien ne déborde (contrôle automatique de la largeur à chaque écran) et aucune ne dépasse 300 Ko.

Parcours : `apps/web/tests/e2e/frp-25/vue-des-menus.spec.ts` (12 parcours) et `navigation.spec.ts` (4 parcours). Le micro du navigateur et le modèle de langage sont remplacés par des doublures ; tout le reste (envoi, confirmation, écriture des menus et des repas, relecture de la feuille) est réel.

| Dossier | Ce qui est montré | Parcours qui le prouve |
|---|---|---|
| `vue-des-menus/` | La feuille calculée à partir des menus : sept lignes, « Pepper & Salt » et « 8 chats » réunis seuls, totaux par aliment (croquettes 1180 g, pâtée 600 g), repas cochés avec le prénom et l'heure, onglet du soir, quantité d'un groupe, modification d'un menu, rangement par aliment | « la feuille lit les menus existants », « un menu enregistré par l'écran des repas d'avant apparaît sur la feuille, et inversement », « ajouter un menu depuis la feuille écrit le menu de l'animal » |
| `voix/` | Le micro sur l'écran des repas ; « Zorro mange 120 grammes de croquettes matin et soir » : confirmation à l'écran, puis la ligne Zorro sur la feuille sans autre saisie ; « J'ai nourri les chiens ce matin » : les lignes des chiens cochées | « un menu créé à la voix apparaît sur la feuille sans autre saisie », « un menu modifié à la voix change la ligne et les totaux », « une demande de menu refusée à l'écran ne change rien », « cocher sur la feuille et dire "j'ai nourri les chiens ce matin" produisent le même enregistrement », « un repas coché sur la feuille est coché sur l'écran par animal, et l'assistant le sait » |
| `ecran-des-repas/` | Le réglage « Mon écran des repas » (la feuille, ou par animal), l'écran par animal à l'ouverture, le retour à la feuille | « chaque personne choisit son écran des repas dans les réglages », « le choix de l'écran suit la personne sur un autre appareil », « un micro est sur l'écran des repas, quel que soit l'écran choisi » |
| `navigation/` | Les six entrées directes (Repas, Animaux, Assistant, Agenda, Santé, Plus), l'assistant vocal au centre, sur chacun des six écrans | « les écrans existants sont en accès direct et l'assistant vocal est au centre », « la même navigation suit la personne sur les anciens écrans », « "Plus" ne cache plus aucun écran du quotidien » |
| `ecrans-existants/` | Repas par animal, fiche d'un animal, formulaire d'animal, profil, foyer, compte, historique, réserves, gardien et vacances | « chaque écran existant s'ouvre sans image ni icône manquante » (19 écrans ouverts) |
| `mur-gardien/` | Le mode mur et la page du gardien, lus dans les mêmes menus, avec une coche faite par le gardien | « ce que la feuille savait faire reste possible » |

## Ce qui a été vérifié à l'œil

- 390 px : les sept lignes, les totaux et la barre du bas tiennent sans défiler ; les libellés de la barre ne se touchent pas (« Plus » y est une icône seule, nommée pour les lecteurs d'écran) ; le bouton rond de l'assistant est au centre.
- Une ligne cochée garde son nom entier et « Camille, 9 h 12 » en entier : la pastille de l'aliment se réduit alors à un point de couleur.
- Mode mur sur téléphone : le nom de la ligne n'est plus coupé (l'aliment y est un point de couleur ; il est écrit en toutes lettres à partir de 640 px).
- 820 px et 1440 px : la barre du bas (tablette) et la colonne de gauche (ordinateur) portent les mêmes six entrées dans le même ordre.
- Écran « Santé » : les accents manquants (« événement », « à jour », « activité ») sont rétablis.

## Limites connues

- Trois photos d'exemple de la page de démonstration des composants viennent d'un site extérieur que la machine de la session ne peut pas joindre. Ce sont les seules ressources non chargées ; aucune image ni icône de l'application ne manque.
- Les champs de date des formulaires affichent le format du navigateur de la session.

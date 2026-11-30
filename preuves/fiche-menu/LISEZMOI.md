# Preuves : l'onglet Alimentation de la fiche d'un animal affiche son menu

Captures prises par `apps/web/tests/e2e/fiche-menu/fiche-menu.captures.spec.ts`, aux trois largeurs (téléphone 390, tablette 820, ordinateur 1440), thème clair, foyer de démonstration. Le micro du navigateur et le modèle de langage sont remplacés par des doublures ; tout le reste (envoi, confirmation, écriture des menus, relecture) est réel. Rien ne déborde dans l'onglet (contrôle automatique de la largeur avant chaque capture).

Parcours : `apps/web/tests/e2e/fiche-menu/fiche-menu.spec.ts` (5 parcours).

| Capture | Ce qui est montré | Parcours qui le prouve |
|---|---|---|
| `1-avec-menu` | Fiche de Marley, onglet Alimentation : pâtée, matin 220 g, soir 220 g, 440 g par jour ; accès « Dicter », « Ajouter », « Modifier », lien vers la feuille | « un menu dicté pour Zorro apparaît sur la feuille et dans son onglet Alimentation, avec la même quantité » |
| `2-modifier-le-menu` | L'écran de modification de la feuille, ouvert depuis la fiche : « Pour Marley », sans choix d'animal ni ordre des lignes | « depuis l'onglet, on dicte et on modifie le menu : la feuille suit, au centième près » |
| `3-menu-suspendu` | Le même menu suspendu : pastille « Suspendu », quantités toujours lisibles, « Reprendre » | « un menu suspendu reste lisible dans l'onglet, marqué "Suspendu", et se reprend » |
| `4-un-menu-en-service-un-menu-suspendu` (et `-suite`) | Lewis : croquettes du soir en service, avec sa note ; pâtée du matin suspendue, rangée après | même parcours |
| `5-sans-menu` | Zorro sans menu : état vide, « Créer son menu », « Dicter son menu » | « un animal sans menu montre un état vide et l'accès pour créer son menu » |
| `6-creer-son-menu` | Création du menu depuis la fiche, pour Zorro seulement | même parcours |
| `7-dicter-son-menu` | Dictée depuis la fiche : « Zorro mange 120 grammes de croquettes le matin », confirmation à l'écran | « depuis l'onglet, on dicte et on modifie le menu » |
| `8-menu-dicte-dans-la-fiche` | Le menu dicté dans l'onglet : croquettes, matin, 120 g | « un menu dicté pour Zorro… » |
| `9-le-meme-menu-sur-la-feuille` | La feuille : ligne Zorro, croquettes, 120 g, la même quantité | même parcours |

## Ce qui a été vérifié à l'œil

- Téléphone 390 : le titre, les deux accès et un menu de deux repas tiennent au-dessus de la barre du bas ; les boutons font toute la largeur ; rien n'est coupé.
- Menu suspendu : fond et bordure en pointillés, pastille « Suspendu », quantités en gris mais lisibles, phrase « Ce menu n'est plus sur la feuille ni dans les totaux ».
- Ordinateur 1440 : deux menus côte à côte, la quantité reste près du nom du repas.
- La quantité de Zorro est « 120 g » dans l'onglet (capture 8) et sur la feuille (capture 9).

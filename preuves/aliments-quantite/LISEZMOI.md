# Preuves : quantité par animal ou pour le groupe, et aliments du foyer

Captures prises par `apps/web/tests/e2e/aliments-quantite/aliments-quantite.captures.spec.ts`, aux trois largeurs (téléphone 390, tablette 820, ordinateur 1440), thème clair, foyer de démonstration avec six aliments. Rien ne déborde (contrôle automatique de la largeur avant chaque capture).

Parcours : `apps/web/tests/e2e/aliments-quantite/aliments-quantite.spec.ts` (5 parcours). Le micro et le modèle de langage sont des doublures ; tout le reste est réel.

| Capture | Ce qui est montré | Parcours qui le prouve |
|---|---|---|
| `1-quantite-par-animal` | Éditeur du menu des 8 chats : choix « Par animal », champ « Grammes par repas, par animal », 50, et dessous « Soit 400 g par repas pour les 8 animaux. » | « 50 g par animal pour le groupe de 8 chats font 400 g au total ; le choix est retenu à la réouverture » |
| `2-quantite-pour-tout-le-groupe` | Le même éditeur sur « Pour tout le groupe » : 400, « Soit 50 g par repas pour chacun des 8 animaux. » | « 400 g pour tout le groupe de 8 chats font 50 g par animal… » |
| `3-aliments-du-foyer` | « Quel aliment ? » : le champ de recherche, les aliments du foyer (la marque suit le nom quand le nom ne la dit pas), « Ajouter un aliment » | « un aliment ajouté avec sa marque sur un animal est proposé ensuite sur un autre… » |
| `4-recherche-d-un-aliment` | La recherche « royal » ne garde que Royal Canin Medium Adult et propose d'ajouter « royal » | même parcours |
| `5-ajouter-un-aliment-avec-sa-marque` | L'ajout : nom, marque facultative, type (Croquettes, Pâtée, Autre) | même parcours |
| `6-dur-existe-deja` | « dur » saisi alors que « Dur » existe : « "Dur" est déjà dans vos aliments : c'est lui qui sera utilisé. » | « "Dur" puis "dur" ne font qu'un aliment » |
| `7-la-feuille-400-g-pour-le-groupe-50-g-chacun` | La feuille après enregistrement : 8 chats, royal canin medium adult, 400 g, et le total par aliment | parcours des 50 g par animal |
| `8-un-animal-seul-pas-de-choix` | Éditeur du menu de Marley : « Grammes par repas », sans choix | « pour un animal seul, pas de choix : ni sur sa ligne, ni dans sa fiche » |
| `9-fiche-onglet-alimentation` | Fiche d'Azur, onglet Alimentation : Royal Canin Medium Adult, matin, 50 g | même parcours |
| `10-fiche-modifier-le-menu` | Modifier depuis la fiche : pas de choix de quantité, les aliments du foyer proposés | même parcours |

## Ce qui a été vérifié à l'œil

- Téléphone 390 : captures 1, 3, 5, 6, 7, 9 et 10. Le choix tient sur une ligne, la quantité calculée est sous le champ, les noms longs d'aliments tiennent sur une ligne, le panneau d'ajout est encadré en pointillés.
- Tablette 820 : capture 5. Ordinateur 1440 : capture 1.
- Sur la feuille, le nom d'un aliment long est coupé (« royal canin med… ») dans la ligne, et entier dans le total du bas : c'est la largeur prévue de l'étiquette, inchangée.

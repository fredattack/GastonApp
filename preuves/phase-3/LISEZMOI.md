# Preuves de la phase 3 : confort

> Mise à jour FRP-25 (2026-11-29) : la feuille est devenue une vue des menus existants. Les parcours de cette phase ont été réécrits contre les menus et rejoués, et les captures de ce dossier régénérées : elles montrent l'application d'aujourd'hui (aliments écrits « croquettes » et « pâtée », repas Matin, Midi, Soir, six entrées de navigation). Les chiffres de tests ci-dessous sont ceux de la clôture de FRP-16 ; les résultats actuels sont dans `JOURNAL.md`, partie FRP-25.

Captures du foyer de démonstration, thème clair, aux trois largeurs (390, 820, 1440), plus la tablette en paysage (1180) pour le mode mur.

| Lot | Ce qui a été vérifié | Parcours | Captures |
|---|---|---|---|
| Mode mur | Plein écran sans navigation ; les sept lignes et les totaux tiennent sans défiler ; texte des lignes d'au moins 36 px sur tablette ; une coche faite ailleurs apparaît seule en moins de 30 secondes ; coches au doigt ; l'écran reste allumé si l'appareil le permet | `phase-3/confort.spec.ts` « mode mur » | `mur/` |
| Lien de lecture du gardien | Ouvert sans compte en moins de 15 secondes ; chaque repas écrit en clair avec sa quantité ; lecture seule par défaut ; le lien coupé cesse de marcher tout de suite | « lien de lecture pour un gardien » | `gardien/` |
| Mode vacances | Consignes écrites par le foyer, modifiables après coup ; si le foyer l'autorise, le gardien coche et le foyer le voit sur sa feuille (« La voisine, 13 h 26 ») ; le droit de cocher se retire | « mode vacances » | `gardien/` |
| Historique et réserves | 30 jours : tout donné, en partie, rien de coché, et par qui ; réserves : « il reste environ N jours », recalculé quand une ration change | « historique des 30 derniers jours et estimation des réserves » | `historique/`, `reserves/` |
| Assistant | Une modification de ration affiche « Confirmer » et « Ne rien changer » ; rien ne part sans « Confirmer » ; le plafond du jour s'affiche en clair. Le modèle n'est jamais appelé dans ces parcours | deux parcours « assistant » ; API : `tests/Feature/Ai/AiSafeguardsTest.php` (15 tests) | `assistant/` |
| Ménage | Voir le journal : fichiers et dépendances retirés, suites rejouées | suites complètes | sans capture |

Le mode mur sur téléphone (390) est lisible mais ce n'est pas son usage : la capture sert à montrer que rien ne déborde.

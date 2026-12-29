# CLAUDE.md : application mobile

Expo SDK 58, Expo Router, TypeScript strict. Voir `README.md` pour lancer et vérifier.

- `app/` : les écrans, un fichier par route. `src/` : le reste (`@/` pointe dessus).
- Appels à l'API : fabriques de `@gastonapp/shared/api/*`, branchées sur axios dans `src/api/client.ts`.
- Types et calculs : `@gastonapp/shared`. Ce paquet ne touche ni au DOM, ni à `localStorage`, ni à React Native.
- Jeton de connexion : trousseau du téléphone (`src/auth/storage.ts`), jamais ailleurs.
- Feuille, coches et file hors ligne : `SheetEngine` (`@gastonapp/shared/utils/sheetEngine`), le même moteur que le web. `src/sheet/useSheet.ts` ne fait que l'afficher.
- Mémoire hors ligne : SQLite (`src/device/localStore.ts`), vidée à la déconnexion et au changement de foyer.
- Interface : composants de `src/ui/kit.tsx`, couleurs de `src/ui/theme.ts` (les mêmes que la feuille du web). Textes en français, 16 px au moins, zones tactiles de 44 px au moins.
- Versions des paquets Expo : `npx expo install`, jamais à la main.

# CLAUDE.md : application mobile

Expo SDK 58, Expo Router, TypeScript strict. Voir `README.md` pour lancer et vérifier.

- `app/` : les écrans, un fichier par route. `src/` : le reste (`@/` pointe dessus).
- Appels à l'API : fabriques de `@gastonapp/shared/api/*`, branchées sur axios dans `src/api/client.ts`.
- Types et calculs : `@gastonapp/shared`. Ce paquet ne touche ni au DOM, ni à `localStorage`, ni à React Native.
- Jeton de connexion : trousseau du téléphone (`src/auth/storage.ts`), jamais ailleurs.
- Feuille, coches et file hors ligne : `SheetEngine` (`@gastonapp/shared/utils/sheetEngine`), le même moteur que le web. Un seul moteur pour toute l'app, tenu par `src/sheet/SheetProvider.tsx` : les onglets restent montés, et deux moteurs enverraient deux fois la même file. Un écran le lit avec `useSheet({ date, petId })`.
- Règles des soins, menus et animaux : `@gastonapp/shared/utils/{care,menuForm,pets,today}`, communes au web. Un soin ne se coche qu'avec du réseau, comme sur le web.
- Une seule fenêtre ouverte à la fois (`src/ui/BottomSheet.tsx`) : iOS n'en ouvre pas deux à la suite. Son contenu change.
- Mémoire hors ligne : SQLite (`src/device/localStore.ts`), vidée à la déconnexion et au changement de foyer.
- Interface : composants de `src/ui/kit.tsx`, couleurs de `src/ui/theme.ts` (les mêmes que la feuille du web). Textes en français, 16 px au moins, zones tactiles de 44 px au moins.
- Versions des paquets Expo : `npx expo install`, jamais à la main.
- Notifications : tout passe par `src/push/PushProvider.tsx`. Le serveur envoie quand il le peut ; sinon le téléphone programme (`planPhoneReminders`), jamais les deux à la fois. `expo-notifications` ne s'importe que dans `src/push/phone.ts` (`phone.web.ts` pour l'aperçu).
- Calendrier : `@gastonapp/shared/{api,utils}/calendar`. Une date calculée d'une série n'a pas d'`id` : elle se désigne par `master_id` et son jour. Après une modification, prévenir `usePush().calendarChanged()` pour replanifier les rappels.
- Calendrier, réserves et historique se lisent avec du réseau (`src/api/useLoaded.ts`) ; seule la feuille est gardée hors ligne.
- Assistant : règles dans `@gastonapp/shared/utils/assistant`. Seul `executed` autorise à dire que c'est fait ; sans réponse du serveur, ne prétendre ni que c'est noté, ni que rien ne l'est.
- Dictée : `src/voice/speech.ts` vaut `null` sans le module natif (Expo Go, aperçu, Jest) ; ne jamais importer `expo-speech-recognition` ailleurs, il ferait échouer tout l'écran.
- Abonnement : le serveur seul dit si le foyer a payé (`/subscription`), jamais le téléphone. Un refus 402 porte un message prêt à afficher (`errorText`).
- Caisse : `src/billing/till.ts` vaut `null` sans clé ou sans le module natif ; ne jamais importer `react-native-purchases` ailleurs. Rester en version 11 de ce module : la 12 ne s'installe plus par CocoaPods, et l'app iOS ne se construit pas. Aucun prix dans le code.
- Accord avant l'assistant : `src/assistant/consent.ts`. Aucune phrase ne part avant. La société est `AI_COMPANY` (`@gastonapp/shared/utils/assistant`), à changer en même temps que `AI_PROVIDER` sur le serveur.
- `react-native-reanimated` et `react-native-worklets` ne servent qu'à Expo Router. Ils sont déclarés pour rester aux versions d'Expo (`expo/bundledNativeModules.json`) : à changer avec le SDK, jamais seuls.
- Connexion et inscription : `Stack.Protected` change d'écran tout seul quand la personne change. Ne pas naviguer en plus : l'accueil s'ouvrirait deux fois et iOS resterait sur celui qui est fermé. « Retour » passe par `useGoBack`.
- Relire à chaque affichage d'un écran : `useWhileFocused` (`src/ui`), jamais `useFocusEffect` d'Expo Router, dont l'événement se perd sur iOS quand la connexion ouvre les onglets.
- Ligne qui met un nom à côté de boutons : `useStacked` et `maxFontSizeMultiplier` (`src/ui/textSize.ts`), pour rester lisible aux très grandes tailles de texte.

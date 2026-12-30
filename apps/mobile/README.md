# Gaston, l'application mobile

Application iOS et Android (Expo SDK 58, React Native, Expo Router). Elle partage types, calculs et appels à l'API avec le web, par `@gastonapp/shared`.

## Lancer

Il faut Node 22.13 ou plus récent (`nvm use` lit le `.nvmrc` de ce dossier).

Depuis `front/` (ou la racine de GastonApp) :

```bash
pnpm install
cp apps/mobile/.env.example apps/mobile/.env.local
pnpm --filter @gastonapp/mobile start
```

Adapter l'adresse de l'API dans `.env.local`, puis scanner le QR code avec Expo Go.

Sur un vrai téléphone, `localhost` désigne le téléphone : mettre l'adresse IP du Mac dans `EXPO_PUBLIC_API_URL`, et lancer l'API avec `php artisan serve --host=0.0.0.0 --port=3008`.

## Vérifier

```bash
pnpm --filter @gastonapp/mobile lint
pnpm --filter @gastonapp/mobile type-check
pnpm --filter @gastonapp/mobile test
```

`pnpm --filter @gastonapp/mobile web` ouvre un aperçu dans le navigateur, pour le développement seulement.

## Essayer le hors ligne

- Mode avion, application ouverte : cocher, la ligne passe « en attente » ; au retour du réseau, l'autre téléphone voit la coche.
- Fermer puis rouvrir sans réseau : avec Expo Go, le code vient du Mac, donc laisser le Wi-Fi et arrêter seulement l'API (`php artisan serve`).

## Notifications

Deux façons de prévenir, selon ce que le téléphone permet (`src/push/phone.ts`) :

- **Par le serveur**, dès que l'application est construite avec un projet Expo (`extra.eas.projectId`) et les clés d'envoi d'Apple et de Google. Il sait qui a coché quoi, donc il ne prévient que si c'est utile. Il faut que la file et le planificateur de Laravel tournent.
- **Par le téléphone lui-même**, dans Expo Go : il programme les rappels d'aujourd'hui et de demain d'après la dernière feuille lue, et les rendez-vous des deux prochaines semaines. Une coche faite sur un autre téléphone n'annule le rappel qu'à la prochaine ouverture.

Pour essayer : Plus, « Notifications », « Recevoir un essai », puis verrouiller le téléphone.

## Mode mur

Plus, « Mode mur » : la feuille en plein écran sur une tablette, qui ne s'éteint pas tant que l'écran est ouvert. Le texte grandit avec la tablette et rétrécit avec le nombre de lignes.

## Assistant et dictée

L'assistant s'ouvre par le micro d'Aujourd'hui et des Repas, ou depuis Plus. La dictée utilise la reconnaissance vocale du téléphone (`expo-speech-recognition`), absente d'Expo Go : il faut une application construite (`npx expo run:ios` ou `run:android`). Dans Expo Go, on écrit, ou on dicte avec le micro du clavier.

Contre une API locale, `APP_ENV=e2e` simule l'assistant sans appeler de fournisseur, et le cache doit durer entre deux requêtes (`CACHE_STORE=file` ou `database`, pas `array`) : c'est lui qui garde la demande à confirmer.

## Abonnement

Un abonnement par foyer, acheté par une personne dans l'App Store ou Google Play, par RevenueCat (`react-native-purchases`). Il est éteint : le serveur ouvre la vente à la date de `SUBSCRIPTION_OPENS_ON`. Avant, l'application n'en parle pas et rien n'est fermé.

Pour vendre, il faut un abonnement créé dans chaque magasin, un projet RevenueCat avec un droit nommé `gaston` et une offre courante, puis `EXPO_PUBLIC_REVENUECAT_IOS_KEY` et `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (clés publiques) dans une application construite. Sans clé, ou dans Expo Go, la page dit que l'achat n'est pas disponible. Les prix viennent du magasin, jamais du code.

## Construire et publier

`eas.json` décrit trois versions, construites par Expo (EAS) :

- `simulateur` : simulateur iOS, contre l'API locale.
- `production` : TestFlight, test interne de Google Play, puis les magasins. C'est la même version du test à la vente, contre `https://api.gaston.pet`.
- `android-direct` : la même, en fichier à installer sans passer par Google Play.

Le projet Expo est relié (`extra.eas.projectId` dans `app.json`). Pour TestFlight, il faut un compte Apple Developer actif : le premier envoi crée la fiche dans App Store Connect avec le nom, la langue et la référence écrits dans `submit.production.ios`. L'identifiant `com.gastonapp.mobile` ne se change plus après la première publication.

Aucun secret dans `eas.json` : ce dossier est publié. Les clés de RevenueCat vont dans les variables d'environnement `production` du projet Expo.

`app.json` porte les déclarations de confidentialité d'Apple. Toute nouvelle donnée envoyée au serveur s'y ajoute, et se déclare aussi dans App Store Connect et Google Play.

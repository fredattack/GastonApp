# Gaston, l'application mobile

Application iOS et Android (Expo SDK 58, React Native, Expo Router). Elle partage types, calculs et appels à l'API avec le web, par `@gastonapp/shared`.

## Lancer

Depuis `front/` (ou la racine de GastonApp) :

```bash
pnpm install
cp apps/mobile/.env.example apps/mobile/.env.local   # adapter l'adresse de l'API
pnpm --filter @gastonapp/mobile start                # puis scanner le QR code avec Expo Go
```

Sur un vrai téléphone, `localhost` désigne le téléphone : mettre l'adresse IP du Mac dans `EXPO_PUBLIC_API_URL`, et lancer l'API avec `php artisan serve --host=0.0.0.0 --port=3008`.

## Vérifier

```bash
pnpm --filter @gastonapp/mobile lint
pnpm --filter @gastonapp/mobile type-check
pnpm --filter @gastonapp/mobile test
```

`pnpm --filter @gastonapp/mobile web` ouvre un aperçu dans le navigateur, pour le développement seulement.

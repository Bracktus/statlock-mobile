# Deadlock Stats

Mobile app (web, Android and iOS, built with Expo) for looking up Deadlock players: win/loss, KDA and item builds.
Data comes from the community-run [Deadlock API](https://api.deadlock-api.com). No API key is needed.

## Run it

```sh
npm install
npx expo start
```

Scan the QR code with Expo Go, or press `i`, `a` or `w` for the iOS simulator, Android emulator or browser.

## Check it

```sh
npm run typecheck
npm test
```

## Web app

`npm run build:web` builds an installable web app into `dist/`. Every push to `main` publishes it to GitHub Pages
(`.github/workflows/pages.yml`).

## Layout

- `src/app/`: screens (search, `player/[id]`, `match/[id]`)
- `src/lib/api.ts`: every API call, plus a one-day cache of hero and item names and icons
- `src/lib/stats.ts`: win/loss, KDA, final build and Steam ID parsing (unit tested)

Private lobbies and bot matches are listed as "Custom" but left out of win rate and KDA.

Not affiliated with Valve or deadlock-api.com.

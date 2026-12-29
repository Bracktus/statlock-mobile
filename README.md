# Deadlock Stats

Installable web app for looking up Deadlock players: win/loss, KDA, rank and item builds.
Live at https://bracktus.github.io/statlock-mobile/. Built with React and Vite.
Data comes from the community-run [Deadlock API](https://api.deadlock-api.com). No API key is needed.

## Run it

```sh
npm install
npm run dev
```

## Check it

```sh
npm run typecheck
npm test
```

Every push to `main` is checked and published to GitHub Pages (`.github/workflows/pages.yml`).

## Layout

- `src/screens/`: search, player and match pages
- `src/router.tsx`: keeps earlier screens mounted so going back restores their state
- `src/lib/api.ts`: every API call (using ky), plus a one-day cache of hero and item names and icons
- `src/main.tsx`: startup, routes and TanStack Query settings, including when data counts as old
- `src/lib/stats.ts`: win/loss, KDA, final build and Steam ID parsing (unit tested)
- `src/fonts/`: Barlow Condensed (headings and names) and Alegreya Sans, both under the SIL Open Font License
- `src/sw.js`: service worker that lets the app open offline
- `design/icons/`: icon source; `final.cjs` draws the ones in `public/`

Private lobbies and bot matches are listed as "Custom" but left out of win rate and KDA.

The earlier Expo version, which could also be built as an Android app, is in the git history at `ad120bf`.

Not affiliated with Valve or deadlock-api.com.

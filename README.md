# Winter Magic

A full-screen interactive winter illustration for children, built as a static website on GitHub Pages. The experience is a living storybook, not a conventional interface.

## Artwork

The source artwork is in [assets/](assets/). See [asset inventory and preparation](assets/README.md) before using any sprite. Use the verified transparent `-alpha.png` sprites. The original RGB checkerboard PNGs are reference only. The clean empty background is not yet available.

## Build brief

Start with the [implementation plan](PLAN.md) — a harness-agnostic sequence of milestones and acceptance criteria.

See [AGENTS.md](AGENTS.md) for the complete implementation requirements, spell lists, mobile composition, animation, audio and acceptance criteria.

## Development

```bash
npm ci
npm run dev        # local server at /winter-magic/
npm test           # unit tests
npm run test:e2e   # browser tests against the production build (uses installed Chrome)
npm run build      # type-check and build to dist/
```

- `src/scene/` layout, silhouettes, backdrop and the single animation clock
- `src/effects/` mage spells, tree effects, aurora, snow, reactions
- `src/interactions/` gestures and shuffle bags
- `public/cat/` a separate stand-alone page, served at `/winter-magic/cat/`: an interactive 3D Tabby in plain three.js (no build step, three.js is vendored)
- `src/audio/` optional sound; drop approved files into [public/audio/](public/audio/README.md)
- `tools/prepare_assets.py` rebuilds the runtime sprites, touch shapes and anchors from `assets/`

The snowy backdrop is temporary and drawn in code (`src/scene/backdrop.ts`) until approved background art exists.

## Deployment

- Use React, TypeScript and Vite (or a comparably lightweight static approach).
- Deploy the production build to GitHub Pages through GitHub Actions. Configure Vite's base path for the project site (`/winter-magic/`). The workflow is `.github/workflows/pages.yml` and runs on pushes to `main`.
- In the repository's Settings → Pages, select GitHub Actions as the source when the deployment workflow is ready.
- Site address: https://darkwebdev.github.io/winter-magic/.

No backend, analytics, login, visible UI (apart from the music button), or personal identifiers. Do not commit source photographs, credentials, personal names or private data. Use only the fictional aliases in this repository.

The original song starts on the first touch. Playback stays optional: the scene must remain fully functional in silence. Never write its lyrics or any names in this repository.



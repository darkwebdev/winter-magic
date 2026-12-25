# Winter Magic

A full-screen interactive winter illustration for children, built as a static website on GitHub Pages. The experience is a living storybook, not a conventional interface.

## Artwork

The source artwork is in [assets/](assets/). See [asset inventory and preparation](assets/README.md) before using any sprite. Use the verified transparent `-alpha.png` sprites. The original RGB checkerboard PNGs are reference only. The clean empty background is not yet available.

## Build brief

Start with the [implementation plan](PLAN.md) — a harness-agnostic sequence of milestones and acceptance criteria.

See [AGENTS.md](AGENTS.md) for the complete implementation requirements, spell lists, mobile composition, animation, audio and acceptance criteria.

## Deployment

- Use React, TypeScript and Vite (or a comparably lightweight static approach).
- Deploy the production build to GitHub Pages through GitHub Actions. Configure Vite's base path for the project site (e.g. `/winter-magic/`), or use relative asset URLs.
- In the repository's Settings → Pages, select GitHub Actions as the source when the deployment workflow is ready.
- Expected site address: https://darkwebdev.github.io/winter-magic/ (not deployed yet).

No backend, analytics, login, visible UI, or personal identifiers. Do not commit source photographs, credentials, personal names or private data. Use only the fictional aliases in this repository.

The original song will be produced separately in Suno and supplied later. Until then, keep playback optional and the experience fully functional in silence.



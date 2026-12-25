# Winter Magic — implementation plan

**Status:** The silent version is built and tested locally (M0–M3, most of M5). No site is deployed yet. Outstanding: approved backdrop, song and sound effects, real-device testing, deployment. This plan is implementation-harness agnostic: any developer, coding assistant, or agent may follow it. No proprietary agent tooling, session context, or model-specific prompt is required.

## Goal and scope

Deliver a calm, full-viewport interactive Christmas illustration for young children. Five tappable objects: Ice Mage, Winter Princess, Tabby, a large Christmas tree, and the aurora. The illustration itself is the interface. No visible permanent controls, navigation, text, menus, scores, snowman, castle, or lantern. Use the existing illustrated style, with generous negative space and separate layers that reflow on mobile.

Read [AGENTS.md](AGENTS.md) for the complete interaction and design specification and [assets/README.md](assets/README.md) for the authoritative current asset inventory. If older status notes conflict, this plan and the current asset inventory describe the latest state. Never publish real names, original photographs, private details, credentials, or identifying lyrics.

## Deliverables and milestones

### M0 — Prepare assets
- [x] Wide and portrait flattened visual references.
- [x] Four true RGBA foreground PNGs in assets/: ice-mage-alpha.png, winter-princess-alpha.png, tabby-alpha.png, christmas-tree-alpha.png. Keep original RGB artwork as reference only.
- [ ] Create or receive a clean empty snowy night background: soft distant evergreen silhouettes, snow ground, dark blue sky; no characters, tree, castle, or baked aurora. Use a simple procedural or authored temporary background while awaiting final artwork, clearly distinguish it from approved final art. *(Temporary backdrop drawn in code: `src/scene/backdrop.ts`; approved art still needed.)*
- [x] Inspect foreground edges on dark and light backgrounds. Refine minor speckles if needed; maintain whiskers, hair, pale fabrics, tree snow. Optimize runtime assets (e.g. alpha WebP, or PNG if appropriate); preserve originals. Record normalized hand, star and light anchors relative to final sprites.
- [ ] Provide the user-approved original song and public-safe SFX later; not a blocker for the silent visual MVP.

**Acceptance:** Four independent transparent foreground sprites and a separate empty background; no visible checkerboards, unwanted halos, duplicated characters, or cropped silhouettes.

### M1 — Runnable static scaffold
- [x] Initialize a React + TypeScript + Vite app (or another lightweight static stack only if justified), lock dependencies and provide reproducible install/build/test commands.
- [x] Create scene, background, aurora, object layers and effect canvas. Keep static files under public/assets/ and public/audio/ or equivalent.
- [x] Make the build deployable at /winter-magic/ (use base-aware URLs, not root-relative assumptions). Add a basic CI build/test workflow.
- [x] Use data-driven scene configuration and decouple layout, hit testing, effects, and audio from renderer/hosting.

**Acceptance:** Fresh checkout installs, starts locally, passes type checks/build, and displays a scene with independently positioned assets; no hosting or audio dependency.

### M2 — Responsive visual MVP
- [x] Reproduce the reference art direction, not a flattened screenshot. Tree ~1.5× mage height, star visible, behind/left; mage standing and extending hand; princess and tabby independently placed foreground. Reserve ~35–40% open sky/negative space.
- [x] Design portrait and landscape layouts independently using responsive anchors and safe-area-aware sizing. No scrolling, rotation requirement, cropped faces/ears/hands/star or inaccessible overlaps.
- [x] Calm idle effects: low-density snow, gently moving aurora, restrained twinkling bulbs, ground shadows. Use no visible UI, while retaining semantic labels and keyboard focus.
- [x] Check small phones (360×640, 390×844), mobile landscape (844×390), tablet portrait/landscape (768×1024, 1024×768), desktop (1440×900), resizing and device rotation.

**Acceptance:** All five objects visible and independently tappable, pleasing scene at each viewport, no overflow, no permanent visual clutter; screenshots of portrait and landscape for review before advancing.

### M3 — Interaction engine and spells
- [x] Use Pointer Events, independent pointer IDs, accessible keyboard activation, generous shape-aware hit areas; visual layers must not steal events.
- [x] Implement reusable shuffle bag with no repeat until a cycle ends, and no identical adjacent cycle boundary. Separate bags for mage and tree.
- [x] Mage: 8 spells specified in AGENTS.md. Brief cast glow; each large effect lasts ~3–5 s and starts from the hand anchor. Cancel or smoothly replace preceding large effect immediately, no cooldown. Drag on open snow/sky draws short-lived ice trails, without interfering with object taps.
- [x] Tree: 8 festive effects specified in AGENTS.md including lights, star, snow, and aurora connection. Whole tree is tappable. Mage's enchantment shares tree effect code.
- [x] Princess: localized bounce, sparkles/hearts, happy reactions; no dialogue. Tabby: tap to meow; pet to purr; keep grumpy expression; no invented articulated body parts. Aurora: touch ribbon to smoothly change color/flow.
- [x] Distinguish tap versus drag; support two simultaneous touches. Exactly one large effect at a time; localized reactions may coexist. No permanent objects added by spells.

**Acceptance:** Every object reacts, mage/tree bags cycle through eight distinct effects, rapid taps replace effects safely, petting and drawing work, touch and keyboard work without hover, and the idle scene returns calmly.

### M4 — Audio (optional until media delivered)
- [ ] First successful user gesture starts the original song if supplied and still performs the intended interaction; subsequent taps never restart it. Loop music; layer independent gentle sound effects with lower volume.
- [x] Implement optional audio manager, unlock on user interaction, handle missing files/play rejection gracefully. No audible placeholder, external music fetch, or real names. Pause/resume appropriately on visibility changes. Keep an entirely functional silent mode.
- [ ] Add the user-approved original song and original/authorized SFX when supplied. Check mobile browser behavior, levels, and looping.

**Acceptance:** Silent build works without error; with media, first interaction starts song and action, later interactions do not restart song, sound effects remain unobtrusive.

### M5 — Performance, accessibility and release
- [x] Unit-test shuffle bag (including boundary), interaction/effect replacement, normalized anchors, audio initialization and missing-file handling. Use browser tests for responsive scene, touch, no overflow, keyboard, reduced motion and asset loads.
- [ ] Run a single animation loop where practical; cap particles and canvas pixel ratio on mobile, release timers/listeners/RAF, pause when hidden, respect prefers-reduced-motion, no strobing. Test on a real iPhone/iPad if available; clearly report any untested devices. *(Done except real iPhone/iPad testing; only emulated sizes in Chrome were checked.)*
- [x] Check the public tree and built output for personal identifiers, original photos, secrets, protected music, and unintended UI. Keep repository sources separate from deployed build. No analytics, logins or backend.
- [ ] Add GitHub Pages Actions deployment for the static production build; configure Pages source to GitHub Actions when authorized. Verify workflow, deployment and real URL https://darkwebdev.github.io/winter-magic/ including asset paths and reload on mobile. Do not claim deployed until verified. *(Workflow written, not yet run.)*

**Acceptance:** Reproducible clean build and tests pass, production site is reachable, no personal identifiers, and release includes portrait/landscape verification and known limitations. If Pages settings or media access is blocked, report the exact blocker rather than claiming success.

## Suggested technical structure

- src/scene/ — responsive anchors, layers and hit targets
- src/interactions/ — pointer and keyboard input, shuffle bags, reaction orchestration
- src/effects/ — spell registry, tree effects, aurora, particles and shared animation clock
- src/audio/ — optional audio lifecycle and effect playback
- public/assets/ — optimized runtime artwork; assets/ retains source/reference art
- public/audio/ — only approved audio; may be absent until supplied
- tests/ — deterministic unit tests and viewport/interaction tests
- .github/workflows/ — CI and Pages deployment

This is a suggested organization, not a mandated framework internals or tool harness. Use equivalent mechanisms when they meet the requirements.

## Implementation handoff

Begin with M0/M1, then review the responsive visual MVP before adding the larger effects. Work in small, reviewable commits or PRs. Keep this plan's checkboxes accurate, record what was tested and what remains, preserve the approved assets, and avoid inventing scope. Do not block the first usable silent version on the song. Seek user input only for material design changes, unavailable approved assets, or necessary account/deployment access.


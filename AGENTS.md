# AGENTS.md — Winter Magic

## Goal
Build an immersive, playful, mobile-first winter Christmas scene using original user-supplied illustrated assets. No visible application UI, except one small play/pause button for the music in the top right corner, which remembers on the device whether the music was paused (requested by Tim). The primary audience is young children. All character names are fictional aliases: **Ice Mage**, **Winter Princess**, **Tabby**. Never use real names or original photos in this public repo or website, including filenames, metadata, lyrics or audio intended for deployment.

## Scope and visual direction
- Only five main tappable elements: Ice Mage, Winter Princess, Tabby, large Christmas tree, and aurora.
- No snowman, castle, lantern, stand-alone interactive presents, menus, titles, instructions, spell icons, scores, timers, progress bars, audio controls other than that one button, or navigation. A couple of tiny decorative gifts under the tree are optional, not interactable.
- Preserve the illustrated anime/chibi aesthetic and character appearances. Ice Mage stands, brown hair/ears/tail, ice-blue gown, hand extended; Winter Princess stands independently, lighter hair/ears/tail, blue eyes, magenta cape; Tabby sits, grey tabby, serious face, red scarf and antlers.
- Tree roughly 1.5× mage height in composition, full tree and star visible, behind and offset right, with the mage on the left casting into the open sky between them. Keep foreground faces and hit targets unobstructed. Use substantial negative space (roughly 35–40%) around the casting hand and sky.
- Soft night sky, restrained distant evergreens, snow ground, subtle moving aurora. Quiet idle state: gentle snow, twinkling bulbs and slowly moving aurora. After a few seconds without a touch, a shining snowflake with a comet's tail wanders through on a random route; any tap sends it darting away. When the page loses focus but stays visible, running effects finish, then only snow and tree lights move at about 12 frames a second; when hidden, nothing runs.
- Do not use flattened reference as the runtime background. Independently positioned layers; use the verified `-alpha.png` sprites; see assets/README.md for current asset status. Do not silently regenerate or change character designs.

## Layout and accessibility
- Full viewport (use dynamic viewport units with fallback); no scrolling or required rotation. Support iPhone/iPad and desktop, both portrait and landscape, safe areas and resizing.
- Full screen without any button: the first tap does it on Android; on iPhone and iPad, where the browser does not allow that, opening the site from the Home Screen does.
- Wide: mage left, tree right, princess beside the tree on its right (in front of its edge on phones and squarer screens), tabby on the open snow between mage and tree, ample sky around extended hand.
- Tall: mage upper-left with room to cast, tree upper-right and a little lower so its narrow tip is level with her hand, princess and tabby foreground at staggered heights. Reposition layers rather than shrinking/cropping the entire wide reference. Never crop faces, ears, tree star or hands; avoid overlap stealing hit targets.
- Independent accessible, keyboard-operable controls with invisible visual chrome and meaningful aria labels; preserve visible focus for keyboard accessibility when needed, but no permanent UI besides the music button. Generous touch targets, Pointer Events for simultaneous interaction and petting/drawing, no hover dependency. Respect reduced motion and avoid strobing.
- Ambient/canvas layers have pointer-events:none unless intentionally interactive. Each target should receive the correct pointer even with overlapping bounding boxes; use shape-aware hit areas if needed.

## Interactions
Ice Mage: each tap triggers a different spell, shuffled without replacement (all twelve before repeats; avoid boundary repeats). Brief cast glow; 3–5 second effects. Repeated taps replace/fade the previous large effect immediately; no cooldown, penalty or menu. Anchor emission to the extended hand.
1. Snowflake storm: intricate snowflakes spiral outward.
2. Ice crystals: grow from snowy ground, sparkle, dissolve.
3. Aurora magic: ribbons intensify the northern lights.
4. Shooting stars: silver/gold stars streak across open sky.
5. Christmas enchantment: wave toward tree, sequential bulb glows.
6. Ice sculpture: a temporary crystalline arch or spire (replacement for removed castle; not a persistent object).
7. Frozen butterflies: ice-like butterflies flutter near the foreground.
8. Frozen heart: a sparkling snow-particle heart in the sky.
9. Frozen fireworks: soft bursts of snowflakes and sparks across the sky, never flashing.
10. Ice bird: a crystal bird flies from the hand and away over the tree, trailing glitter.
11. Giant snowflake: one huge crystal snowflake grows arm by arm and slowly turns.
12. Ice bubbles: bubbles with a snowflake inside float up and pop.
Dragging across open snow/sky draws short-lived magical ice trails; ensure this does not steal character taps.

Christmas tree: a tap on its star spins it and launches fireworks from all five points; a tap on one of its balls bursts it like a small firework, and a new ball in another color grows in its place; anywhere else, full tree tappable; shuffled effects without repetition: rainbow light overlay, gold sparkle spiral, snow shaken from branches, star burst/shooting stars, ornament bounce illusion, lights pulsing with music when available, temporary magical gift surprise, aurora-color connection. Keep gifts decorative at rest. The mage's tree spell uses the same tree effect system.

Winter Princess: randomized small reactions such as excited bounce, giggle, heart/star particles, playful surprise, flowers in the snow, juggled snowballs, confetti, heart balloons, candy canes and music notes (all ten before repeats). Nothing may cover her face or stay behind. No spoken dialogue. Use whole-sprite squash/bounce only until alternate poses exist.

Tabby: tap for a bouncy hop, with a bounce sound and no meow, that lands a little to a random side, where he stays; stroke to purr; keep serious facial expression. Ear/tail/antler motion requires actual separate layers or alternate poses; do not fake articulation by distorting face. Use gentle whole-sprite movement as initial fallback.

Aurora: each tap on a sky ribbon changes its colors, bends it into the next shape and sends a bright wave along it from the finger, all with smooth transitions. Aurora and snow should never overwhelm faces.

## Effect orchestration
- One large scene-scale effect at a time; transition out previous effect cleanly before replacing. Small localized character reactions may coexist. No permanent clutter.
- Dynamic Canvas 2D/WebGL or CSS animation; draw snowflakes, particles, aurora, dynamic light overlays and shadows programmatically. Limit particle counts and device pixel ratio on mobile; pause/slow animations when tab hidden; reduced motion mode.
- First successful tap/click starts the optional background song AND triggers the intended interaction; subsequent taps never restart it. Loop background music, mix gentle independent SFX at a lower level. Respect browser gesture/autoplay restrictions; handle audio-play rejection and missing files quietly. Keep interactive experience usable with no audio. Song will be supplied by user from Suno; do not substitute protected music or generate it unasked.
- Only use public-safe audio (no real names). Provide a path for original sound effects and song under public/audio/, but do not commit placeholders pretending to be final audio. No external runtime dependencies for media.

## Engineering
- React/TypeScript/Vite, static build; CSS independently responsive layers; Canvas 2D for particles; HTMLAudioElement (music) and Web Audio API or equivalent for sound effects. No server, tracking or login. Prefer modest dependencies.
- Define spell/effect registry, shuffle bag, reusable interaction and animation lifecycle (cancel timers/RAF/listeners), responsive layout configuration, audio manager. Unit-test shuffle uniqueness, immediate replacement, and asset paths. Use a single animation clock where practical.
- Deploy via GitHub Actions to Pages, with correct repository subpath (Vite base /winter-magic/ or relative URLs), use artifact from build. Verify build, deployment settings and site before calling deployment complete.
- Do not accidentally publish photos, original names, local config, tokens, private messages, or personal identifiers. Avoid names in filenames and commit messages too. Never fetch protected music; use only supplied/authorized media. Artwork source is already user-provided; do not add third-party franchise logos or characters.

## Acceptance checks
- All five objects tappable with distinct reactions; every bag deals all its effects without repeat.
- Portrait and landscape at common mobile sizes plus desktop: no horizontal/vertical overflow or cropped essential artwork; 35–40% negative space target; large tree visible.
- Two touches in parallel; no hover-only behavior; keyboard access.
- Actual alpha sprites, no checkerboard/halos; blank landscape background available; no duplicate characters in background.
- No castle/snowman/visible UI (besides the music button) or identifying names. Ambient scene remains calm; no more than one large spell simultaneously; lightweight assets and smooth animation.
- On first interaction music starts if supplied; absent audio never breaks scene; sound effects don't restart backing song.
- Build passes; Pages URL works after deployment. Until then, report it as not yet deployed.

Current state: six PNG sources and four verified RGBA foreground derivatives. The application is built with a temporary code-drawn backdrop; approved backdrop art is outstanding; sound effects are synthesized by `tools/make_sfx.py`. Follow [PLAN.md](PLAN.md) for the harness-agnostic implementation sequence; this document specifies the required behavior regardless of the developer or coding assistant.
- An open copy checks for a newer build when it is opened or returned to and reloads itself once, never while someone is playing (`src/interactions/update.ts`). The build name is the commit, added by `vite.config.ts`.

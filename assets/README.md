# Artwork inventory

| File | Dimensions | Purpose | Status |
|---|---:|---|---|
| landscape-reference.png | 1672 × 941 | Wide scene reference | Flattened RGB |
| portrait-reference.png | 1086 × 1448 | Tall scene reference | Flattened RGB |
| ice-mage.png | 1147 × 1371 | Standing mage with extended hand | RGB; baked checkerboard |
| winter-princess.png | 1103 × 1426 | Smaller cheerful princess | RGB; baked checkerboard |
| tabby.png | 1138 × 1382 | Seated serious tabby, antlers/scarf | RGB; baked checkerboard |
| christmas-tree.png | 1086 × 1448 | Full decorated tree and star | RGB; baked checkerboard |

## Required preprocessing

Keep these original files unchanged. Create runtime derivatives in public/assets/ (or equivalent).

1. Use foreground segmentation / background matting or professionally remove the checkerboard; do not simply color-key white/grey pixels, because the tree snow, whiskers, and pale gown need to remain intact.
2. Refine the alpha mask at hair, fur, whiskers, antlers, fingertips, cape and branches. Check edges against light and dark backgrounds. Export actual RGBA PNGs or alpha WebP; inspect alpha channel extrema (0 and 255) and verify that no checkerboard remains. Do not use the flattened sources directly as sprites.
3. Trim transparent margins without clipping the silhouettes; preserve proportions and record the mage's hand emitter position and tree ornament anchors as normalized coordinates in the final trimmed images.
4. Create an empty, unobtrusive snowy night backdrop with distant soft evergreen silhouettes; no characters, tree, castle, or baked aurora. This background is missing. Prefer a new clean background; do not stretch a flattened reference across the screen or paint over its characters.
5. Keep original PNGs as reference; optimize derivatives for loading and mobile performance. Test against the background in both screen orientations.

The references include permanent snow magic and some baked lights. The website must create its magic and animated illumination dynamically. The tree illustration already has warm lights; place overlays on existing bulbs and do not assume the source can switch completely off. Character art is single-layer, so do not claim independent mouth, limbs or tail articulation without new pose/layer assets.

Real names and original photographs must never be included in this public project.

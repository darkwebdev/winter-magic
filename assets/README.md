# Artwork inventory

## Current runtime foreground assets

These four regenerated PNGs have verified RGBA channels (alpha range 0–255). Use these instead of the original RGB checkerboard versions. No background removal is required.

| File | Dimensions | Purpose |
|---|---:|---|
| ice-mage-alpha.png | 1148 × 1371 | Standing mage with extended hand |
| winter-princess-alpha.png | 1103 × 1426 | Smaller cheerful princess |
| tabby-alpha.png | 1137 × 1383 | Seated serious tabby, antlers/scarf |
| christmas-tree-alpha.png | 1086 × 1448 | Full decorated tree and star |

## Reference artwork

- landscape-reference.png (1672 × 941): flattened wide layout.
- portrait-reference.png (1086 × 1448): flattened tall layout.
- ice-mage.png, winter-princess.png, tabby.png, christmas-tree.png: original RGB artwork with baked checkerboard. Keep for reference only.

## Runtime preparation

1. Copy the four alpha PNGs to public/assets/ or optimize to alpha WebP; inspect edges against light and dark backgrounds. Minor edge speckles may need refinement, but do not redo segmentation unless necessary.
2. Trim transparent margins if needed without clipping silhouettes. Preserve proportions and record the mage's hand emitter position and tree ornament anchors as normalized coordinates in the final trimmed images.
3. Create a clean empty snowy night backdrop with distant soft evergreen silhouettes; no characters, tree, castle, or baked aurora. This background is still missing. Do not use the flattened references as the runtime backdrop.
4. Dynamic magic, aurora, and light overlays belong in code. The tree has warm bulbs already drawn, so do not assume the source can turn completely off. Character art is single-layer: independent limbs, ears, mouth or tail require additional pose/layer assets.

Real names and original photographs must never be included in this public project.

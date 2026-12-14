# Heritage 01 — Emerald Gold

First proof-of-concept watch face for Amazfit GTR 2. Original procedural dial, gold markers and separate analog hands. No date or complications in this test.

## Assets

- Background: `assets/backgrounds/heritage-dial-emerald-v01.png` (454 x 454).
- Transparent hands: `assets/hands/heritage-hand-{hour,minute,second}-gold-v01.png`.
- Preview only: `assets/previews/heritage-emerald-gold-v01.png`.
- Geometry and proposed pivots: [manifest.json](manifest.json).

## Rebuild locally

Run `node tools/generate-heritage.mjs` from the repository. No dependencies or Actions required.

## Zepp validation

1. Open the non-Zepp OS 454 x 454 GTR 2 project.
2. Upload only the background PNG to Background > Image Background.
3. Confirm rendering and save if possible.
4. Inspect Time options before importing the hand images. The proposed rotation anchors in the manifest may need adaptation to the editor's requirements.
5. Test moving hands, export and physical installation. All remain pending.

The manifest is an internal ChronoCraft format, not a Zepp package. Do not upload the preview as the background.

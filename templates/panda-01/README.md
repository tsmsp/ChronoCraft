# Panda 01

Procedural adaptation of the panda chronograph concept for GTR 2 (454 x 454, non-Zepp OS). White silver dial, black subdials, decorative tachymeter bezel, silver main hands and red seconds. Not pixel-identical to the concept.

## Zepp workflow
Create a new watch face, keeping Heritage 01 intact. Import assets/backgrounds/panda-dial-white-v01.png, then add Pointer Time. Use the main hand files and coordinates in manifest.json (Watch Face Center 227,227). Leave Center View without image. Do not upload the composed preview.

## Subdials
Three empty faces are baked into the background; transparent copies and a small needle are provided for future editing. Proposed functions: left seconds, right battery percentage, bottom step-goal percentage. Preview needles are illustrative, not live. Full-circle percentage mapping and extra pointers need validation in the editor; don't bake false readings into the installed dial. Tachymeter is decorative.

## Rebuild
Run `node tools/generate-panda.mjs`. No dependencies or Actions. Physical device testing pending.

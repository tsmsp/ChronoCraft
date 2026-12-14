# Studio v0.4 — Advanced Material Engine

Adds steel, gold, titanium, carbon fiber, enamel and guilloché to the four original finishes. Each new finish offers a suggested palette when selected; base and accent colors remain editable. Light angle (0–359°), intensity, texture strength and bevel (0–100) are saved with the recipe. Existing v2 recipes receive defaults when edited; embedded original PNGs remain unchanged until regenerated. Materials affect hand and dial surfaces and gradient-colored scale markers. Textures are clipped to the hand/dial/subdial shape. Bevel applies to circular dial and subdial edges; texture and bevel do not apply to transparent scale backgrounds. Solid finish ignores material gradients. These are procedural 2D approximations, not physically based rendering.

Run from the repository root:
```sh
node --test tools/test_*.mjs
node tools/studio.mjs templates/panda-01/manifest.json "$HOME/Downloads/chronocraft-studio-v04.html"
open "$HOME/Downloads/chronocraft-studio-v04.html"
```
Open the previously exported v2 JSON via Open JSON, select the generated scale, and Edit design. No migration of the original file is required. New parameters are persisted only when applying an edit and exporting. Output HTML must not already exist. Five additional tests cover legacy defaults, material validation, lighting, mocked Canvas renderer branches and HTML script syntax. Browser pixel rendering and full published test suite must be validated on Mac. No dependencies, CI or device compiler changes. Sensor samples and independent device export remain blocked.

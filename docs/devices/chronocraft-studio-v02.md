# Studio v0.2 — advanced layers

Add Pointer reuses the selected PNG and creates an independent seconds pointer. Import PNG adds an independent static image; change Data source to bind it to a simulated value. Duplicate, delete, hide/show, raise/lower, rename, source selection, center/pivot edits, drag, undo and reset are supported. The list displays topmost layers first. A maximum of 64 layers and 32 MB aggregate encoded image data applies. PNG import allows up to 4 MiB and 454x454 pixels per image.

The v2 project embeds image data and preserves layer order, visibility and independent geometry. Export JSON and Open JSON work offline. Existing template manifests load through the CLI, but v2 exports are deliberately not device compiler manifests. Older v1 exported JSON with hands can be loaded by regenerating the HTML via CLI. Reset restores the document used at HTML generation; Undo can restore the previously opened project. No device compatibility is implied. Battery and steps remain simulated.

Run from repo root, Node 20+:
```sh
node --test tools/test_complication_model.mjs tools/test_studio.mjs tools/test_layer_model.mjs
node tools/studio.mjs templates/panda-01/manifest.json "$HOME/Downloads/chronocraft-studio-v02.html"
open "$HOME/Downloads/chronocraft-studio-v02.html"
```

Five new tests are supplied for pure operations and HTML syntax, with synthetic data URLs. Run on Mac; browser interactions and actual image rendering need manual QA. No packages, cloud or GitHub Actions.

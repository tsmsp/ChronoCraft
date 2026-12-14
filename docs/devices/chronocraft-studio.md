# ChronoCraft Studio v0.1

Offline browser prototype. No server, package installations, GitHub Actions or cloud. Uses existing PNGs embedded in a generated HTML file. Layer list, canvas with selected center marker, pointer drag, numeric center/pivot inspector, independent subdial pivots, simulation, undo, reset and JSON export. Export changes geometry only; asset paths remain relative to the repository root. The original project is not overwritten. This is not a native desktop app or device compiler.

Run from repository root with Node 20+:

```sh
node --test tools/test_complication_model.mjs tools/test_studio.mjs
node tools/studio.mjs templates/panda-01/manifest.json "$HOME/Downloads/chronocraft-studio.html"
open "$HOME/Downloads/chronocraft-studio.html"
```

The output must be a new file. Select a layer, drag its center, edit the pivot, move simulation sliders, undo/reset, export JSON. To reopen an exported project, run the generator again from the repository root with the downloaded JSON as input and a new HTML output path. PNGs are not copied into exported JSON. The existing preview model now supports per-subdial pivot overrides. Battery and steps remain simulated; device compatibility and independent export remain pending. The compiler still handles only three main pointers and does not encode the subdial edits.

Four new unit tests cover immutable updates, independent pivots/reload, invalid geometry and generated script syntax. They use synthetic PNG headers, not a browser render. Full execution and interaction QA on Mac are pending at publication.

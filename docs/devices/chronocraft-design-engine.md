# Studio v0.3 — Design Engine v0.1

Click + Design, choose Dial, Hand, Scale or Subdial. Adjust two colors, finish, dimensions, ticks, optional hour numerals, or hand shape. Preview uses Canvas 2D. Add layer generates a PNG and stores the recipe inside the portable Studio v2 JSON. Select a generated layer and click Edit design to revise it; Undo restores previous edits. New dial layers are placed below other movable layers, above the original background. Hand recipes default to seconds; change Data source in the Inspector. Generated scales/subdials are static decorative layers, not new sensor bindings. Regenerating a different size resets the pivot to the new design default; same-size regeneration preserves the edited pivot. The existing compiler remains separate.

```sh
node --test tools/test_complication_model.mjs tools/test_studio.mjs tools/test_layer_model.mjs tools/test_design_engine.mjs
node tools/studio.mjs templates/panda-01/manifest.json "$HOME/Downloads/chronocraft-studio-v03.html"
open "$HOME/Downloads/chronocraft-studio-v03.html"
```

Five new tests are supplied for recipe validation, geometry, renderer control flow (mock Canvas, not pixel accuracy), immutable edits and generated JavaScript syntax. Run the suite and visual QA on Mac. Finishes are procedural 2D approximations; not physically based rendering. No dependencies, servers, GitHub Actions or device firmware changes.

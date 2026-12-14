# Studio v0.6 — Workspace experience

The offline HTML starts at a template library, never directly inside Panda. Choose an empty analog/digital/hybrid project, bundled Panda project, digital preset or Open project. Blank choices share the same canvas and tools; categories are entry points, not restrictive modes. Library returns without discarding work; Resume returns to the same active workspace. Switching projects asks for confirmation when there are unsaved edits. Reset restores the document initially chosen/opened, not always Panda. A full export still requires explicit JSON export; no autosave or persistent recent projects. Template previews are rendered from actual embedded assets and preset components. Properties and Simulation tabs are separated; canvas has fit, zoom, grid and pivot marker controls. Existing designers hide irrelevant fields. No firmware changes.

Run: node --test tools/test_*.mjs
Generate: node tools/studio.mjs templates/panda-01/manifest.json "$HOME/Downloads/chronocraft-studio-v06.html"
Open the new HTML. The template argument supplies the bundled library project only. Three new tests cover markup, controls and syntax; visual/browser QA remains pending.

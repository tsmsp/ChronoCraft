# ChronoCraft Complication Lab

Local preview-only prototype, no ZAB encoder changes. Uses the existing Panda manifest and images, maps two independent seconds layers to the same simulated clock, and displays simulated battery and step goal percentage. Embedded PNGs and script allow offline viewing. No new packages, server or CI.

Run from the repository root with Node.js 20+:

```sh
node --test tools/test_complication_model.mjs
node tools/preview_complications.mjs templates/panda-01/manifest.json "$HOME/Downloads/chronocraft-complication-lab.html"
open "$HOME/Downloads/chronocraft-complication-lab.html"
```

Output must not exist. The current-time button samples the current local time once; sliders change simulated values. The existing full-circle battery and steps artwork has coincident zero and 100 percent angles; redesign the artwork and scale later. The six layers are a preview only; they are not encoded into the watch firmware. The five tests passed in a local Node environment, using synthetic PNG headers for HTML generation and checking the generated script's syntax, not pixel rendering. Actual Panda visual QA remains pending. The user confirmed the previous differential probe test passed on Mac. Battery/steps compilation still requires a real official sensor sample, and duplicate seconds compatibility is unknown. No installer or independent device identity is introduced.

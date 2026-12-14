# Studio v0.5 — Digital Design Engine

+ Digital creates time, date, text, 7-segment display, LCD panel, status label, box, battery, steps or heart-rate layers. Numeric characters use generated seven-segment shapes; letters use local monospace/sans-serif fonts. AM/PM is derived from the simulated hour, ALM/SIG are decorative labels, not active alarms. Date, battery, steps and heart rate are simulated; live clock uses the Mac local clock only. Digital layers do not rotate and can coexist with analog pointers. Existing v2 documents remain compatible; new optional digital recipes are stored with PNG snapshots; export captures current simulated appearance. Reopening regenerates dynamic components from recipe. Do not use v2 project JSON for firmware compilation.

Presets: Retro LCD Classic, Sport Digital, Data Bank, Vintage LED, Minimal Digital replace current composition after confirmation; Undo restores it. Ana-Digi Utility adds digital components to the current face. Themes: Retro LCD, Amber LCD, Negative LCD, Red LED, Tactical Digital, Modern Minimal, Cyberpunk. No Casio trademarks or external artwork used. No real timer/stopwatch/alarm, 14-segment letters, or device sensor integration yet.

Run from repository root:
```sh
git pull --ff-only origin main
node --test tools/test_*.mjs
node tools/studio.mjs templates/panda-01/manifest.json "$HOME/Downloads/chronocraft-studio-v05.html"
open "$HOME/Downloads/chronocraft-studio-v05.html"
```
HTML is standalone and must be regenerated after code updates. New output path must not exist. Seven automated tests supplied; visual/browser QA and full Node suite on Mac remain pending. No new dependencies, GitHub Actions or firmware changes.

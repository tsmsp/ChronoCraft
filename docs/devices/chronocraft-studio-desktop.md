# ChronoCraft Desktop Studio v0.10.0

Open **Studio** in the sidebar. Choose Blank, Analog, Digital or Hybrid and create a new project. The analog starter uses the existing procedural dial and hand engine. Digital and hybrid starters use existing LCD recipes.

- Import a background (center-cropped to 454 × 454) or image layer (scaled to fit).
- Add dial, hand, scale, subdial or digital widgets; select any layer in the list or canvas.
- Drag its center or enter center/pivot coordinates. Raise, lower, duplicate, hide or remove layers. Undo/redo covers document edits.
- Inspect generated material, lighting, geometry and digital recipe properties. Imported bitmap dimensions remain fixed after intake.
- Simulate clock, date, battery, steps and pulse; optionally use the Mac clock. Sensor preview values do not come from the watch.
- Save project as a new .chronocraft.json file. Open existing self-contained v2 JSON projects. Files contain embedded PNG assets and recipes. Existing files are not overwritten; choose a new filename for a new revision.
- Watch Library remains mounted when switching to Studio, including active Bluetooth state and library imports.

Studio project output is not a device BIN. A Studio-specific compiler, native format verification and actual installation are future work. Do not send project JSON to the watch.

Validation: pure model/engine checks plus static integration checks. The native macOS build, save dialog and pointer interactions need device-side QA.

## v0.11.0 — analog compilation

In Watch Library, connect and authenticate the GTR 2e. Switch to Studio (the same device session stays mounted). Create an analog project, choose Compile Watchface in Build & install, review the decoded preview, and Export BIN or confirm Install on Watch. The existing candidate validation, SHA-256, native transfer, cancellation, one-attempt-per-link and receipt logging still apply. Recompile after editing. All visible static graphics must be below hour, minute and optional second hands in that order. Hidden layers are explicitly excluded. Digital and sensor layers are not yet compilable. The output uses the existing experimental native header, so it may replace an existing custom face. Verify actual watch rendering. No hardware or native build verification is claimed.

## Experimental digital compiler (development branch)

Decorative LCD panels, static labels and fixed status icons are baked into the background. Native digit and calendar resources encode 24-hour time, seconds, month/day, weekday, battery, steps and pulse. Hybrid projects can combine these fields with ordered analog hands. The existing 2 MiB cap, candidate checks and transfer session remain unchanged. New presets use a static 24H label. In existing projects with a visible 24-hour digital clock, the compiler replaces legacy AM/PM indicators with static 24H labels in the output only and lists the adjustment before installation. The source project is unchanged. Native 12-hour and standalone AM/PM without a 24-hour clock remain unsupported. Native alignment and physical refresh still require Mac and watch QA; the digit layout can differ from the editor preview. No hardware validation is claimed.

## Refined digital instrument presets

Choose Digital, select Ultra Retro Amber, Field Classic, Tactical, Night Drive or Mono System, and click New project. Each uses an original procedural case with bevels, LCD gradients, engraved labels and native editable time, seconds, date, weekday, pulse, steps and battery fields. The case is a separate editable image layer. Digital numerals use chamfered seven-segment shapes in both the Studio and native glyph renderer. Previous project files are not migrated. The case does not contain simulated live readings; static labels are decorative. Physical rendering, visual alignment and Mac build remain to be checked.

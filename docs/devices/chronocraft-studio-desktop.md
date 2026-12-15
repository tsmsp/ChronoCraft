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

## Ultra Retro Amber v2

Ultra Retro Amber v2 (`amber2`) is the default digital preset. Ultra Retro Amber v1 (`databank`) and the other presets remain available.

- **Case art.** The case art is one static 454 × 454 layer drawn by `drawAmberV2` in `tools/digital_face_design.mjs`. It contains:
  - a knurled bezel with screws and a red 12 o'clock index;
  - a molded plate with side cut-outs and vents;
  - a recessed amber LCD with tonal gradient, speckle texture, scan lines, vignette, inner shadow and glass glare;
  - printed sub-panels, legend tabs, a function band, icon row and micro-legends.
- **Field geometry.** The art is fixed. Field positions in `digitalPreset('amber2')` must move together with the art.
- **Seven-segment glyphs.** All presets share the redesigned `drawSegments`: hexagonal segments with junction gaps, italic slant kept inside the cell, diamond colon, drawn `%`, and no ghost segments for `-` separators. Light LCD backgrounds add a faint cast shadow. Native glyphs inherit the same shapes.
- **`weekday-row` date format.** This format draws the full `SU … SA` strip with the active day lit. It compiles to the existing native weekday image set: 7 uniform full-strip images.
- **Weekday order.** Image order is SUN-first, as in the existing weekday field. The firmware index order is not verified on hardware. A wrong order lights the wrong day.
- **BIN size.** The compiled v2 BIN is about 1.78 MB, under the 2 MiB transfer cap. Bitmaps are stored raw, so texture does not change size, but larger fields do.
- **Small legends.** Legends below 7 px are decorative and may not be legible on the watch.

No physical-device validation is claimed.

## Santos FC — Gold Edition

The `santos` preset is the default digital preset. The case and dial art comes from `drawSantosGold` in `tools/digital_face_design.mjs`. It has:

- a warm black dial with a diagonal brushed micro-texture and a vignette;
- a gold and ivory minute track;
- the SANTOS F.C. and DESDE 1912 lettering;
- hairline gold frames and gold icons;
- a weekday capsule and a swash ornament.

The art is drawn on the reference grid, scaled 4% about the centre. Field positions in `digitalPreset('santos')` use the same factor, so the two must change together.

### Emblem
The emblem is a separate, replaceable layer drawn by `drawGoldEmblem`. It is an original heraldic placeholder: a crown, two stars and a shield. The official club crest is not reproduced or committed. To use the crest:

1. Hide the emblem layer.
2. Import a licensed transparent PNG (about 60 × 66 px).
3. Centre the PNG at 227, 57.

### Live native fields
The preset has seven live native fields:

- 24-hour time and seconds, in gold metallic seven-segment digits;
- pulse and steps;
- a localized weekday strip, `DOM … SÁB`, with a gold pill;
- day plus month name in Portuguese;
- battery.

### Engine changes shared by all presets
- **Shared cell geometry.** `digitalLayout` and `drawGlyph` are used by both the Studio preview and the native compiler, so both draw identical cells. Studio now left-aligns metrics the way the encoded field does, which changes the preview of the older presets. Their compiled geometry is unchanged.
- **Gold theme.** The `gold` theme draws metallic segments: a banded gradient, a halo and a bright edge.
- **Weekday labels.** In `weekday-row`, the recipe text holds the seven labels, Sunday first. A `rounded` value above 0 draws a pill instead of the underline.
- **Day + month name.** The `day-month-name` date encodes day digits plus a 12-image month-name set. Its recipe text is `PT` or `EN`.

### Compiler change
`compileStudioNative` accepts a `monthName` field: exactly 12 images, using the writer's existing month-name image encoding. Month digits and month names cannot be combined. All earlier checks remain.

### Validation status
The compiled BIN is 1,874,804 bytes, under the 2 MiB limit.

The following are not verified on hardware:

- the month-name and weekday image order;
- the left alignment of 2-digit pulse and of steps.

No physical-device validation is claimed.

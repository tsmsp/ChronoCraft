# ChronoCraft Roadmap

## Active roadmap — Desktop reset (device first)

The [Desktop Architecture and Delivery Plan](architecture/DESKTOP-PLAN.md) is the controlling implementation plan. The historical checklist below records earlier research; it does not authorize further editor work before device validation.

- [x] Record desktop architecture, scope and acceptance gates
- [ ] D0 — Freeze editor and record local research/test baseline
- [ ] D1 — React + TypeScript + Vite + Tauri macOS foundation (source/config added; local install, build and launch pending)
- [ ] D2 — Device protocol feasibility and unchanged-package transfer control (native discovery validated on Mac; advertised GTR 2e; v0.3 BLE connection/identity diagnostics implemented, BLE/GATT confirmed on GTR 2e; v0.4 existing-key authentication implementation pending Mac QA; positive control pending)
- [ ] D3 — Persistent watch library and faithful previews
- [ ] D4 — GTR47 → GTR2 conversion validated on physical watch
- [ ] D5 — Installation integrated in desktop app with verified transfer
- [ ] D6 — GTR42 scaling, analog/hybrid, complications and batch conversion
- [ ] D7 — Resume original watch-face creation using validated engine

D2, D4 and D5 are hardware acceptance gates. No new editor features until D4 and D5 pass. Desktop source and configuration are present; dependency lockfiles and macOS build validation are pending. See [D1 setup](architecture/DESKTOP-FOUNDATION.md).

## Historical research and prototype milestones

- [x] Phase 01 - Project Foundation
- [x] Phase 02 - Device Proof of Concept (official export installed and displayed on GTR 2)
- [x] Phase 03A - Binary Inspector (Heritage 01 reference)
- [x] Phase 03B.1 - UIHH source decompression (byte-identical Heritage 01 reference)
- [x] Phase 03B.2a - Heritage five-resource offset table identified
- [ ] Phase 03B.2b - General header semantics and differential tests
- [x] Phase 04A - Experimental reference-based QuickLZ encoder and ZAB rebuilder (desktop round-trip)
- [x] Phase 04B.1 - Reference-based fixed-slot asset encoder (synthetic asset desktop round-trip)
- [x] Phase 04B.2a - Panda fixed-slot PNG build validated by user (desktop)
- [x] Phase 04B.2b - QuickLZ compression optimization (desktop reference round-trip)
- [ ] Phase 04B.2c - Remaining header fields and device compatibility
- [x] Phase 04B.3a - Experimental three-pointer layout serializer (original dial byte-exact; variable geometry tested with synthetic bitmaps)
- [ ] Phase 04B.3b - Validate full variable-layout ZAB build on Mac
- [x] Phase 04B.3c.1 - Read-only complication differential probe (Heritage reference and synthetic tests)
- [x] Phase 04B.3c.1a - Differential probe test confirmed on Mac by user
- [x] Phase 04B.3c.1b - Local complication model and HTML preview generator (five Node tests; real asset visual QA pending)
- [ ] Phase 04B.3c.2 - Map battery and steps fields from controlled official samples
- [ ] Phase 04B.3c.3 - Compile additional pointers and sensor complications; independent identity
- [ ] Phase 05 - Independent Package Validation
- [x] Phase 06A - Offline browser-based Studio prototype: layer selection, geometry editor, simulation and JSON export (nine interaction checks passed on Mac, user confirmed)
- [ ] Phase 06B - Studio interaction validation, project loading and native desktop integration
- [x] Phase 07A - Advanced layer management and portable Studio v2 project (eleven interaction checks passed on Mac, user confirmed)
- [x] Phase 07B - Design Engine v0.1: procedural dial, hand, scale and subdial generation; editable recipes (implementation; QA pending)
- [x] Phase 08A - Advanced Material Engine: six additional finishes, adjustable lighting, textures and bevels (implementation; QA pending)
- [x] Phase 08B - Digital Design Engine v0.1: dynamic display layers, seven themes, six presets, hybrid composition (implementation; QA pending)
- [x] Phase 06C - Studio UX redesign: landing library, blank projects, workspace tabs, zoom/grid (implementation; browser QA pending)
- [ ] Phase 08C - Typography and 14-segment designer; advanced LCD/status controls
- [ ] Phase 08D - Hybrid refinement and advanced hand shapes
- [ ] Phase 09 - Complications Engine
- [ ] Phase 10 - Device Integration
- [ ] Phase 11 - Always-on Display
- [x] Phase 12A - Watch face package import and session asset library (implementation; QA pending)
- [x] Phase 12B.1 - Legacy headerless QuickLZ / HMDIAL indexed resource import and original BIN download (real sample decoded in Python; browser QA pending)
- [x] Phase 12B.2a - Separate original watch face library from optional asset inspector; preserve collection BIN/ZAB members (implementation; QA pending)
- [x] Phase 12B.2b.1 - Validate HMDIAL variable alignment and report target resolution (two private samples decoded independently; browser QA pending)
- [ ] Phase 12B.2b.2 - Verify native GTR 2 package transfer; independent installer and persistent library
- [ ] Phase 13 - Desktop Distribution

Each phase requires validation before progression. Physical display of the official export is confirmed; independent export, duplicate pointers, motion and persistence are not established by the photograph alone.

## Priority gate — device-first conversion

- [x] Native GTR47 digital time conversion proof of concept and unchanged official BIN extraction (desktop tests; real full conversion and hardware transfer pending)
- [ ] Positive control: direct installation of the unmodified official BIN on physical GTR 2
- [ ] Validate partial native conversion on device; complete additional fields and preview composition
- [ ] GTR42 resizing and full analog/hybrid conversion
- [ ] Integrate validated conversion into ZIP library and implement device transfer
- [ ] Resume graphical editor features only after installation gate passes

- [x] Device-first Studio v0.11: shared conversion engine, reference selection, control download, per-card experimental conversion and preview (implementation; browser and watch QA pending)

- D2.3: owner confirmed GTR 2e existing-key authentication on hardware. D2.4: v0.5 implements exact original Heritage positive-control transfer; native compilation, transfer acknowledgement and visual verification pending. Converted BINs remain blocked.

- D3 library compatibility slice (v0.6 UI): native UIHH v2 / ZAB candidates, indexed legacy 47 and 42 mm, category filters, original source export, worker-based analysis. No expanded install permission until D2.4 finalization and physical display are confirmed. D4 conversion remains experimental.

- v0.7 experimental transfer expansion: native UIHH v2 454 px candidates and existing partial GTR47 digital conversion output may be prepared for transfer to the authenticated GTR 2e. Native format decoder, size limits, contiguous resource checks, SHA-256 comparison, explicit confirmation and existing CRC32/ACK protocol required. User must verify origin; structural acceptance does not prove compatibility. GTR42 scaling, analog/hybrid conversion and newer Zepp OS formats remain unsupported. Hardware acceptance pending.

- v0.8 workspace UI: one import input, in-memory preparation and conversion for the selected template, reference resolved from imported official Heritage ZAB, diagnostics collapsed. Unsupported formats remain explicitly blocked. No Bluetooth protocol changes. The three reported unsupported binaries still require real sample inspection before decoder expansion. Hardware QA and full Mac build pending.

- v0.8.1 UI hotfix: auth key is always mounted (masked, not persisted), including before BLE connect; failed connect reconciles native session and allows a fresh scan after confirmed cleanup. Actual Bluetooth failure cause not yet established. No native transport or protocol changes.

- v0.8.2: screenshot shows unpacked HMDIAL magic. Recognize unpacked legacy streams with the existing verified index, share the same conversion decoder, distinguish unsupported index variants, constrain preview images. Actual three BIN samples and physical installation still unverified; no native protocol or authentication changes.

- v0.8.3: built-in structural conversion baseline uses the exact 48-byte dial header, 12-byte background binding and 40-byte source header from the owner's original official Heritage reference (no assets). Same experimental encoder and strict legacy descriptor parser. No separate reference import. Conversion can be attempted immediately, and partial output requires explicit opt-in when omissions exist. No new legacy schema support; physical installation remains unverified.

- v0.8.4: indexed legacy group 10 bitmap analog clock conversion, center offsets relative to 227 and bitmap pivots mapped to target Time field 2 using official Heritage structure. Unsupported pointer sectors/geometry rejected; extra fields require partial consent. Synthetic analog and digital tests pass; Rolex/Nixon actual input and physical display unverified. Schema references: https://github.com/bigdigital/py_amazfit_tools/tree/fix_array and https://github.com/bigdigital/py_amazfit_tools/tree/GTR2. No transport change.

- v0.8.5: map legacy analog center images (group 10 tags 5/6/4) to the matching target hand cover field 5; validate bounds, preserve original resource bytes, composite transparent background over black for preview, describe known omitted groups in UI, and identify sample preview time. Public interoperability schema references: bigdigital/py_amazfit_tools fix_array and GTR2 branches. Synthetic coverage only; cover layering and actual device acceptance remain to be verified. No new sensor bindings or native transport changes.

- v0.8.6: experimental legacy integer sensor digits (steps, pulse, calories, battery) to GTR2 System.Activity group 5 / field 3, using public fix_array and GTR2 schema. Ten equal-size glyphs and validated numeric bounding boxes, approximate target alignment, static preview sample values only, dynamic sensor selectors in BIN. Other subfields reported as omissions. Actual md254 file not available; synthetic tests only. Distance, calendar, weather, AM/PM, progress graphics and hardware sensor rendering remain unverified/unsupported. No BLE changes.

- v0.8.7: experimental distance with decimal/unit resources, separate numeric month/day calendar, narrow battery layout expansion up to one glyph with explicit partial warning; default alignment and vertical bounds correction. 12 synthetic tests run in isolated JS harness. Real md254 template and hardware rendering not verified; weekday, month-name, year, weather, status and progress are pending. No BLE changes.

- v0.8.8: separate calendar month-name (12 images, target image-per-value), weekday (7 images, target weekday common digit 0–6), four-digit year and optional year unit. Non-Chinese weekday subset selected for 14/21 legacy sets with explicit omission. Fixed illustrative date 2026-12-03 (Thursday) in preview, dynamic firmware bindings in source. 15 synthetic tests in isolated JS harness, actual md254 binary and device rendering unverified. No BLE changes.

- v0.8.9: independent inspection of owner-supplied MD254 actual input found 119 indexed resources, signed -1 year spacing, distance width rounding (+1 px) and battery height (+3 px). Accept bounded signed spacing and serialize signed target long; relax only these small numeric bounds with explicit approximation warning. Regression fixtures reproduce measured descriptor geometry with generated placeholder images, not the private original BIN. All 17 isolated tests passed; complete conversion of actual package and physical firmware rendering not yet exercised. No BLE changes.

- v0.8.10: MD254 original resource inspection confirms H is pulse graphic resource 51, part of 47–51 sequence, not static text. Convert current temperature (signed digit, degree, missing-data resources) and cumulative pulse/battery image progress with approximate legacy-to-target scale, preserving original coordinates and resource bytes. Exact real descriptor and geometry regression with generated bitmap pixels; no private original graphics committed. Weather icon mapping remains unresolved; hardware and complete original-input conversion unverified. No BLE changes.

- v0.9: Watch Manager UI and bounded per-peripheral local transfer receipts with local thumbnails, saved only after successful native finalization ACK. Not a live inventory; no active face, deletion, extraction or unknown BLE queries. Reviewed Gadgetbridge legacy AmazfitGTR2eSupport/GTR2Support/HuamiSupport and ZeppOsSupport: no verified GTR2e inventory command found. Next gate: capture and validate a specific read-only legacy inventory command on owner hardware. No native protocol or auth changes. Local history begins with new transfers; older transfers cannot be inferred.

- v0.10.0 Studio: additive React desktop workspace reusing the existing v2 project model, design/material engine, digital widgets and simulation. Blank/analog/digital/hybrid starter projects, PNG/JPEG/WebP intake, draggable layers, pivot/center inspector, layer order, visibility, duplication, undo/redo, material and digital recipe editing, center snap, guides, zoom, simulated sensors and local-clock preview. Self-contained .chronocraft.json save-as and reopen, native scoped save dialog (no overwrite). Library/DevicePanel remain mounted on navigation. No device compiler or install for Studio documents in this slice; original conversion and transfer code untouched. Full desktop build and native dialog/interaction QA pending on Mac.

- v0.11.0: Studio analog compiler reuses the native UIHH writer, independent candidate/SHA worker and the single DevicePanel transfer session. Compile, decoded preview, export BIN, explicit confirmation, transfer progress/cancel and receipt logging. Visible static graphics below ordered hour/minute/optional second hands are composited; hidden layers are reported. Unsupported visible digital/sensor bindings or incompatible order block the build. Same experimental reference identity and 2 MiB limit; real hardware verification pending. Digital/hybrid compilation remains future work.

# ChronoCraft Desktop — Architecture and Delivery Plan

Status: approved direction, implementation pending.
Initial platform: macOS. Initial device: Amazfit GTR 2 (454 × 454, non-Zepp OS).
This plan supersedes the earlier Electron proposal and feature-first Studio roadmap.

## 1. Objective

Deliver an actual local desktop application that imports collections of existing watch faces, shows a faithful preview, converts supported source models to GTR 2, and installs them on the physical watch. Creating original watch faces is a subsequent product phase.

A generated HTML file, an extracted image collection, a downloadable experimental BIN, and a desktop binary round-trip are not substitutes for successful watch installation.

## 2. Current baseline

- The repository has JavaScript/MJS and Python tools, but no React app, package.json, TypeScript project, Vite build, desktop shell, native Bluetooth integration or persistent library.
- The original official Heritage ZAB was installed via the official Zepp QR workflow. Direct BIN transfer from ChronoCraft has never been verified.
- Existing HMDIAL and UIHH decoders recover resources and recognize some indexes. The legacy conversion proof of concept supports a narrow GTR 47 mm digital clock subset, omits unsupported groups only with explicit opt-in, and retains uncertain reference identity/header fields.
- The offline Studio v0.11 integrates that experiment into a browser-generated HTML UI. It does not install watch faces and is not the target application.
- Preserve all existing tools, templates, reference documentation and tests. Treat them as research assets and regression controls, not as proof of device compatibility.

## 3. Target stack

| Layer | Target technology | Responsibility |
| --- | --- | --- |
| Desktop UI | React + TypeScript (strict) | Library, preview, conversion status, device management |
| Build | Vite | Local development and frontend packaging |
| Desktop shell | Tauri | macOS app bundle, native commands, controlled filesystem access |
| Styling | Tailwind CSS | Consistent UI system |
| Conversion | Python initially; reuse proven MJS/Python routines | Parse, normalize, adapt and serialize watch-face formats |
| Image processing | Pillow, when justified | RGBA composition, scaling, preview rendering |
| Local data | SQLite | Package metadata, conversion reports and library index |
| Device transport | Native macOS CoreBluetooth adapter, evaluated via Tauri/Rust bridge or Swift helper | Discovery, authorized connection, model identification and transfer |
| Files | Native filesystem | Managed immutable originals, generated packages, previews and reports |

This is a target stack, not a statement that dependencies are installed. Pin versions after testing the macOS toolchain. Evaluate dependency licenses and distribution implications before adoption. React improves UI architecture; it does not solve binary conversion or Bluetooth compatibility.

No mandatory cloud, no backend service, no GitHub Actions. Do not add a dependency solely to replicate a working native or standard-library capability.

## 4. Proposed codebase structure

```text
src/
  app/
  features/
    library/
    preview/
    conversion/
    device/
  components/
  domain/
  services/
src-tauri/
  src/
    commands/
    filesystem/
    device/
    storage/
engine/
  formats/
    gtr1/
    gtr2/
  model/
  conversion/
  rendering/
  validation/
tests/
  fixtures/
  integration/
docs/
tools/             # existing research and regression scripts
templates/         # existing design assets
```

The structure is proposed; no empty scaffolding is required merely to match it. Keep device logic independent from React. The application owns orchestration; the conversion engine accepts structured inputs and returns typed results, diagnostics and artifacts. Native commands must validate paths, sizes and permissions. The frontend must not have unrestricted shell execution.

For packaging, evaluate bundling the Python engine as a local sidecar; do not silently require the user to install a system interpreter. Keep an engine boundary so individual routines can be migrated later without rewriting the UI. Reuse tested code rather than perform a blanket rewrite.

## 5. Product workflows

### Import and library

- Accept ZIP collections, BIN and ZAB; distinguish collections, complete packages and standalone assets.
- One card per compiled watch face, not per graphic resource. Preserve original bytes, filenames and checksums; deduplicate by content hash.
- Store originals locally with persistent metadata, previews and source format/model evidence. Clearly label unknown or conflicting identification.
- A ZIP of loose images alone is not a compiled watch face. Do not force asset selection during normal import.
- Handle nested archives, malformed inputs and bounded expansion safely. Never overwrite an original.

### Preview and conversion

- Render the original embedded preview where present; otherwise reconstruct using decoded positions, bindings and representative data. Label partial previews.
- Normalize into a typed intermediate model: canvas, background, assets, positions, pivots, fonts, time bindings, complications, draw order, optional AOD, and unsupported fields.
- Initial conversion order: GTR 1 47 mm to GTR 2; GTR 1 42 mm scaling to GTR 2 after the first route passes; other models only after evidence of their formats.
- Matching screen resolution does not prove model compatibility. Scale coordinates, pivots and images consistently for different dimensions; preserve transparency and aspect ratio.
- Convert all required components for a supported feature set. Report omissions and block normal conversion if they would silently change behavior. Partial conversion is a separately labeled research operation, not a production installation path.
- Validate structure, resource references, dimensions, checksums/length fields where understood, decode/encode round-trip, and target identity. Do not guess unknown fields or claim a cloned reference identity is safe for installation.

### Device manager

- Establish an installation baseline independent of conversion. Use the user's known official GTR 2 package and a compatible existing transfer method as a positive control; distinguish official QR success from direct BIN transfer.
- Investigate actual GTR 2 transport, pairing/authentication requirements, supported payload and firmware behavior. Use publicly documented protocol evidence and authorized testing with the owner's device. Do not bypass authentication or request disclosure of secrets in logs.
- Implement read-only discovery/model identification first, then authorized connection, then transfer of an unchanged known-good package.
- Treat generic BLE connectivity as insufficient: the watch-face protocol, acknowledgments, progress and error handling must be established. If native macOS access or pairing prevents direct transfer, document the blocker and evaluate a local companion/explicit handoff; do not label an external download as synchronization.
- Only expose a working Install on Watch action when transport, compatible artifact selection, user confirmation and outcome verification exist. No silent transfers or firmware updates.
- Handle interruption, disconnect and cancellation; preserve existing watch faces where the protocol permits. Record outcome without storing authentication secrets.

## 6. Delivery phases and exit gates

| Phase | Deliverable | Exit criterion |
| --- | --- | --- |
| D0 | Freeze editor; inventory tools, samples and format evidence | Existing research preserved; local test baseline recorded; supported/unsupported scope explicit |
| D1 | React/TypeScript/Vite/Tauri foundation | Real macOS desktop window launches; local development and app-bundle build documented and tested; no generated HTML launch required |
| D2 | Device feasibility and positive control (parallel with D1) | Identify exact device and transport requirements; install an unchanged known-good GTR 2 package via the chosen path and verify on watch; unresolved blockers remain explicit |
| D3 | Persistent library and preview | ZIP with multiple faces creates one persistent card per compiled file; restart retains originals and metadata; preview is faithful or explicitly partial |
| D4 | GTR47 conversion | Parse real samples, normalize fields, generate GTR 2 output, validate artifacts, and install at least one converted face on physical GTR 2 with correct dynamic behavior |
| D5 | Native installation integration | Select a supported converted face in the desktop app, transfer with progress, verify watch result; failure and cancellation tested |
| D6 | Broader conversion | GTR42 scaling, analog/hybrid, complications and batch conversion added one capability at a time with device regressions |
| D7 | Original face creation | Resume editor only after D4 and D5 pass; creation uses the same validated engine and installation workflow |

D1 and D2 may proceed in parallel. D2 is a release blocker for D4/D5; a download alone does not pass it. Do not invest in extensive UI polish while the device path remains unresolved. If a direct native transport is infeasible, report that as a product limitation and obtain approval for an alternative before changing the acceptance criteria.

## 7. Validation and acceptance

Keep original third-party packages and private watch samples out of the public repository; use generated fixtures and optional local sample paths. Test with actual GTR 2 hardware and record model, firmware, source format, artifact checksum, transfer method and observed behavior. Redact secrets. Distinguish unit, integration, UI and device tests.

Minimum MVP acceptance:
1. Launch ChronoCraft as a macOS desktop app.
2. Import a real ZIP collection, select a watch face and see its preview without asset selection.
3. Convert a supported GTR 47 mm face to GTR 2 without terminal intervention.
4. Transfer it through the app's validated installation path, see it on the physical watch, and confirm live time and mapped components.
5. Restart the app and retain the library.

No milestone is complete solely because a script exists, a commit succeeded, a preview renders, or synthetic tests passed. Document all unsupported models and components; never promise universal conversion.

## 8. Explicitly deferred

Advanced graphic editor, design recipes, material effects, new templates, AOD authoring, broad device support, cloud synchronization and automated CI. Existing prototype features remain available for research, but must not drive the next implementation phases.

## 9. Next implementation

Start with D0/D1 and the D2 transport investigation. Establish the real desktop project and run the native device proof of concept before expanding converter coverage. Maintain the existing repository and history; use incremental, testable changes. No runtime migration is performed by this document.

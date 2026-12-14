# D0 / D1 — Desktop foundation 0.1

React 19, strict TypeScript, Vite 7, Tailwind 4 and Tauri 2 are declared in the repository. Major/minor ranges are provisional until installation on the Mac generates npm and Cargo lockfiles; commit those after successful validation. No additional infrastructure or CI. Node 20.19+ or 22.12+ is required by Vite; prefer a supported Node LTS. macOS 13+ is the provisional bundle target. See https://v2.tauri.app/start/prerequisites/ and https://v2.tauri.app/start/frontend/vite/.

## Run on macOS

```sh
cd "$HOME/Projects_Code/_TSM/ChronoCraft"
git pull --ff-only origin main
node -v
xcode-select -p
rustc --version
cargo --version
npm install
npm run test:desktop
npm run typecheck
npm run desktop:dev
```

If Rust is missing, install from https://rustup.rs/ and load the cargo environment. If Xcode CLI tools are missing, run xcode-select --install. Do not run git init or overwrite the existing checkout. The desktop dev command generates icons from the committed SVG before launching Tauri. To package locally, run npm run desktop:build. Expected default location: src-tauri/target/release/bundle/macos/ChronoCraft.app (may vary with target or Cargo environment). Signing/distribution is not part of D1.

## Scope and verification

- Real React source and Rust entry point, not generated HTML.
- A read-only native runtime command distinguishes browser development from Tauri.
- Import ZIP/BIN/ZAB through existing bounded MJS parser; one card per compiled original, dedup by exact bytes, preview labels and diagnostics. Session-only storage. Download original is not installation. No native filesystem persistence, Python sidecar, SQLite or Bluetooth plugin yet.
- Run npm run test:research and npm run test:python to record the old regression baseline; optional private samples can be provided using existing environment variables. Keep private BIN/ZAB files out of Git.
- D0 and D1 remain open until local dependency install, tests, native launch and app bundle are verified. The code authoring environment has no Rust toolchain, npm registry access or macOS hardware; full build and test execution are not claimed.
- D2 is investigated independently. See [device feasibility](../devices/gtr2-transport-feasibility.md). D3+ and the editor remain gated.

# ChronoCraft

Craft your time.

ChronoCraft is a local-first macOS watch face application targeting Amazfit GTR 2 (454 × 454, non-Zepp OS).

## Current priority

Import existing watch faces, preview them, convert supported models to GTR 2 and install them on the physical watch. Original watch face creation is deferred until conversion and installation are validated.

## Target desktop stack

React, TypeScript (strict), Vite, Tauri, Tailwind CSS, a local conversion engine (Python initially, reusing existing MJS/Python research), Pillow where needed, SQLite and native macOS filesystem/Bluetooth integration. This replaces the earlier Electron proposal. React, TypeScript, Vite, Tailwind and Tauri configuration are now present; dependency installation and native build validation are pending. Python, Pillow, SQLite and Bluetooth integration are later phases.

## Current status

The repository currently contains engineering-research tools and an offline HTML Studio prototype. The official Heritage ZAB was displayed on the GTR 2 through the official QR workflow. Independent conversion and direct ChronoCraft installation remain unvalidated. The new D1 desktop foundation is in src/ and src-tauri/. Desktop 0.2 native discovery has been verified on the owner's Mac; a watch advertises Amazfit GTR 2e. Desktop 0.3 adds explicit BLE connection, read-only identification, status and disconnect. Exact model, authenticated transport, conversion and package installation remain unverified.

## Launch the desktop foundation

See [Desktop foundation setup](docs/architecture/DESKTOP-FOUNDATION.md). On a Mac with Node and Rust prerequisites, run `npm install` and `npm run desktop:dev`. The old generated HTML remains a research prototype.

## Architecture and roadmap

- [Desktop architecture and delivery plan](docs/architecture/DESKTOP-PLAN.md) — active implementation direction and hardware acceptance gates.
- [Roadmap](docs/ROADMAP.md) — active milestones and historical prototype progress.
- [Engineering guidelines](AGENTS.md)
- [Asset guidelines](docs/ASSETS.md)

## Development principles

Local-first, modular device adapters, immutable originals, no mandatory cloud services, no GitHub Actions during the MVP, local testing and hardware validation before claiming compatibility. Preserve existing tools and tests during the desktop migration.

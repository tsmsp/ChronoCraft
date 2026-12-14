# ChronoCraft Engineering Guidelines

## Architecture
- Active architectural plan: [docs/architecture/DESKTOP-PLAN.md](docs/architecture/DESKTOP-PLAN.md). This supersedes earlier Electron and HTML-first directions.
- Target desktop stack: React, strict TypeScript, Vite, Tauri, Tailwind CSS; local conversion engine (Python initially with proven MJS/Python reuse), SQLite and native macOS device integration. Desktop React/TypeScript/Vite/Tailwind/Tauri source is present; installation, build and device validation are pending. Other target layers are planned.
- Keep the existing research tools and tests; do not perform a blanket rewrite.
- Follow a local-first architecture.
- Keep device-specific logic isolated.
- Separate rendering from device compilation.
- Use TypeScript strict mode.
- Prefer reusable and modular components.

## Development
- Do not introduce unnecessary dependencies.
- Do not add cloud infrastructure or GitHub Actions without approval.
- Run tests and builds locally.
- Preserve backward compatibility when possible.

## Device Support
- Initial target: Amazfit GTR 2, 454 x 454 pixels.
- Validate features on physical hardware.
- Do not assume compatibility across devices.

## Assets
- Preserve original source assets.
- Use transparent PNG for moving components.
- Keep static and dynamic elements separated.
- Use lowercase kebab-case filenames.

## Workflow
- Implement and validate one phase at a time.
- Document architectural decisions.
- Never claim device compatibility without testing.

## Device-first delivery gate
- Prioritize import, faithful preview, conversion and actual installation on GTR 2. Freeze new editor features until a converted face installs through the validated desktop workflow.
- Follow D0–D7 in the active plan. Investigate transfer feasibility in parallel with desktop foundation; an unchanged official-package transfer is the positive control.
- A downloaded BIN, synthetically validated conversion or official QR installation is not proof of direct ChronoCraft synchronization.
- Report unsupported groups explicitly; preserve original assets and do not silently omit behavior or assume format compatibility from resolution alone.
- Keep native device commands permission-scoped; never expose authentication secrets in logs or commit private watch packages.
- Clearly distinguish planned stack, implemented code, desktop test results and verified physical-device behavior.

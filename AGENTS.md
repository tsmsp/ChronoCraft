# ChronoCraft Engineering Guidelines

## Architecture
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

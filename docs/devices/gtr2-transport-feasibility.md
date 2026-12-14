# D2 — GTR 2 transport feasibility (initial research)

Status: open. No new Bluetooth code or physical transfer is claimed.

Evidence:
- Gadgetbridge lists Amazfit GTR 2 and describes Huami authentication prerequisites for affected devices: https://gadgetbridge.org/gadgets/wearables/amazfit/
- Gadgetbridge documents a file installer on Android: https://freeyourgadget.codeberg.page/gadgetbridge_org/internals/features/installer/
- Its historical changelog mentions fixes for GTR2/GTS2 watch-face flashing: https://github.com/Freeyourgadget/Gadgetbridge/blob/master/CHANGELOG.md

These are leads, not evidence that the current firmware works with a macOS implementation. The original Heritage official QR installation was verified by the owner; direct BIN transfer has not been verified. Do not incorporate third-party source until license and compatibility are evaluated.

Next technical investigation: identify the exact GTR2 coordinator/transport, watch-face payload classification, authenticated session prerequisites, service and characteristic discovery, transfer acknowledgments, and success verification. First implement bounded read-only CoreBluetooth scanning with explicit user permission, then model identification and legitimate pairing. Record whether the phone connection interferes, and test the original known-good package before writing a converted one. No factory reset, unpairing or firmware update without explicit approval. Never expose pairing keys or sensitive logs. Native transfer or an alternative local companion requires hardware proof before enabling Install on Watch.

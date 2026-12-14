# D2 — GTR 2 transport feasibility (initial research)

Status: open. A read-only macOS discovery implementation is now present; no hardware execution or transfer is claimed.

Evidence:
- Gadgetbridge lists Amazfit GTR 2 and describes Huami authentication prerequisites for affected devices: https://gadgetbridge.org/gadgets/wearables/amazfit/
- Gadgetbridge documents a file installer on Android: https://freeyourgadget.codeberg.page/gadgetbridge_org/internals/features/installer/
- Its historical changelog mentions fixes for GTR2/GTS2 watch-face flashing: https://github.com/Freeyourgadget/Gadgetbridge/blob/master/CHANGELOG.md

These are leads, not evidence that the current firmware works with a macOS implementation. The original Heritage official QR installation was verified by the owner; direct BIN transfer has not been verified. Do not incorporate third-party source until license and compatibility are evaluated.

Next technical investigation: identify the exact GTR2 coordinator/transport, watch-face payload classification, authenticated session prerequisites, service and characteristic discovery, transfer acknowledgments, and success verification. First implement bounded read-only CoreBluetooth scanning with explicit user permission, then model identification and legitimate pairing. Record whether the phone connection interferes, and test the original known-good package before writing a converted one. No factory reset, unpairing or firmware update without explicit approval. Never expose pairing keys or sensitive logs. Native transfer or an alternative local companion requires hardware proof before enabling Install on Watch.

## D2.1 — desktop 0.2

The Rust adapter uses btleplug 0.11.8 (CoreBluetooth on macOS), with a user-triggered bounded scan, advertised names/RSSI/services, candidate labeling, and a concurrency guard. No automatic discovery, pairing, connection, GATT write or transfer. Advertisements may be absent while connected to the phone. Device selection is not model confirmation. The bundle adds NSBluetoothAlwaysUsageDescription (https://v2.tauri.app/distribute/macos-application-bundle/ and https://docs.rs/crate/btleplug/0.11.8). Development launches may need Bluetooth permission for Terminal or the application in System Settings; use a packaged app for a controlled bundle test if needed.

The React conversion lab now invokes the existing local MJS engine, lists unmapped components and requires explicit opt-in to partial conversion. Native save dialog exports the unmodified reference source or experimental BIN without overwrite (16 MiB limit); no automatic transfer. This is an interim research workflow, not D4 completion.

QA: launch desktop 0.2, click Scan for watches, grant permission, select an advertised candidate and verify name/RSSI. No sensitive IDs or manufacturer payloads need to be shared. Load the original Heritage ZAB, save a new control BIN and verify its hash matches the original source. Then test a supported legacy sample with explicit partial opt-in; compare desktop output, do not install until D2 positive control succeeds. Run npm run typecheck, npm run test:desktop, npm run test:native and native build on Mac. No native compilation or hardware test was performed in the authoring environment.

# D2 — GTR 2 transport feasibility (initial research)

Status: open. Desktop v0.2 discovery was validated by the owner on macOS: an advertised Amazfit GTR 2e, RSSI -71 dBm, FEE0 advertised service. Model identity and transfer are not confirmed. Desktop v0.3 implements connection diagnostics; hardware validation pending.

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

## D2.2 — BLE session and identification (v0.3)

Owner screenshot from desktop v0.2 confirms native discovery and an advertised name of Amazfit GTR 2e. This may revise our initial target; do not treat GTR 2 binaries as GTR 2e-compatible solely from the name or resolution. Confirm exact model via reported GATT information or the watch's About page.

Retain the manager, adapter and candidates from the scan. Explicitly connect to a selected Amazfit candidate with a 25-second connection timeout, discover GATT services, read only the standard Device Information service (180A) manufacturer/model/firmware/hardware/software strings when readable, and report service/characteristic UUIDs and properties. No serial-number reads, vendor payload reads, authentication writes, subscriptions or package transfer. A bounded timeout may leave an OS request pending; retain the session handle and require Disconnect before rescan. Refresh connection status manually; displayed state is a snapshot, not a live event stream. If disconnect cannot be verified, report the error instead of claiming success.

Gadgetbridge documents Huami server pairing for GTR 2 and GTR 2/2e device support: https://gadgetbridge.org/basics/pairing/huami-xiaomi-server/ and https://gadgetbridge.org/gadgets/wearables/amazfit/. This is a lead for D2.3, not implementation of authenticated transport. No authentication keys are requested or stored. Existing conversion experiments remain GTR 2-targeted and hardware-unverified; do not transfer to the GTR 2e until model-specific compatibility is established.

Mac QA: scan, select own watch, Connect, record BLE state, model/firmware if returned, and GATT service UUIDs. If the phone is preventing a connection, temporarily disable Bluetooth in iPhone Settings without unpairing; re-enable after disconnect. Refresh, Disconnect, rescan/reconnect. Test timeout and verify no app-specific authentication/transfer occurs. Report service UUIDs and public model/firmware only, not keys, device identifiers or health data. Run npm run typecheck, npm run test:desktop, npm run test:native. Native build and hardware connection were not tested in the authoring environment.

## D2.2 stability hotfix — v0.3.1

Owner reported near-freezing on v0.3; no trace or crash report yet, so root cause is not confirmed. Code review found that macOS btleplug 0.11.8 connect() already discovers services (https://github.com/deviceplug/btleplug/blob/0.11.8/src/corebluetooth/peripheral.rs); the app then chained optional reads into connection. Separate link establishment from opt-in identity reads, retain manager, limit scan property collection to a shared deadline, add an independent cancellation generation and bounded disconnect cleanup. Connect budget 12 seconds plus bounded status/cleanup. A failed cleanup remains explicitly unknown. No forced termination or guarantee of OS cancellation. Optional reads stop on first timeout/cancellation and request disconnect. Idle polling is serialized, with no polling while an operation holds the frontend lock. Display last checked link state and cancellation status. Terminal stage diagnostics contain no payload, ID or key. No auth, subscription, firmware or transfer added.

Mac QA: start app without watch, verify library usable; scan; connect with iPhone Bluetooth on, cancel if stalled; confirm cleanup status; test with iPhone Bluetooth temporarily off; confirm green only when OS reports connected; disconnect. Optional read only after basic connection is stable. Preserve terminal lines prefixed [ChronoCraft BLE] and any OS crash message; no identifiers needed. Native compilation and hardware stability remain unverified. Do not resume authentication until this gate passes.

## D2.2 diagnostic hotfix — v0.3.2

Owner observed an initial successful BLE connection followed by unknown (last checked), no reported identity and zero listed services. v0.3.1 populated its GATT list only during optional reads after a successful status check, so zero displayed services does not establish zero native services.

Review of btleplug 0.11.8 src/corebluetooth/internal.rs shows that its disconnect callback removes the peripheral from the internal map and is_connected() completes the reply only if that map contains the ID. This is a concrete possible cause of the observed timeout, not a confirmed diagnosis of this watch. See https://github.com/deviceplug/btleplug/blob/0.11.8/src/corebluetooth/internal.rs and peripheral.rs.

Capture the cached GATT snapshot immediately after successful connect(); subscribe to the central event stream before connect; process matching disconnect events without repeated native status requests after a timeout. Unknown stays unknown until a matching disconnect event or new session, not a fake green status. Disconnect requires a matching event; if none arrives, leave status unknown and request restart if necessary. Optional reads remain disabled on unknown/disconnected links. No vendor writes or authentication. New futures-util dependency is solely for consuming adapter events. Native compile and watch QA pending; test fresh scan/connect, cached GATT count, link after phone reconnect, disconnect/reconnect. Temporarily disable iPhone Bluetooth in Settings for the controlled test; restore it afterward. Keep local logs, no private identifiers.

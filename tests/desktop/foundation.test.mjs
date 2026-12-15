import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = name => readFile(new URL('../../' + name, import.meta.url), 'utf8');
const config = async name => JSON.parse(await read(name));
test('desktop shell and build paths are consistent', async () => {
  const pkg = await config('package.json'), tauri = await config('src-tauri/tauri.conf.json');
  assert.equal(pkg.version, tauri.version);
  assert.equal(tauri.build.devUrl, 'http://127.0.0.1:1420');
  assert.equal(tauri.build.frontendDist, '../dist');
  assert.match(pkg.scripts['desktop:dev'], /tauri dev/);
  assert.match(pkg.scripts['desktop:build'], /tauri build/);
  assert.match(await read('index.html'), /src\/main.tsx/);
});
test('no broad native permissions or fake transport', async () => {
  const cap = await config('src-tauri/capabilities/default.json');
  assert.deepEqual(cap.permissions, ['core:default']);
  assert.match(await read('src-tauri/src/main.rs'), /GTR 2e watch-face transfer \(experimental\)/);
  assert.match(await read('src/features/library/WatchLibrary.tsx'), /Installation unavailable/);
});
test('React library reuses original package intake', async () => {
  const service = await read('src/services/watch-import.ts');
  assert.match(service, /collectWatchFiles\(file.name/);
  assert.match(service, /sameBytes\(p.original, pkg.original\)/);
  assert.match(service, /inspectTemplateFile\(pkg.filename/);
});

test('native discovery and export are scoped and explicit', async () => {
 const device = await read('src-tauri/src/device.rs'), output = await read('src-tauri/src/export.rs');
 assert.match(device, /start_scan/); assert.match(device, /stop_scan/);
 assert.doesNotMatch(device.split('async fn discover(')[1].split('fn record_event')[0], /\.write\(|\.pair\(|\.subscribe\(/);
 assert.match(await read('src-tauri/Info.plist'), /NSBluetoothAlwaysUsageDescription/);
 assert.match(output, /blocking_save_file/); assert.match(output, /create_new\(true\)/);
 assert.match(await read('src/features/library/template-inspection.worker.mjs'), /convertWatchBinary/);
});

test('explicit BLE connection has bounded operations and a narrow read allowlist', async () => {
 const device = await read('src-tauri/src/device.rs');
 const panel = await read('src/features/device/DevicePanel.tsx');
 const main = await read('src-tauri/src/main.rs');
 assert.match(device, /session\._manager = Some\(timeout/);
 assert.match(device, /peripheral\.connect\(\)/);
 assert.doesNotMatch(device, /peripheral\.discover_services\(\)/);
 assert.match(device, /read_label\(&uuid, &char_uuid\)/);
 assert.match(device, /peripheral\.disconnect\(\)/);
 assert.match(main, /\.manage\(device::DeviceState::default\(\)\)/);
 assert.match(panel, /Connect to selected watch/);
 assert.match(panel, /Huami authentication:<\/strong> \{report.auth_state\}/);
});

test('stability: cancellation is independent of the session lock and reads are opt-in', async () => {
 const device = await read('src-tauri/src/device.rs');
 const panel = await read('src/features/device/DevicePanel.tsx');
 const connect = device.split('async fn connect_selected')[1].split('async fn inspect_selected')[0];
 assert.doesNotMatch(connect, /peripheral\.read\(/);
 assert.match(connect, /Duration::from_secs\(12\)/);
 assert.match(connect, /cancelled\(generation, start\)/);
 assert.match(device, /fn cancel_ble_operation[\s\S]*?state\.1\.fetch_add/);
 assert.match(panel, /Read device information \(optional\)/);
 assert.match(panel, /Cancel requested/);
});

test('cache connection services before optional reads; do not probe removed peripherals repeatedly', async () => {
 const device = await read('src-tauri/src/device.rs');
 const connect = device.split('async fn connect_selected')[1].split('async fn inspect_selected')[0];
 assert.match(connect, /adapter\.events\(\)/);
 assert.ok(connect.indexOf('adapter.events()') < connect.indexOf('active.peripheral.connect()'));
 assert.match(connect, /cache_services\(active\)/);
 assert.match(device, /CentralEvent::DeviceDisconnected\(id\)/);
 assert.match(device, /id == active.peripheral.id\(\)/);
 assert.match(device, /active.status_probe_failed = true/);
 assert.match(device, /active.disconnect_observed \|\| active.events_closed \|\| active.status_probe_failed/);
});

test('authentication is explicit, existing-key only, and separate from transfer', async () => {
 const device = await read('src-tauri/src/device.rs'), auth = await read('src-tauri/src/huami_auth.rs'), panel = await read('src/features/device/DevicePanel.tsx');
 assert.match(device, /c.service_uuid.to_string\(\) == AUTH_SERVICE/);
 assert.match(device, /confirmed\(&n.value\)/);
 assert.match(auth, /\[0x82, 0x00, 0x02, 0x01, 0x00\]/);
 assert.match(panel, /type="password"/);
 assert.match(panel, /keyInput.current.value = ''/);
 assert.doesNotMatch(panel, /(?:localStorage|sessionStorage)\.setItem/);
});

test('native watch transfer validates format and integrity before BLE', async () => {
 const device = await read('src-tauri/src/device.rs');
 const transfer = await read('src-tauri/src/watch_transfer.rs');
 const panel = await read('src/features/device/DevicePanel.tsx');
 assert.match(transfer, /Sha256::digest\(bytes\)/);
 assert.match(device, /validate_watchface\(&bytes, &expected_sha256\)/);
 assert.match(await read('src-tauri/src/watchface_format.rs'), /found_454/);
 assert.match(device, /active.report.auth_state != "authenticated"/);
 assert.match(transfer, /acknowledged_offset/);
 assert.match(transfer, /command\(p,&control,&mut stream,&\[0xd6\]\)/);
 assert.match(await read('src/features/library/WatchLibrary.tsx'), /Install on Watch/);
});

test('file preparation is isolated from BLE and reports readiness', async () => {
 const panel = await read('src/features/device/DevicePanel.tsx');
 const worker = await read('src/features/device/prepare-control.worker.mjs');
 const loader = await read('src/features/device/prepare-control.ts');
 assert.doesNotMatch(panel, /readReferencePackage/);
 assert.match(panel, /await pollTask.current; await action/);
 assert.match(await read('src/features/library/WatchLibrary.tsx'), /pending.current = false; setPreparing\(false\)/);
 assert.match(await read('src/features/library/WatchLibrary.tsx'), /File ready — format and SHA-256 checked/);
 assert.match(worker, /crypto.subtle.digest/);
 assert.match(loader, /worker.terminate/);
 assert.match(loader, /30000/);
});

test('one library file input, no separate install or reference picker', async()=>{
 const app=await read('src/app/App.tsx');
 const device=await read('src/features/device/DevicePanel.tsx');
 const library=await read('src/features/library/WatchLibrary.tsx');
 assert.doesNotMatch(app, /<WatchLibrary/);
 assert.doesNotMatch(device, /type="file"/);
 assert.equal((library.match(/type="file"/g)||[]).length,1);
 assert.doesNotMatch(library, /<ConversionPanel/);
 assert.doesNotMatch(library, /reference = items.find/);
 assert.match(library, /convertTemplateFile\(face.filename,face.original,allowPartial\)/);
 assert.match(library, /onInstall\(prepared,face.filename,thumbnail\)/);
 assert.match(device, /installWatchface\(prepared.bytes, prepared.sha256/);
});

test('auth key remains mounted before connecting and failed connection reconciles session', async () => {
 const panel=await read('src/features/device/DevicePanel.tsx');
 const field=panel.indexOf('id="huami-key"');
 assert.ok(field >= 0 && field < panel.indexOf('{report && <div className="connection-report">'));
 assert.equal((panel.match(/id="huami-key"/g)||[]).length,1);
 assert.match(panel,/setSession\(actual !== null\); publish\(actual\)/);
 assert.match(panel,/if \(!actual\) \{ setResult\(null\); setSelected\(null\); \}/);
 assert.match(panel,/Paste Auth Key here/);
});

test('watch manager distinguishes transfer receipts from live inventory',async()=>{
 const panel=await read('src/features/device/DevicePanel.tsx');
 const manager=await read('src/features/library/WatchManager.tsx');
 const library=await read('src/features/library/WatchLibrary.tsx');
 assert.ok(panel.indexOf('publish(await installWatchface')<panel.indexOf('setReceipts(addReceipt'));
 assert.match(manager,/Device inventory — not available yet/);
 assert.match(manager,/Current presence unknown/);
 assert.match(library,/On My Watch/);
 assert.doesNotMatch(manager,/invoke\(|\.write\(/);
});

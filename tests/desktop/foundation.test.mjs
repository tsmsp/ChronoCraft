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
  assert.match(await read('src-tauri/src/main.rs'), /transport not implemented/);
  assert.match(await read('src/features/device/DevicePanel.tsx'), /Watch-face transfer is not implemented/);
});
test('React library reuses original package intake', async () => {
  const service = await read('src/services/watch-import.ts');
  assert.match(service, /collectWatchFiles\(file.name/);
  assert.match(service, /sameBytes\(p.original, pkg.original\)/);
  assert.match(service, /inspectWatchPackage\(pkg.filename/);
});

test('native discovery and export are scoped and explicit', async () => {
 const device = await read('src-tauri/src/device.rs'), output = await read('src-tauri/src/export.rs');
 assert.match(device, /start_scan/); assert.match(device, /stop_scan/);
 assert.doesNotMatch(device, /\.connect\(|\.write\(|\.pair\(/);
 assert.match(await read('src-tauri/Info.plist'), /NSBluetoothAlwaysUsageDescription/);
 assert.match(output, /blocking_save_file/); assert.match(output, /create_new\(true\)/);
 assert.match(await read('src/features/conversion/ConversionPanel.tsx'), /convertWatchBinary/);
});

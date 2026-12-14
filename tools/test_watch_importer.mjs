import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { crc32,readZip,decodeUIHH,scanDial,legacyIndex,decodeLegacyDial,heritageMapping,inspectWatchPackage } from './watch_importer.mjs';
import { makeStudio } from './studio.mjs';
function bitmap(){const b=Buffer.alloc(28);b.set([66,77,255,255]);[1,1,32,24,1].forEach((v,i)=>b.writeUInt32LE(v,4+i*4));b.set([10,20,30,255],24);return b;}
function zip(name,bytes){const n=Buffer.from(name),a=Buffer.alloc(30+n.length),c=Buffer.alloc(46+n.length),e=Buffer.alloc(22);a.writeUInt32LE(0x04034b50);a.writeUInt32LE(crc32(bytes),14);a.writeUInt32LE(bytes.length,18);a.writeUInt32LE(bytes.length,22);a.writeUInt16LE(n.length,26);n.copy(a,30);c.writeUInt32LE(0x02014b50);c.writeUInt32LE(crc32(bytes),16);c.writeUInt32LE(bytes.length,20);c.writeUInt32LE(bytes.length,24);c.writeUInt16LE(n.length,28);n.copy(c,46);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(1,8);e.writeUInt16LE(1,10);e.writeUInt32LE(c.length,12);e.writeUInt32LE(a.length+bytes.length,16);return Buffer.concat([a,bytes,c,e]);}
test('BGRA recovery preserves alpha and swaps channels',async()=>{const r=await inspectWatchPackage('dial.bin',bitmap());assert.deepEqual([...r.packages[0].assets[0].rgba],[30,20,10,255]);assert.equal(r.packages[0].mapping,null);});
test('ZIP stored member and nested archive',async()=>{const b=bitmap(),z=zip('dial.bin',b);const a=await readZip(z);assert.deepEqual([...await a.read(a.entries[0])],[...b]);assert.equal((await inspectWatchPackage('collection.zip',zip('test.zab',z))).packages.length,1);});
test('unsafe name, corrupt CRC and unknown binary rejected',async()=>{await assert.rejects(readZip(zip('../bad.bin',bitmap())));const z=zip('dial.bin',bitmap());z[40]^=1;await assert.rejects(inspectWatchPackage('bad.zip',z));await assert.rejects(inspectWatchPackage('unknown.bin',Buffer.alloc(100)));});
test('UIHH raw tail decodes and invalid header rejected',()=>{const b=bitmap(),h=Buffer.alloc(40);h.write('UIHH');h.writeUInt16LE(2,4);h.writeUInt32LE(b.length,32);assert.deepEqual([...decodeUIHH(Buffer.concat([h,b]))],[...b]);assert.throws(()=>decodeUIHH(b));});
test('reference mapping requires exact prefix and offsets',()=>{assert.equal(heritageMapping(bitmap(),scanDial(bitmap())),null);});
test('Studio includes import entry and valid script',async()=>{const html=await makeStudio({format:'chronocraft-studio-v2',canvas:{width:454,height:454},background:{width:454,height:454,url:'data:image/png;base64,AAAA'},layers:[]},'.');assert.match(html,/Package inspector/);assert.match(html,/id="watchFiles"/);assert.doesNotThrow(()=>new Function(html.match(/<script>([\s\S]*)<\/script>/)[1]));});
test('optional private reference ZAB', {skip:!process.env.CHRONO_REFERENCE_ZAB},async()=>{const r=await inspectWatchPackage('reference.zab',await readFile(process.env.CHRONO_REFERENCE_ZAB));assert.equal(r.packages[0].assets.length,5);assert.equal(r.packages[0].mapping.hands.length,3);});

function legacySample(){
  const header=Buffer.alloc(73);header.write('HMDIAL');header.writeUInt32LE(1,64);header.writeUInt32LE(29,68);header[72]=255;
  const b=Buffer.concat([header,bitmap(),bitmap()]);
  return b;
}
test('HMDIAL verifies index and full resource extent',()=>{const d=legacySample();assert.equal(legacyIndex(d,scanDial(d)).resourceCount,2);d[64]=3;assert.equal(legacyIndex(d,scanDial(d)),null);});
test('legacy frame stream reconstructs indexed HMDIAL',()=>{
  const first=Buffer.alloc(4096);first.write('HMDIAL');first.writeUInt32LE(1,4087);first.writeUInt32LE(29,4091);first[4095]=255;
  const h=Buffer.alloc(9);h[0]=78;h.writeUInt32LE(4105,1);h.writeUInt32LE(4096,5);
  const raw=Buffer.concat([h,first,bitmap(),bitmap()]);
  assert.deepEqual(Buffer.from(decodeLegacyDial(raw)),Buffer.concat([first,bitmap(),bitmap()]));
});
test('optional private HMDIAL reference', {skip:!process.env.CHRONO_LEGACY_BIN},async()=>{const raw=await readFile(process.env.CHRONO_LEGACY_BIN),r=await inspectWatchPackage('reference.bin',raw),p=r.packages[0];assert.equal(p.assets.length,121);assert.equal(p.legacy.preview,1);assert.deepEqual(Buffer.from(p.original),raw);});

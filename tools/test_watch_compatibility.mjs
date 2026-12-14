import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { scanDial,legacyIndex,inspectWatchPackage,choosePackagePreview,assessWatchPackage } from './watch_importer.mjs';
function fixture(size,pad){
  const first=64+8+pad,n=24+size*size*4,d=new Uint8Array(first+n+28),v=new DataView(d.buffer);
  d.set([72,77,68,73,65,76]);v.setUint32(64,pad,true);v.setUint32(68,pad+n,true);d.fill(255,72,first);
  for(const [at,w,h] of [[first,size,size],[first+n,1,1]]){d.set([66,77,255,255],at);[w,h,32,24,1].forEach((val,i)=>v.setUint32(at+4+i*4,val,true));}
  return d;
}
test('index accepts both observed alignments and rejects corrupted offsets',()=>{for(const [size,pad] of [[390,3],[454,1]]){const d=fixture(size,pad);const r=legacyIndex(d,scanDial(d));assert.equal(r.alignment,pad);assert.equal(r.resolution,size);assert.equal(r.preview,null);d[68]^=1;assert.equal(legacyIndex(d,scanDial(d)),null);}});
test('390 background displayed as partial and incompatible size',async()=>{const p=(await inspectWatchPackage('ocean.bin',fixture(390,3))).packages[0];assert.equal(choosePackagePreview(p).asset.width,390);assert.equal(choosePackagePreview(p).complete,false);assert.equal(assessWatchPackage(p).status,'mismatch');});
test('454 resolution does not certify compatibility',async()=>{const p=(await inspectWatchPackage('other.bin',fixture(454,1))).packages[0];assert.equal(assessWatchPackage(p).status,'unverified');assert.equal(assessWatchPackage(null).status,'unknown');});
test('optional real Ocean sample', {skip:!process.env.CHRONO_OCEAN_BIN},async()=>{const raw=await readFile(process.env.CHRONO_OCEAN_BIN),p=(await inspectWatchPackage('ocean.bin',raw)).packages[0];assert.equal(p.assets.length,90);assert.equal(p.legacy.alignment,3);assert.equal(p.legacy.resolution,390);assert.equal(choosePackagePreview(p).asset.width,390);assert.equal(assessWatchPackage(p).status,'mismatch');assert.deepEqual(Buffer.from(p.original),raw);});

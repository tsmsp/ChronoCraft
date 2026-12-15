import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { decodeLegacyDial,decodeUIHH,readZip } from './watch_importer.mjs';
import { parseLegacyClock,compileDigitalClock,encodeRawReference } from './conversion_engine.mjs';
test('raw UIHH encode/decode preserves arbitrary payload',()=>{const source=new Uint8Array(40);source.set([85,73,72,72,2,0]);const dial=Uint8Array.from({length:8195},(_,i)=>i%251);assert.deepEqual(decodeUIHH(encodeRawReference(dial,source)),dial);});
test('reject unknown input and reference',()=>{assert.throws(()=>parseLegacyClock(new Uint8Array(100)));assert.throws(()=>compileDigitalClock(new Uint8Array(100),new Uint8Array(100)));});
test('private real 454 sample and Heritage reference',{skip:!(process.env.CHRONO_LEGACY_BIN&&process.env.CHRONO_REFERENCE_ZAB)},async()=>{
 const data=decodeLegacyDial(await readFile(process.env.CHRONO_LEGACY_BIN)),plan=parseLegacyClock(data);
 assert.deepEqual(plan.pairs.map(p=>p.kind),['hour','minute','second']);assert.equal(plan.pairs[0].x,161);assert.equal(plan.pairs[0].spacing,1);
 const z=await readZip(await readFile(process.env.CHRONO_REFERENCE_ZAB)),dial=await z.read(z.entries.find(e=>e.name==='dial.bin'));
 assert.throws(()=>compileDigitalClock(data,dial),/omit/);const result=compileDigitalClock(data,dial,{allowPartial:true});assert.equal(result.report.deviceValidated,false);assert.equal(result.report.converted.length,3);assert.ok(result.report.omitted.length);
});

test('built-in baseline matches reference conversion for private sample',{skip:!(process.env.CHRONO_LEGACY_BIN&&process.env.CHRONO_REFERENCE_ZAB)},async()=>{
 const {convertWatchBinary,readReferencePackage}=await import('./conversion_engine.mjs');
 const legacy=await readFile(process.env.CHRONO_LEGACY_BIN),reference=await readReferencePackage(await readFile(process.env.CHRONO_REFERENCE_ZAB));
 const a=convertWatchBinary(legacy,reference,{allowPartial:true}),b=convertWatchBinary(legacy,null,{allowPartial:true});
 assert.deepEqual(a.source,b.source);
});

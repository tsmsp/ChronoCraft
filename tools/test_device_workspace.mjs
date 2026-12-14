import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeStudio } from './studio.mjs';
import { inspectConversionInput,readReferencePackage,convertWatchBinary } from './conversion_engine.mjs';
test('conversion engine available as shared browser-compatible functions',async()=>{
 assert.throws(()=>inspectConversionInput(new Uint8Array(9)));
 await assert.rejects(readReferencePackage(new Uint8Array(9)));
 const html=await makeStudio({format:'chronocraft-studio-v2',canvas:{width:454,height:454},background:{width:454,height:454,url:'data:image/png;base64,AAAA'},layers:[]},'.');
 for(const id of ['referencePick','controlDownload','conversionDialog','conversionRun','convertedDownload','allowPartial'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/Convert to GTR 2/);assert.doesNotThrow(()=>new Function(html.match(/<script>([\s\S]*)<\/script>/)[1]));
});
test('optional real private package conversion', {skip:!(process.env.CHRONO_REFERENCE_ZAB&&process.env.CHRONO_LEGACY_BIN)},async()=>{
 const reference=await readReferencePackage(await readFile(process.env.CHRONO_REFERENCE_ZAB)),raw=await readFile(process.env.CHRONO_LEGACY_BIN);
 const plan=inspectConversionInput(raw);assert.ok(plan.pairs.length>=2);
 assert.throws(()=>convertWatchBinary(raw,reference),/omit/);
 const result=convertWatchBinary(raw,reference,{allowPartial:true});
 assert.equal(result.report.deviceValidated,false);assert.equal(result.preview.width,306);assert.ok(result.report.decodedMatchesDial);
});

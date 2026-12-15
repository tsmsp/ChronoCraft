import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectTemplate,extractNativeSource} from '../../tools/template_compatibility.mjs';

function bitmap(size){
  const b=new Uint8Array(24+size*size*4),v=new DataView(b.buffer);
  b.set([66,77,255,255]);[size,size,32,24,1].forEach((n,i)=>v.setUint32(4+i*4,n,true));return b;
}
function join(...chunks){const b=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));let i=0;for(const c of chunks){b.set(c,i);i+=c.length;}return b;}
function frames(dial){
  const chunks=[];let p=0;
  while(p+4096<=dial.length){const h=new Uint8Array(9),v=new DataView(h.buffer);h[0]=78;v.setUint32(1,4105,true);v.setUint32(5,4096,true);chunks.push(h,dial.subarray(p,p+4096));p+=4096;}
  chunks.push(dial.subarray(p));return join(...chunks);
}
function native(size){
  const dial=bitmap(size),head=new Uint8Array(40),body=frames(dial),v=new DataView(head.buffer);
  head.set([85,73,72,72,2,0]);v.setUint32(22,head.length+body.length,true);v.setUint32(32,dial.length,true);
  return join(head,body);
}
function legacy(size,packed=true){
  const a=bitmap(size),b=bitmap(16),prefix=new Uint8Array(72),v=new DataView(prefix.buffer);
  prefix.set(new TextEncoder().encode('HMDIAL'));v.setUint32(64,0,true);v.setUint32(68,a.length,true);
  const dial=join(prefix,a,b);return packed?frames(dial):dial;
}
test('454 px UIHH is a candidate, never hardware certified',async()=>{
  const bytes=native(454),r=await inspectTemplate(bytes);
  assert.equal(r.kind,'native-candidate');assert.equal(r.resolution,454);assert.equal(r.hardwareVerified,false);
  assert.deepEqual(await extractNativeSource(bytes),bytes);
});
test('native other size is not a direct install candidate',async()=>{
  const b=native(390);assert.equal((await inspectTemplate(b)).kind,'native-other');await assert.rejects(extractNativeSource(b));
});
test('legacy sizes select separate conversion paths',async()=>{
  assert.equal((await inspectTemplate(legacy(454))).kind,'convert-47');
  assert.equal((await inspectTemplate(legacy(390))).kind,'convert-42');
});
test('truncated and unknown binaries fail closed',async()=>{
  assert.equal((await inspectTemplate(native(454).slice(0,100))).kind,'unknown');
  assert.equal((await inspectTemplate(new Uint8Array([1,2,3,4]))).kind,'unknown');
});

test('unpacked indexed HMDIAL uses the same conversion classification',async()=>{
  for(const size of [454,390]){
    const raw=legacy(size,false),packed=legacy(size,true);
    const a=await inspectTemplate(raw),b=await inspectTemplate(packed);
    assert.equal(a.kind,b.kind);assert.equal(a.resolution,size);
    await assert.rejects(extractNativeSource(raw));
  }
});
test('unpacked HMDIAL with unsupported index is identified but blocked',async()=>{
  const raw=legacy(454,false);raw[68]=255;
  const r=await inspectTemplate(raw);
  assert.equal(r.kind,'unknown');assert.equal(r.model,'HMDIAL — unpacked');
  assert.match(r.detail,/resource index variant not supported/);
  await assert.rejects(extractNativeSource(raw));
});

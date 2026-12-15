import test from 'node:test';
import assert from 'node:assert/strict';
import {convertWatchBinary,inspectConversionInput} from '../../tools/conversion_engine.mjs';
import {decodeUIHH,scanDial} from '../../tools/watch_importer.mjs';

const join=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const vi=n=>{const a=[];while(n>=128){a.push((n%128)|128);n=Math.floor(n/128);}a.push(n);return Uint8Array.from(a);};
const num=(k,n)=>join(vi(k*8),vi(n));
const msg=(k,b)=>join(vi(k*8+2),vi(b.length),b);
const le=n=>{const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n,true);return a;};
function bitmap(w,h){
  return join(Uint8Array.of(66,77,255,255),le(w),le(h),le(32),le(24),le(1),new Uint8Array(w*h*4));
}
function legacy(omitted=false){
  const images=[bitmap(454,454),...Array.from({length:10},()=>bitmap(8,12))];
  const bg=msg(1,join(num(1,0),num(2,0),num(3,0)));
  const digit=(x,y)=>join(num(1,x),num(2,y),num(3,1),num(4,10));
  const pair=(x,y)=>join(msg(1,digit(x,y)),msg(2,digit(x+9,y)));
  const time=join(msg(1,pair(100,100)),msg(2,pair(140,100)));
  const groups=[bg,time,...(omitted?[num(1,1)]:[])];
  let offset=0;
  const descriptors=groups.map((g,i)=>{const d=msg(i+2,join(num(1,offset),num(2,g.length)));offset+=g.length;return d;});
  const desc=join(msg(1,join(num(1,offset),num(2,images.length))),...descriptors);
  const header=new Uint8Array(64);header.set([72,77,68,73,65,76]);header[16]=40;const v=new DataView(header.buffer);v.setUint32(56,desc.length,true);v.setUint32(60,64,true);
  offset=0;const table=images.map(b=>{const n=le(offset);offset+=b.length;return n;});
  return join(header,desc,...groups,...table,...images);
}
test('built-in baseline converts indexed legacy without another file',()=>{
  const source=legacy(),plan=inspectConversionInput(source);
  assert.equal(plan.omitted.length,0);
  const out=convertWatchBinary(source,null);
  assert.equal(out.report.deviceValidated,false);
  assert.equal(out.report.converted.join(','),'hour,minute');
  const dial=decodeUIHH(out.source),blocks=scanDial(dial);
  assert.equal(blocks[1].width,454);assert.equal(blocks.length,12);
  assert.equal(new DataView(out.source.buffer).getUint32(22,true),out.source.length);
  assert.equal(out.preview.width,306);
});
test('built-in conversion still requires consent for omissions',()=>{
  const source=legacy(true);
  assert.throws(()=>convertWatchBinary(source,null),/omit/);
  const out=convertWatchBinary(source,null,{allowPartial:true});
  assert.equal(out.report.omitted[0],'legacy group 4');
});

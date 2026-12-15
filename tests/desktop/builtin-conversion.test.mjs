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

function analogLegacy({invalidPivot=false,extra=true,cover=false,badCover=false}={}){
  const images=[bitmap(454,454),bitmap(20,150),bitmap(16,205),bitmap(8,220),...(cover?[bitmap(12,12)]:[])];
  const bg=msg(1,join(num(1,0),num(2,0),num(3,0)));
  const hand=(id,x,y)=>join(msg(3,join(num(1,0),num(2,0))),msg(5,join(num(1,x),num(2,y),num(3,id))));
  const analog=join(msg(1,hand(1,invalidPivot?20:10,125)),msg(2,hand(2,8,180)),msg(3,hand(3,4,200)),...(cover?[msg(4,join(num(1,badCover?450:221),num(2,221),num(3,4)))]:[]));
  const groups=[[2,bg],...(extra?[[9,num(1,1)]]:[]),[10,analog]];
  let offset=0;const descriptors=groups.map(([tag,g])=>{const d=msg(tag,join(num(1,offset),num(2,g.length)));offset+=g.length;return d;});
  const desc=join(msg(1,join(num(1,offset),num(2,images.length))),...descriptors);
  const header=new Uint8Array(64);header.set([72,77,68,73,65,76]);header[16]=40;const v=new DataView(header.buffer);v.setUint32(56,desc.length,true);v.setUint32(60,64,true);
  offset=0;const table=images.map(b=>{const n=le(offset);offset+=b.length;return n;});
  return join(header,desc,...groups.map(([,g])=>g),...table,...images);
}
test('analog group 10 works without digital group 3',()=>{
  const input=analogLegacy(),plan=inspectConversionInput(input);
  assert.equal(plan.pairs.length,0);
  assert.equal(plan.hands.length,3);
  assert.deepEqual(plan.hands[0],{kind:'hour',index:1,px:10,py:125,x:227,y:227});
  assert.throws(()=>convertWatchBinary(input,null),/omit/);
  const output=convertWatchBinary(input,null,{allowPartial:true});
  assert.deepEqual(output.report.converted,['analog hour','analog minute','analog second']);
  assert.deepEqual(output.report.omitted,['legacy group 9']);
  const blocks=scanDial(decodeUIHH(output.source));
  assert.deepEqual(blocks.map(b=>[b.width,b.height]),[[306,306],[454,454],[20,150],[16,205],[8,220]]);
  assert.equal(output.report.deviceValidated,false);
});
test('invalid analog pivot fails closed',()=>{
  assert.throws(()=>inspectConversionInput(analogLegacy({invalidPivot:true})),/pointer geometry/);
});
test('analog-only conversion with no omissions needs no partial opt-in',()=>{
  assert.equal(convertWatchBinary(analogLegacy({extra:false}),null).report.omitted.length,0);
});

test('analog center cover survives conversion as its own image and binding',()=>{
  const input=analogLegacy({cover:true,extra:false}),plan=inspectConversionInput(input);
  assert.deepEqual(plan.hands[2].cover,{index:4,x:221,y:221});
  assert.equal(plan.omitted.length,0);
  const output=convertWatchBinary(input,null);
  assert.equal(output.report.converted.includes('second center cover'),true);
  const dial=decodeUIHH(output.source),blocks=scanDial(dial);
  assert.deepEqual(blocks.map(b=>[b.width,b.height]),[[306,306],[454,454],[20,150],[16,205],[8,220],[12,12]]);
  // Tag 5, nested coordinates (221,221), one-based image index 6.
  const needle=msg(5,join(msg(1,join(num(1,221),num(2,221))),num(2,6)));
  assert.equal(dial.subarray(0,blocks[0].offset).some((_,i)=>needle.every((b,j)=>dial[i+j]===b)),true);
});
test('out-of-canvas center cover is rejected',()=>{
  assert.throws(()=>inspectConversionInput(analogLegacy({cover:true,badCover:true})),/cover geometry/);
});
test('preview composites transparent hidden colors onto black without rewriting source background',()=>{
  const input=analogLegacy({extra:false}),bg=scanDial(input)[0];
  input.set([255,100,50,0],bg.start);
  input.set([40,80,160,255],bg.start+4*454*2+8);
  const output=convertWatchBinary(input,null),dial=decodeUIHH(output.source),blocks=scanDial(dial);
  assert.deepEqual(Array.from(output.preview.rgba.subarray(0,4)),[0,0,0,255]);
  assert.deepEqual(Array.from(dial.subarray(blocks[1].start,blocks[1].start+4)),[255,100,50,0]);
});

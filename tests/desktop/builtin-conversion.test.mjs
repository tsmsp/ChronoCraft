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
  assert.equal(out.report.omitted[0],'activity field 1');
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
  assert.equal(output.report.omitted.length,1);
  assert.equal(output.report.omitted[0].startsWith('battery digits ('),true);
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

function metricLegacy({bad=false,extended=false,narrow=false,fullDate=false,badMonth=false,multilingual=false}={}){
 const images=[bitmap(454,454),...Array.from({length:10},()=>bitmap(8,12))];
 const bg=msg(1,join(num(1,0),num(2,0),num(3,0)));
 const digit=(x,y)=>join(num(1,x),num(2,y),num(3,1),num(4,10));
 const pair=(x,y)=>join(msg(1,digit(x,y)),msg(2,digit(x+9,y)));
 const time=join(msg(1,pair(100,100)),msg(2,pair(140,100)));
 const number=(y,count=10,right=100)=>join(num(1,20),num(2,y),num(3,right),num(4,y+20),num(5,20),num(6,1),num(7,1),num(8,count));
 if(extended)images.push(bitmap(3,12),bitmap(10,12));
 const activity=join(msg(2,number(200)),msg(3,number(230,bad?9:10)),...(extended?[msg(4,join(msg(1,number(310)),num(2,12),num(3,11)))]:[]),msg(5,msg(1,number(260))));
 const battery=msg(1,number(290,10,narrow?36:100));
 const monthBase=images.length,monthCount=badMonth?11:12;
 if(fullDate)images.push(...Array.from({length:monthCount},(_,i)=>bitmap(15+i%3,10)));
 const weekBase=images.length,weekCount=multilingual?14:7;
 if(fullDate)images.push(...Array.from({length:weekCount},()=>bitmap(19,10)));
 const imageSet=(x,y,base,count)=>join(num(1,x),num(2,y),num(3,base),num(4,count));
 const calendar=join(msg(1,join(msg(1,join(...(fullDate?[msg(2,imageSet(110,370,monthBase,monthCount))]:[msg(1,number(340))]),msg(3,number(370)))),num(3,1),num(4,1))),...(fullDate?[msg(2,imageSet(110,386,weekBase,weekCount)),msg(5,msg(1,msg(1,number(400))))]:[]));
 const groups=[[2,bg],[3,time],[4,activity],...((extended||fullDate)?[[5,calendar]]:[]),[9,battery]];
 let offset=0;
 const descs=groups.map(([tag,g])=>{const d=msg(tag,join(num(1,offset),num(2,g.length)));offset+=g.length;return d;});
 const desc=join(msg(1,join(num(1,offset),num(2,images.length))),...descs);
 const header=new Uint8Array(64);header.set([72,77,68,73,65,76]);header[16]=40;const v=new DataView(header.buffer);v.setUint32(56,desc.length,true);v.setUint32(60,64,true);
 offset=0;const table=images.map(b=>{const n=le(offset);offset+=b.length;return n;});
 return join(header,desc,...groups.map(([,g])=>g),...table,...images);
}
test('system activity conversion retains four live metric bindings',()=>{
 const input=metricLegacy(),plan=inspectConversionInput(input);
 assert.deepEqual(plan.metrics.map(m=>m.type),[3,4,2,1]);
 assert.equal(plan.omitted.length,0);
 const out=convertWatchBinary(input,null),dial=decodeUIHH(out.source),blocks=scanDial(dial);
 assert.deepEqual(out.report.converted,['hour','minute','calories digits','pulse digits','steps digits','battery digits']);
 assert.equal(blocks.length,12); // font shared by time and all metrics
 const v=new DataView(dial.buffer,dial.byteOffset,dial.byteLength);
 assert.ok(v.getUint32(40,true)>0);
 // Inspect actual wire descriptors and extract System parameters.
 const start=48,descEnd=start+v.getUint32(40,true);
 const readFields=bytes=>{let i=0;const fields=[];const vint=()=>{let n=0,shift=0,b;do{b=bytes[i++];n+=(b&127)*2**shift;shift+=7;}while(b&128);return n;};while(i<bytes.length){const key=vint(),wire=key&7,tag=key>>3;if(wire===0)fields.push({tag,value:vint()});else if(wire===2){const size=vint();fields.push({tag,value:bytes.slice(i,i+size)});i+=size;}else throw Error('unexpected wire');}return fields;};
 const sys=readFields(readFields(dial.slice(start,descEnd)).find(f=>f.tag===5).value);
 const offset=sys.find(f=>f.tag===1).value,length=sys.find(f=>f.tag===2).value;
 const records=readFields(dial.slice(descEnd+offset,descEnd+offset+length));
 assert.deepEqual(records.map(f=>f.tag),[3,3,3,3]);
 assert.deepEqual(records.map(f=>readFields(f.value).find(t=>t.tag===1).value),[3,4,2,1]);
});
test('unsupported metric font needs partial opt-in and is not encoded',()=>{
 const input=metricLegacy({bad:true}),plan=inspectConversionInput(input);
 assert.equal(plan.metrics.length,3);assert.equal(plan.omitted[0].startsWith('pulse digits ('),true);
 assert.throws(()=>convertWatchBinary(input,null),/omit/);
 const out=convertWatchBinary(input,null,{allowPartial:true});
 assert.equal(out.report.converted.includes('pulse digits'),false);
});

test('distance keeps decimal and unit resources and calendar binds numeric month/day',()=>{
 const input=metricLegacy({extended:true}),plan=inspectConversionInput(input);
 const distance=plan.metrics.find(m=>m.kind==='distance');
 assert.equal(distance.decimal,11);assert.equal(distance.unit,12);
 assert.deepEqual(plan.dates.map(d=>[d.kind,d.type,d.pad]),[['month',1,true],['day',2,true]]);
 assert.equal(plan.omitted.length,0);
 const out=convertWatchBinary(input,null),dial=decodeUIHH(out.source),blocks=scanDial(dial);
 assert.ok(out.report.converted.includes('distance digits'));
 assert.ok(out.report.converted.includes('day digits'));
 assert.deepEqual(blocks.slice(-2).map(b=>[b.width,b.height]),[[3,12],[10,12]]);
});
test('narrow battery can reserve one extra digit with explicit approximation warning',()=>{
 const input=metricLegacy({narrow:true}),plan=inspectConversionInput(input);
 assert.equal(plan.metrics.find(m=>m.kind==='battery').expanded,true);
 assert.ok(plan.omitted.some(s=>s.includes('battery bounding box expanded')));
 assert.throws(()=>convertWatchBinary(input,null),/omit/);
 assert.ok(convertWatchBinary(input,null,{allowPartial:true}).report.converted.includes('battery digits'));
});

test('calendar converts month name, weekday and full year with live bindings',()=>{
 const input=metricLegacy({fullDate:true}),plan=inspectConversionInput(input);
 assert.deepEqual(plan.dates.map(m=>[m.kind,m.count]),[['day',10],['month name',12],['weekday',7],['year',10]]);
 assert.equal(plan.omitted.length,0);
 const out=convertWatchBinary(input,null),dial=decodeUIHH(out.source),blocks=scanDial(dial);
 assert.ok(out.report.converted.includes('month name images'));
 assert.ok(out.report.converted.includes('weekday images'));
 assert.ok(out.report.converted.includes('year digits'));
 assert.equal(blocks.length,31);
 // Check compiled date group, including image-per-value mode for month
 // and weekday's own field, rather than embedding a fixed date.
 const read=bytes=>{let p=0;const fs=[];const v=()=>{let n=0,s=0,b;do{b=bytes[p++];n+=(b&127)*2**s;s+=7;}while(b&128);return n;};while(p<bytes.length){const key=v(),tag=key>>3;if((key&7)===0)fs.push({tag,value:v()});else if((key&7)===2){const n=v();fs.push({tag,value:bytes.slice(p,p+n)});p+=n;}else throw Error('wire');}return fs;};
 const field=(fs,tag)=>fs.find(f=>f.tag===tag).value;
 const end=48+new DataView(dial.buffer).getUint32(40,true),desc=read(field(read(dial.slice(48,end)),5));
 const sys=read(dial.slice(end+field(desc,1),end+field(desc,1)+field(desc,2)));
 const date=read(field(sys,2)),records=date.filter(f=>f.tag===1).map(f=>read(f.value));
 assert.deepEqual(records.map(f=>field(f,1)),[2,1,0]);
 const month=read(field(records[1],3)),year=read(field(records[2],3));
 assert.equal(field(month,6),1);assert.equal(field(year,5),0);
 const week=read(field(read(field(date,2)),3));
 assert.equal(field(week,5),0);
 const countFor=txt=>field(read(field(read(field(read(field(txt,1)),4)),2)),2);
 assert.equal(countFor(month),12);assert.equal(countFor(week),7);
});
test('invalid month set does not suppress valid weekday and year',()=>{
 const input=metricLegacy({fullDate:true,badMonth:true}),plan=inspectConversionInput(input);
 assert.ok(plan.omitted.some(s=>s.startsWith('month name (')));
 assert.ok(plan.dates.some(m=>m.kind==='weekday'));assert.ok(plan.dates.some(m=>m.kind==='year'));
 assert.throws(()=>convertWatchBinary(input,null),/omit/);
});
test('multilingual weekday retains documented non-Chinese subset with warning',()=>{
 const plan=inspectConversionInput(metricLegacy({fullDate:true,multilingual:true}));
 assert.equal(plan.dates.find(m=>m.kind==='weekday').base,30);
 assert.ok(plan.omitted.some(s=>s.includes('alternate language')));
});

// Geometries transcribed from the inspected real MD254 file. Generated bitmap
// placeholders only: the original user-supplied BIN and graphics are not committed.
function md254Geometry(){
 const images=[bitmap(454,454),bitmap(266,266)];
 const add=(n,w,h)=>{const base=images.length;for(let i=0;i<n;i++)images.push(bitmap(w,h));return base;};
 const main=add(10,59,80),sec=add(10,32,43),font=add(10,24,30),decimal=add(1,11,30),unit=add(1,1,1);
 const year=add(10,17,28),month=add(12,54,22),week=add(7,67,17);
 const signedMinusOne=Uint8Array.of(48,255,255,255,255,255,255,255,255,255,1);
 const n=(x,y,r,b,align,spacing,base)=>join(num(1,x),num(2,y),num(3,r),num(4,b),num(5,align),spacing===-1?signedMinusOne:num(6,spacing),num(7,base),num(8,10));
 const imageSet=(x,y,base,count)=>join(num(1,x),num(2,y),num(3,base),num(4,count));
 const pair=(x,x2,y,base)=>join(msg(1,imageSet(x,y,base,10)),msg(2,imageSet(x2,y,base,10)));
 const bg=join(msg(1,join(num(1,0),num(2,0),num(3,0))),msg(3,join(num(1,0),num(2,0),num(3,1))));
 const time=join(msg(1,pair(280,342,118,main)),msg(2,pair(271,333,215,main)),msg(3,pair(273,307,308,sec)));
 const activity=join(msg(3,n(77,260,154,290,66,2,font)),msg(4,join(msg(1,n(76,207,206,238,66,0,font)),num(2,unit),num(3,decimal))),msg(5,msg(1,n(79,159,208,193,66,2,font))));
 const calendar=join(msg(1,join(msg(1,join(msg(2,imageSet(196,400,month,12)),msg(3,n(94,394,218,435,72,4,font)))),num(3,1),num(4,1))),msg(2,imageSet(187,421,week,7)),msg(5,msg(1,msg(1,n(251,403,329,430,72,-1,year)))));
 const battery=msg(1,n(32,120,94,144,72,0,year));
 const groups=[[2,bg],[3,time],[4,activity],[5,calendar],[9,battery]];
 let offset=0;
 const descs=groups.map(([tag,g])=>{const d=msg(tag,join(num(1,offset),num(2,g.length)));offset+=g.length;return d;});
 const desc=join(msg(1,join(num(1,offset),num(2,images.length))),...descs);
 const header=new Uint8Array(64);header.set([72,77,68,73,65,76]);header[16]=40;const v=new DataView(header.buffer);v.setUint32(56,desc.length,true);v.setUint32(60,64,true);
 offset=0;const table=images.map(b=>{const n=le(offset);offset+=b.length;return n;});
 return join(header,desc,...groups.map(([,g])=>g),...table,...images);
}
test('real MD254 calendar geometry accepts signed year spacing and preserves all date fields',()=>{
 const plan=inspectConversionInput(md254Geometry());
 const year=plan.dates.find(d=>d.kind==='year');assert.equal(year.spacing,-1);
 assert.deepEqual(plan.dates.map(d=>d.kind),['day','month name','weekday','year']);
 const out=convertWatchBinary(md254Geometry(),null,{allowPartial:true});
 assert.ok(out.report.converted.includes('year digits'));
 const dial=decodeUIHH(out.source),end=scanDial(dial)[0].offset;
 // Text.Spacing field 4 is a 64-bit signed long varint.
 const needle=[32,255,255,255,255,255,255,255,255,255,1];
 assert.ok(dial.subarray(0,end).some((_,i)=>needle.every((b,j)=>dial[i+j]===b)));
});
test('real MD254 distance and battery geometry retain numeric bindings',()=>{
 const plan=inspectConversionInput(md254Geometry());
 const distance=plan.metrics.find(m=>m.kind==='distance'),battery=plan.metrics.find(m=>m.kind==='battery');
 assert.equal(distance.excessWidth,1);assert.equal(battery.excessHeight,3);
 assert.equal(battery.y,120);assert.equal(distance.x,76);
 assert.ok(plan.omitted.some(s=>s.startsWith('distance bounding box expanded')));
 assert.ok(plan.omitted.some(s=>s.startsWith('battery bounding box expanded')));
 const out=convertWatchBinary(md254Geometry(),null,{allowPartial:true});
 assert.ok(out.report.converted.includes('distance digits'));assert.ok(out.report.converted.includes('battery digits'));
});

// MD254's exact descriptor groups and resource geometry, with synthetic pixels.
// The private original bitmap data is deliberately not committed.
function md254ExactDescriptors(){
 const prefix=Uint8Array.from('484d4449414c00ffffffff06ffffffff28008cea000001bcffffffffffffffffffffffffffffffffffffffffffffffffffffffff7e00000044000000400000000a0508a60410771204080010101a040810105822040868107e2a0508e6011058320508be02102f3a0508ed02101e4205088b0310244a0508af03104182010508f00310360a060800100018001a060800100018010a160a0908980210761802200a120908d60210761802200a12180a0a088f0210d7011802200a120a08cd0210d7011802200a1a180a0a08910210b402180c200a120a08b30210b402180c200a220a089e0310b401182220231a13084d108402189a0120a202284230023816400a22190a13084c10cf0118ce0120ee01284230003816400a102118202a150a13084f109f0118d00120c101284230023816400a3a0708b201105d185b622a082f120608a80110f801120608a80110f801120608a101109b02120608a101109b021206089b01109b0268210a270a21120a08c401109003185c200c1a13085e108a0318da0120b303284830043816400a18012001120a08bb0110a503186820072a210a1f0a1d08fb0110930318c90220ae03284830ffffffffffffffffff013824400a0a0d0a09089902102318342019104d121e0a1208a702105018ea022069284830003850400a1a080800104f184e204f1a1c08be01107a182e202e289c0230c903381140c3e0a1f80f48b401505a0a0a0a0608f30110b901106f120a0a0608ec0110d601102e220a0a0608930310e80110700a1108201078185e209001284830003824400a1a2c08711205080410fc011205080210e8011205080110d7011205080110c4011205080110b2011205080210a1010a0c0a0a082e108d0118b4012036120c0a0a082710f70118c70120741a0b0a090886021017187f2055220b0a090802109e011823206d'.match(/../g),x=>parseInt(x,16));
 assert.equal(prefix.length,682);
 const runs=[[1,454,454],[1,266,266],[10,59,80],[10,32,43],[10,24,30],[1,11,30],[1,1,1],[2,41,55],[10,17,28],[1,25,15],[2,80,73],[2,84,73],[1,59,81],[26,30,30],[1,22,37],[1,14,37],[10,17,28],[1,110,110],[1,26,42],[12,54,22],[7,67,17],[1,18,20],[1,20,20],[1,22,18],[1,29,19],[1,33,17],[1,37,19],[1,43,18],[1,46,17]];
 const images=runs.flatMap(([n,w,h])=>Array.from({length:n},()=>bitmap(w,h)));
 assert.equal(images.length,119);
 let offset=2;const table=images.map(b=>{const n=le(offset);offset+=b.length;return n;});
 return join(prefix,...table,Uint8Array.of(255,255),...images);
}
test('MD254 exact descriptors preserve temperature symbols, calendar, numeric metrics and original H graphic',()=>{
 const input=md254ExactDescriptors(),plan=inspectConversionInput(input);
 const temp=plan.metrics.find(m=>m.kind==='temperature');
 assert.deepEqual([temp.base,temp.minus,temp.unit,temp.noData],[80,79,78,79]);
 assert.deepEqual(plan.dates.map(m=>m.kind),['day','month name','weekday','year']);
 const pulse=plan.progress.find(p=>p.kind==='pulse');
 assert.deepEqual(pulse.slots.filter(Boolean).map(x=>x.index),[47,48,49,50,51]);
 assert.deepEqual(pulse.slots.find(x=>x?.index===51),{index:51,x:155,y:283});
 assert.ok(plan.progress.some(p=>p.kind==='battery'));
 const out=convertWatchBinary(input,null,{allowPartial:true});
 assert.ok(out.report.converted.includes('temperature digits'));
 assert.ok(out.report.converted.includes('pulse graphic'));
 assert.ok(out.report.converted.includes('battery graphic'));
 assert.ok(out.report.converted.includes('year digits'));
 assert.ok(out.source.length<=2*1024*1024);
 assert.ok(out.report.omitted.some(s=>s.includes('weather icon set')));
 const dial=decodeUIHH(out.source),blocks=scanDial(dial);
 assert.ok(blocks.some(b=>b.width===59&&b.height===81));
});

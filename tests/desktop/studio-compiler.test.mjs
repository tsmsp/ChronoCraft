import test from 'node:test';
import assert from 'node:assert/strict';
import {compileStudioAnalog,compileStudioNative} from '../../tools/conversion_engine.mjs';
import {planStudioAnalog,planStudio} from '../../tools/studio_compile_model.mjs';
import {decodeUIHH,scanDial} from '../../tools/watch_importer.mjs';
import {digitalDefaults,digitalPreset} from '../../tools/digital_engine.mjs';
import {readFile} from 'node:fs/promises';
const pixel=(width,height,rgba=[15,26,37,255])=>{const data=new Uint8ClampedArray(width*height*4);for(let i=0;i<data.length;i+=4)data.set(rgba,i);return {width,height,rgba:data};};
const hand=(kind,w,h,px,py)=>({...pixel(w,h,[230,190,80,255]),kind,x:227,y:227,px,py});
const input=()=>({background:pixel(454,454),hands:[hand('hour',30,151,15,127),hand('minute',23,211,11,187),hand('second',13,225,6,201)]});
const png='data:image/png;base64,AAAA';
const layer=(id,source='static')=>({id,name:id,url:png,width:20,height:120,source,center:{x:227,y:227},pivot:{x:10,y:100},visible:true});
const doc=()=>({format:'chronocraft-studio-v2',name:'Design',canvas:{width:454,height:454},background:{url:png,width:454,height:454},layers:[layer('dial'),layer('hour','hour'),layer('minute','minute'),layer('second','second')]});
test('Studio compiles an opaque background and three dynamic hands to native source',()=>{
 const out=compileStudioAnalog(input()),dial=decodeUIHH(out.source),blocks=scanDial(dial);
 assert.deepEqual(blocks.map(b=>[b.width,b.height]),[[306,306],[454,454],[30,151],[23,211],[13,225]]);
 assert.deepEqual(Array.from(dial.slice(blocks[1].start,blocks[1].start+4)),[37,26,15,255]);
 assert.deepEqual(out.report.converted,['analog hour','analog minute','analog second']);
 assert.equal(out.report.deviceValidated,false);
 assert.equal(out.report.decodedMatchesDial,true);
 assert.equal(out.report.omitted.length,0);
 assert.equal(new DataView(out.source.buffer).getUint32(22,true),out.source.length);
 assert.ok(out.source.length<=2097152);
});
test('Studio rejects invalid geometry and transfer-sized output',()=>{
 const a=input();a.hands[0].px=30;assert.throws(()=>compileStudioAnalog(a),/geometry/);
 const b=input();b.hands[1].x=0;assert.throws(()=>compileStudioAnalog(b),/geometry/);
 const c=input();c.hands[0]=hand('hour',454,454,227,227);c.hands[1]=hand('minute',454,454,227,227);assert.throws(()=>compileStudioAnalog(c),/2 MiB/);
});
test('Studio supports two hands and rejects reversed or duplicate hand bindings',()=>{
 const a=input();a.hands.pop();assert.equal(compileStudioAnalog(a).report.converted.length,2);
 a.hands.reverse();assert.throws(()=>compileStudioAnalog(a),/order/);
 const b=input();b.hands[2].kind='minute';assert.throws(()=>compileStudioAnalog(b),/order/);
});
test('Studio plan preserves visible static order and explicitly excludes hidden layers',()=>{
 const p=doc();p.layers.splice(1,0,{...layer('hidden','battery'),visible:false},layer('decoration'));
 const plan=planStudioAnalog(p);
 assert.deepEqual(plan.staticLayers.map(l=>l.id),['dial','decoration']);
 assert.deepEqual(plan.hands.map(l=>l.source),['hour','minute','second']);
 assert.deepEqual(plan.hidden,['hidden']);
});
test('Studio plan refuses lossy layering and unsupported sensor or digital components',()=>{
 const p=doc();p.layers.push(layer('overlay'));assert.throws(()=>planStudioAnalog(p),/above a clock hand/);
 const q=doc();q.layers[1].source='battery';assert.throws(()=>planStudioAnalog(q),/Unsupported pointer binding/);
 const r=doc();r.layers.reverse();assert.throws(()=>planStudioAnalog(r),/ordered|above/);
});
test('Studio uses one device session and invalidates stale compiled snapshots',async()=>{
 const read=p=>readFile(new URL('../../'+p,import.meta.url),'utf8');
 const panel=await read('src/features/device/DevicePanel.tsx'),studio=await read('src/features/studio/StudioCompilePanel.tsx'),compiler=await read('src/features/studio/studio-compile.ts');
 assert.match(panel,/TransferContext.Provider value=\{transfer\}/);
 assert.match(panel,/onInstall:install/);
 assert.match(studio,/compiled\?\.project===project/);
 assert.match(studio,/confirmed!==project/);
 assert.match(studio,/transfer.onInstall\(current.prepared/);
 assert.match(compiler,/prepareControlFile\(new File/);
 assert.doesNotMatch(studio,/installWatchface|authenticateWatch/);
});

test('native Studio digital clock encodes real digit sets without analog hands',()=>{
 const digit=()=>Array.from({length:10},()=>pixel(18,32));
 const fields=[{kind:'hour',x:110,y:170,spacing:2,glyphs:digit()},{kind:'minute',x:210,y:170,spacing:2,glyphs:digit()},{kind:'battery',x:100,y:260,spacing:2,glyphs:digit(),unit:pixel(8,32)}];
 const out=compileStudioNative({background:pixel(454,454),hands:[],fields});
 assert.deepEqual(out.report.converted,['hour','minute','battery digits']);
 assert.equal(out.report.decodedMatchesDial,true);
 assert.equal(out.report.deviceValidated,false);
 assert.equal(scanDial(decodeUIHH(out.source)).length,33);
 assert.throws(()=>compileStudioNative({background:pixel(454,454),hands:[],fields:[fields[0]]}),/hour and minute/);
 assert.throws(()=>compileStudioNative({background:pixel(454,454),hands:[],fields:[...fields,fields[0]]}),/duplicate/);
});
test('native Studio hybrid combines digital clock and analog pointers',()=>{
 const a=input(),glyphs=Array.from({length:10},()=>pixel(10,18));
 const out=compileStudioNative({...a,fields:[{kind:'hour',x:100,y:300,spacing:1,glyphs},{kind:'minute',x:140,y:300,spacing:1,glyphs}]});
 assert.deepEqual(out.report.converted,['hour','minute','analog hour','analog minute','analog second']);
 assert.equal(out.report.decodedMatchesDial,true);
});

test('LCD panel and static labels no longer block compilation',()=>{
 const p=doc();
 const d={...digitalDefaults(),kind:'lcd-panel',width:24,height:120};
 p.layers.unshift({...layer('lcd'),width:24,digital:d});
 assert.equal(planStudioAnalog(p).staticLayers[0].name,'lcd');
 const q=doc();
 q.layers=[{...layer('lcd'),width:24,digital:d},{...layer('clock'),width:24,digital:{...d,kind:'digital-time'}}];
 assert.equal(planStudio(q).dynamicLayers.length,1);
 q.layers.push({...layer('indicator'),width:24,center:{x:40,y:200},digital:{...d,kind:'status-icon',text:'AM/PM'}});
 const adjusted=planStudio(q);
 assert.deepEqual(adjusted.replacements,['indicator']);
 assert.match(adjusted.warnings[0],/24H/);
 assert.equal(q.layers.at(-1).digital.text,'AM/PM');
 q.layers[1].digital.clockFormat='12h';
 assert.throws(()=>planStudio(q),/12-hour/);
});

test('all built-in digital presets pass native planning including legacy 24-hour AM/PM',()=>{
 for(const name of ['santos','amber2','retro','sport','databank','hybrid','led','minimal']){
  const p=doc();p.layers=digitalPreset(name).components.map((c,i)=>({...layer(String(i)),name:c.name,width:c.recipe.width,height:c.recipe.height,center:c.center,pivot:{x:Math.floor(c.recipe.width/2),y:Math.floor(c.recipe.height/2)},digital:c.recipe}));
  if(name==='hybrid')p.layers.push(...doc().layers.slice(1));
  assert.equal(planStudio(p).warnings.length,0,name);
  const badge=p.layers.find(l=>l.digital?.text==='24H');
  if(badge){badge.digital.text='AM/PM';assert.deepEqual(planStudio(p).replacements,[badge.id],name);}
 }
});

test('refined LCD cases keep native fields inside the 454 canvas and decorations below live data',()=>{
 for(const name of ['amber2','retro','sport','databank','led','minimal']){
  const p=doc();p.layers=digitalPreset(name).components.map((c,i)=>({...layer(String(i)),name:c.name,width:c.recipe.width,height:c.recipe.height,center:c.center,pivot:{x:Math.floor(c.recipe.width/2),y:Math.floor(c.recipe.height/2)},digital:c.recipe}));
  const plan=planStudio(p);
  assert.equal(plan.dynamicLayers.length,7,name);
  assert.equal(plan.staticLayers.length,1,name);
  for(const l of p.layers){const x=l.center.x-l.pivot.x,y=l.center.y-l.pivot.y;assert.ok(x>=0&&y>=0&&x+l.width<=454&&y+l.height<=454,name);}
 }
});

test('Ultra Retro Amber v2 keeps 24-hour native bindings and a full-strip weekday image set',()=>{
 const preset=digitalPreset('amber2'),kinds=preset.components.map(c=>c.recipe.kind+(c.recipe.kind==='digital-date'?':'+c.recipe.dateFormat:''));
 assert.equal(preset.title,'Ultra Retro Amber v2');
 assert.deepEqual(kinds,['status-icon','heart-rate','steps','digital-date:weekday-row','digital-time','segment-display','digital-date:date','battery']);
 const clock=preset.components.find(c=>c.recipe.kind==='digital-time').recipe;
 assert.equal(clock.clockFormat,'24h');assert.equal(clock.seconds,false);
 assert.equal(preset.components.find(c=>c.recipe.kind==='segment-display').recipe.binding,'seconds');
 assert.ok(preset.components.every(c=>!c.recipe.panel));
});
test('weekday-row fields compile as seven uniform weekday images',()=>{
 const strip=()=>Array.from({length:7},()=>pixel(298,18));
 const digit=()=>Array.from({length:10},()=>pixel(18,32));
 const out=compileStudioNative({background:pixel(454,454),hands:[],fields:[{kind:'hour',x:90,y:220,spacing:2,glyphs:digit()},{kind:'minute',x:200,y:220,spacing:2,glyphs:digit()},{kind:'weekday',x:78,y:192,spacing:0,glyphs:strip()}]});
 assert.deepEqual(out.report.converted,['hour','minute','weekday images']);
 assert.equal(out.report.decodedMatchesDial,true);
 assert.ok(out.source.length<=2097152);
});

test('Santos Gold plans seven live fields, no AM/PM and nothing outside the canvas',()=>{
 const p=doc();p.layers=digitalPreset('santos').components.map((c,i)=>({...layer(String(i)),name:c.name,width:c.recipe.width,height:c.recipe.height,center:c.center,pivot:{x:Math.floor(c.recipe.width/2),y:Math.floor(c.recipe.height/2)},digital:c.recipe}));
 const plan=planStudio(p);
 assert.equal(plan.dynamicLayers.length,7);assert.equal(plan.staticLayers.length,0);assert.equal(plan.warnings.length,0);
 for(const l of p.layers){const x=l.center.x-l.pivot.x,y=l.center.y-l.pivot.y;assert.ok(x>=0&&y>=0&&x+l.width<=454&&y+l.height<=454,l.name);}
});
test('month names compile as a 12-image set and cannot be mixed with month digits',()=>{
 const digit=(w,h)=>Array.from({length:10},()=>pixel(w,h));
 const base=[{kind:'hour',x:90,y:220,spacing:2,glyphs:digit(18,32)},{kind:'minute',x:200,y:220,spacing:2,glyphs:digit(18,32)},{kind:'day',x:140,y:340,spacing:1,glyphs:digit(13,22)}];
 const names={kind:'monthName',x:175,y:340,spacing:0,glyphs:Array.from({length:12},()=>pixel(41,22))};
 const out=compileStudioNative({background:pixel(454,454),hands:[],fields:[...base,names]});
 assert.deepEqual(out.report.converted,['hour','minute','day digits','month name images']);
 assert.equal(out.report.decodedMatchesDial,true);
 assert.throws(()=>compileStudioNative({background:pixel(454,454),hands:[],fields:[...base,{...names,glyphs:names.glyphs.slice(1)}]}),/Invalid Studio digital field/);
 assert.throws(()=>compileStudioNative({background:pixel(454,454),hands:[],fields:[...base,names,{kind:'month',x:300,y:340,spacing:1,glyphs:digit(13,22)}]}),/month digits or month names/);
});

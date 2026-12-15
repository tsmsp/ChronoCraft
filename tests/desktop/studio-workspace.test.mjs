import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateProject,editLayers} from '../../tools/layer_model.mjs';
import {angleFor} from '../../tools/complication_model.mjs';
import {digitalPreset,digitalText,digitalDefaults} from '../../tools/digital_engine.mjs';
import {normalizeRecipe,recipeGeometry} from '../../tools/design_engine.mjs';
const png='data:image/png;base64,AAAA';
const state={hour:10,minute:8,second:32,battery:68,stepsGoalPercent:62,steps:6200,heartRate:72,date:'2026-12-03'};
const asset=(width,height)=>({url:png,width,height});
const layer=(id,source='static')=>({id,name:id,...asset(20,120),source,center:{x:227,y:227},pivot:{x:10,y:100},visible:true});
const doc=()=>({format:'chronocraft-studio-v2',name:'Design',canvas:{width:454,height:454},background:asset(454,454),layers:[layer('hour','hour'),layer('minute','minute')]});
test('Studio project round-trips with ordered, independently editable layers',()=>{
 const p=doc(),q=editLayers(p,{type:'geometry',id:'hour',center:{x:200,y:210},pivot:{x:5,y:80}});
 assert.deepEqual(p.layers[0].center,{x:227,y:227});
 assert.deepEqual(q.layers[1].pivot,p.layers[1].pivot);
 const r=editLayers(q,{type:'duplicate',id:'hour',newId:'copy'});
 const s=editLayers(r,{type:'move',id:'copy',delta:1});
 const t=editLayers(s,{type:'visibility',id:'copy'});
 assert.deepEqual(t.layers.map(l=>l.id),['hour','minute','copy']);
 assert.equal(t.layers[2].visible,false);
 assert.deepEqual(validateProject(JSON.parse(JSON.stringify(t))),t);
});
test('Studio rejects invalid coordinates, remote images, and duplicate IDs',()=>{
 assert.throws(()=>editLayers(doc(),{type:'geometry',id:'hour',center:{x:454,y:0},pivot:{x:0,y:0}}));
 const p=doc();p.layers[0].url='https://example.com/image.png';assert.throws(()=>validateProject(p));
 const q=doc();q.layers[1].id=q.layers[0].id;assert.throws(()=>validateProject(q));
});
test('analog and digital preview values use the existing design engines',()=>{
 assert.equal(angleFor('second',state),192);
 assert.equal(angleFor('minute',state),51.2);
 assert.equal(digitalText({...digitalDefaults(),seconds:true},state),'10:08:32');
 assert.equal(digitalText({...digitalDefaults(),kind:'battery'},state),'68%');
 assert.equal(digitalText({...digitalDefaults(),kind:'digital-date',dateFormat:'weekday'},state),'THU');
 const r=normalizeRecipe({kind:'hand',finish:'steel',base:'#c2c4c7',accent:'#eae5d6',size:160,length:123,width:22,ticks:60,shape:'dauphine'});
 assert.deepEqual(recipeGeometry(r),{width:30,height:151,pivot:{x:15,y:127}});
});
test('digital and hybrid presets are valid v2 documents',()=>{
 for(const name of ['retro','hybrid']){
  const p=doc();p.layers=digitalPreset(name).components.map((c,i)=>({id:String(i),name:c.name,...asset(c.recipe.width,c.recipe.height),source:'static',center:c.center,pivot:{x:Math.floor(c.recipe.width/2),y:Math.floor(c.recipe.height/2)},visible:true,digital:c.recipe}));
  assert.equal(validateProject(p).layers.length,p.layers.length);
 }
});
test('desktop Studio is additive and project I/O is separate from Bluetooth',async()=>{
 const read=p=>readFile(new URL('../../'+p,import.meta.url),'utf8');
 const app=await read('src/app/App.tsx'),studio=await read('src/features/studio/Studio.tsx'),native=await read('src-tauri/src/main.rs'),save=await read('src-tauri/src/export.rs');
 assert.match(app,/<DevicePanel[^>]+libraryVisible=\{workspace==='library'\}/);
 assert.match(app,/<Studio active=\{workspace==='studio'\}/);
 assert.match(studio,/makeProject\('analog'\)/);
 assert.match(studio,/setPointerCapture/);
 assert.match(studio,/saveStudioProject\(snapshot\)/);
 assert.match(studio,/<StudioCompilePanel project=\{project\}/);
 assert.doesNotMatch(studio,/installWatchface|authenticateWatch|disconnectWatch/);
 assert.match(native,/export::save_bin, export::save_studio_project/);
 assert.match(save,/spawn_blocking/);
 assert.match(save,/create_new\(true\)/);
});

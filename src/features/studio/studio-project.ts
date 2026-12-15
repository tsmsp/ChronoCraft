
import {validateProject,editLayers} from '../../../tools/layer_model.mjs';
import {normalizeRecipe,drawRecipe} from '../../../tools/design_engine.mjs';
import {digitalDefaults,digitalPreset,drawDigital,normalizeDigital} from '../../../tools/digital_engine.mjs';
import {drawDigitalFace,drawGoldEmblem} from '../../../tools/digital_face_design.mjs';
import type {Asset,Binding,DesignRecipe,DigitalRecipe,DigitalPresetName,Layer,Point,Project,ProjectKind,Simulation} from './studio-types';

export const SAMPLE:Simulation={hour:10,minute:8,second:32,battery:68,stepsGoalPercent:62,steps:6200,heartRate:72,date:'2026-12-03'};
export const MAX_PROJECT_BYTES=36*1024*1024;
export const newId=():string=>crypto.randomUUID();
const center:Point={x:227,y:227};
export function designDefaults(kind:DesignRecipe['kind']):DesignRecipe {
 return normalizeRecipe({kind,finish:'sunburst',base:'#263b44',accent:'#c4c9c8',size:160,length:150,width:17,ticks:60,shape:'dauphine',numbers:kind==='dial',lightAngle:35,lightIntensity:70,textureStrength:40,bevel:60});
}
function assetFromCanvas(canvas:HTMLCanvasElement):Asset {
 return {url:canvas.toDataURL('image/png'),width:canvas.width,height:canvas.height};
}
export function designLayer(recipe:DesignRecipe,name:string,source:Binding='static',at:Point=center,id:string=newId()):Layer{
 const canvas=document.createElement('canvas');
 const r=normalizeRecipe(recipe),g=drawRecipe(canvas,r);
 return {...assetFromCanvas(canvas),id,name,source,center:{...at},pivot:g.pivot,visible:true,recipe:r};
}
export function digitalLayer(recipe:DigitalRecipe,name:string,at:Point=center,id:string=newId()):Layer{
 const canvas=document.createElement('canvas'),r=normalizeDigital(recipe),g=drawDigital(canvas,r,SAMPLE);
 return {...assetFromCanvas(canvas),id,name,source:'static',center:{...at},pivot:g.pivot,visible:true,digital:r};
}
export function blankBackground():Asset{
 const canvas=document.createElement('canvas');canvas.width=454;canvas.height=454;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 ctx.fillStyle='#10141a';ctx.fillRect(0,0,454,454);return assetFromCanvas(canvas);
}
export function makeProject(kind:ProjectKind,preset:DigitalPresetName='santos'):Project{
 const background=blankBackground();
 let p:Project={format:'chronocraft-studio-v2',name:kind==='blank'?'Untitled watch face':kind[0].toUpperCase()+kind.slice(1)+' watch face',canvas:{width:454,height:454},background,layers:[]};
 const add=(layer:Layer)=>{p=editLayers(p,{type:'add',layer});};
 if(kind==='analog'||kind==='hybrid'){
   add(designLayer({...designDefaults('dial'),base:'#20323a',accent:'#d8d1b9'},'Sunburst dial'));
 }
 if(kind==='digital'||kind==='hybrid'){
   const selected=digitalPreset(kind==='hybrid'?'hybrid':preset);
   if(kind==='digital'){
     const shell=document.createElement('canvas');drawDigitalFace(shell,preset);
     p={...p,name:selected.title};add(imageLayer(assetFromCanvas(shell),preset==='santos'?'Dial · black and gold':'Instrument case · LCD and bezel'));
     if(preset==='santos'){
       // Replaceable emblem: hide it and import a licensed crest PNG at the same spot.
       const emblem=document.createElement('canvas');drawGoldEmblem(emblem);
       add({...imageLayer(assetFromCanvas(emblem),'Emblem (placeholder — replace with licensed crest)'),center:{x:227,y:57}});
     }
   }
   for(const item of selected.components)add(digitalLayer(item.recipe,item.name,item.center));
 }
 if(kind==='analog'||kind==='hybrid'){
   add(designLayer({...designDefaults('hand'),finish:'steel',base:'#c2c4c7',accent:'#eae5d6',length:123,width:22},'Hour hand','hour'));
   add(designLayer({...designDefaults('hand'),finish:'steel',base:'#d7d9db',accent:'#eae5d6',length:183,width:15},'Minute hand','minute'));
   add(designLayer({...designDefaults('hand'),finish:'solid',base:'#e1aa50',accent:'#f4d08a',length:197,width:5,shape:'needle'},'Second hand','second'));
 }
 return validateProject(p);
}
export async function importImage(file:File,background=false):Promise<Asset>{
 if(!file.size||file.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPEG or WebP image up to 8 MiB.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth>4096||img.naturalHeight>4096)throw Error('Image dimensions must be between 1 and 4096 px.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  const scale=background?Math.max(454/img.naturalWidth,454/img.naturalHeight):Math.min(1,454/img.naturalWidth,454/img.naturalHeight);
  canvas.width=background?454:Math.max(1,Math.round(img.naturalWidth*scale));
  canvas.height=background?454:Math.max(1,Math.round(img.naturalHeight*scale));
  const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
  ctx.drawImage(img,(canvas.width-w)/2,(canvas.height-h)/2,w,h);return assetFromCanvas(canvas);
 }finally{URL.revokeObjectURL(url);}
}
export function imageLayer(asset:Asset,name:string):Layer{
 return {...asset,id:newId(),name:name.trim().slice(0,100)||'Image',source:'static',center:{...center},pivot:{x:Math.floor(asset.width/2),y:Math.floor(asset.height/2)},visible:true};
}
export async function openProject(file:File):Promise<Project>{
 if(!file.size||file.size>MAX_PROJECT_BYTES)throw Error('Project exceeds 36 MiB.');
 const p=validateProject(JSON.parse(await file.text()));
 if(typeof p.name!=='string'||!p.name.trim()||p.name.length>100)throw Error('Invalid project name');
 const checked:Project={format:p.format,name:p.name,canvas:{width:454,height:454},background:{url:p.background.url,width:p.background.width,height:p.background.height},layers:p.layers.map(l=>({
  id:l.id,name:l.name,source:l.source,center:{...l.center},pivot:{...l.pivot},visible:l.visible,url:l.url,width:l.width,height:l.height,
  ...(l.recipe?{recipe:normalizeRecipe(l.recipe)}:{}),...(l.digital?{digital:normalizeDigital(l.digital)}:{})
 }))};
 // Validate actual PNG decoding, not just the data URL prefix. Only local data
 // URLs are admitted by the project model. Check sequentially to bound memory.
 const seen=new Set<string>();
 for(const a of [checked.background,...checked.layers]){
   const key=a.width+'x'+a.height+':'+a.url;if(seen.has(key))continue;seen.add(key);
   const img=new Image();img.src=a.url;await img.decode();
   if(img.naturalWidth!==a.width||img.naturalHeight!==a.height)throw Error('Embedded PNG dimensions do not match project');
 }
 return validateProject(checked);
}
export function editDesign(layer:Layer,recipe:DesignRecipe):Layer{
 const next=designLayer(recipe,layer.name,layer.source,layer.center,layer.id);
 return {...next,visible:layer.visible,pivot:{x:Math.min(next.width-1,Math.round(layer.pivot.x*next.width/layer.width)),y:Math.min(next.height-1,Math.round(layer.pivot.y*next.height/layer.height))}};
}
export function editDigital(layer:Layer,recipe:DigitalRecipe):Layer{
 const next=digitalLayer(recipe,layer.name,layer.center,layer.id);
 return {...next,visible:layer.visible,pivot:{x:Math.min(next.width-1,Math.round(layer.pivot.x*next.width/layer.width)),y:Math.min(next.height-1,Math.round(layer.pivot.y*next.height/layer.height))}};
}
export function newDigital(kind:DigitalRecipe['kind'],theme:DigitalRecipe['theme']):Layer{
 const d=digitalDefaults(theme),label=kind.replaceAll('-',' ');
 const sizing=kind==='digital-time'?{width:270,height:82,fontSize:62}:kind==='lcd-panel'?{width:300,height:110,fontSize:20}:{width:124,height:42,fontSize:25};
 return digitalLayer({...d,...sizing,kind,text:kind==='digital-label'?'CHRONOCRAFT':kind==='status-icon'?'24H':'',panel:kind==='lcd-panel'||kind==='digital-time'},label);
}

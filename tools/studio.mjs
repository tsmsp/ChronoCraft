import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { angleFor, buildLayers } from './complication_model.mjs';
import { image } from './preview_complications.mjs';
import { applyGeometry } from './studio_model.mjs';

function studioClient(initial, assets, background) {
  const $=id=>document.getElementById(id);
  let project=structuredClone(initial), selected=assets[0]?.id, history=[];
  const state={hour:10,minute:10,second:32,battery:75,stepsGoalPercent:65};
  const geometry=l=>{
    const main=project.hands.find(h=>'main-'+h.kind===l.id);
    if(main)return {center:main.target,pivot:main.pivot};
    const sub=project.subdials.find(h=>'sub-'+h.kind===l.id);
    return {center:sub.center,pivot:sub.pivot??project.subdialHand.pivot};
  };
  const layer=() => assets.find(l=>l.id===selected);
  const stage=$('stage');
  $('background').src=background.url;
  const items=assets.map(l=>{
    const el=document.createElement('img');el.src=l.url;el.alt=l.id;el.draggable=false;
    stage.insertBefore(el,$('marker'));return {el,l};
  });
  function render(){
    for(const {el,l} of items){
      const g=geometry(l);
      Object.assign(el.style,{width:l.width/454*100+'%',height:l.height/454*100+'%',left:(g.center.x-g.pivot.x)/454*100+'%',top:(g.center.y-g.pivot.y)/454*100+'%',transformOrigin:g.pivot.x/l.width*100+'% '+g.pivot.y/l.height*100+'%',transform:'rotate('+angleFor(l.source,state)+'deg)'});
    }
    const g=geometry(layer());
    Object.assign($('marker').style,{left:g.center.x/454*100+'%',top:g.center.y/454*100+'%'});
    $('undo').disabled=history.length===0;
  }
  const inputs={};
  for(const key of ['cx','cy','px','py'])inputs[key]=$(key);
  function inspector(){
    const l=layer(),g=geometry(l);
    $('layerTitle').textContent=l.id;
    $('source').textContent=l.source+' · '+l.width+' × '+l.height+' px';
    for(const [k,v,max] of [['cx',g.center.x,453],['cy',g.center.y,453],['px',g.pivot.x,l.width-1],['py',g.pivot.y,l.height-1]]){inputs[k].value=v;inputs[k].max=max;}
    for(const b of $('layers').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.id===selected));
  }
  function change(g,record=true){
    const before=project;
    try{
      project=applyGeometry(project,selected,g,layer());
      if(record){history.push(before);if(history.length>100)history.shift();}
      $('status').textContent='Unsaved project changes';
      inspector();render();
      return true;
    }catch(e){$('status').textContent=e.message;inspector();return false;}
  }
  for(const l of assets){
    const b=document.createElement('button');b.dataset.id=l.id;b.textContent=l.id;
    b.onclick=()=>{selected=l.id;inspector();render();};$('layers').append(b);
  }
  for(const input of Object.values(inputs))input.onchange=()=>{
    const n=k=>inputs[k].value===''?NaN:Number(inputs[k].value);
    change({center:{x:n('cx'),y:n('cy')},pivot:{x:n('px'),y:n('py')}});
  };
  let drag=null;
  function move(e){
    const r=stage.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(453,Math.round(v)));
    change({center:{x:clamp((e.clientX-r.left)*454/r.width),y:clamp((e.clientY-r.top)*454/r.height)},pivot:geometry(layer()).pivot},false);
  }
  stage.onpointerdown=e=>{if(e.button!==0||!e.isPrimary)return;drag={id:e.pointerId,before:project};stage.setPointerCapture(e.pointerId);move(e);};
  stage.onpointermove=e=>{if(drag?.id===e.pointerId)move(e);};
  function finish(e){if(drag?.id!==e.pointerId)return;history.push(drag.before);if(history.length>100)history.shift();drag=null;render();}
  stage.onpointerup=finish;stage.onpointercancel=finish;stage.onlostpointercapture=finish;
  $('undo').onclick=()=>{if(history.length){project=history.pop();$('status').textContent='Change undone';inspector();render();}};
  $('reset').onclick=()=>{history.push(project);project=structuredClone(initial);$('status').textContent='Original geometry restored';inspector();render();};
  $('export').onclick=()=>{
    const blob=new Blob([JSON.stringify(project,null,2)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='chronocraft-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('status').textContent='JSON export requested; original project unchanged';
  };
  for(const [key,max] of Object.entries({hour:23,minute:59,second:59,battery:100,stepsGoalPercent:100})){
    const label=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input');
    label.textContent=key+' ';out.textContent=state[key];label.append(out);
    input.type='range';input.min=0;input.max=max;input.value=state[key];input.setAttribute('aria-label',key);
    input.oninput=()=>{state[key]=Number(input.value);out.textContent=input.value;render();};$('simulation').append(label,input);
  }
  inspector();render();
}

export async function makeStudio(design,root){
  const background=await image(root,design.background);
  if(background.width!==454||background.height!==454)throw new Error('Invalid background size');
  const layers=await Promise.all(buildLayers(design).map(async l=>{
    const img=await image(root,l.path);
    if((l.width!==undefined&&l.width!==img.width)||(l.height!==undefined&&l.height!==img.height))throw new Error('Hand dimensions mismatch');
    applyGeometry(design,l.id,{center:l.center,pivot:l.pivot},img);
    return {...l,...img};
  }));
  if(!layers.length)throw new Error('No editable layers');
  const data=v=>JSON.stringify(v).replaceAll('<','\\u003c');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ChronoCraft Studio</title><style>'+CSS+'</style>'+MARKUP+'<script>const angleFor='+angleFor.toString()+';const applyGeometry='+applyGeometry.toString()+';('+studioClient.toString()+')('+data(design)+','+data(layers)+','+data(background)+');</script></html>';
}

const CSS='*{box-sizing:border-box}body{margin:0;background:#111318;color:#e4e8ef;font:14px system-ui,sans-serif}header{padding:15px 24px;border-bottom:1px solid #333842;display:flex;align-items:center;gap:12px;flex-wrap:wrap}header strong{font-size:20px;margin-right:auto}button,input{font:inherit}button{background:#242a33;border:1px solid #424954;color:inherit;border-radius:6px;padding:9px 12px;cursor:pointer}button:disabled{opacity:.4;cursor:default}button[aria-pressed=true]{border-color:#c5aa76;background:#3b3429}main{display:grid;grid-template-columns:200px minmax(0,1fr) 260px;min-height:calc(100vh - 100px)}aside{padding:18px;background:#171a20}aside:first-child{border-right:1px solid #333842}aside:last-child{border-left:1px solid #333842}h2{font-size:12px;text-transform:uppercase;letter-spacing:1.4px;color:#aab1bc;margin:0 0 15px}#layers{display:grid;gap:6px}#layers button{text-align:left}section{display:grid;place-content:center;justify-items:center;min-width:0;padding:20px;background:radial-gradient(#282d35,#12151a)}#stage{width:min(454px,100%);aspect-ratio:1;position:relative;overflow:hidden;border-radius:50%;touch-action:none;cursor:crosshair;box-shadow:0 0 0 1px #69717b,0 20px 60px #0008}#stage img{position:absolute;pointer-events:none;user-select:none}#background{inset:0;width:100%;height:100%}#marker{position:absolute;width:14px;height:14px;transform:translate(-50%,-50%);border:1px solid #ffcf73;border-radius:50%;box-shadow:0 0 0 1px #222;pointer-events:none}label{display:flex;justify-content:space-between;gap:10px;margin:12px 0 4px}input[type=number]{width:78px;background:#111318;color:inherit;border:1px solid #414853;padding:5px;border-radius:4px}input[type=range]{width:100%;accent-color:#c5aa76}small,p{color:#aab1bc}footer{padding:10px 24px;border-top:1px solid #333842;color:#aab1bc}@media(max-width:850px){main{grid-template-columns:1fr}aside:first-child,aside:last-child{border:0}#layers{grid-template-columns:repeat(2,1fr)}section{display:block}#stage{margin:auto}}';
const MARKUP='<header><strong>ChronoCraft Studio <small>v0.1</small></strong><button id="undo">Undo</button><button id="reset">Reset geometry</button><button id="export">Export JSON</button></header><main><aside><h2>Layers</h2><div id="layers"></div></aside><section><div id="stage" aria-label="Watch canvas; drag to move selected layer"><img id="background" alt="Dial"><span id="marker"></span></div><p>454 × 454 · Drag to position selected layer</p></section><aside><h2>Inspector</h2><strong id="layerTitle"></strong><p id="source"></p><label>Center X<input id="cx" type="number" min="0" step="1"></label><label>Center Y<input id="cy" type="number" min="0" step="1"></label><label>Pivot X<input id="px" type="number" min="0" step="1"></label><label>Pivot Y<input id="py" type="number" min="0" step="1"></label><hr><h2>Simulation</h2><div id="simulation"></div></aside></main><footer><span id="status" role="status">Ready</span> · Offline preview only; no watch installation or sensor readings.</footer>';

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [manifest,output]=process.argv.slice(2);
  if(!manifest||!output){console.error('Usage: node tools/studio.mjs <manifest.json> <output.html>');process.exitCode=1;}
  else{await writeFile(output,await makeStudio(JSON.parse(await readFile(manifest,'utf8')),process.cwd()),{flag:'wx'});console.log('Studio created: '+output);}
}

import { readFile, writeFile } from 'node:fs/promises';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { angleFor, buildLayers } from './complication_model.mjs';

export async function image(root, path) {
  const file = resolve(root,path), rel = relative(root,file);
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error('Asset outside project');
  const b = await readFile(file);
  if (b.length < 33 || b.subarray(0,8).toString('hex') !== '89504e470d0a1a0a' || b.toString('ascii',12,16) !== 'IHDR') throw new Error('Expected PNG');
  const width=b.readUInt32BE(16),height=b.readUInt32BE(20);
  if (!width || !height || width>454 || height>454) throw new Error('Invalid PNG dimensions');
  return {width,height,url:`data:image/png;base64,${b.toString('base64')}`};
}

export async function makePreview(design, root) {
  const background=await image(root,design.background);
  if (background.width!==454 || background.height!==454) throw new Error('Invalid background size');
  const layers=await Promise.all(buildLayers(design).map(async l=>{
    const img=await image(root,l.path);
    if ((l.width!==undefined && l.width!==img.width)||(l.height!==undefined && l.height!==img.height)) throw new Error('Hand dimensions mismatch');
    for (const [p,w,h] of [[l.center,454,454],[l.pivot,img.width,img.height]]) {
      if (!Number.isInteger(p?.x)||!Number.isInteger(p?.y)||p.x<0||p.y<0||p.x>=w||p.y>=h) throw new Error('Invalid coordinates');
    }
    return {...l,...img};
  }));
  const data=JSON.stringify(layers).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ChronoCraft | Complication Lab</title><style>
*{box-sizing:border-box}body{margin:0;background:#111318;color:#e9edf3;font:15px system-ui,sans-serif;padding:32px}main{max-width:1000px;margin:auto}h1{font-size:24px;margin:0 0 8px}p{color:#aab2bf}section{display:flex;flex-wrap:wrap;gap:32px;align-items:center}.watch{width:min(454px,100%);aspect-ratio:1;position:relative;overflow:hidden;border-radius:50%;box-shadow:0 0 0 1px #454b56,0 18px 50px #0008}.watch img{position:absolute;pointer-events:none}.controls{flex:1;min-width:220px;padding:20px;border:1px solid #333943;border-radius:12px}label{display:flex;justify-content:space-between;margin-top:14px}input{width:100%;accent-color:#c5ab75}small{color:#aab2bf}button{padding:9px 14px;background:#252a33;color:inherit;border:1px solid #4b5361;border-radius:6px;cursor:pointer;margin-top:16px}
</style><main><h1>ChronoCraft / Complication Lab</h1><p>GTR 2 · 454 × 454 · Local simulation</p><section><div class="watch" id="watch"><img src="${background.url}" style="inset:0;width:100%;height:100%" alt="Dial"></div><div class="controls" id="controls"><strong>Preview data</strong></div></section><p><small>Preview only. Battery and steps use the existing full-circle artwork; 0% and 100% coincide. Values are simulated, not sensor readings. No device export.</small></p></main><script>
const angleFor=${angleFor.toString()};
const layers=${data};
const state={hour:10,minute:10,second:32,battery:75,stepsGoalPercent:65};
const controls=document.getElementById('controls');const watch=document.getElementById('watch');
const items=layers.map(l=>{const el=document.createElement('img');el.src=l.url;el.alt=l.id;Object.assign(el.style,{width:l.width/454*100+'%',height:l.height/454*100+'%',left:(l.center.x-l.pivot.x)/454*100+'%',top:(l.center.y-l.pivot.y)/454*100+'%',transformOrigin:l.pivot.x/l.width*100+'% '+l.pivot.y/l.height*100+'%'});watch.append(el);return {el,l};});
function render(){for(const {el,l} of items)el.style.transform='rotate('+angleFor(l.source,state)+'deg)';}
const fields=[];for(const [key,max] of Object.entries({hour:23,minute:59,second:59,battery:100,stepsGoalPercent:100})){const label=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input');label.textContent=key+' ';label.append(out);input.type='range';input.min=0;input.max=max;input.value=state[key];input.setAttribute('aria-label',key);out.textContent=state[key];input.oninput=()=>{state[key]=Number(input.value);out.textContent=input.value;render();};controls.append(label,input);fields.push({key,input,out});}
const button=document.createElement('button');button.textContent='Use current time';button.onclick=()=>{const now=new Date();Object.assign(state,{hour:now.getHours(),minute:now.getMinutes(),second:now.getSeconds()});for(const f of fields){f.input.value=state[f.key];f.out.textContent=state[f.key];}render();};controls.append(button);render();
</script></html>`;
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const [manifest,output]=process.argv.slice(2);
  if (!manifest||!output) {console.error('Usage: node tools/preview_complications.mjs <manifest.json> <output.html>');process.exitCode=1;}
  else {const design=JSON.parse(await readFile(manifest,'utf8'));await writeFile(output,await makePreview(design,process.cwd()),{flag:'wx'});console.log(`Preview created: ${output}`);}
}

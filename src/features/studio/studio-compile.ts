
import {planStudio} from '../../../tools/studio_compile_model.mjs';
import type {ConversionResult,StudioBitmap,StudioAnalogHand,StudioNativeField} from '../../../tools/conversion_engine.mjs';
import {prepareControlFile} from '../device/prepare-control';
import type {PreparedWatchface} from '../device/prepare-control';
import {previewAsset} from '../../services/watch-import';
import {drawDigital,drawSegments} from '../../../tools/digital_engine.mjs';
import {SAMPLE} from './studio-project';
import type {Asset,Project,Layer,DigitalRecipe} from './studio-types';
export interface CompiledStudio {prepared:PreparedWatchface;preview:string;thumbnail:string|null;filename:string;hidden:string[];preserved:string[];warnings:string[]}
async function decode(a:Asset):Promise<HTMLImageElement>{
 const img=new Image();img.src=a.url;await img.decode();
 if(img.naturalWidth!==a.width||img.naturalHeight!==a.height)throw Error('Studio bitmap dimensions do not match project.');
 return img;
}
function canvas(w:number,h:number){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');return {c,ctx};
}
async function raster(a:Asset):Promise<StudioBitmap>{
 const {ctx}=canvas(a.width,a.height);ctx.drawImage(await decode(a),0,0);
 return {width:a.width,height:a.height,rgba:ctx.getImageData(0,0,a.width,a.height).data};
}
function compileWorker(input:{background:StudioBitmap;hands:StudioAnalogHand[];fields:StudioNativeField[]}):Promise<ConversionResult>{
 return new Promise((resolve,reject)=>{
   const worker=new Worker(new URL('./studio-compile.worker.mjs',import.meta.url),{type:'module'});
   const cleanup=()=>{clearTimeout(timer);worker.terminate();};
   const timer=setTimeout(()=>{cleanup();reject(Error('Studio compiler timed out.'));},30000);
   worker.onmessage=(ev:MessageEvent<{result?:ConversionResult;error?:string}>)=>{cleanup();if(ev.data.result)resolve(ev.data.result);else reject(Error(ev.data.error??'Compilation failed.'));};
   worker.onerror=()=>{cleanup();reject(Error('Studio compiler worker failed.'));};
   worker.onmessageerror=()=>{cleanup();reject(Error('Studio compiler response unreadable.'));};
   try{worker.postMessage(input);}catch(e){cleanup();reject(e);}
 });
}
async function thumbnail(preview:string):Promise<string|null>{
 try{const {c,ctx}=canvas(120,120),img=new Image();img.src=preview;await img.decode();ctx.drawImage(img,0,0,120,120);const s=c.toDataURL('image/jpeg',.8);return s.length<=48000&&s.startsWith('data:image/jpeg;base64,')?s:null;}catch{return null;}
}

// Rasterize the font once; firmware selects the digits, never the simulated time.
function glyph(r:DigitalRecipe,text:string,w:number,h:number):StudioBitmap{
 const {ctx}=canvas(w,h);
 if(r.style==='segments'&&/^[0-9:%-]$/.test(text))drawSegments(ctx,text,0,0,w,h,r.foreground,r.inactive,r.ghost);
 else{
  const family=r.style==='sans'?'system-ui, sans-serif':'monospace';
  let size=Math.min(r.fontSize,h);
  ctx.font='bold '+size+'px '+family;
  const measured=ctx.measureText(text).width;
  if(measured>w)size*=w/measured;
  ctx.font='bold '+size+'px '+family;ctx.fillStyle=r.foreground;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,w/2,h/2);
 }
 return {width:w,height:h,rgba:ctx.getImageData(0,0,w,h).data};
}
function paintGlyph(ctx:CanvasRenderingContext2D,g:StudioBitmap,x:number,y:number){
 const t=canvas(g.width,g.height);
 t.ctx.putImageData(new ImageData(new Uint8ClampedArray(g.rgba),g.width,g.height),0,0);
 ctx.drawImage(t.c,x,y);
}
function nativeFields(l:Layer,ctx:CanvasRenderingContext2D):StudioNativeField[]{
 const r=l.digital!;
 const left=l.center.x-l.pivot.x,top=l.center.y-l.pivot.y;
 if(left<0||top<0||left+r.width>454||top+r.height>454)throw Error('Digital layer outside canvas: '+l.name);
 if(r.panel){
   const panel=document.createElement('canvas');
   drawDigital(panel,{...r,kind:'digital-box'},SAMPLE);
   ctx.drawImage(panel,left,top);
 }
 const p=Math.min(r.padding,Math.floor((Math.min(r.width,r.height)-2)/2)),iw=r.width-2*p,ih=r.height-2*p;
 const h=Math.max(1,Math.min(ih,r.fontSize)),y=top+Math.floor((r.height-h)/2);
 if(r.kind==='digital-date'&&r.dateFormat==='weekday'){
  const w=iw;
  return [{kind:'weekday',x:left+p,y,spacing:0,glyphs:['SUN','MON','TUE','WED','THU','FRI','SAT'].map(t=>glyph(r,t,w,h))}];
 }
 type Kind=StudioNativeField['kind'];
 const binding=r.binding==='heart-rate'?'pulse':r.binding==='seconds'?'second':r.binding;
 const groups:{kind:Kind;digits:number;after?:string}[]=r.kind==='digital-time'
 ?[{kind:'hour',digits:2,after:':'},{kind:'minute',digits:2,...(r.seconds?{after:':'}:{})},...(r.seconds?[{kind:'second' as const,digits:2}]:[])]
 :r.kind==='digital-date'
 ?(r.dateFormat==='month-day'?[{kind:'month',digits:2,after:'-'},{kind:'day',digits:2}]:[{kind:'day',digits:2,after:'-'},{kind:'month',digits:2}])
 :[{kind:r.kind==='segment-display'?binding:r.kind==='heart-rate'?'pulse':r.kind==='battery'?'battery':'steps',digits:r.kind==='steps'||(r.kind==='segment-display'&&binding==='steps')?5:r.kind==='segment-display'&&binding==='second'?2:3}];
 const percent=r.kind==='battery';
 const cells=groups.reduce((n,g)=>n+g.digits,0),seps=groups.filter(g=>g.after).length;
 const w=Math.max(1,Math.floor(Math.min(h*.62,iw/(cells+seps*.5+(percent?.7:0)+.13*(cells+seps+(percent?1:0)-1)))));
 const gap=Math.floor(w*.13),sepW=Math.max(1,Math.floor(w*.38)),unitW=Math.max(1,Math.floor(w*.65));
 const total=cells*w+seps*sepW+(percent?unitW:0)+gap*(cells+seps+(percent?1:0)-1);
 if(total>iw)throw Error('Digital field too narrow: '+l.name);
 let x=left+Math.floor((r.width-total)/2);
 const digits=Array.from({length:10},(_,i)=>glyph(r,String(i),w,h));
 const result:StudioNativeField[]=[];
 for(const g of groups){
  const unit=percent?glyph(r,'%',unitW,h):undefined;
  result.push({kind:g.kind,x,y,spacing:gap,alignment:0,glyphs:digits,...(unit?{unit}:{})});
  x+=g.digits*w+(g.digits-1)*gap;
  if(g.after){x+=gap;paintGlyph(ctx,glyph(r,g.after,sepW,h),x,y);x+=sepW+gap;}
 }
 return result;
}

export async function compileProject(project:Project):Promise<CompiledStudio>{
 const p=planStudio(project);
 const {ctx}=canvas(454,454);ctx.fillStyle='#000000';ctx.fillRect(0,0,454,454);
 ctx.drawImage(await decode(p.background),0,0);
 const staticIds=new Set(p.staticLayers.map(l=>l.id)),dynamicIds=new Set(p.dynamicLayers.map(l=>l.id));
 const replacements=new Set(p.replacements);
 const fields:StudioNativeField[]=[];
 for(const l of project.layers){
  if(replacements.has(l.id)){
   const badge=document.createElement('canvas');
   drawDigital(badge,{...l.digital!,text:'24H'},SAMPLE);
   ctx.drawImage(badge,l.center.x-l.pivot.x,l.center.y-l.pivot.y);
  }else if(staticIds.has(l.id))ctx.drawImage(await decode(l),l.center.x-l.pivot.x,l.center.y-l.pivot.y);
  else if(dynamicIds.has(l.id))fields.push(...nativeFields(l,ctx));
 }
 const background={width:454,height:454,rgba:ctx.getImageData(0,0,454,454).data};
 const hands:StudioAnalogHand[]=[];
 for(const l of p.hands)hands.push({...await raster(l),kind:l.source as StudioAnalogHand['kind'],x:l.center.x,y:l.center.y,px:l.pivot.x,py:l.pivot.y});
 const result=await compileWorker({background,hands,fields});
 const filename=(project.name.trim().replace(/[^a-z0-9._-]/gi,'_').slice(0,100)||'watchface')+'-gtr2e.bin';
 // Reuse the same independent native candidate validation and SHA worker.
 const prepared=await prepareControlFile(new File([new Uint8Array(result.source)],filename));
 const preview=await previewAsset(result.preview);
 return {prepared,preview,thumbnail:await thumbnail(preview),filename,hidden:p.hidden,preserved:result.report.converted,warnings:p.warnings};
}


import {planStudio} from '../../../tools/studio_compile_model.mjs';
import type {ConversionResult,StudioBitmap,StudioAnalogHand,StudioNativeField} from '../../../tools/conversion_engine.mjs';
import {prepareControlFile} from '../device/prepare-control';
import type {PreparedWatchface} from '../device/prepare-control';
import {previewAsset} from '../../services/watch-import';
import {drawDigital,drawGlyph,digitalLayout} from '../../../tools/digital_engine.mjs';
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
// drawGlyph is the same cell renderer the Studio preview uses.
function glyph(r:DigitalRecipe,token:string,w:number,h:number):StudioBitmap{
 const {ctx}=canvas(w,h);
 drawGlyph(ctx,r,token,0,0,w,h);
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
 const L=digitalLayout(r),y=top+L.y;
 if(L.weekday)return [{kind:'weekday',x:left+L.weekday.x,y,spacing:0,glyphs:Array.from({length:7},(_,i)=>glyph(r,'wd'+i,L.weekday!.w,L.h))}];
 if(!L.fits)throw Error('Digital field too narrow: '+l.name);
 let x=left+L.x;
 const digits=Array.from({length:10},(_,i)=>glyph(r,String(i),L.w,L.h));
 const result:StudioNativeField[]=[];
 for(const g of L.groups){
  const unit=L.percent?glyph(r,'%',L.unitW,L.h):undefined;
  result.push({kind:g.kind,x,y,spacing:L.gap,alignment:0,glyphs:digits,...(unit?{unit}:{})});
  x+=g.digits*L.w+(g.digits-1)*L.gap;
  if(g.after){x+=L.gap;paintGlyph(ctx,glyph(r,g.after,L.sepW,L.h),x,y);x+=L.sepW+L.gap;}
 }
 if(L.monthW)result.push({kind:'monthName',x:x+L.monthGap,y,spacing:0,alignment:0,glyphs:Array.from({length:12},(_,i)=>glyph(r,'mo'+i,L.monthW,L.h))});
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

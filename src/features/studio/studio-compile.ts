
import {planStudioAnalog} from '../../../tools/studio_compile_model.mjs';
import type {ConversionResult,StudioBitmap,StudioAnalogHand} from '../../../tools/conversion_engine.mjs';
import {prepareControlFile} from '../device/prepare-control';
import type {PreparedWatchface} from '../device/prepare-control';
import {previewAsset} from '../../services/watch-import';
import type {Asset,Project} from './studio-types';
export interface CompiledStudio {prepared:PreparedWatchface;preview:string;thumbnail:string|null;filename:string;hidden:string[];preserved:string[]}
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
function compileWorker(input:{background:StudioBitmap;hands:StudioAnalogHand[]}):Promise<ConversionResult>{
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
export async function compileProject(project:Project):Promise<CompiledStudio>{
 const p=planStudioAnalog(project);
 const {ctx}=canvas(454,454);ctx.fillStyle='#000000';ctx.fillRect(0,0,454,454);
 ctx.drawImage(await decode(p.background),0,0);
 for(const l of p.staticLayers)ctx.drawImage(await decode(l),l.center.x-l.pivot.x,l.center.y-l.pivot.y);
 const background={width:454,height:454,rgba:ctx.getImageData(0,0,454,454).data};
 const hands:StudioAnalogHand[]=[];
 for(const l of p.hands)hands.push({...await raster(l),kind:l.source as StudioAnalogHand['kind'],x:l.center.x,y:l.center.y,px:l.pivot.x,py:l.pivot.y});
 const result=await compileWorker({background,hands});
 const filename=(project.name.trim().replace(/[^a-z0-9._-]/gi,'_').slice(0,100)||'watchface')+'-gtr2e.bin';
 // Reuse the same independent native candidate validation and SHA worker.
 const prepared=await prepareControlFile(new File([new Uint8Array(result.source)],filename));
 const preview=await previewAsset(result.preview);
 return {prepared,preview,thumbnail:await thumbnail(preview),filename,hidden:p.hidden,preserved:result.report.converted};
}

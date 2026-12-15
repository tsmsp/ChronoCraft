
import {compileStudioAnalog} from '../../../tools/conversion_engine.mjs';
self.onmessage=({data})=>{
 try{
  const result=compileStudioAnalog(data);
  self.postMessage({result},[result.source.buffer,result.preview.rgba.buffer]);
 }catch(e){self.postMessage({error:e instanceof Error?e.message:String(e)});}
};

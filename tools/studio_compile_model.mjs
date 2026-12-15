import {validateProject} from './layer_model.mjs';
// A deliberate, fail-closed subset. Only hidden layers are excluded.
// Static graphics below all clock hands can be composited losslessly.
export function planStudioAnalog(project){
 const p=validateProject(project),staticLayers=[],hands=[],hidden=[];
 let seenHand=false;
 for(const layer of p.layers){
  if(!layer.visible){hidden.push(layer.name);continue;}
  if(layer.digital)throw Error('Digital component "'+layer.name+'" is not supported by the analog compiler. Hide it or use an analog project.');
  if(layer.source==='static'){
    if(seenHand)throw Error('Graphic "'+layer.name+'" is above a clock hand. Move it below all hands before compiling.');
    staticLayers.push(layer);continue;
  }
  if(!['hour','minute','second'].includes(layer.source))throw Error('Unsupported pointer binding: '+layer.name+' ('+layer.source+')');
  if(layer.center.x===0||layer.center.y===0)throw Error('Pointer center cannot use zero coordinates in this target format: '+layer.name);
  if(layer.width===390&&layer.height===390)throw Error('390 × 390 pointer resource conflicts with native format validation: '+layer.name);
  seenHand=true;hands.push(layer);
 }
 const order=hands.map(l=>l.source).join(',');
 if(order!=='hour,minute'&&order!=='hour,minute,second')throw Error('Use exactly one hour and one minute hand, optionally one second hand, ordered bottom to top: hour, minute, second.');
 return {background:p.background,staticLayers,hands,hidden};
}

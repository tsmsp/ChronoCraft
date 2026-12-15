import {validateProject} from './layer_model.mjs';
const decorative=d=>['lcd-panel','digital-label','digital-box'].includes(d.kind)||(d.kind==='status-icon'&&d.text!=='AM/PM');
const bounds=l=>({x:l.center.x-l.pivot.x,y:l.center.y-l.pivot.y,w:l.width,h:l.height});
const overlaps=(a,b)=>{const x=bounds(a),y=bounds(b);return x.x<y.x+y.w&&y.x<x.x+x.w&&x.y<y.y+y.h&&y.y<x.y+x.h;};
export function planStudio(project){
 const p=validateProject(project),staticLayers=[],hands=[],dynamicLayers=[],hidden=[],blockers=[],replacements=[],warnings=[];
 const clocks=p.layers.filter(l=>l.visible&&l.digital?.kind==='digital-time');
 const clock24=clocks.length>0&&clocks.every(l=>l.digital.clockFormat==='24h');
 for(const layer of p.layers){
  if(!layer.visible){hidden.push(layer.name);continue;}
  let d=layer.digital;
  if(d?.kind==='status-icon'&&d.text==='AM/PM'&&clock24){
   replacements.push(layer.id);warnings.push(layer.name+': replaced AM/PM with static 24H for the 24-hour clock.');
   d={...d,text:'24H'};
  }
  if(d&&!decorative(d)){
    if(hands.length)blockers.push('Digital component "'+layer.name+'" is above a clock hand.');
    if(d.kind==='status-icon')blockers.push('AM/PM indicator has no verified native mapping; hide it or use a static label.');
    else if(d.kind==='digital-time'&&d.clockFormat==='12h')blockers.push('12-hour display has no verified native mapping; select 24h.');
    else if(!['digital-time','digital-date','segment-display','battery','steps','heart-rate'].includes(d.kind))blockers.push('Unsupported digital component: '+layer.name);
    else dynamicLayers.push(layer);
    continue;
  }
  if(layer.source==='static'){
    if(hands.length)blockers.push('Graphic "'+layer.name+'" is above a clock hand. Move it below all hands before compiling.');
    else if(dynamicLayers.some(l=>overlaps(l,layer)))blockers.push('Graphic "'+layer.name+'" overlaps a digital field above it in the native stacking order. Move the graphic below that field.');
    staticLayers.push(layer);continue;
  }
  if(!['hour','minute','second'].includes(layer.source)){blockers.push('Unsupported pointer binding: '+layer.name+' ('+layer.source+')');continue;}
  if(layer.center.x===0||layer.center.y===0)blockers.push('Pointer center cannot use zero coordinates in this target format: '+layer.name);
  if(layer.width===390&&layer.height===390)blockers.push('390 × 390 pointer resource conflicts with native format validation: '+layer.name);
  hands.push(layer);
 }
 const order=hands.map(l=>l.source).join(',');
 if(hands.length&&order!=='hour,minute'&&order!=='hour,minute,second')blockers.push('Use exactly one hour and one minute hand, optionally one second hand, ordered bottom to top: hour, minute, second.');
 if(!hands.length&&!dynamicLayers.some(l=>l.digital.kind==='digital-time'))blockers.push('Add a digital clock or ordered hour and minute hands.');
 if(blockers.length)throw Error(blockers.join(' '));
 return {background:p.background,staticLayers,hands,dynamicLayers,hidden,replacements,warnings};
}
export function planStudioAnalog(project){
 const p=planStudio(project);
 if(p.dynamicLayers.length)throw Error('Dynamic digital components require the native digital compiler.');
 if(p.hands.length<2)throw Error('Use exactly one hour and one minute hand, ordered bottom to top.');
 return p;
}

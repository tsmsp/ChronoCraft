import { normalizeDigital } from './digital_engine.mjs';
// Studio project v2: self-contained preview document, not a firmware manifest.
export function validateProject(p) {
  const point=(v,w,h)=>Number.isInteger(v?.x)&&Number.isInteger(v?.y)&&v.x>=0&&v.y>=0&&v.x<w&&v.y<h;
  const asset=a=>Number.isInteger(a?.width)&&Number.isInteger(a?.height)&&a.width>0&&a.height>0&&a.width<=454&&a.height<=454&&typeof a.url==='string'&&a.url.length<=6000000&&/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(a.url);
  if(p?.format!=='chronocraft-studio-v2'||p.canvas?.width!==454||p.canvas?.height!==454||!asset(p.background)||p.background.width!==454||p.background.height!==454||!Array.isArray(p.layers)||p.layers.length>64)throw new Error('Invalid Studio project');
  const ids=new Set();
  for(const l of p.layers){
    if(typeof l.id!=='string'||!l.id||l.id.length>100||ids.has(l.id)||typeof l.name!=='string'||!l.name.trim()||l.name.length>100||!['hour','minute','second','battery','stepsGoalPercent','static'].includes(l.source)||typeof l.visible!=='boolean'||!asset(l)||!point(l.center,454,454)||!point(l.pivot,l.width,l.height))throw new Error('Invalid layer');
    if(l.digital!==undefined){const d=normalizeDigital(l.digital);if(l.source!=='static'||d.width!==l.width||d.height!==l.height)throw new Error('Invalid digital layer');}
    ids.add(l.id);
  }
  if(p.layers.reduce((n,l)=>n+l.url.length,p.background.url.length)>32000000)throw new Error('Project exceeds image data limit');
  return p;
}

export function editLayers(project,action){
  const next=structuredClone(project), layers=next.layers;
  const index=layers.findIndex(l=>l.id===action.id), l=layers[index];
  if(action.type==='add'){
    if(action.atBottom)layers.unshift(structuredClone(action.layer));else layers.push(structuredClone(action.layer));
  }else{
    if(!l)throw new Error('Unknown layer');
    switch(action.type){
      case 'replace': if(action.layer.id!==l.id)throw new Error('Layer ID cannot change');layers[index]=structuredClone(action.layer);break;
      case 'duplicate': layers.splice(index+1,0,{...structuredClone(l),id:action.newId,name:(l.name.slice(0,95)+' copy')});break;
      case 'delete': layers.splice(index,1);break;
      case 'visibility': l.visible=!l.visible;break;
      case 'move': {
        if(![-1,1].includes(action.delta))throw new Error('Invalid layer movement');
        const to=index+action.delta;
        if(to>=0&&to<layers.length){layers.splice(index,1);layers.splice(to,0,l);}
        break;
      }
      case 'geometry': l.center={...action.center};l.pivot={...action.pivot};break;
      case 'rename': l.name=action.name.trim();break;
      case 'source': l.source=action.source;break;
      default: throw new Error('Unknown action');
    }
  }
  return validateProject(next);
}

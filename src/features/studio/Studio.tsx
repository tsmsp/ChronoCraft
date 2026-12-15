import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { editLayers, validateProject } from '../../../tools/layer_model.mjs';
import { angleFor } from '../../../tools/complication_model.mjs';
import { digitalDefaults, drawDigital, digitalText } from '../../../tools/digital_engine.mjs';
import { SAMPLE, newId, designDefaults, designLayer, editDesign, editDigital, imageLayer, importImage, makeProject, newDigital, openProject } from './studio-project';
import { saveStudioProject } from './studio-persistence';
import { StudioCompilePanel } from './StudioCompilePanel';
import type { Binding, DesignKind, DesignRecipe, DigitalKind, DigitalRecipe, DigitalPresetName, Layer, LayerAction, Material, Point, Project, ProjectKind, Simulation, Theme } from './studio-types';

const materials:Material[]=['solid','brushed','sunburst','polished','steel','gold','titanium','carbon','enamel','guilloche'];
const bindings:Binding[]=['static','hour','minute','second','battery','stepsGoalPercent'];
const themes:Theme[]=['retro','amber','negative','red','tactical','modern','neon','gold'];
const digitalKinds:DigitalKind[]=['digital-time','digital-date','digital-label','segment-display','lcd-panel','status-icon','digital-box','battery','steps','heart-rate'];
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,Math.round(n)));
const historyLimit=24;
function Field({label,children}:{label:string;children:ReactNode}){return <label className="studio-field"><span>{label}</span>{children}</label>;}
function NumberField({label,value,min,max,onCommit,disabled=false}:{label:string;value:number;min:number;max:number;onCommit:(n:number)=>void;disabled?:boolean}){
 return <Field label={label}><input key={value} type="number" defaultValue={value} min={min} max={max} disabled={disabled}
 onBlur={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)){const next=clamp(n,min,max);e.currentTarget.value=String(next);if(next!==value)onCommit(next);}else e.currentTarget.value=String(value);}}
 onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/></Field>;
}
function DigitalCanvas({recipe,simulation}:{recipe:DigitalRecipe;simulation:Simulation}){
 const ref=useRef<HTMLCanvasElement>(null);
 const value=digitalText(recipe,simulation);
 const simRef=useRef(simulation);simRef.current=simulation;
 useEffect(()=>{if(ref.current)drawDigital(ref.current,recipe,simRef.current);},[recipe,value]);
 return <canvas ref={ref} aria-label={value||recipe.kind} className="studio-rendered-asset"/>;
}
function LayerGraphic({layer,simulation}:{layer:Layer;simulation:Simulation}){
 return layer.digital?<DigitalCanvas recipe={layer.digital} simulation={simulation}/>:<img className="studio-rendered-asset" src={layer.url} alt="" draggable={false}/>;
}
function RecipeInspector({layer,onReplace,disabled}:{layer:Layer;onReplace:(l:()=>Layer)=>void;disabled:boolean}){
 const r=layer.recipe;
 const d=layer.digital;
 if(r){
  const update=(patch:Partial<DesignRecipe>)=>onReplace(()=>editDesign(layer,{...r,...patch}));
  return <fieldset disabled={disabled} className="studio-recipe"><legend>Material & design</legend>
   <Field label="Finish"><select value={r.finish} onChange={e=>update({finish:e.target.value as Material})}>{materials.map(m=><option key={m}>{m}</option>)}</select></Field>
   <div className="studio-pair"><Field label="Base color"><input type="color" value={r.base} onChange={e=>update({base:e.target.value})}/></Field><Field label="Accent"><input type="color" value={r.accent} onChange={e=>update({accent:e.target.value})}/></Field></div>
   {r.kind==='hand'?<>
    <Field label="Hand shape"><select value={r.shape} onChange={e=>update({shape:e.target.value as DesignRecipe['shape']})}><option>baton</option><option>dauphine</option><option>needle</option></select></Field>
    <div className="studio-pair"><NumberField label="Length" value={r.length} min={20} max={205} onCommit={length=>update({length})}/><NumberField label="Thickness" value={r.width} min={4} max={36} onCommit={width=>update({width})}/></div>
   </>:<>
    {r.kind!=='dial'&&<NumberField label="Diameter" value={r.size} min={60} max={454} onCommit={size=>update({size})}/>}
    <NumberField label="Tick count" value={r.ticks} min={12} max={60} onCommit={ticks=>update({ticks})}/>
    <label className="partial-opt"><input type="checkbox" checked={r.numbers} onChange={e=>update({numbers:e.target.checked})}/> Hour numerals</label>
   </>}
   <div className="studio-pair"><NumberField label="Light angle" value={r.lightAngle} min={0} max={359} onCommit={lightAngle=>update({lightAngle})}/><NumberField label="Light intensity" value={r.lightIntensity} min={0} max={100} onCommit={lightIntensity=>update({lightIntensity})}/><NumberField label="Texture" value={r.textureStrength} min={0} max={100} onCommit={textureStrength=>update({textureStrength})}/><NumberField label="Bevel" value={r.bevel} min={0} max={100} onCommit={bevel=>update({bevel})}/></div>
  </fieldset>;
 }
 if(d){
  const update=(patch:Partial<DigitalRecipe>)=>onReplace(()=>editDigital(layer,{...d,...patch}));
  return <fieldset disabled={disabled} className="studio-recipe"><legend>Digital component</legend>
   <Field label="Type"><select value={d.kind} onChange={e=>update({kind:e.target.value as DigitalKind})}>{digitalKinds.map(k=><option key={k} value={k}>{k.replaceAll('-',' ')}</option>)}</select></Field>
   <Field label="Theme"><select value={d.theme} onChange={e=>{const t=digitalDefaults(e.target.value as Theme);update({theme:t.theme,style:t.style,foreground:t.foreground,background:t.background,inactive:t.inactive,border:t.border});}}>{themes.map(t=><option key={t}>{t}</option>)}</select></Field>
   <Field label="Style"><select value={d.style} onChange={e=>update({style:e.target.value as DigitalRecipe['style']})}><option>segments</option><option>mono</option><option>sans</option></select></Field>
   <div className="studio-pair"><Field label="Foreground"><input type="color" value={d.foreground} onChange={e=>update({foreground:e.target.value})}/></Field><Field label="Panel"><input type="color" value={d.background} onChange={e=>update({background:e.target.value})}/></Field></div>
   <div className="studio-pair"><NumberField label="Width" value={d.width} min={24} max={454} onCommit={width=>update({width})}/><NumberField label="Height" value={d.height} min={16} max={454} onCommit={height=>update({height})}/><NumberField label="Font size" value={d.fontSize} min={8} max={150} onCommit={fontSize=>update({fontSize})}/><NumberField label="Padding" value={d.padding} min={0} max={16} onCommit={padding=>update({padding})}/></div>
   {d.kind==='digital-date'&&d.dateFormat==='weekday-row'&&<Field label="Day labels (7, SUN first)"><input value={d.text} maxLength={32} onChange={e=>update({text:e.target.value})}/></Field>}
   {d.kind==='digital-date'&&d.dateFormat==='day-month-name'&&<Field label="Month language"><select value={d.text.trim().toUpperCase()==='PT'?'PT':'EN'} onChange={e=>update({text:e.target.value})}><option>EN</option><option>PT</option></select></Field>}
   {(d.kind==='digital-label'||d.kind==='status-icon')&&<Field label="Text"><input value={d.text} maxLength={32} onChange={e=>update({text:e.target.value})}/></Field>}
   {d.kind==='digital-time'&&<><Field label="Clock format"><select value={d.clockFormat} onChange={e=>update({clockFormat:e.target.value as DigitalRecipe['clockFormat']})}><option>24h</option><option>12h</option></select></Field><label className="partial-opt"><input type="checkbox" checked={d.seconds} onChange={e=>update({seconds:e.target.checked})}/> Seconds</label></>}
   {d.kind==='digital-date'&&<Field label="Date format"><select value={d.dateFormat} onChange={e=>update({dateFormat:e.target.value as DigitalRecipe['dateFormat']})}><option>date</option><option>month-day</option><option>weekday</option><option>weekday-row</option><option>day-month-name</option></select></Field>}
   {d.kind==='segment-display'&&<Field label="Data source"><select value={d.binding} onChange={e=>update({binding:e.target.value as DigitalRecipe['binding']})}>{['seconds','battery','steps','heart-rate'].map(k=><option key={k}>{k}</option>)}</select></Field>}
   <label className="partial-opt"><input type="checkbox" checked={d.panel} onChange={e=>update({panel:e.target.checked})}/> Draw panel</label>
   <label className="partial-opt"><input type="checkbox" checked={d.ghost} onChange={e=>update({ghost:e.target.checked})}/> Inactive segments</label>
  </fieldset>;
 }
 return <p>Imported bitmap. Set its position, pivot and data binding above.</p>;
}
interface Drag {id:string;pointer:number;x:number;y:number;center:Point;project:Project;scale:number;changed:boolean}
export function Studio({active}:{active:boolean}){
 const [project,setProject]=useState(()=>makeProject('analog'));
 const [saved,setSaved]=useState<Project|null>(null);
 const [selected,setSelected]=useState<string|null>(()=>project.layers.at(-1)?.id??null);
 const [past,setPast]=useState<Project[]>([]);
 const [future,setFuture]=useState<Project[]>([]);
 const [message,setMessage]=useState('Ready. Create a watch face or edit the starter design.');
 const [busy,setBusy]=useState(false);
 const [kind,setKind]=useState<ProjectKind>('analog');
 const [digitalPreset,setDigitalPreset]=useState<DigitalPresetName>('santos');
 const [pending,setPending]=useState<ProjectKind|'open'|null>(null);
 const [designKind,setDesignKind]=useState<DesignKind>('subdial');
 const [digitalKind,setDigitalKind]=useState<DigitalKind>('digital-time');
 const [theme,setTheme]=useState<Theme>('retro');
 const [simulation,setSimulation]=useState<Simulation>(SAMPLE);
 const [live,setLive]=useState(false);
 const [guides,setGuides]=useState(true);
 const [snap,setSnap]=useState(true);
 const [zoom,setZoom]=useState(100);
 const stage=useRef<HTMLDivElement>(null);
 const openInput=useRef<HTMLInputElement>(null);
 const imageInput=useRef<HTMLInputElement>(null);
 const backgroundInput=useRef<HTMLInputElement>(null);
 const dragging=useRef<Drag|null>(null);
 const io=useRef(false);
 const layer=project.layers.find(l=>l.id===selected);
 const index=layer?project.layers.indexOf(layer):-1;
 const dirty=project!==saved;
 useEffect(()=>{
  if(!live||!active)return;
  const tick=()=>{const d=new Date(),pad=(n:number)=>String(n).padStart(2,'0');setSimulation(s=>({...s,hour:d.getHours(),minute:d.getMinutes(),second:d.getSeconds(),date:d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}));};
  tick();const timer=setInterval(tick,1000);return ()=>clearInterval(timer);
 },[live,active]);
 function selectValid(p:Project,id=selected){setSelected(p.layers.some(l=>l.id===id)?id:p.layers.at(-1)?.id??null);}
 function commit(next:Project,id=selected){validateProject(next);setPast(h=>[...h,project].slice(-historyLimit));setFuture([]);setProject(next);selectValid(next,id);setMessage('Unsaved changes');}
 function edit(action:LayerAction,id=selected){try{commit(editLayers(project,action),id);}catch(e){setMessage(String(e));}}
 function replace(next:Layer){edit({type:'replace',id:next.id,layer:next});}
 function add(layerFactory:()=>Layer){try{const l=layerFactory();edit({type:'add',layer:l},l.id);}catch(e){setMessage(String(e));}}
 function safeRecipe(build:()=>Layer){try{replace(build());}catch(e){setMessage(String(e));}}
 function undo(){if(!past.length||busy||dragging.current)return;const p=past[past.length-1];setFuture(h=>[project,...h].slice(0,historyLimit));setPast(h=>h.slice(0,-1));setProject(p);selectValid(p);setMessage('Undo');}
 function redo(){if(!future.length||busy||dragging.current)return;const p=future[0];setPast(h=>[...h,project].slice(-historyLimit));setFuture(h=>h.slice(1));setProject(p);selectValid(p);setMessage('Redo');}
 function load(p:Project,fromFile:boolean){setProject(p);setSaved(fromFile?p:null);setSelected(p.layers.at(-1)?.id??null);setPast([]);setFuture([]);setMessage(fromFile?'Project opened':'New project created');}
 function start(action:ProjectKind|'open'){setPending(null);if(action==='open'){openInput.current?.click();return;}try{load(makeProject(action,digitalPreset),false);}catch(e){setMessage(String(e));}}
 function request(action:ProjectKind|'open'){if(busy||dragging.current)return;if(dirty)setPending(action);else start(action);}
 async function runIO(task:()=>Promise<void>){if(io.current)return;io.current=true;setBusy(true);try{await task();}catch(e){setMessage(String(e));}finally{io.current=false;setBusy(false);}}
 function open(file:File|undefined){if(file)void runIO(async()=>load(await openProject(file),true));}
 function asset(file:File|undefined,background:boolean){
  if(!file)return;
  void runIO(async()=>{const data=await importImage(file,background);
   if(background){commit({...project,background:data});setMessage('Background imported. Hide any opaque dial layer to reveal it.');}
   else{const l=imageLayer(data,file.name.replace(/\.[^.]+$/,''));commit(editLayers(project,{type:'add',layer:l}),l.id);}
  });
 }
 function save(){void runIO(async()=>{const snapshot=project;if(await saveStudioProject(snapshot)){setSaved(snapshot);setMessage('Project saved as a new file.');}else setMessage('Save canceled.');});}
 function startDrag(e:ReactPointerEvent<HTMLDivElement>,l:Layer){
  if(busy||pending||e.button!==0||!stage.current)return;
  e.preventDefault();e.stopPropagation();setSelected(l.id);
  const scale=stage.current.getBoundingClientRect().width/454;
  if(scale<=0)return;
  stage.current.setPointerCapture(e.pointerId);
  dragging.current={id:l.id,pointer:e.pointerId,x:e.clientX,y:e.clientY,center:{...l.center},project,scale,changed:false};
 }
 function moveDrag(e:ReactPointerEvent<HTMLDivElement>){
  const d=dragging.current;if(!d||d.pointer!==e.pointerId)return;
  let x=clamp(d.center.x+(e.clientX-d.x)/d.scale,0,453),y=clamp(d.center.y+(e.clientY-d.y)/d.scale,0,453);
  if(snap){if(Math.abs(x-227)<=5)x=227;if(Math.abs(y-227)<=5)y=227;}
  if(!d.changed&&x===d.center.x&&y===d.center.y)return;
  if(!d.changed){setPast(h=>[...h,d.project].slice(-historyLimit));setFuture([]);d.changed=true;}
  const target=d.project.layers.find(l=>l.id===d.id);if(!target)return;
  setProject({...d.project,layers:d.project.layers.map(l=>l.id===d.id?{...l,center:{x,y}}:l)});setMessage('Unsaved changes');
 }
 function endDrag(e:ReactPointerEvent<HTMLDivElement>){if(dragging.current?.pointer===e.pointerId){dragging.current=null;if(stage.current?.hasPointerCapture(e.pointerId))stage.current.releasePointerCapture(e.pointerId);}}
 function geometry(which:'center'|'pivot',axis:'x'|'y',value:number){
  if(!layer)return;
  edit({type:'geometry',id:layer.id,center:which==='center'?{...layer.center,[axis]:value}:layer.center,pivot:which==='pivot'?{...layer.pivot,[axis]:value}:layer.pivot});
 }
 const time=[simulation.hour,simulation.minute,simulation.second].map(v=>String(v).padStart(2,'0')).join(':');
 return <section className="studio">
  <div className="studio-toolbar">
   <div className="studio-project-title"><label htmlFor="studio-name">PROJECT</label><input id="studio-name" value={project.name} maxLength={100} disabled={busy} onChange={e=>commit({...project,name:e.target.value})}/><small>{dirty?'Unsaved changes':'Ready'} · GTR 2e · 454 × 454</small></div>
   <div className="studio-toolbar-actions"><select aria-label="New project type" value={kind} onChange={e=>setKind(e.target.value as ProjectKind)} disabled={busy}><option value="blank">Blank</option><option value="analog">Analog</option><option value="digital">Digital</option><option value="hybrid">Hybrid</option></select>{kind==='digital'&&<select aria-label="Digital preset" value={digitalPreset} disabled={busy} onChange={e=>setDigitalPreset(e.target.value as DigitalPresetName)}><option value="santos">Santos FC — Gold Edition</option><option value="amber2">Ultra Retro Amber v2</option><option value="databank">Ultra Retro Amber (v1)</option><option value="retro">Field Classic</option><option value="sport">Tactical</option><option value="led">Night Drive</option><option value="minimal">Mono System</option></select>}<button className="secondary" disabled={busy} onClick={()=>request(kind)}>New project</button><button className="secondary" disabled={busy} onClick={()=>request('open')}>Open project</button><button className="primary" disabled={busy||!project.name.trim()} onClick={save}>{busy?'Working…':'Save project as…'}</button></div>
   <input hidden ref={openInput} type="file" accept=".json,application/json" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';open(f);}}/>
   <input hidden ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';asset(f,false);}}/>
   <input hidden ref={backgroundInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';asset(f,true);}}/>
  </div>
  {pending&&<div className="studio-confirm" role="alert"><p>Discard unsaved changes and {pending==='open'?'open a project':'create a new project'}?</p><button className="secondary" onClick={()=>setPending(null)}>Keep editing</button><button className="primary" onClick={()=>start(pending)}>Discard and continue</button></div>}
  <div className="studio-workspace">
   <aside className="studio-panel studio-layers">
    <div className="studio-panel-head"><h3>Layers</h3><small>{project.layers.length}/64</small></div>
    <div className="studio-mini-actions"><button className="secondary" disabled={busy} onClick={()=>backgroundInput.current?.click()}>Background</button><button className="secondary" disabled={busy||project.layers.length>=64} onClick={()=>imageInput.current?.click()}>Import image</button></div>
    <div className="studio-layer-list">
     {[...project.layers].reverse().map(l=><div key={l.id} className={'studio-layer-row'+(selected===l.id?' selected':'')}>
      <button className="studio-layer-select" aria-pressed={selected===l.id} onClick={()=>setSelected(l.id)}><img src={l.url} alt=""/><span><strong>{l.name}</strong><small>{l.digital?'Digital':l.source==='static'?'Graphic':l.source+' pointer'}</small></span></button>
      <button className="studio-eye" title={l.visible?'Hide layer':'Show layer'} aria-label={(l.visible?'Hide ':'Show ')+l.name} disabled={busy} onClick={()=>edit({type:'visibility',id:l.id})}>{l.visible?'●':'○'}</button>
     </div>)}
     {!project.layers.length&&<p>No layers. Add a graphic or digital component below.</p>}
    </div>
    <div className="studio-mini-actions"><button className="secondary" disabled={!layer||index===project.layers.length-1||busy} onClick={()=>layer&&edit({type:'move',id:layer.id,delta:1})}>Raise</button><button className="secondary" disabled={!layer||index===0||busy} onClick={()=>layer&&edit({type:'move',id:layer.id,delta:-1})}>Lower</button><button className="secondary" disabled={!layer||busy||project.layers.length>=64} onClick={()=>{if(layer){const id=newId();edit({type:'duplicate',id:layer.id,newId:id},id);}}}>Duplicate</button><button className="secondary" disabled={!layer||busy} onClick={()=>layer&&edit({type:'delete',id:layer.id})}>Remove</button></div>
    <div className="studio-add"><h4>Add graphic</h4><select aria-label="Graphic type" value={designKind} onChange={e=>setDesignKind(e.target.value as DesignKind)}>{['dial','hand','scale','subdial'].map(k=><option key={k}>{k}</option>)}</select><button className="primary" disabled={busy||project.layers.length>=64} onClick={()=>add(()=>designLayer(designDefaults(designKind),designKind,designKind==='hand'?'second':'static'))}>Add graphic</button></div>
    <div className="studio-add"><h4>Add digital</h4><select aria-label="Digital component" value={digitalKind} onChange={e=>setDigitalKind(e.target.value as DigitalKind)}>{digitalKinds.map(k=><option key={k} value={k}>{k.replaceAll('-',' ')}</option>)}</select><select aria-label="Digital theme" value={theme} onChange={e=>setTheme(e.target.value as Theme)}>{themes.map(t=><option key={t}>{t}</option>)}</select><button className="primary" disabled={busy||project.layers.length>=64} onClick={()=>add(()=>newDigital(digitalKind,theme))}>Add digital</button></div>
   </aside>
   <div className="studio-center">
    <div className="studio-canvas-tools"><div className="studio-mini-actions"><button className="secondary" disabled={!past.length||busy} onClick={undo}>Undo</button><button className="secondary" disabled={!future.length||busy} onClick={redo}>Redo</button></div><div className="studio-mini-actions"><label><input type="checkbox" checked={guides} onChange={e=>setGuides(e.target.checked)}/> Guides</label><label><input type="checkbox" checked={snap} onChange={e=>setSnap(e.target.checked)}/> Snap</label><select aria-label="Preview zoom" value={zoom} onChange={e=>setZoom(Number(e.target.value))}>{[60,80,100,125,150].map(z=><option key={z} value={z}>{z}%</option>)}</select></div></div>
    <div className="studio-stage-scroll"><div className="studio-stage-holder" style={{width:(454*zoom/100)+'px',maxWidth:zoom<=100?'100%':'none'}}><div className="studio-stage" ref={stage} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={()=>{dragging.current=null;}} onPointerDown={()=>setSelected(null)}>
     <img className="studio-background" src={project.background.url} alt="" draggable={false}/>
     {project.layers.filter(l=>l.visible).map(l=><div key={l.id} className={'studio-canvas-layer'+(selected===l.id?' selected':'')} onPointerDown={e=>startDrag(e,l)}
      style={{left:(l.center.x-l.pivot.x)/454*100+'%',top:(l.center.y-l.pivot.y)/454*100+'%',width:l.width/454*100+'%',height:l.height/454*100+'%',transformOrigin:l.pivot.x/l.width*100+'% '+l.pivot.y/l.height*100+'%',transform:'rotate('+(l.source==='static'?0:angleFor(l.source,simulation))+'deg)'}}>
       <LayerGraphic layer={l} simulation={simulation}/>
     </div>)}
     {guides&&<div className="studio-crosshair" aria-hidden="true"/>}
     {guides&&layer?.visible&&<div className="studio-pivot" aria-hidden="true" style={{left:layer.center.x/454*100+'%',top:layer.center.y/454*100+'%'}}/>}
    </div></div></div>
    <div className="studio-simulation"><div className="studio-panel-head"><h3>Preview simulation</h3><strong>{time}</strong></div>
     <label className="partial-opt"><input type="checkbox" checked={live} onChange={e=>setLive(e.target.checked)}/> Use Mac clock</label>
     <div className="studio-sim-grid">
      <Field label="Time"><input type="time" step="1" value={time} disabled={live} onChange={e=>{const [h,m,s=0]=e.target.value.split(':').map(Number);if(Number.isInteger(h)&&h>=0&&h<24&&Number.isInteger(m)&&m>=0&&m<60&&Number.isInteger(s)&&s>=0&&s<60)setSimulation(v=>({...v,hour:h,minute:m,second:s}));}}/></Field>
      <Field label="Date"><input type="date" value={simulation.date} disabled={live} onChange={e=>{if(e.target.value)setSimulation(s=>({...s,date:e.target.value}));}}/></Field>
      <NumberField label="Battery %" value={simulation.battery} min={0} max={100} onCommit={battery=>setSimulation(s=>({...s,battery}))}/>
      <NumberField label="Steps" value={simulation.steps} min={0} max={99999} onCommit={steps=>setSimulation(s=>({...s,steps,stepsGoalPercent:clamp(steps/100,0,100)}))}/>
      <NumberField label="Heart rate" value={simulation.heartRate} min={0} max={250} onCommit={heartRate=>setSimulation(s=>({...s,heartRate}))}/>
     </div><p>Sensor values are simulated, not read from the watch.</p>
    </div>
   </div>
   <aside className="studio-panel studio-inspector"><div className="studio-panel-head"><h3>Inspector</h3></div>
    {!layer?<p>Select a layer to edit its properties.</p>:<>
     <Field label="Layer name"><input key={layer.id+':'+layer.name} defaultValue={layer.name} maxLength={100} disabled={busy} onBlur={e=>{const name=e.currentTarget.value.trim();if(name&&name!==layer.name)edit({type:'rename',id:layer.id,name});else e.currentTarget.value=layer.name;}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/></Field>
     <Field label="Data binding"><select value={layer.source} disabled={busy||!!layer.digital} onChange={e=>edit({type:'source',id:layer.id,source:e.target.value as Binding})}>{bindings.map(b=><option key={b}>{b}</option>)}</select></Field>
     <p>{layer.width} × {layer.height} px · {layer.visible?'Visible':'Hidden'}</p>
     <div className="studio-pair"><NumberField label="Center X" value={layer.center.x} min={0} max={453} disabled={busy} onCommit={n=>geometry('center','x',n)}/><NumberField label="Center Y" value={layer.center.y} min={0} max={453} disabled={busy} onCommit={n=>geometry('center','y',n)}/><NumberField label="Pivot X" value={layer.pivot.x} min={0} max={layer.width-1} disabled={busy} onCommit={n=>geometry('pivot','x',n)}/><NumberField label="Pivot Y" value={layer.pivot.y} min={0} max={layer.height-1} disabled={busy} onCommit={n=>geometry('pivot','y',n)}/></div>
     <button className="secondary studio-full" disabled={busy} onClick={()=>edit({type:'geometry',id:layer.id,center:{x:227,y:227},pivot:layer.pivot})}>Center on dial</button>
     <RecipeInspector layer={layer} onReplace={safeRecipe} disabled={busy}/>
    </>}
   </aside>
  </div>
  <StudioCompilePanel project={project} editorBusy={busy}/>
  <div className="studio-status" role="status"><span>{message}</span><small>Design project · Experimental analog and digital BIN compiler</small></div>
 </section>;
}

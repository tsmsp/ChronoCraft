import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { angleFor, buildLayers } from './complication_model.mjs';
import { image } from './preview_complications.mjs';
import { validateProject, editLayers } from './layer_model.mjs';
import { normalizeRecipe, recipeGeometry, drawRecipe, materialStops, materialPaint, paintTexture, paintBevel } from './design_engine.mjs';

import { crc32, readZip, decodeUIHH, scanDial, legacyIndex, decodeLegacyDial, heritageMapping, inspectWatchPackage, collectWatchFiles, choosePackagePreview, assessWatchPackage } from './watch_importer.mjs';
import { createConversionEngine } from './conversion_engine.mjs';
import { HOME, WORKSPACE_CSS } from './workspace_ui.mjs';
import { digitalThemes, normalizeDigital, digitalText, drawSegments, drawWeekdayStrip, drawGlyph, digitalLayout, digitalFont, weekdayLabels, monthLabels, drawDigital, digitalDefaults, digitalPreset } from './digital_engine.mjs';

function studioClient(initial) {
  const $=id=>document.getElementById(id);
  let project=structuredClone(initial),baseline=structuredClone(initial),selected=project.layers[0]?.id,history=[],serial=0,drag=null,started=false,dirty=false,showMarker=true;
  const state={hour:10,minute:10,second:32,battery:75,stepsGoalPercent:65,steps:6543,heartRate:72,date:new Date().toISOString().slice(0,10)};
  const stage=$('stage'), layer=()=>project.layers.find(l=>l.id===selected);
  const inputs=Object.fromEntries(['cx','cy','px','py'].map(k=>[k,$(k)]));
  const sources=['hour','minute','second','battery','stepsGoalPercent','static'];
  for(const s of sources){const o=document.createElement('option');o.value=s;o.textContent=s;$('binding').append(o);}
  function newId(){let id;do{id='layer-'+(++serial);}while(project.layers.some(l=>l.id===id));return id;}
  function remember(p){history.push(p);if(history.length>100)history.shift();}
  const digitalCache=new Map();
  function render(){
    if($('background').getAttribute('src')!==project.background.url)$('background').src=project.background.url;
    const existing=new Map(Array.from(stage.querySelectorAll('img[data-layer]')).map(el=>[el.dataset.layer,el]));
    for(const id of digitalCache.keys())if(!project.layers.some(l=>l.id===id&&l.digital))digitalCache.delete(id);
    for(const l of project.layers){
      let el=existing.get(l.id);
      if(!el){el=document.createElement('img');el.dataset.layer=l.id;el.draggable=false;}
      existing.delete(l.id);
      let url=l.url;
      if(l.digital){
        const key=JSON.stringify([l.digital,digitalText(l.digital,state)]);
        let entry=digitalCache.get(l.id);
        if(entry?.key!==key){const canvas=document.createElement('canvas');drawDigital(canvas,l.digital,state);entry={key,url:canvas.toDataURL('image/png')};digitalCache.set(l.id,entry);}
        url=entry.url;
      }
      if(el.getAttribute('src')!==url)el.src=url;
      el.alt=l.name;el.hidden=!l.visible;
      Object.assign(el.style,{width:l.width/454*100+'%',height:l.height/454*100+'%',left:(l.center.x-l.pivot.x)/454*100+'%',top:(l.center.y-l.pivot.y)/454*100+'%',transformOrigin:l.pivot.x/l.width*100+'% '+l.pivot.y/l.height*100+'%',transform:'rotate('+(l.source==='static'?0:angleFor(l.source,state))+'deg)'});
      stage.insertBefore(el,$('marker'));
    }
    for(const el of existing.values())el.remove();
    const l=layer();$('marker').hidden=!l||!showMarker;
    if(l)Object.assign($('marker').style,{left:l.center.x/454*100+'%',top:l.center.y/454*100+'%'});
    $('undo').disabled=!history.length;
    $('projectTitle').textContent=project.name||'Untitled project';
  }
  function inspector(){
    const l=layer(),i=project.layers.indexOf(l);
    $('layerTitle').textContent=l?.name??'No layer selected';
    $('source').textContent=l?l.source+' · '+l.width+' × '+l.height+' px':'Import a PNG to begin';
    $('name').value=l?.name??'';$('binding').value=l?.source??'static';
    for(const [k,v,max] of [['cx',l?.center.x,453],['cy',l?.center.y,453],['px',l?.pivot.x,(l?.width??1)-1],['py',l?.pivot.y,(l?.height??1)-1]]){inputs[k].value=v??'';inputs[k].max=max;inputs[k].disabled=!l;}
    for(const id of ['name','binding','duplicate','delete','visibility'])$(id).disabled=!l;
    $('designEdit').disabled=!l?.recipe;
    $('digitalEdit').disabled=!l?.digital;
    if(l?.digital)$('binding').disabled=true;
    $('visibility').textContent=l?.visible?'Hide':'Show';
    $('up').disabled=!l||i===project.layers.length-1;
    $('down').disabled=!l||i===0;
    $('layers').replaceChildren();
    for(const v of [...project.layers].reverse()){
      const b=document.createElement('button');const thumb=document.createElement('img');thumb.className='layer-thumb';thumb.src=v.url;thumb.alt='';const label=document.createElement('span');label.className='layer-label';label.textContent=v.name;const type=document.createElement('span');type.className='layer-type';type.textContent=!v.visible?'hidden':v.digital?'LCD':v.source==='static'?'IMG':'HAND';b.append(thumb,label,type);b.setAttribute('aria-pressed',String(v.id===selected));b.onclick=()=>{selected=v.id;refresh();};$('layers').append(b);
    }
    $('count').textContent=project.layers.length+' / 64';
    $('emptyLayers').hidden=project.layers.length>0;
  }
  function refresh(){inspector();render();}
  function change(action,select=selected,record=true){
    try{const next=editLayers(project,action);if(record)remember(project);project=next;dirty=true;selected=project.layers.some(l=>l.id===select)?select:project.layers.at(-1)?.id;$('status').textContent='Unsaved changes';refresh();return true;}
    catch(e){$('status').textContent=e.message;refresh();return false;}
  }
  for(const input of Object.values(inputs))input.onchange=()=>{
    const n=k=>inputs[k].value===''?NaN:Number(inputs[k].value);
    change({type:'geometry',id:selected,center:{x:n('cx'),y:n('cy')},pivot:{x:n('px'),y:n('py')}});
  };
  $('name').onchange=()=>change({type:'rename',id:selected,name:$('name').value});
  $('binding').onchange=()=>change({type:'source',id:selected,source:$('binding').value});
  $('duplicate').onclick=()=>{const id=newId();change({type:'duplicate',id:selected,newId:id},id);};
  $('delete').onclick=()=>change({type:'delete',id:selected});
  $('visibility').onclick=()=>change({type:'visibility',id:selected});
  $('up').onclick=()=>change({type:'move',id:selected,delta:1});
  $('down').onclick=()=>change({type:'move',id:selected,delta:-1});
  $('add').onclick=()=>{
    const l=(layer()?.digital?null:layer())??project.layers.find(v=>!v.digital);
    if(!l){openDesigner(false,'hand');return;}
    const id=newId();
    change({type:'add',layer:{...structuredClone(l),id,name:'New pointer',source:'second',visible:true,center:{x:227,y:227}}},id);
  };
  $('importButton').onclick=()=>$('import').click();
  $('import').onchange=async()=>{
    const file=$('import').files[0];$('import').value='';if(!file)return;
    try{
      if(file.size>4*1024*1024)throw new Error('PNG exceeds 4 MiB');
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(bytes.length<33||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')throw new Error('Choose a PNG image');
      const view=new DataView(bytes.buffer),width=view.getUint32(16),height=view.getUint32(20);
      if(!width||!height||width>454||height>454)throw new Error('PNG must be 1–454 pixels per side');
      const url=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(new Blob([bytes],{type:'image/png'}));});
      const img=new Image();img.src=url;await img.decode();
      if(img.naturalWidth!==width||img.naturalHeight!==height)throw new Error('PNG dimensions mismatch');
      const id=newId();
      change({type:'add',layer:{id,name:(file.name.replace(/\.png$/i,'').trim()||'Imported PNG').slice(0,100),source:'static',visible:true,width,height,url,center:{x:227,y:227},pivot:{x:Math.floor(width/2),y:Math.floor(height/2)}}},id);
    }catch(e){$('status').textContent=e.message||'PNG import failed';}
  };
  const dialog=$('designer'), designKeys=['kind','finish','base','accent','size','length','width','ticks','shape','lightAngle','lightIntensity','textureStrength','bevel'];
  let editing=null, generated=null;
  const defaults={kind:'dial',finish:'sunburst',base:'#243f39',accent:'#d9bb7a',size:100,length:125,width:16,ticks:60,shape:'baton',numbers:false,lightAngle:35,lightIntensity:70,textureStrength:50,bevel:35};
  function readRecipe(){
    const r=Object.fromEntries(designKeys.map(k=>[k,$('design-'+k).value]));
    for(const k of ['size','length','width','ticks','lightAngle','lightIntensity','textureStrength','bevel'])r[k]=Number(r[k]);
    r.numbers=$('design-numbers').checked;
    return normalizeRecipe(r);
  }
  function updateDesign(){
    const hand=$('design-kind').value==='hand',scale=$('design-kind').value==='scale';
    for(const k of ['length','width','shape'])$('design-'+k).closest('label').hidden=!hand;
    for(const k of ['ticks','numbers'])$('design-'+k).closest('label').hidden=hand;
    $('design-size').closest('label').hidden=hand||$('design-kind').value==='dial';
    for(const k of ['textureStrength','bevel'])$('design-'+k).closest('label').hidden=scale||(hand&&k==='bevel');
    try{
      const recipe=readRecipe(),canvas=$('design-preview'),g=drawRecipe(canvas,recipe);
      generated={...g,recipe,url:canvas.toDataURL('image/png')};
      $('design-status').textContent=g.width+' × '+g.height+' px';$('design-apply').disabled=false;
    }catch(e){generated=null;$('design-status').textContent=e.message;$('design-apply').disabled=true;}
  }
  function openDesigner(revise,kind){
    editing=revise?layer()?.id:null;
    const source=revise?layer()?.recipe:{...defaults,kind:kind??defaults.kind};
    if(!source)return;
    let recipe;try{recipe=normalizeRecipe(source);}catch(e){$('status').textContent=e.message;return;}
    for(const k of designKeys)$('design-'+k).value=recipe[k];
    $('design-numbers').checked=recipe.numbers;
    $('design-apply').textContent=editing?'Update layer':'Add layer';
    dialog.showModal();updateDesign();
  }
  $('design-finish').onchange=()=>{
    const palette={steel:['#9ca3aa','#e4e8eb'],gold:['#b58b3b','#f3d794'],titanium:['#777e84','#c0c5c9'],carbon:['#282b30','#c8ccd0'],enamel:['#123d63','#eee8d7'],guilloche:['#546a76','#d0d8dd']};
    const colors=palette[$('design-finish').value];
    if(colors){$('design-base').value=colors[0];$('design-accent').value=colors[1];}
    updateDesign();
  };
  $('designNew').onclick=()=>openDesigner(false);
  $('designEdit').onclick=()=>openDesigner(true);
  $('design-close').onclick=()=>dialog.close();
  for(const k of [...designKeys,'numbers'])$('design-'+k).oninput=updateDesign;
  $('design-apply').onclick=()=>{
    if(!generated)return;
    const a=generated,r=a.recipe;
    const id=editing??newId();
    const previous=project.layers.find(l=>l.id===id);
    const spec={id,name:previous?.name??('Generated '+r.kind),source:previous?.source??(r.kind==='hand'?'second':'static'),visible:previous?.visible??true,center:previous?.center??{x:227,y:227},...a};
    if(editing&&previous.width===a.width&&previous.height===a.height)spec.pivot=previous.pivot;
    if(change(editing?{type:'replace',id,layer:spec}:{type:'add',layer:spec,atBottom:r.kind==='dial'},id))dialog.close();
    else $('design-status').textContent=$('status').textContent;
  };
  const dd=$('digitalDesigner');
  const dk=['kind','theme','style','clockFormat','binding','dateFormat','text','foreground','background','inactive','border','width','height','padding','fontSize','rounded'];
  let digitalEditing=null,digitalGenerated=null;
  for(const [key,t] of Object.entries(digitalThemes())){const option=document.createElement('option');option.value=key;option.textContent=t.name;$('digital-theme').append(option);}
  function fillDigital(r){for(const k of dk)$('digital-'+k).value=r[k];for(const k of ['seconds','panel','ghost'])$('digital-'+k).checked=r[k];}
  function readDigital(){
    const r=Object.fromEntries(dk.map(k=>[k,$('digital-'+k).value]));
    for(const k of ['width','height','padding','fontSize','rounded'])r[k]=Number(r[k]);
    for(const k of ['seconds','panel','ghost'])r[k]=$('digital-'+k).checked;
    return normalizeDigital(r);
  }
  function digitalAsset(r){
    const canvas=document.createElement('canvas'),g=drawDigital(canvas,r,state);
    return {...g,url:canvas.toDataURL('image/png'),digital:r};
  }
  function updateDigital(){
    const kind=$('digital-kind').value;
    for(const [k,visible] of [['clockFormat',kind==='digital-time'],['seconds',kind==='digital-time'],['binding',kind==='segment-display'],['dateFormat',kind==='digital-date'],['text',['digital-label','status-icon'].includes(kind)]])$('digital-'+k).closest('label').hidden=!visible;
    try{const r=readDigital(),canvas=$('digital-preview'),g=drawDigital(canvas,r,state);digitalGenerated={...g,url:canvas.toDataURL('image/png'),digital:r};$('digital-status').textContent=g.width+' × '+g.height+' px';$('digital-apply').disabled=false;}
    catch(e){digitalGenerated=null;$('digital-status').textContent=e.message;$('digital-apply').disabled=true;}
  }
  function openDigital(revise){digitalEditing=revise?layer()?.id:null;const r=revise?layer()?.digital:digitalDefaults();if(!r)return;fillDigital(normalizeDigital(r));$('digital-apply').textContent=revise?'Update layer':'Add layer';dd.showModal();updateDigital();}
  $('digitalNew').onclick=()=>openDigital(false);$('digitalEdit').onclick=()=>openDigital(true);$('digital-close').onclick=()=>dd.close();
  for(const k of [...dk,'seconds','panel','ghost'])$('digital-'+k).oninput=updateDigital;
  $('digital-theme').onchange=()=>{const t=digitalThemes()[$('digital-theme').value];for(const k of ['foreground','background','inactive','border','style'])$('digital-'+k).value=t[k];updateDigital();};
  $('digital-apply').onclick=()=>{
    if(!digitalGenerated)return;
    const a=digitalGenerated,id=digitalEditing??newId(),previous=project.layers.find(l=>l.id===id);
    const l={...a,id,name:previous?.name??a.digital.kind,source:'static',visible:previous?.visible??true,center:previous?.center??{x:227,y:227}};
    if(previous&&previous.width===a.width&&previous.height===a.height)l.pivot=previous.pivot;
    if(change(previous?{type:'replace',id,layer:l}:{type:'add',layer:l},id))dd.close();else $('digital-status').textContent=$('status').textContent;
  };
  function blankProject(name){
    const canvas=document.createElement('canvas');canvas.width=454;canvas.height=454;const c=canvas.getContext('2d');c.fillStyle='#10151b';c.fillRect(0,0,454,454);
    return {format:'chronocraft-studio-v2',name,canvas:{width:454,height:454},background:{width:454,height:454,url:canvas.toDataURL('image/png')},layers:[]};
  }
  function presetProject(key,base){
    const spec=digitalPreset(key),next=spec.hybrid?structuredClone(base):blankProject(spec.title);
    if(!spec.hybrid){
      const canvas=document.createElement('canvas');canvas.width=454;canvas.height=454;const c=canvas.getContext('2d');
      c.fillStyle='#14191d';c.fillRect(0,0,454,454);c.beginPath();c.arc(227,227,214,0,Math.PI*2);c.strokeStyle='#576069';c.lineWidth=4;c.stroke();
      next.background={width:454,height:454,url:canvas.toDataURL('image/png')};
    }else next.name=spec.title;
    const ids=new Set(next.layers.map(l=>l.id));
    for(const component of spec.components){let id;do{id='preset-'+(++serial);}while(ids.has(id));ids.add(id);next.layers.push({...digitalAsset(component.recipe),id,name:component.name,source:'static',visible:true,center:component.center});}
    return validateProject(next);
  }
  function showWorkspace(){
    started=true;$('home').hidden=true;$('workspace').hidden=false;$('resume').hidden=false;refresh();fitCanvas();
  }
  function launch(next){
    if(started&&dirty&&!window.confirm('Replace the current workspace? Export your JSON first if you want to keep it.'))return false;
    project=validateProject(next);baseline=structuredClone(project);history=[];dirty=false;selected=project.layers[0]?.id;
    $('status').textContent='Project ready';showWorkspace();return true;
  }
  $('homeButton').onclick=()=>{$('workspace').hidden=true;$('home').hidden=false;};
  $('resume').onclick=showWorkspace;$('homeOpen').onclick=()=>$('openProject').click();
  for(const button of document.querySelectorAll('[data-start]'))button.onclick=()=>{const kind=button.dataset.start;if(launch(blankProject('Untitled '+kind)))$('status').textContent='Blank '+kind+' project ready';};
  const cards=[{key:'panda',name:initial.name||'Panda Heritage',category:'analog',description:'Bundled project'},{key:'retro',name:'Retro LCD Classic',category:'digital',description:'Vintage LCD'},{key:'sport',name:'Sport Digital',category:'digital',description:'Tactical display'},{key:'databank',name:'Data Bank',category:'digital',description:'Amber LCD'},{key:'led',name:'Vintage LED',category:'digital',description:'Red segments'},{key:'minimal',name:'Minimal Digital',category:'digital',description:'Clean typography'},{key:'hybrid',name:'Ana-Digi Utility',category:'hybrid',description:'Hands + LCD'}];
  async function thumbnail(canvas,p){
    canvas.width=454;canvas.height=454;const c=canvas.getContext('2d');c.save();c.beginPath();c.arc(227,227,226,0,Math.PI*2);c.clip();
    async function load(url){const img=new Image();img.src=url;await img.decode();return img;}
    c.drawImage(await load(p.background.url),0,0,454,454);
    for(const l of p.layers){if(!l.visible)continue;const img=await load(l.url);c.save();c.translate(l.center.x,l.center.y);c.rotate((l.source==='static'?0:angleFor(l.source,state))*Math.PI/180);c.drawImage(img,-l.pivot.x,-l.pivot.y,l.width,l.height);c.restore();}
    c.restore();
  }
  for(const card of cards){
    const btn=document.createElement('button');btn.className='template-card';btn.dataset.category=card.category;
    const canvas=document.createElement('canvas'),meta=document.createElement('div'),title=document.createElement('strong'),desc=document.createElement('small');meta.className='template-meta';title.textContent=card.name;desc.textContent=card.description;meta.append(title,desc);btn.append(canvas,meta);$('gallery').append(btn);
    const build=()=>card.key==='panda'?structuredClone(initial):presetProject(card.key,initial);
    btn.onclick=()=>{try{launch(build());}catch(e){$('homeStatus').textContent=e.message;}};
    Promise.resolve().then(()=>thumbnail(canvas,build())).catch(()=>{meta.append(document.createTextNode(' · Preview unavailable'));});
  }
  for(const b of $('templateFilters').querySelectorAll('button'))b.onclick=()=>{
    for(const el of $('templateFilters').querySelectorAll('button'))el.setAttribute('aria-pressed',String(el===b));
    for(const el of $('gallery').children)el.hidden=b.dataset.filter!=='all'&&el.dataset.category!==b.dataset.filter;
  };
  $('applyPreset').onclick=()=>{
    try{const key=$('preset').value;if(!window.confirm(key==='hybrid'?'Add digital layers to current project?':'Replace composition? Undo is available.'))return;const next=presetProject(key,project);remember(project);project=next;dirty=true;selected=next.layers.at(-1)?.id;$('status').textContent='Preset applied';refresh();}catch(e){$('status').textContent=e.message;}
  };
  const imported=[], importDialog=$('watchImportDialog');let importBusy=false;
  async function assetUrl(a){
    const c=document.createElement('canvas');c.width=a.width;c.height=a.height;const ctx=c.getContext('2d');
    if(a.rgba)ctx.putImageData(new ImageData(a.rgba,a.width,a.height),0,0);
    else{const url=URL.createObjectURL(new Blob([a.png],{type:'image/png'}));try{const img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==a.width||img.naturalHeight!==a.height)throw Error('Invalid PNG dimensions');ctx.drawImage(img,0,0);}finally{URL.revokeObjectURL(url);}}
    return {name:a.name,index:a.index,width:a.width,height:a.height,url:c.toDataURL('image/png')};
  }
  function importedProject(pkg,bgIndex,indices,known){
    const next=blankProject(pkg.name.slice(0,100)),assets=pkg.assets;
    if(known&&pkg.mapping){
      const bg=assets.find(a=>a.index===pkg.mapping.background);next.background={width:bg.width,height:bg.height,url:bg.url};
      next.layers=pkg.mapping.hands.map(h=>{const a=assets.find(a=>a.index===h.index);return {id:'import-'+h.index,name:h.source,source:h.source,visible:true,width:a.width,height:a.height,url:a.url,center:{x:227,y:227},pivot:h.pivot};});
    }else{
      if(bgIndex!==''){const a=assets[Number(bgIndex)];next.background={width:a.width,height:a.height,url:a.url};}
      next.layers=indices.filter(i=>String(i)!==bgIndex).map(i=>{const a=assets[i];return {id:'import-'+i,name:a.name.slice(0,100)||'Imported asset',source:'static',visible:true,width:a.width,height:a.height,url:a.url,center:{x:227,y:227},pivot:{x:Math.floor(a.width/2),y:Math.floor(a.height/2)}};});
    }
    return validateProject(next);
  }
  function downloadPackage(pkg){
    const url=URL.createObjectURL(new Blob([pkg.original],{type:'application/octet-stream'})),a=document.createElement('a');
    a.href=url;a.download=pkg.filename.replace(/[\\/\0]/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  let referencePackage=null,referenceBusy=false,conversionBusy=false,currentConversion=null;
  const conversionButtons=[];
  function refreshDeviceActions(){
    $('referencePick').disabled=referenceBusy||conversionBusy;
    $('controlDownload').disabled=!referencePackage||referenceBusy||conversionBusy;
    for(const b of conversionButtons)b.disabled=!referencePackage||referenceBusy||conversionBusy;
  }
  function downloadBytes(bytes,name){downloadPackage({original:bytes,filename:name});}
  $('referencePick').onclick=()=>$('referenceFile').click();
  $('referenceFile').onchange=async()=>{
    const f=$('referenceFile').files[0];$('referenceFile').value='';if(!f||referenceBusy||conversionBusy)return;
    referencePackage=null;referenceBusy=true;refreshDeviceActions();$('referenceStatus').textContent='Validating original package…';
    try{
      if(f.size>64*1024*1024)throw Error('Reference exceeds 64 MiB');
      referencePackage=await converter.readReferencePackage(new Uint8Array(await f.arrayBuffer()));
      $('referenceStatus').textContent='Reference loaded: '+f.name+' · original source verified against dial.bin. Direct BIN installation still unverified.';
    }catch(e){$('referenceStatus').textContent='Reference rejected: '+e.message;}
    finally{referenceBusy=false;refreshDeviceActions();}
  };
  $('controlDownload').onclick=()=>{if(referencePackage)downloadBytes(referencePackage.source,'heritage-control.bin');};
  function showConversion(pkg){
    if(!referencePackage||conversionBusy)return;
    currentConversion=null;$('conversionName').textContent=pkg.filename;$('conversionReport').textContent='';$('conversionPreview').hidden=true;$('convertedDownload').hidden=true;$('allowPartial').checked=false;
    $('conversionRun').disabled=true;$('partialRow').hidden=true;
    const dialog=$('conversionDialog');if(!dialog.open)dialog.showModal();
    try{
      const plan=converter.inspectConversionInput(pkg.original);
      const omitted=plan.omitted;
      $('conversionReport').textContent='GTR 47 mm → GTR 2 · '+plan.pairs.map(p=>p.kind).join(', ')+' · original bitmap fonts and background. '+(omitted.length?'Not converted: '+omitted.join('; ')+'.':'No omitted groups identified.')+' Device transfer and rendering are not validated.';
      $('partialRow').hidden=!omitted.length;
      currentConversion={pkg,plan,source:null};
      $('conversionRun').disabled=Boolean(omitted.length);
      $('allowPartial').onchange=()=>{$('conversionRun').disabled=omitted.length>0&&!$('allowPartial').checked;};
    }catch(e){$('conversionReport').textContent='Unsupported conversion: '+e.message;}
  }
  $('conversionClose').onclick=()=>{if(!conversionBusy)$('conversionDialog').close();};
  $('conversionDialog').addEventListener('cancel',e=>{if(conversionBusy)e.preventDefault();});
  $('conversionRun').onclick=async()=>{
    if(!currentConversion||!referencePackage||conversionBusy)return;
    const c=currentConversion,allowPartial=$('allowPartial').checked;
    conversionBusy=true;refreshDeviceActions();$('conversionRun').disabled=true;$('conversionClose').disabled=true;$('allowPartial').disabled=true;$('convertedDownload').hidden=true;
    try{
      const result=converter.convertWatchBinary(c.pkg.original,referencePackage,{allowPartial});
      const preview=await assetUrl(result.preview);
      c.source=result.source;
      $('conversionPreview').src=preview.url;$('conversionPreview').hidden=false;
      $('conversionReport').textContent='Experimental BIN generated · '+Math.round(result.source.length/1024)+' KB · desktop decode round-trip passed. Converted: '+result.report.converted.join(', ')+'. '+(result.report.omitted.length?'Omitted: '+result.report.omitted.join('; ')+'. ':'')+'Not validated on the watch. Test the unchanged Heritage control first.';
      $('convertedDownload').hidden=false;
      $('convertedDownload').onclick=()=>{if(c.source)downloadBytes(c.source,c.pkg.filename.replace(/\.bin$/i,'')+'-gtr2-experimental.bin');};
    }catch(e){$('conversionReport').textContent='Conversion failed: '+e.message;}
    finally{conversionBusy=false;refreshDeviceActions();$('conversionClose').disabled=false;$('allowPartial').disabled=false;$('conversionRun').disabled=c.plan.omitted.length>0&&!$('allowPartial').checked;}
  };
  refreshDeviceActions();

  async function recoverPackage(pkg){
    const r=await inspectWatchPackage(pkg.filename,pkg.original);
    if(r.packages.length!==1)throw Error('More than one resource group; inspect separately');
    return r.packages[0];
  }
  async function showImported(pkg){
    $('importPackageName').textContent=pkg.filename;$('importDetails').textContent='Advanced asset inspection — not required to use the original file.';
    $('importAssets').replaceChildren();$('importFullPreview').hidden=!pkg.preview;if(pkg.preview)$('importFullPreview').src=pkg.preview;
    $('importKnown').hidden=true;$('importSelected').disabled=true;$('downloadOriginal').hidden=false;$('downloadOriginal').textContent='Download original '+pkg.format;$('downloadOriginal').onclick=()=>downloadPackage(pkg);
    $('importBackground').replaceChildren();$('importFeedback').textContent='Recovering graphics…';
    if(!importDialog.open)importDialog.showModal();
    const token=++inspectionSerial;
    try{
      const p=await recoverPackage(pkg),assets=[];
      for(const a of p.assets){try{assets.push(await assetUrl(a));}catch(e){}}
      if(token!==inspectionSerial||!importDialog.open)return;
      const mapping=p.mapping&&[p.mapping.background,...p.mapping.hands.map(h=>h.index)].every(i=>assets.some(a=>a.index===i))?p.mapping:null;
      const recovered={...pkg,assets,mapping,legacy:p.legacy};
      $('importDetails').textContent=p.kind+' · '+assets.length+' resources. Original positions are not inferred for unknown layouts.';
      const select=$('importBackground'),none=document.createElement('option');none.value='';none.textContent='Blank background';select.append(none);
      for(const [i,a] of assets.entries()){
        if(a.width===454&&a.height===454){const o=document.createElement('option');o.value=String(i);o.textContent=a.name;select.append(o);}
        const label=document.createElement('label');label.className='asset-card';const input=document.createElement('input');input.type='checkbox';input.value=String(i);const img=document.createElement('img');img.src=a.url;img.alt='';const t=document.createElement('span');t.textContent=a.name+' · '+a.width+'×'+a.height;label.append(input,img,t);$('importAssets').append(label);
      }
      const bg=assets.findIndex(a=>a.index===p.legacy?.background&&a.width===454&&a.height===454);
      if(bg>=0)select.value=String(bg);
      $('importKnown').hidden=!mapping;$('importSelected').disabled=false;
      const open=known=>{
        try{
          const ids=[...$('importAssets').querySelectorAll('input:checked')].map(e=>Number(e.value));
          const count=ids.filter(i=>String(i)!==select.value).length;
          if(!known&&count>64)throw Error('Editor supports 64 layers; select fewer assets. Download original to use the complete watch face.');
          if(!known&&!ids.length&&select.value==='')throw Error('Select a background or asset');
          if(launch(importedProject(recovered,select.value,ids,known)))importDialog.close();
        }catch(e){$('importFeedback').textContent=e.message;}
      };
      $('importKnown').onclick=()=>open(true);$('importSelected').onclick=()=>open(false);$('importFeedback').textContent='';
    }catch(e){if(token===inspectionSerial)$('importFeedback').textContent='Asset inspection unavailable: '+e.message+'. Original file remains available.';}
  }
  let inspectionSerial=0;
  function registerPackage(pkg){
    imported.push(pkg);
    const card=document.createElement('article');card.className='import-watch-card';
    const preview=document.createElement('div');preview.className='import-watch-preview';const placeholder=document.createElement('span');placeholder.textContent=pkg.previewError?'Preview unavailable: '+pkg.previewError:'Preview unavailable';preview.append(placeholder);
    if(pkg.preview){const img=document.createElement('img');img.alt=pkg.previewComplete?'Embedded watch face preview':'Recovered image (partial preview)';img.src=pkg.preview;preview.replaceChildren(img);}
    const info=document.createElement('div');info.className='template-meta';
    const name=document.createElement('strong');name.textContent=pkg.filename;const desc=document.createElement('small');desc.textContent=pkg.format+' · '+Math.round(pkg.original.length/1024)+' KB · '+(pkg.previewComplete?'Embedded preview':pkg.preview?'Background / partial preview':'No preview');const compatibility=document.createElement('p');compatibility.className='device-check '+pkg.compatibility.status;compatibility.textContent=pkg.compatibility.label;info.append(name,desc,compatibility);
    const actions=document.createElement('div');actions.className='import-watch-actions';
    const download=document.createElement('button');download.className='primary';download.textContent=pkg.compatibility.status==='mismatch'?'Download original (other size)':'Download original';download.onclick=()=>downloadPackage(pkg);
    const inspect=document.createElement('button');inspect.textContent='Inspect assets';inspect.onclick=()=>showImported(pkg);
    if(pkg.format==='BIN'){
      const convert=document.createElement('button');convert.className='primary';convert.textContent='Convert to GTR 2';
      try{
        const plan=converter.inspectConversionInput(pkg.original);
        convert.title=plan.omitted.length?'Experimental partial conversion':'Experimental conversion';
        conversionButtons.push(convert);convert.onclick=()=>showConversion(pkg);actions.append(convert);refreshDeviceActions();
      }catch(e){
        const why=document.createElement('small');why.className='conversion-blocked';why.textContent='Conversion unavailable: '+e.message;actions.append(why);
      }
    }
    download.classList.remove('primary');actions.append(download,inspect);card.append(preview,info,actions);$('importedGallery').append(card);$('importedSection').hidden=false;
  }
  async function importFiles(files){
    if(importBusy)return;importBusy=true;$('watchImport').disabled=true;$('workspaceImport').disabled=true;
    $('homeStatus').textContent='Reading watch face packages…';$('status').textContent='Reading watch face packages…';
    const messages=[];let added=0;
    try{
      for(const file of [...files].slice(0,32)){
        try{
          if(file.size>64*1024*1024)throw Error('File exceeds 64 MiB');
          const r=await collectWatchFiles(file.name,new Uint8Array(await file.arrayBuffer()));
          for(const p of r.packages){
            if(imported.length>=128||imported.reduce((n,v)=>n+v.original.length+(v.preview?.length??0),0)+p.original.length>128*1024*1024)throw Error('Session library limit reached');
            // Preview recovery is optional. Even unsupported BINs remain downloadable unchanged.
            let preview=null,previewComplete=false,compatibility=assessWatchPackage(null),previewError='';
            try{const rec=await recoverPackage(p);compatibility=assessWatchPackage(rec);const chosen=choosePackagePreview(rec);if(chosen){preview=(await assetUrl(chosen.asset)).url;previewComplete=chosen.complete;}else previewError='No recognized preview or background';}catch(e){previewError=e.message;messages.push(p.filename+': '+previewError);}
            registerPackage({...p,preview,previewComplete,compatibility,previewError});added++;
          }
          messages.push(...r.warnings);
        }catch(e){messages.push(file.name+': '+e.message);}
      }
      if(files.length>32)messages.push('Only first 32 input files inspected');
      const message=added+' original watch face file(s) added. '+messages.join(' | ');
      $('homeStatus').textContent=message;$('status').textContent=message;
      if(added){$('workspace').hidden=true;$('home').hidden=false;$('importedSection').scrollIntoView({block:'start'});}
    }finally{importBusy=false;$('watchImport').disabled=false;$('workspaceImport').disabled=false;}
  }
  $('watchImport').onclick=$('workspaceImport').onclick=()=>$('watchFiles').click();
  $('watchFiles').onchange=()=>{const files=[...$('watchFiles').files];$('watchFiles').value='';if(files.length)importFiles(files);};
  const drop=$('watchDrop');drop.ondragover=e=>{e.preventDefault();drop.classList.add('dragging');};drop.ondragleave=()=>drop.classList.remove('dragging');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('dragging');if(e.dataTransfer.files.length)importFiles(e.dataTransfer.files);};
  $('importClose').onclick=()=>{inspectionSerial++;importDialog.close();};
  let zoom=1,fit=true;
  function fitCanvas(){
    const viewport=$('viewport');if(viewport.clientWidth===0)return;
    const size=fit?Math.max(160,Math.min(680,viewport.clientWidth-64,viewport.clientHeight-76)):454*zoom;
    stage.style.width=size+'px';$('stageWrap').style.width=size+'px';$('zoomLabel').textContent=fit?'Fit':Math.round(zoom*100)+'%';
  }
  $('zoomIn').onclick=()=>{zoom=Math.min(2.5,fit?stage.clientWidth/454+.25:zoom+.25);fit=false;fitCanvas();};
  $('zoomOut').onclick=()=>{zoom=Math.max(.5,fit?stage.clientWidth/454-.25:zoom-.25);fit=false;fitCanvas();};
  $('zoomFit').onclick=()=>{fit=true;fitCanvas();};
  window.addEventListener('resize',fitCanvas);
  $('gridToggle').onclick=()=>{const on=$('viewport').classList.toggle('grid-on');$('gridToggle').setAttribute('aria-pressed',String(on));};
  $('markerToggle').onclick=()=>{showMarker=!showMarker;$('markerToggle').setAttribute('aria-pressed',String(showMarker));render();};
  for(const b of $('inspectorTabs').querySelectorAll('button'))b.onclick=()=>{
    const sim=b.dataset.tab==='simulation';$('propertiesPanel').hidden=sim;$('simulationPanel').hidden=!sim;
    for(const t of $('inspectorTabs').querySelectorAll('button'))t.setAttribute('aria-pressed',String(t===b));
  };
  const dateInput=$('sim-date');dateInput.value=state.date;dateInput.onchange=()=>{if(dateInput.value){state.date=dateInput.value;render();}};
  const live=$('live-clock');let timer=null;
  live.onchange=()=>{
    if(timer!==null){clearInterval(timer);timer=null;}
    if(live.checked){const tick=()=>{const now=new Date();Object.assign(state,{hour:now.getHours(),minute:now.getMinutes(),second:now.getSeconds(),date:[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')});dateInput.value=state.date;for(const [key,field] of simFields){field.input.value=state[key];field.out.textContent=state[key];}render();};tick();timer=setInterval(tick,1000);}
  };
  function move(e){
    const r=stage.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(453,Math.round(v)));
    if(layer())change({type:'geometry',id:selected,center:{x:clamp((e.clientX-r.left)*454/r.width),y:clamp((e.clientY-r.top)*454/r.height)},pivot:layer().pivot},selected,false);
  }
  stage.onpointerdown=e=>{if(e.button!==0||!e.isPrimary||!layer())return;drag={id:e.pointerId,before:project};stage.setPointerCapture(e.pointerId);move(e);};
  stage.onpointermove=e=>{if(drag?.id===e.pointerId)move(e);};
  function finish(e){if(drag?.id!==e.pointerId)return;remember(drag.before);drag=null;render();}
  stage.onpointerup=finish;stage.onpointercancel=finish;stage.onlostpointercapture=finish;
  $('undo').onclick=()=>{if(history.length){project=history.pop();dirty=true;if(!layer())selected=project.layers.at(-1)?.id;$('status').textContent='Change undone';refresh();}};
  $('reset').onclick=()=>{remember(project);project=structuredClone(baseline);dirty=true;selected=project.layers[0]?.id;$('status').textContent='Original project restored';refresh();};
  $('export').onclick=()=>{
    const blob=new Blob([JSON.stringify({...project,layers:project.layers.map(l=>l.digital?{...l,url:digitalAsset(l.digital).url}:l)},null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='chronocraft-project-v2.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('status').textContent='Project export requested';
  };
  $('openButton').onclick=()=>$('openProject').click();
  $('openProject').onchange=async()=>{
    const f=$('openProject').files[0];$('openProject').value='';if(!f)return;
    try{if(f.size>40*1024*1024)throw new Error('Project too large');const next=validateProject(JSON.parse(await f.text()));if(launch(next))$('status').textContent='Project opened';}catch(e){$('status').textContent=e.message;$('homeStatus').textContent=e.message;}
  };
  const simFields=new Map();
  for(const [key,max] of Object.entries({hour:23,minute:59,second:59,battery:100,stepsGoalPercent:100,steps:30000,heartRate:220})){
    const label=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input');
    label.textContent=key+' ';out.textContent=state[key];label.append(out);
    input.type='range';input.min=0;input.max=max;input.value=state[key];input.setAttribute('aria-label',key);
    simFields.set(key,{input,out});input.oninput=()=>{if(['hour','minute','second'].includes(key)&&live.checked){live.checked=false;live.onchange();}state[key]=Number(input.value);out.textContent=input.value;render();};$('simulation').append(label,input);
  }
  // The workspace is initialized only after a library selection or project open.
}

export async function makeStudio(design,root){
  let project;
  if(design.format==='chronocraft-studio-v2')project=validateProject(design);
  else{
    const background=await image(root,design.background);
    const layers=await Promise.all(buildLayers(design).map(async l=>{
      const img=await image(root,l.path);
      if((l.width!==undefined&&l.width!==img.width)||(l.height!==undefined&&l.height!==img.height))throw new Error('Hand dimensions mismatch');
      return {...l,...img,name:l.id,visible:true};
    }));
    project=validateProject({format:'chronocraft-studio-v2',name:design.name??'Untitled',canvas:{width:454,height:454},background,layers});
  }
  const data=JSON.stringify(project).replaceAll('<','\\u003c');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ChronoCraft Studio</title><style>'+CSS+WORKSPACE_CSS+'</style>'+HOME+MARKUP+'<script>const angleFor='+angleFor.toString()+';const crc32='+crc32.toString()+';const readZip='+readZip.toString()+';const decodeUIHH='+decodeUIHH.toString()+';const scanDial='+scanDial.toString()+';const legacyIndex='+legacyIndex.toString()+';const decodeLegacyDial='+decodeLegacyDial.toString()+';const heritageMapping='+heritageMapping.toString()+';const inspectWatchPackage='+inspectWatchPackage.toString()+';const collectWatchFiles='+collectWatchFiles.toString()+';const choosePackagePreview='+choosePackagePreview.toString()+';const assessWatchPackage='+assessWatchPackage.toString()+';const conversion='+createConversionEngine.toString()+';const converter=conversion({scanDial,legacyIndex,decodeLegacyDial,decodeUIHH,heritageMapping,readZip});const digitalThemes='+digitalThemes.toString()+';const normalizeDigital='+normalizeDigital.toString()+';const digitalText='+digitalText.toString()+';const drawSegments='+drawSegments.toString()+';const drawWeekdayStrip='+drawWeekdayStrip.toString()+';const drawGlyph='+drawGlyph.toString()+';const digitalLayout='+digitalLayout.toString()+';const digitalFont='+digitalFont.toString()+';const weekdayLabels='+weekdayLabels.toString()+';const monthLabels='+monthLabels.toString()+';const drawDigital='+drawDigital.toString()+';const digitalDefaults='+digitalDefaults.toString()+';const digitalPreset='+digitalPreset.toString()+';const validateProject='+validateProject.toString()+';const editLayers='+editLayers.toString()+';const normalizeRecipe='+normalizeRecipe.toString()+';const recipeGeometry='+recipeGeometry.toString()+';const materialStops='+materialStops.toString()+';const materialPaint='+materialPaint.toString()+';const paintTexture='+paintTexture.toString()+';const paintBevel='+paintBevel.toString()+';const drawRecipe='+drawRecipe.toString()+';('+studioClient.toString()+')('+data+');</script></html>';
}

const CSS="*{box-sizing:border-box}body{margin:0;background:#111318;color:#e4e8ef;font:14px system-ui,sans-serif}header{padding:15px 24px;border-bottom:1px solid #333842;display:flex;align-items:center;gap:12px;flex-wrap:wrap}header strong{font-size:20px;margin-right:auto}button,input{font:inherit}button{background:#242a33;border:1px solid #424954;color:inherit;border-radius:6px;padding:9px 12px;cursor:pointer}button:disabled{opacity:.4;cursor:default}button[aria-pressed=true]{border-color:#c5aa76;background:#3b3429}main{display:grid;grid-template-columns:200px minmax(0,1fr) 260px;min-height:calc(100vh - 100px)}aside{padding:18px;background:#171a20}aside:first-child{border-right:1px solid #333842}aside:last-child{border-left:1px solid #333842}h2{font-size:12px;text-transform:uppercase;letter-spacing:1.4px;color:#aab1bc;margin:0 0 15px}#layers{display:grid;gap:6px}#layers button{text-align:left}section{display:grid;place-content:center;justify-items:center;min-width:0;padding:20px;background:radial-gradient(#282d35,#12151a)}#stage{width:min(454px,100%);aspect-ratio:1;position:relative;overflow:hidden;border-radius:50%;touch-action:none;cursor:crosshair;box-shadow:0 0 0 1px #69717b,0 20px 60px #0008}#stage img{position:absolute;pointer-events:none;user-select:none}#background{inset:0;width:100%;height:100%}#marker{position:absolute;width:14px;height:14px;transform:translate(-50%,-50%);border:1px solid #ffcf73;border-radius:50%;box-shadow:0 0 0 1px #222;pointer-events:none}label{display:flex;justify-content:space-between;gap:10px;margin:12px 0 4px}input[type=number]{width:78px;background:#111318;color:inherit;border:1px solid #414853;padding:5px;border-radius:4px}input[type=range]{width:100%;accent-color:#c5aa76}small,p{color:#aab1bc}footer{padding:10px 24px;border-top:1px solid #333842;color:#aab1bc}@media(max-width:850px){main{grid-template-columns:1fr}aside:first-child,aside:last-child{border:0}#layers{grid-template-columns:repeat(2,1fr)}section{display:block}#stage{margin:auto}}.tools{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:14px}.tools button{font-size:12px;padding:6px 8px}#layers button{overflow-wrap:anywhere}#name,#binding{width:125px;min-width:0;background:#111318;color:inherit;border:1px solid #414853;padding:5px;border-radius:4px}#count{float:right}section{grid-template-columns:minmax(0,454px)}[hidden]{display:none!important}dialog{background:#1b2028;color:#e4e8ef;border:1px solid #49515d;border-radius:12px;padding:22px;max-width:95vw}dialog::backdrop{background:#0009}.design-grid{display:flex;flex-wrap:wrap;align-items:center;gap:24px}.design-fields{min-width:230px}.design-fields select{background:#111318;color:inherit;border:1px solid #414853;padding:5px;border-radius:4px}.design-art{width:min(300px,75vw);text-align:center;background:#101318;padding:12px;border-radius:8px}.design-art canvas{max-width:100%;max-height:280px;object-fit:contain}.design-fields input[type=color]{width:55px;height:26px}.design-grid+.tools{justify-content:flex-end;margin:18px 0 0}#preset,#sim-date,#digital-text{max-width:135px;min-width:0;background:#111318;color:inherit;border:1px solid #414853;border-radius:4px;padding:5px}#applyPreset{margin-bottom:12px}dialog{max-height:90vh;overflow:auto}";
const MARKUP="<div id=\"workspace\" class=\"workspace\" hidden><header><button id=\"homeButton\">‹ Library</button><strong>ChronoCraft Studio <small>v0.11</small></strong><span id=\"projectTitle\" class=\"project-title\"></span><button id=\"undo\">Undo</button><button id=\"reset\">Reset</button><button id=\"workspaceImport\">Import watch face</button><button id=\"openButton\">Open JSON</button><input id=\"openProject\" type=\"file\" accept=\".json,application/json\" hidden><button id=\"export\" class=\"primary\">Export JSON</button></header><main><aside><div class=\"panel-block\"><h2>Create</h2><div class=\"tool-grid\"><button id=\"designNew\">+ Analog</button><button id=\"digitalNew\">+ Digital</button><button id=\"add\">+ Pointer</button><button id=\"importButton\">Import PNG</button><input id=\"import\" type=\"file\" accept=\"image/png,.png\" hidden></div></div><div class=\"panel-block\"><h2>Layers <span id=\"count\"></span></h2><div class=\"layer-actions\"><button id=\"duplicate\">Duplicate</button><button id=\"delete\">Delete</button><button id=\"visibility\">Hide</button><button id=\"up\">Raise</button><button id=\"down\">Lower</button></div><p id=\"emptyLayers\" class=\"empty-note\">No layers yet. Create an analog or digital component to begin.</p><div id=\"layers\"></div></div><div class=\"panel-block\"><h2>Quick presets</h2><label>Preset<select id=\"preset\"><option value=\"retro\">Retro LCD Classic</option><option value=\"sport\">Sport Digital</option><option value=\"databank\">Data Bank</option><option value=\"hybrid\">Ana-Digi Utility</option><option value=\"led\">Vintage LED</option><option value=\"minimal\">Minimal Digital</option></select></label><button id=\"applyPreset\">Apply preset</button></div></aside><div class=\"workarea\"><div class=\"canvas-toolbar\"><span class=\"canvas-label\">GTR 2 · 454 × 454</span><button id=\"zoomOut\" aria-label=\"Zoom out\">−</button><span id=\"zoomLabel\">Fit</span><button id=\"zoomIn\" aria-label=\"Zoom in\">+</button><button id=\"zoomFit\">Fit</button><button id=\"gridToggle\" aria-pressed=\"false\">Grid</button><button id=\"markerToggle\" aria-pressed=\"true\">Pivot</button></div><div class=\"viewport\" id=\"viewport\"><div class=\"stage-wrap\" id=\"stageWrap\"><div id=\"stage\" aria-label=\"Watch canvas; drag to move selected layer\"><img id=\"background\" alt=\"Dial\"><span id=\"marker\"></span></div><p class=\"canvas-caption\">Select a layer · drag to position</p></div></div></div><aside><div id=\"inspectorTabs\" class=\"inspector-tabs\"><button data-tab=\"properties\" aria-pressed=\"true\">Properties</button><button data-tab=\"simulation\" aria-pressed=\"false\">Simulation</button></div><div id=\"propertiesPanel\" class=\"panel-block\"><strong id=\"layerTitle\"></strong><p id=\"source\"></p><label>Name<input id=\"name\" maxlength=\"100\"></label><label>Data source<select id=\"binding\"></select></label><label>Center X<input id=\"cx\" type=\"number\" min=\"0\" step=\"1\"></label><label>Center Y<input id=\"cy\" type=\"number\" min=\"0\" step=\"1\"></label><label>Pivot X<input id=\"px\" type=\"number\" min=\"0\" step=\"1\"></label><label>Pivot Y<input id=\"py\" type=\"number\" min=\"0\" step=\"1\"></label><div class=\"layer-actions\"><button id=\"designEdit\">Edit design</button><button id=\"digitalEdit\">Edit digital</button></div></div><div id=\"simulationPanel\" class=\"panel-block\" hidden><label>Live clock<input id=\"live-clock\" type=\"checkbox\"></label><label>Date<input id=\"sim-date\" type=\"date\"></label><div id=\"simulation\"></div></div></aside></main><footer><span id=\"status\" role=\"status\">Ready</span> · Local preview · Not a firmware manifest</footer></div><dialog id=\"designer\"><h2>Design Engine</h2><div class=\"design-grid\"><div class=\"design-fields\"><label>Component<select id=\"design-kind\"><option value=\"dial\">Dial</option><option value=\"hand\">Hand</option><option value=\"scale\">Scale</option><option value=\"subdial\">Subdial</option></select></label><label>Finish<select id=\"design-finish\"><option value=\"solid\">Solid</option><option value=\"brushed\">Brushed</option><option value=\"sunburst\">Sunburst</option><option value=\"polished\">Polished</option><option value=\"steel\">Steel</option><option value=\"gold\">Gold</option><option value=\"titanium\">Titanium</option><option value=\"carbon\">Carbon fiber</option><option value=\"enamel\">Enamel</option><option value=\"guilloche\">Guilloché</option></select></label><label>Base<input type=\"color\" id=\"design-base\"></label><label>Accent<input type=\"color\" id=\"design-accent\"></label><label>Scale diameter<input type=\"number\" id=\"design-size\" min=\"60\" max=\"454\"></label><label>Hand length<input type=\"number\" id=\"design-length\" min=\"20\" max=\"205\"></label><label>Hand width<input type=\"number\" id=\"design-width\" min=\"4\" max=\"36\"></label><label>Ticks<select id=\"design-ticks\"><option>12</option><option>24</option><option>36</option><option>48</option><option>60</option></select></label><label>Hand shape<select id=\"design-shape\"><option value=\"baton\">Baton</option><option value=\"dauphine\">Dauphine</option><option value=\"needle\">Needle</option></select></label><label>Light angle °<input type=\"number\" id=\"design-lightAngle\" min=\"0\" max=\"359\" step=\"1\"></label><label>Light intensity<input type=\"range\" id=\"design-lightIntensity\" min=\"0\" max=\"100\"></label><label>Texture strength<input type=\"range\" id=\"design-textureStrength\" min=\"0\" max=\"100\"></label><label>Bevel<input type=\"range\" id=\"design-bevel\" min=\"0\" max=\"100\"></label><label>Hour numbers<input type=\"checkbox\" id=\"design-numbers\"></label></div><div class=\"design-art\"><canvas id=\"design-preview\"></canvas><p id=\"design-status\" role=\"status\"></p></div></div><div class=\"tools\"><button id=\"design-close\">Cancel</button><button id=\"design-apply\">Add layer</button></div></dialog><dialog id=\"digitalDesigner\"><h2>Digital Design Engine</h2><div class=\"design-grid\"><div class=\"design-fields\"><label>Component<select id=\"digital-kind\"><option value=\"digital-time\">Digital time</option><option value=\"digital-date\">Date</option><option value=\"digital-label\">Text label</option><option value=\"segment-display\">Segment display</option><option value=\"lcd-panel\">LCD panel</option><option value=\"status-icon\">Status label</option><option value=\"digital-box\">Digital box</option><option value=\"battery\">Battery %</option><option value=\"steps\">Steps</option><option value=\"heart-rate\">Heart rate</option></select></label><label>Theme<select id=\"digital-theme\"></select></label><label>Typography<select id=\"digital-style\"><option value=\"segments\">7 segments</option><option value=\"mono\">Monospace</option><option value=\"sans\">Sans serif</option></select></label><label>Clock format<select id=\"digital-clockFormat\"><option value=\"24h\">24h</option><option value=\"12h\">12h</option></select></label><label>Segment source<select id=\"digital-binding\"><option value=\"seconds\">Seconds</option><option value=\"battery\">Battery</option><option value=\"steps\">Steps</option><option value=\"heart-rate\">Heart rate</option></select></label><label>Date format<select id=\"digital-dateFormat\"><option value=\"date\">DD-MM</option><option value=\"month-day\">MM-DD</option><option value=\"weekday\">Weekday</option></select></label><label>Text / status<input id=\"digital-text\" maxlength=\"32\"></label><label>foreground<input type=\"color\" id=\"digital-foreground\"></label><label>background<input type=\"color\" id=\"digital-background\"></label><label>inactive<input type=\"color\" id=\"digital-inactive\"></label><label>border<input type=\"color\" id=\"digital-border\"></label><label>width<input type=\"number\" id=\"digital-width\" min=\"24\" max=\"454\" step=\"1\"></label><label>height<input type=\"number\" id=\"digital-height\" min=\"16\" max=\"454\" step=\"1\"></label><label>padding<input type=\"number\" id=\"digital-padding\" min=\"0\" max=\"16\" step=\"1\"></label><label>fontSize<input type=\"number\" id=\"digital-fontSize\" min=\"8\" max=\"150\" step=\"1\"></label><label>rounded<input type=\"number\" id=\"digital-rounded\" min=\"0\" max=\"32\" step=\"1\"></label><label>Show seconds<input type=\"checkbox\" id=\"digital-seconds\"></label><label>Panel background<input type=\"checkbox\" id=\"digital-panel\"></label><label>Inactive segments<input type=\"checkbox\" id=\"digital-ghost\"></label></div><div class=\"design-art\"><canvas id=\"digital-preview\"></canvas><p id=\"digital-status\" role=\"status\"></p></div></div><div class=\"tools\"><button id=\"digital-close\">Cancel</button><button id=\"digital-apply\">Add layer</button></div></dialog><dialog id=\"watchImportDialog\"><h2>Package inspector</h2><h3 id=\"importPackageName\"></h3><p id=\"importDetails\"></p><div class=\"package-preview\"><img id=\"importFullPreview\" hidden alt=\"Original watch face preview\"><div><button id=\"downloadOriginal\" class=\"primary\" hidden>Download original BIN</button><p>Original file remains unchanged. This advanced panel is for optional editing only; installation does not require selecting assets.</p></div></div><label>Background<select id=\"importBackground\"></select></label><div id=\"importAssets\"></div><p id=\"importFeedback\" role=\"status\"></p><div class=\"tools\"><button id=\"importClose\">Close</button><button id=\"importSelected\">Create from selected assets</button><button id=\"importKnown\" class=\"primary\" hidden>Open known layout</button></div></dialog><input id=\"watchFiles\" type=\"file\" accept=\".zip,.zab,.bin\" multiple hidden><dialog id=\"conversionDialog\"><h2>Convert to GTR 2 — experimental</h2><h3 id=\"conversionName\"></h3><img id=\"conversionPreview\" alt=\"Converted clock preview\" hidden><p id=\"conversionReport\" role=\"status\"></p><label id=\"partialRow\" hidden><input type=\"checkbox\" id=\"allowPartial\">I accept missing components in this experimental conversion</label><div class=\"tools\"><button id=\"conversionClose\">Close</button><button id=\"conversionRun\" class=\"primary\" disabled>Generate experimental BIN</button><button id=\"convertedDownload\" hidden>Download converted BIN</button></div></dialog>";

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [manifest,output]=process.argv.slice(2);
  if(!manifest||!output){console.error('Usage: node tools/studio.mjs <project.json> <output.html>');process.exitCode=1;}
  else{await writeFile(output,await makeStudio(JSON.parse(await readFile(manifest,'utf8')),process.cwd()),{flag:'wx'});console.log('Studio created: '+output);}
}

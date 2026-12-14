// Studio-only digital components; no device sensor or firmware integration.
export function digitalThemes(){
  return {
    retro:{name:'Retro LCD',foreground:'#26352b',background:'#b9c5a3',inactive:'#a2af91',border:'#34423a',style:'segments'},
    amber:{name:'Amber LCD',foreground:'#382508',background:'#e2ad56',inactive:'#c89b52',border:'#584122',style:'segments'},
    negative:{name:'Negative LCD',foreground:'#b4d4bd',background:'#172922',inactive:'#293f34',border:'#648471',style:'segments'},
    red:{name:'Red LED',foreground:'#ff5445',background:'#200807',inactive:'#401510',border:'#772b26',style:'segments'},
    tactical:{name:'Tactical Digital',foreground:'#d6e3a9',background:'#1d251c',inactive:'#35412e',border:'#6e795a',style:'segments'},
    modern:{name:'Modern Minimal',foreground:'#f1f3f5',background:'#11151c',inactive:'#353a44',border:'#626e7d',style:'mono'},
    neon:{name:'Cyberpunk',foreground:'#57f7e6',background:'#111027',inactive:'#25344d',border:'#8d60da',style:'segments'}
  };
}
export function normalizeDigital(input){
  const kinds=['digital-time','digital-date','digital-label','segment-display','lcd-panel','status-icon','digital-box','battery','steps','heart-rate'];
  const int=(v,min,max)=>{if(!Number.isInteger(v)||v<min||v>max)throw new Error('Digital value out of range');return v;};
  const color=v=>{if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw new Error('Invalid digital color');return v.toLowerCase();};
  if(!kinds.includes(input?.kind)||!Object.hasOwn(digitalThemes(),input.theme)||!['segments','mono','sans'].includes(input.style)||!['12h','24h'].includes(input.clockFormat)||!['seconds','battery','steps','heart-rate'].includes(input.binding)||!['date','weekday','month-day'].includes(input.dateFormat))throw new Error('Invalid digital recipe');
  if(typeof input.text!=='string'||input.text.length>32)throw new Error('Label limited to 32 characters');
  return {kind:input.kind,theme:input.theme,style:input.style,clockFormat:input.clockFormat,binding:input.binding,dateFormat:input.dateFormat,text:input.text,foreground:color(input.foreground),background:color(input.background),inactive:color(input.inactive),border:color(input.border),width:int(input.width,24,454),height:int(input.height,16,454),padding:int(input.padding,0,16),fontSize:int(input.fontSize,8,150),rounded:int(input.rounded,0,32),seconds:input.seconds===true,panel:input.panel===true,ghost:input.ghost===true};
}
export function digitalText(input,state){
  const r=normalizeDigital(input),pad=n=>String(n).padStart(2,'0');
  const date=new Date(String(state.date??'2026-01-01')+'T12:00:00Z');
  const valid=!Number.isNaN(date.getTime());
  switch(r.kind){
    case 'digital-time': return pad(r.clockFormat==='12h'?(state.hour%12||12):state.hour)+':'+pad(state.minute)+(r.seconds?':'+pad(state.second):'');
    case 'digital-date': return !valid?'--':r.dateFormat==='weekday'?['SUN','MON','TUE','WED','THU','FRI','SAT'][date.getUTCDay()]:r.dateFormat==='month-day'?pad(date.getUTCMonth()+1)+'-'+pad(date.getUTCDate()):pad(date.getUTCDate())+'-'+pad(date.getUTCMonth()+1);
    case 'status-icon': return r.text==='AM/PM'?(state.hour<12?'AM':'PM'):r.text;
    case 'battery':return pad(state.battery)+'%';
    case 'steps':return String(state.steps??0);
    case 'heart-rate':return String(state.heartRate??0);
    case 'segment-display':return r.binding==='seconds'?pad(state.second):r.binding==='battery'?String(state.battery):r.binding==='steps'?String(state.steps??0):String(state.heartRate??0);
    case 'digital-label':return r.text;
    default:return '';
  }
}
export function drawSegments(ctx,text,x,y,w,h,fg,off,ghost){
  const map={'0':'abcdef','1':'bc','2':'abged','3':'abgcd','4':'fgbc','5':'afgcd','6':'afgecd','7':'abc','8':'abcdefg','9':'abfgcd','-':'g',' ':'','%':''};
  const weights=[...text].map(c=>c===':'?.38:c==='%'?.65:1),unit=w/(weights.reduce((a,b)=>a+b,0)+Math.max(0,text.length-1)*.13);
  let at=x;
  for(const [i,c] of [...text].entries()){
    const dw=unit*weights[i],t=Math.min(dw*.19,h*.11),mid=h/2;
    if(c===':'){ctx.fillStyle=fg;for(const yy of [.34,.66])ctx.fillRect(at+dw*.3,y+h*yy-t/2,dw*.4,t);}
    else if(c==='%'){ctx.fillStyle=fg;ctx.font=Math.min(h*.46,dw*1.1)+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('%',at+dw/2,y+h/2);}
    else{
      const segments={a:[t,0,dw-2*t,t],g:[t,mid-t/2,dw-2*t,t],d:[t,h-t,dw-2*t,t],f:[0,t,t,mid-1.5*t],b:[dw-t,t,t,mid-1.5*t],e:[0,mid+t/2,t,mid-1.5*t],c:[dw-t,mid+t/2,t,mid-1.5*t]};
      for(const [key,[sx,sy,sw,sh]] of Object.entries(segments)){
        const on=(map[c]??'').includes(key);
        if(on||ghost){ctx.fillStyle=on?fg:off;ctx.fillRect(at+sx,y+sy,Math.max(0,sw),Math.max(0,sh));}
      }
    }
    at+=dw+unit*.13;
  }
}
export function drawDigital(canvas,input,state){
  const r=normalizeDigital(input),{width:w,height:h}=r;canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');
  if(r.panel||r.kind==='lcd-panel'||r.kind==='digital-box'){
    const rad=Math.min(r.rounded,w/2-1,h/2-1);
    ctx.beginPath();ctx.roundRect(1,1,w-2,h-2,rad);ctx.fillStyle=r.background;ctx.fill();ctx.strokeStyle=r.border;ctx.lineWidth=2;ctx.stroke();
    if(r.kind==='lcd-panel'){ctx.strokeStyle=r.inactive;ctx.lineWidth=1;ctx.strokeRect(4,4,w-8,h-8);}
  }
  const text=digitalText(r,state),p=Math.min(r.padding,Math.floor((Math.min(w,h)-2)/2)),iw=w-2*p,ih=h-2*p;
  if(text&&r.style==='segments'&&/^[0-9: %\-]+$/.test(text)){
    const dh=Math.min(ih,r.fontSize),dw=Math.min(iw,dh*.62*[...text].reduce((n,c)=>n+(c===':'?.5:1.13),0));
    drawSegments(ctx,text,(w-dw)/2,(h-dh)/2,dw,dh,r.foreground,r.inactive,r.ghost);
  }else if(text){
    const family=r.style==='sans'?'system-ui, sans-serif':'monospace';
    let size=Math.min(r.fontSize,ih);
    ctx.font='bold '+size+'px '+family;
    const measured=ctx.measureText(text).width;
    if(measured>iw)size*=iw/measured;
    ctx.font='bold '+size+'px '+family;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=r.foreground;ctx.fillText(text,w/2,h/2);
  }
  return {width:w,height:h,pivot:{x:Math.floor(w/2),y:Math.floor(h/2)}};
}
export function digitalDefaults(theme='retro'){
  const t=digitalThemes()[theme];if(!t)throw new Error('Unknown theme');
  return {kind:'digital-time',theme,style:t.style,clockFormat:'24h',binding:'seconds',dateFormat:'date',text:'ALM',foreground:t.foreground,background:t.background,inactive:t.inactive,border:t.border,width:270,height:82,padding:8,fontSize:62,rounded:6,seconds:false,panel:true,ghost:true};
}
export function digitalPreset(name){
  const variants={retro:{theme:'retro',title:'RETRO LCD CLASSIC',hybrid:false},sport:{theme:'tactical',title:'SPORT DIGITAL',hybrid:false},databank:{theme:'amber',title:'DATA BANK',hybrid:false},hybrid:{theme:'negative',title:'ANA-DIGI UTILITY',hybrid:true},led:{theme:'red',title:'VINTAGE LED',hybrid:false},minimal:{theme:'modern',title:'MINIMAL DIGITAL',hybrid:false}};
  const v=variants[name];if(!v)throw new Error('Unknown preset');
  const d=digitalDefaults(v.theme),components=[];
  const add=(kind,text,x,y,width,height,fontSize,extra={})=>components.push({name:text||kind,center:{x,y},recipe:normalizeDigital({...d,kind,text,width,height,fontSize,...extra})});
  const top=v.hybrid?285:188;
  add('lcd-panel','LCD panel',227,top+15,330, v.hybrid?112:204,12);
  add('digital-label',v.title,227,v.hybrid?235:104,278,24,16,{panel:false,style:'sans'});
  add('digital-time','Clock',215,top,248,70,58,{panel:false});
  add('segment-display','Seconds',351,top+24,49,35,30,{panel:false});
  if(v.hybrid){
    add('digital-date','Date',147,top+47,118,25,21,{panel:false});
    add('battery','Battery',290,top+47,106,25,21,{panel:false});
  }else{
    add('digital-date','Date',155,top-62,110,30,22,{panel:false});
    add('digital-date','Weekday',303,top-62,118,30,20,{panel:false,dateFormat:'weekday',style:'mono'});
    add('status-icon','AM/PM',118,top+51,54,23,14,{panel:false});
    add('status-icon','ALM',186,top+51,55,23,14,{panel:false});
    add('status-icon','SIG',252,top+51,55,23,14,{panel:false});
    add('battery','Battery',326,top+51,72,23,19,{panel:false});
    add('steps','Steps',145,top+119,136,45,30,{panel:true});
    add('heart-rate','Heart rate',306,top+119,115,45,30,{panel:true});
    add('digital-label','STEPS',145,top+156,100,20,12,{panel:false});
    add('digital-label','BPM',306,top+156,80,20,12,{panel:false});
  }
  return {title:v.title,hybrid:v.hybrid,components};
}

// Studio-only digital components; no device sensor or firmware integration.
export function digitalThemes(){
  return {
    retro:{name:'Retro LCD',foreground:'#26352b',background:'#b9c5a3',inactive:'#a2af91',border:'#34423a',style:'segments'},
    amber:{name:'Amber LCD',foreground:'#382508',background:'#e2ad56',inactive:'#c89b52',border:'#584122',style:'segments'},
    negative:{name:'Negative LCD',foreground:'#b4d4bd',background:'#172922',inactive:'#293f34',border:'#648471',style:'segments'},
    red:{name:'Red LED',foreground:'#ff5445',background:'#200807',inactive:'#401510',border:'#772b26',style:'segments'},
    tactical:{name:'Tactical Digital',foreground:'#d6e3a9',background:'#1d251c',inactive:'#35412e',border:'#6e795a',style:'segments'},
    modern:{name:'Modern Minimal',foreground:'#f1f3f5',background:'#11151c',inactive:'#353a44',border:'#626e7d',style:'mono'},
    neon:{name:'Cyberpunk',foreground:'#57f7e6',background:'#111027',inactive:'#25344d',border:'#8d60da',style:'segments'},
    gold:{name:'Gold Metal',foreground:'#f0c35a',background:'#0b0a08',inactive:'#241c0f',border:'#8a6a2a',style:'segments'}
  };
}
export function normalizeDigital(input){
  const kinds=['digital-time','digital-date','digital-label','segment-display','lcd-panel','status-icon','digital-box','battery','steps','heart-rate'];
  const int=(v,min,max)=>{if(!Number.isInteger(v)||v<min||v>max)throw new Error('Digital value out of range');return v;};
  const color=v=>{if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw new Error('Invalid digital color');return v.toLowerCase();};
  if(!kinds.includes(input?.kind)||!Object.hasOwn(digitalThemes(),input.theme)||!['segments','mono','sans'].includes(input.style)||!['12h','24h'].includes(input.clockFormat)||!['seconds','battery','steps','heart-rate'].includes(input.binding)||!['date','weekday','month-day','weekday-row','day-month-name'].includes(input.dateFormat))throw new Error('Invalid digital recipe');
  if(typeof input.text!=='string'||input.text.length>32)throw new Error('Label limited to 32 characters');
  return {kind:input.kind,theme:input.theme,style:input.style,clockFormat:input.clockFormat,binding:input.binding,dateFormat:input.dateFormat,text:input.text,foreground:color(input.foreground),background:color(input.background),inactive:color(input.inactive),border:color(input.border),width:int(input.width,24,454),height:int(input.height,16,454),padding:int(input.padding,0,16),fontSize:int(input.fontSize,8,150),rounded:int(input.rounded,0,32),seconds:input.seconds===true,panel:input.panel===true,ghost:input.ghost===true};
}
export function digitalText(input,state){
  const r=normalizeDigital(input),pad=n=>String(n).padStart(2,'0');
  const date=new Date(String(state.date??'2026-01-01')+'T12:00:00Z');
  const valid=!Number.isNaN(date.getTime());
  switch(r.kind){
    case 'digital-time': return pad(r.clockFormat==='12h'?(state.hour%12||12):state.hour)+':'+pad(state.minute)+(r.seconds?':'+pad(state.second):'');
    case 'digital-date': return !valid?'--':r.dateFormat==='weekday'||r.dateFormat==='weekday-row'?['SUN','MON','TUE','WED','THU','FRI','SAT'][date.getUTCDay()]:r.dateFormat==='month-day'?pad(date.getUTCMonth()+1)+'-'+pad(date.getUTCDate()):r.dateFormat==='day-month-name'?pad(date.getUTCDate())+' '+monthLabels(r)[date.getUTCMonth()]:pad(date.getUTCDate())+'-'+pad(date.getUTCMonth()+1);
    case 'status-icon': return r.text==='AM/PM'?(state.hour<12?'AM':'PM'):r.text;
    case 'battery':return pad(state.battery)+'%';
    case 'steps':return String(state.steps??0);
    case 'heart-rate':return String(state.heartRate??0);
    case 'segment-display':return r.binding==='seconds'?pad(state.second):r.binding==='battery'?String(state.battery):r.binding==='steps'?String(state.steps??0):String(state.heartRate??0);
    case 'digital-label':return r.text;
    default:return '';
  }
}
// Seven-segment glyphs: hexagonal LCD segments with junction gaps, an italic
// slant kept inside the cell, and a faint cast shadow on light (reflective) LCDs.
// Self-contained: the legacy HTML Studio serializes this function.
export function drawSegments(ctx,text,x,y,w,h,fg,off,ghost,bg,metal){
  const map={'0':'abcdef','1':'bc','2':'abged','3':'abgcd','4':'fgbc','5':'afgcd','6':'afgecd','7':'abc','8':'abcdefg','9':'abfgcd','-':'g',' ':'','%':''};
  const chars=[...text],weights=chars.map(c=>c===':'||(c==='-'&&chars.length>1)?.38:c==='%'?.65:1),unit=w/(weights.reduce((a,b)=>a+b,0)+Math.max(0,chars.length-1)*.13);
  let lcd=false;
  if(typeof bg==='string'&&/^#[0-9a-f]{6}$/i.test(bg)){const n=parseInt(bg.slice(1),16);lcd=(.299*(n>>16)+.587*((n>>8)&255)+.114*(n&255))/255>.45;}
  const shade=lcd?'rgba(40,22,4,0.2)':null,drop=Math.max(1,Math.round(h/40));
  const shape=(pts,color,dx=0,dy=0)=>{ctx.fillStyle=color;ctx.beginPath();pts.forEach(([px,py],i)=>{if(i)ctx.lineTo(px+dx,py+dy);else ctx.moveTo(px+dx,py+dy);});ctx.closePath();ctx.fill();};
  let at=x;
  for(const [i,c] of chars.entries()){
    const dw=unit*weights[i],sl=Math.min(dw*(metal?.15:.11),h*(metal?.1:.075)),cw=Math.max(1,dw-sl);
    const t=Math.max(1,Math.min(cw*(metal?.24:.21),h*(metal?.118:.105))),g=Math.max(.45,t*.13),k=t/2;
    const X=(px,py)=>at+sl*(1-py/h)+px;
    const skew=pts=>pts.map(([px,py])=>[X(px,py),y+py]);
    if(c===':'){
      const s=Math.min(dw*.72,h*(metal?.11:.12));
      for(const yy of [.33,.69]){const cx=dw/2-sl/2,cy=h*yy,q=s/2;const pts=skew(metal?[[cx-q,cy-q],[cx+q,cy-q],[cx+q,cy+q],[cx-q,cy+q]]:[[cx,cy-q],[cx+q,cy],[cx,cy+q],[cx-q,cy]]);if(shade)shape(pts,shade,drop,drop);if(metal){ctx.save();ctx.shadowColor='rgba(255,170,40,0.6)';ctx.shadowBlur=Math.max(1,s*.6);shape(pts,'#f6c75c');ctx.restore();}else shape(pts,fg);}
    }else if(c==='%'){
      const r=Math.min(cw*.2,h*.13),lw=Math.max(1,t*.55);
      const ring=(cx,cy)=>[[cx-r,cy-r],[cx+r,cy-r],[cx+r,cy+r],[cx-r,cy+r]];
      const parts=[skew(ring(cw*.27,h*.24)),skew(ring(cw*.73,h*.76)),skew([[cw*.8,h*.06],[cw*.8+lw,h*.06],[cw*.2+lw,h*.94],[cw*.2,h*.94]])];
      for(const pts of parts){
        if(shade){ctx.strokeStyle=shade;ctx.lineWidth=lw;ctx.beginPath();pts.forEach(([px,py],j)=>j?ctx.lineTo(px+drop,py+drop):ctx.moveTo(px+drop,py+drop));ctx.closePath();ctx.stroke();}
        ctx.strokeStyle=fg;ctx.lineWidth=lw;ctx.beginPath();pts.forEach(([px,py],j)=>j?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.stroke();
      }
    }else{
      const H=yc=>[[k+g,yc],[t+g,yc-k],[cw-t-g,yc-k],[cw-k-g,yc],[cw-t-g,yc+k],[t+g,yc+k]];
      const V=(xc,y0,y1)=>[[xc,y0+g],[xc+k,y0+k+g],[xc+k,y1-k-g],[xc,y1-g],[xc-k,y1-k-g],[xc-k,y0+k+g]];
      const mid=h/2,segments={a:H(k),g:H(mid),d:H(h-k),f:V(k,k,mid),b:V(cw-k,k,mid),e:V(k,mid,h-k),c:V(cw-k,mid,h-k)};
      const lit=map[c]??'';
      if(ghost&&c!=='-')for(const [key,pts] of Object.entries(segments))if(!lit.includes(key))shape(skew(pts),off);
      if(shade)for(const key of lit)shape(skew(segments[key]),shade,drop,drop);
      if(metal&&lit){
        // Polished gold: soft halo, banded vertical gradient, bright upper lip.
        const g=ctx.createLinearGradient(0,y,0,y+h);
        for(const [o,c] of [[0,'#fff7d6'],[.18,'#ffd97a'],[.48,'#f1b944'],[.5,'#ffd56f'],[.54,'#f3c055'],[.86,'#dc9f37'],[1,'#a9711f']])g.addColorStop(o,c);
        ctx.save();ctx.shadowColor='rgba(255,170,40,0.6)';ctx.shadowBlur=Math.max(1,t*.85);
        for(const key of lit)shape(skew(segments[key]),fg);
        ctx.restore();
        for(const key of lit)shape(skew(segments[key]),g);
        ctx.strokeStyle='rgba(255,246,214,0.45)';ctx.lineWidth=Math.max(.5,t*.08);
        for(const key of lit){const pts=skew(segments[key]);ctx.beginPath();pts.forEach(([px,py],j)=>j?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.stroke();}
      }else for(const key of lit)shape(skew(segments[key]),fg);
    }
    at+=dw+unit*.13;
  }
}
// Weekday strip: all seven day legends printed, the active one lit with a
// marker (pill=0) or a filled rounded pill (pill>0). Each index becomes one
// native weekday image (uniform size). Labels are editable (recipe text).
export function drawWeekdayStrip(ctx,index,x,y,w,h,fg,off,labels,pill,pillText,family,metal){
  const days=Array.isArray(labels)&&labels.length===7?labels:['SU','MO','TU','WE','TH','FR','SA'],cell=w/7,font=family||'system-ui, sans-serif';
  const size=Math.max(6,Math.round(h*(pill>0?.62:.6)));
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const [i,day] of days.entries()){
    const cx=x+cell*(i+.5),active=i===index;
    if(pill>0){
      if(active){
        const bw=Math.min(cell*.9,Math.max(cell*.72,size*2.6)),bx=cx-bw/2,by=y+1,bh=h-2;
        let paint=fg;
        if(metal){paint=ctx.createLinearGradient(0,by,0,by+bh);for(const [o,c] of [[0,'#ffe9a8'],[.45,'#e8b54c'],[1,'#a8741f']])paint.addColorStop(o,c);}
        ctx.fillStyle=paint;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(bx,by,bw,bh,Math.min(pill,bh/2));else ctx.rect(bx,by,bw,bh);ctx.fill();
      }
      ctx.font='600 '+size+'px '+font;ctx.fillStyle=active?(pillText||'#000000'):off;if('letterSpacing' in ctx)ctx.letterSpacing='1px';ctx.fillText(day,cx+.5,y+h/2+.5);if('letterSpacing' in ctx)ctx.letterSpacing='0px';
      continue;
    }
    ctx.font=(active?'800 ':'700 ')+size+'px '+font;
    ctx.fillStyle=active?fg:off;ctx.fillText(day,cx,y+h*.4);
    ctx.fillStyle=active?fg:off;
    if(active){ctx.beginPath();ctx.moveTo(cx-cell*.3,y+h-1);ctx.lineTo(cx+cell*.3,y+h-1);ctx.lineTo(cx+cell*.3-2,y+h*.82);ctx.lineTo(cx-cell*.3+2,y+h*.82);ctx.closePath();ctx.fill();}
    else ctx.fillRect(cx-cell*.18,y+h*.86,cell*.36,Math.max(1,h*.08));
  }
}
export function weekdayLabels(r){
  const t=r.text.trim().split(/\s+/);
  return t.length===7&&t.every(d=>d.length>=1&&d.length<=4)?t:['SU','MO','TU','WE','TH','FR','SA'];
}
export function monthLabels(r){
  return r.text.trim().toUpperCase()==='PT'?['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ']:['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
}
export function digitalFont(r){
  if(r.style==='mono')return 'monospace';
  return r.theme==='gold'?"'DIN Alternate','Avenir Next Condensed','Avenir Next',system-ui,sans-serif":'system-ui, sans-serif';
}
// One glyph cell, shared by the Studio preview and the native compiler so
// both draw identical pixels. Tokens: one character, wd0–wd6 or mo0–mo11.
export function drawGlyph(ctx,r,token,x,y,w,h){
  const metal=r.theme==='gold';
  if(/^wd[0-6]$/.test(token)){
    const i=Number(token.slice(2));
    if(r.dateFormat==='weekday-row'){drawWeekdayStrip(ctx,i,x,y,w,h,r.foreground,r.inactive,weekdayLabels(r),r.rounded,r.background,digitalFont(r),metal);return;}
    token=['SUN','MON','TUE','WED','THU','FRI','SAT'][i];
  }
  if(/^mo([0-9]|1[01])$/.test(token))token=monthLabels(r)[Number(token.slice(2))];
  if(r.style==='segments'&&/^[0-9:%-]$/.test(token)){drawSegments(ctx,token,x,y,w,h,r.foreground,r.inactive,r.ghost,r.background,metal);return;}
  const family=digitalFont(r);let size=Math.min(r.fontSize,h);
  ctx.font='bold '+size+'px '+family;
  const measured=ctx.measureText(token).width;
  if(measured>w)size*=w/measured;
  ctx.font='bold '+size+'px '+family;ctx.fillStyle=r.foreground;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(token,x+w/2,y+h/2);
}
// Native field geometry (cell width, gaps, separators, units, month names).
// The compiler encodes exactly these cells; the preview draws into them.
export function digitalLayout(r){
  const p=Math.min(r.padding,Math.floor((Math.min(r.width,r.height)-2)/2)),iw=r.width-2*p,ih=r.height-2*p;
  const h=Math.max(1,Math.min(ih,r.fontSize)),y=Math.floor((r.height-h)/2);
  if(r.kind==='digital-date'&&(r.dateFormat==='weekday'||r.dateFormat==='weekday-row'))return {p,h,y,weekday:{x:p,w:iw},groups:[],w:0,gap:0,sepW:0,unitW:0,monthW:0,monthGap:0,percent:false,total:iw,x:p,fits:true};
  const binding=r.binding==='heart-rate'?'pulse':r.binding==='seconds'?'second':r.binding;
  const monthName=r.kind==='digital-date'&&r.dateFormat==='day-month-name';
  const groups=r.kind==='digital-time'
  ?[{kind:'hour',digits:2,after:':'},{kind:'minute',digits:2,...(r.seconds?{after:':'}:{})},...(r.seconds?[{kind:'second',digits:2}]:[])]
  :r.kind==='digital-date'
  ?(monthName?[{kind:'day',digits:2}]:r.dateFormat==='month-day'?[{kind:'month',digits:2,after:'-'},{kind:'day',digits:2}]:[{kind:'day',digits:2,after:'-'},{kind:'month',digits:2}])
  :[{kind:r.kind==='segment-display'?binding:r.kind==='heart-rate'?'pulse':r.kind==='battery'?'battery':'steps',digits:r.kind==='steps'||(r.kind==='segment-display'&&binding==='steps')?5:r.kind==='segment-display'&&binding==='second'?2:3}];
  const percent=r.kind==='battery',wideUnit=percent&&r.style==='sans',uw=wideUnit?1.15:.7;
  const cells=groups.reduce((n,g)=>n+g.digits,0),seps=groups.filter(g=>g.after).length;
  const monthW=monthName?Math.floor(h*1.9):0,monthGap=monthName?Math.max(2,Math.floor(h*.3)):0;
  const w=Math.max(1,Math.floor(Math.min(h*.62,(iw-monthW-monthGap)/(cells+seps*.5+(percent?uw:0)+.13*(cells+seps+(percent?1:0)-1)))));
  const gap=Math.floor(w*.13),sepW=Math.max(1,Math.floor(w*.38)),unitW=Math.max(1,Math.floor(w*(wideUnit?1.1:.65)));
  const total=cells*w+seps*sepW+(percent?unitW:0)+gap*(cells+seps+(percent?1:0)-1)+monthGap+monthW;
  return {p,h,y,w,gap,sepW,unitW,monthW,monthGap,groups,percent,total,x:Math.floor((r.width-total)/2),fits:total<=iw};
}
export function drawDigital(canvas,input,state){
  const r=normalizeDigital(input),{width:w,height:h}=r;canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');
  if(r.panel||r.kind==='lcd-panel'||r.kind==='digital-box'){
    const rad=Math.min(r.rounded,w/2-1,h/2-1);
    ctx.beginPath();ctx.roundRect(1,1,w-2,h-2,rad);ctx.fillStyle=r.background;ctx.fill();ctx.strokeStyle=r.border;ctx.lineWidth=2;ctx.stroke();
    if(r.kind==='lcd-panel'){ctx.strokeStyle=r.inactive;ctx.lineWidth=1;ctx.strokeRect(4,4,w-8,h-8);}
  }
  const fields=['digital-time','digital-date','segment-display','battery','steps','heart-rate'];
  if(fields.includes(r.kind)&&(r.style==='segments'||r.kind==='digital-date'||/^[0-9%]+$/.test(digitalText(r,state)))){
    // Same cells as the native encoder: left-aligned metrics, fixed separators.
    const L=digitalLayout(r),date=new Date(String(state.date??'2026-01-01')+'T12:00:00Z'),valid=!Number.isNaN(date.getTime());
    const cellAt=(token,x,cw)=>{ctx.save();ctx.beginPath();ctx.rect(x,L.y,cw,L.h);ctx.clip();drawGlyph(ctx,r,token,x,L.y,cw,L.h);ctx.restore();};
    if(L.weekday){if(valid)cellAt('wd'+date.getUTCDay(),L.weekday.x,L.weekday.w);}
    else{
      const pad=n=>String(n).padStart(2,'0');
      const value={hour:pad(r.clockFormat==='12h'?(state.hour%12||12):state.hour),minute:pad(state.minute),second:pad(state.second),day:valid?pad(date.getUTCDate()):'--',month:valid?pad(date.getUTCMonth()+1):'--',battery:String(Math.max(0,Math.min(100,state.battery??0))),steps:String(Math.max(0,Math.min(99999,state.steps??0))),pulse:String(Math.max(0,Math.min(999,state.heartRate??0)))};
      let x=L.x;
      for(const g of L.groups){
        const v=value[g.kind].slice(-g.digits);
        [...v].forEach((c,i)=>cellAt(c,x+i*(L.w+L.gap),L.w));
        if(L.percent)cellAt('%',x+v.length*(L.w+L.gap),L.unitW);
        x+=g.digits*L.w+(g.digits-1)*L.gap;
        if(g.after){x+=L.gap;cellAt(g.after,x,L.sepW);x+=L.sepW+L.gap;}
      }
      if(L.monthW&&valid)cellAt('mo'+date.getUTCMonth(),x+L.monthGap,L.monthW);
    }
    return {width:w,height:h,pivot:{x:Math.floor(w/2),y:Math.floor(h/2)}};
  }
  const text=digitalText(r,state),p=Math.min(r.padding,Math.floor((Math.min(w,h)-2)/2)),iw=w-2*p,ih=h-2*p;
  if(text&&r.style==='segments'&&/^[0-9: %\-]+$/.test(text)){
    const dh=Math.min(ih,r.fontSize),dw=Math.min(iw,dh*.62*[...text].reduce((n,c)=>n+(c===':'||c==='-'?.5:1.13),0));
    drawSegments(ctx,text,(w-dw)/2,(h-dh)/2,dw,dh,r.foreground,r.inactive,r.ghost,r.background,r.theme==='gold');
  }else if(text){
    const family=digitalFont(r);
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
  const variants={santos:{theme:'gold',title:'SANTOS FC GOLD EDITION',hybrid:false},amber2:{theme:'amber',title:'ULTRA RETRO AMBER V2',hybrid:false},retro:{theme:'retro',title:'RETRO LCD CLASSIC',hybrid:false},sport:{theme:'tactical',title:'SPORT DIGITAL',hybrid:false},databank:{theme:'amber',title:'DATA BANK',hybrid:false},hybrid:{theme:'negative',title:'ANA-DIGI UTILITY',hybrid:true},led:{theme:'red',title:'VINTAGE LED',hybrid:false},minimal:{theme:'modern',title:'MINIMAL DIGITAL',hybrid:false}};
  const v=variants[name];if(!v)throw new Error('Unknown preset');
  const d=digitalDefaults(v.theme),components=[];
  const add=(kind,text,x,y,width,height,fontSize,extra={})=>components.push({name:text||kind,center:{x,y},recipe:normalizeDigital({...d,kind,text,width,height,fontSize,...extra})});
  if(name==='santos'){
    // Geometry matches drawSantosGold in digital_face_design.mjs. Seven live
    // native fields; legends, icons, frames and the emblem are static art.
    const gold={foreground:'#f6c75c',inactive:'#16110a',background:'#0b0a08',panel:false,padding:2,ghost:true,style:'segments'};
    const ivory={...gold,foreground:'#ece7dc',inactive:'#3a352c',style:'sans',ghost:false,padding:1};
    // Art is drawn 4% up-scaled about the centre to fill the round display.
    const k=1.04,Z=v=>Math.round(227+(v-227)*k),N=v=>Math.round(v*k),put=(kind,text,x,y,w,h,f,extra)=>add(kind,text,Z(x),Z(y),N(w),N(h),N(f),extra);
    put('heart-rate','Heart rate',149,165,60,30,26,gold);
    put('steps','Steps',330,165,92,30,26,gold);
    put('digital-date','DOM SEG TER QUA QUI SEX SÁB',227,205,326,22,20,{...gold,name:'Weekday',inactive:'#d3cec3',background:'#17120a',padding:1,dateFormat:'weekday-row',style:'sans',rounded:5,ghost:false});
    put('digital-time','Clock',212,269,250,88,82,{...gold,padding:3});
    put('segment-display','Seconds',362,276,52,37,33,gold);
    put('digital-date','PT',178,341,80,24,21,{...ivory,dateFormat:'day-month-name'});
    put('battery','Battery',336,341,66,24,21,ivory);
    for(const c of components)if(c.recipe.kind==='digital-date')c.name=c.recipe.dateFormat==='weekday-row'?'Weekday':'Date';
    return {title:'Santos FC — Gold Edition',hybrid:false,components};
  }
  if(name==='amber2'){
    // Layout follows the amber2 case art in digital_face_design.mjs: every
    // field sits inside a printed sub-panel; legends and icons are static.
    const ink={foreground:'#22160a',inactive:'#d29c48',background:'#e2ad56',panel:false,padding:2};
    add('status-icon','24H',356,233,34,16,10,{...ink,padding:1,style:'sans'});
    add('heart-rate','Heart rate',156,141,104,36,32,ink);
    add('steps','Steps',306,141,132,36,30,ink);
    add('digital-date','Weekday',227,201,300,20,18,{...ink,inactive:'#b77f33',padding:1,dateFormat:'weekday-row',style:'sans'});
    add('digital-time','Clock',204,258,250,84,78,{...ink,padding:3});
    add('segment-display','Seconds',356,275,58,48,44,ink);
    add('digital-date','Date',160,338,112,28,22,ink);
    add('battery','Battery',306,338,104,28,22,ink);
    return {title:'Ultra Retro Amber v2',hybrid:false,components};
  }
  if(!v.hybrid){
    const titles={retro:'Field Classic',databank:'Ultra Retro Amber',sport:'Tactical',led:'Night Drive',minimal:'Mono System'};
    const live={panel:false,padding:3};
    // Static labels precede all native fields; avoid overlapping live glyphs.
    add('status-icon','24H',181,335,36,18,10,{panel:false,padding:1,style:'sans'});
    add('heart-rate','Heart rate',140,133,94,36,33,live);
    add('steps','Steps',296,133,145,36,33,live);
    add('digital-date','Weekday',132,213,76,23,19,{...live,dateFormat:'weekday',style:'mono'});
    add('digital-date','Date',285,213,115,24,21,live);
    add('digital-time','Clock',192,274,252,84,78,live);
    add('segment-display','Seconds',350,291,58,37,34,live);
    add('battery','Battery',258,335,115,23,21,live);
    return {title:titles[name],hybrid:false,components};
  }
  const top=285;
  add('lcd-panel','LCD panel',227,top+15,330, v.hybrid?112:204,12);
  add('digital-label',v.title,227,v.hybrid?235:104,278,24,16,{panel:false,style:'sans'});
  add('digital-time','Clock',215,top,248,70,58,{panel:false});
  add('segment-display','Seconds',351,top+24,49,35,30,{panel:false});
  add('digital-date','Date',147,top+47,118,25,21,{panel:false});
  add('battery','Battery',290,top+47,106,25,21,{panel:false});
  return {title:v.title,hybrid:v.hybrid,components};
}

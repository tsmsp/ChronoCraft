// Procedural graphic recipes. Canvas is supplied by the browser, not the device compiler.
export function normalizeRecipe(input) {
  const kind=input.kind, finish=input.finish;
  if(!['dial','hand','scale','subdial'].includes(kind)||!['solid','brushed','sunburst','polished','steel','gold','titanium','carbon','enamel','guilloche'].includes(finish))throw new Error('Invalid design type or finish');
  const color=v=>{if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw new Error('Invalid color');return v.toLowerCase();};
  const int=(v,min,max)=>{if(!Number.isInteger(v)||v<min||v>max)throw new Error('Design value out of range');return v;};
  const shape=input.shape??'baton';
  if(!['baton','dauphine','needle'].includes(shape))throw new Error('Invalid hand shape');
  return {kind,finish,base:color(input.base),accent:color(input.accent),size:int(input.size,60,454),length:int(input.length,20,205),width:int(input.width,4,36),ticks:int(input.ticks,12,60),shape,numbers:input.numbers===true,lightAngle:int(input.lightAngle??35,0,359),lightIntensity:int(input.lightIntensity??70,0,100),textureStrength:int(input.textureStrength??50,0,100),bevel:int(input.bevel??35,0,100)};
}
export function recipeGeometry(recipe) {
  const r=normalizeRecipe(recipe);
  if(r.kind==='hand')return {width:r.width+8,height:r.length+28,pivot:{x:Math.floor((r.width+8)/2),y:r.length+4}};
  const size=r.kind==='dial'?454:r.size;
  return {width:size,height:size,pivot:{x:Math.floor(size/2),y:Math.floor(size/2)}};
}
// Deterministic 2D approximations of watchmaking materials.
export function materialStops(finish) {
  const all={
    solid:[[0,1],[1,1]],
    brushed:[[0,.68],[.26,1.12],[.58,.84],[1,1.15]],
    sunburst:[[0,.48],[.3,1.18],[.62,.72],[1,1.12]],
    polished:[[0,.35],[.19,.75],[.28,1.55],[.36,.63],[.62,.92],[.74,1.55],[1,.45]],
    steel:[[0,.45],[.2,1.23],[.43,.75],[.51,1.5],[.7,.7],[1,1.1]],
    gold:[[0,.46],[.21,1.4],[.46,.85],[.55,1.45],[.78,.66],[1,1.12]],
    titanium:[[0,.65],[.35,1.1],[.67,.85],[1,1.05]],
    carbon:[[0,.62],[.45,1],[1,.7]],
    enamel:[[0,1.25],[.32,1.06],[.65,.92],[1,.55]],
    guilloche:[[0,.55],[.3,1.25],[.7,.78],[1,1.12]]
  };
  if(!Object.hasOwn(all,finish))throw new Error('Invalid material');
  return all[finish];
}

export function materialPaint(ctx,r,w,h,color=r.base) {
  if(r.finish==='solid')return color;
  const rgb=color.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16));
  const angle=r.lightAngle*Math.PI/180,dx=Math.cos(angle),dy=Math.sin(angle),span=(Math.abs(dx)*w+Math.abs(dy)*h)/2||1;
  const g=ctx.createLinearGradient(w/2-dx*span,h/2-dy*span,w/2+dx*span,h/2+dy*span);
  for(const [pos,m] of materialStops(r.finish)){
    const f=1+(m-1)*r.lightIntensity/100;
    const channels=rgb.map(v=>Math.max(0,Math.min(255,Math.round(f<=1?v*f:v+(255-v)*Math.min(1,f-1)))));
    g.addColorStop(pos,'rgb('+channels.join(',')+')');
  }
  return g;
}

export function paintTexture(ctx,r,w,h,cx,cy) {
  const t=r.textureStrength/100;
  if(!t||r.finish==='solid'||r.finish==='polished'||r.finish==='gold'||r.finish==='enamel')return;
  ctx.save();
  ctx.lineWidth=1;
  if(r.finish==='carbon'){
    const cell=6;
    for(let y=0;y<h;y+=cell)for(let x=0;x<w;x+=cell){
      const flip=(Math.floor(x/cell)+Math.floor(y/cell))%2;
      ctx.fillStyle='rgba(0,0,0,'+(.32*t)+')';ctx.fillRect(x,y,cell,cell);
      ctx.fillStyle='rgba(255,255,255,'+(.13*t)+')';
      for(let i=0;i<cell;i+=2)ctx.fillRect(x+(flip?i:0),y+(flip?0:i),flip?1:cell,flip?cell:1);
    }
  }else if(r.finish==='sunburst'||r.finish==='guilloche'){
    const rad=Math.hypot(w,h),count=r.finish==='guilloche'?144:360;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count;ctx.strokeStyle=i%3===0?'rgba(255,255,255,'+(.13*t)+')':'rgba(0,0,0,'+(.075*t)+')';
      ctx.beginPath();
      if(r.finish==='guilloche'){const radius=Math.min(w,h)*.21;ctx.arc(cx+Math.cos(a)*radius,cy+Math.sin(a)*radius,radius*1.45,0,Math.PI*2);}
      else{ctx.moveTo(cx,cy);ctx.lineTo(cx+rad*Math.cos(a),cy+rad*Math.sin(a));}
      ctx.stroke();
    }
  }else{
    const a=r.lightAngle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),rad=Math.ceil(Math.hypot(w,h));
    for(let i=-rad;i<rad;i+=2){
      const noise=((Math.imul(i+rad,2654435761)>>>16)&255)/255;
      ctx.strokeStyle=i%4===0?'rgba(255,255,255,'+(.12*t*noise)+')':'rgba(0,0,0,'+(.10*t*noise)+')';
      ctx.beginPath();ctx.moveTo(cx-dx*rad-dy*i,cy-dy*rad+dx*i);ctx.lineTo(cx+dx*rad-dy*i,cy+dy*rad+dx*i);ctx.stroke();
    }
  }
  ctx.restore();
}

export function paintBevel(ctx,r,cx,cy,rad) {
  if(!r.bevel)return;
  const a=r.lightAngle*Math.PI/180, alpha=r.bevel/100*r.lightIntensity/100;
  ctx.save();ctx.lineWidth=Math.max(1,Math.min(5,rad*.026));
  for(const [offset,color] of [[Math.PI,'rgba(255,255,255,'+(.65*alpha)+')'],[0,'rgba(0,0,0,'+(.75*alpha)+')']]){
    ctx.beginPath();ctx.arc(cx,cy,rad-ctx.lineWidth/2,a+offset-Math.PI/2,a+offset+Math.PI/2);ctx.strokeStyle=color;ctx.stroke();
  }
  ctx.restore();
}

export function drawRecipe(canvas,input) {
  const r=normalizeRecipe(input),g=recipeGeometry(r);
  canvas.width=g.width;canvas.height=g.height;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('Canvas unavailable');
  const {width:w,height:h,pivot:p}=g;
  if(r.kind==='hand'){
    const x=p.x,y=p.y,a=r.width/2,top=4,tail=y+19;
    ctx.beginPath();
    if(r.shape==='dauphine'){ctx.moveTo(x,top);ctx.lineTo(x+a,y-8);ctx.lineTo(x,tail);ctx.lineTo(x-a,y-8);}
    else if(r.shape==='needle'){ctx.moveTo(x,top);ctx.lineTo(x+a*.35,y);ctx.lineTo(x+a*.55,tail);ctx.lineTo(x-a*.55,tail);ctx.lineTo(x-a*.35,y);}
    else{ctx.moveTo(x,top);ctx.lineTo(x+a,top+7);ctx.lineTo(x+a,tail);ctx.lineTo(x-a,tail);ctx.lineTo(x-a,top+7);}
    ctx.closePath();ctx.fillStyle=materialPaint(ctx,r,w,h);ctx.fill();ctx.save();ctx.clip();paintTexture(ctx,r,w,h,x,y);ctx.restore();ctx.strokeStyle=r.accent;ctx.lineWidth=1;ctx.stroke();
    if(r.shape==='dauphine'){ctx.beginPath();ctx.moveTo(x,top+2);ctx.lineTo(x,y-4);ctx.strokeStyle='rgba(255,255,255,.6)';ctx.stroke();}
    ctx.beginPath();ctx.arc(x,y,Math.min(a*.7,7),0,Math.PI*2);ctx.fillStyle=r.accent;ctx.fill();
    return g;
  }
  const cx=p.x,cy=p.y,rad=Math.min(w,h)/2-2;
  if(r.kind==='dial'||r.kind==='subdial'){
    // An opaque square dial stays suitable for later background compositing.
    if(r.kind==='dial'){ctx.fillStyle=r.base;ctx.fillRect(0,0,w,h);}
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,rad,0,Math.PI*2);ctx.clip();
    ctx.fillStyle=materialPaint(ctx,r,w,h);ctx.fillRect(0,0,w,h);
    paintTexture(ctx,r,w,h,cx,cy);
    ctx.restore();
    ctx.beginPath();ctx.arc(cx,cy,rad-1,0,Math.PI*2);ctx.strokeStyle=r.accent;ctx.lineWidth=2;ctx.stroke();
    paintBevel(ctx,r,cx,cy,rad-2);
  }
  const markerPaint=materialPaint(ctx,r,w,h,r.accent);
  const outer=rad*.91;
  for(let i=0;i<r.ticks;i++){
    const a=i*Math.PI*2/r.ticks,major=Math.floor(i*12/r.ticks)!==Math.floor((i-1)*12/r.ticks)||i===0;
    const inner=outer-(major?rad*.105:rad*.045);
    ctx.beginPath();ctx.moveTo(cx+inner*Math.sin(a),cy-inner*Math.cos(a));ctx.lineTo(cx+outer*Math.sin(a),cy-outer*Math.cos(a));ctx.strokeStyle=markerPaint;ctx.lineWidth=major?Math.max(1,rad*.017):1;ctx.stroke();
  }
  if(r.numbers){ctx.font=Math.max(8,Math.round(rad*.115))+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=markerPaint;for(let i=1;i<=12;i++){const a=i*Math.PI/6;ctx.fillText(String(i),cx+rad*.69*Math.sin(a),cy-rad*.69*Math.cos(a));}}
  return g;
}

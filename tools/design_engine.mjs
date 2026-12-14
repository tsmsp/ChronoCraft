// Procedural graphic recipes. Canvas is supplied by the browser, not the device compiler.
export function normalizeRecipe(input) {
  const kind=input.kind, finish=input.finish;
  if(!['dial','hand','scale','subdial'].includes(kind)||!['solid','brushed','sunburst','polished'].includes(finish))throw new Error('Invalid design type or finish');
  const color=v=>{if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw new Error('Invalid color');return v.toLowerCase();};
  const int=(v,min,max)=>{if(!Number.isInteger(v)||v<min||v>max)throw new Error('Design value out of range');return v;};
  const shape=input.shape??'baton';
  if(!['baton','dauphine','needle'].includes(shape))throw new Error('Invalid hand shape');
  return {kind,finish,base:color(input.base),accent:color(input.accent),size:int(input.size,60,454),length:int(input.length,20,205),width:int(input.width,4,36),ticks:int(input.ticks,12,60),shape,numbers:input.numbers===true};
}
export function recipeGeometry(recipe) {
  const r=normalizeRecipe(recipe);
  if(r.kind==='hand')return {width:r.width+8,height:r.length+28,pivot:{x:Math.floor((r.width+8)/2),y:r.length+4}};
  const size=r.kind==='dial'?454:r.size;
  return {width:size,height:size,pivot:{x:Math.floor(size/2),y:Math.floor(size/2)}};
}
export function drawRecipe(canvas,input) {
  const r=normalizeRecipe(input),g=recipeGeometry(r);
  canvas.width=g.width;canvas.height=g.height;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('Canvas unavailable');
  const {width:w,height:h,pivot:p}=g;
  const rgb=r.base.match(/[0-9a-f]{2}/g).map(x=>parseInt(x,16));
  const tint=f=>'rgb('+rgb.map(v=>Math.max(0,Math.min(255,Math.round(v*f)))).join(',')+')';
  function material(x0,y0,x1,y1){
    if(r.finish==='solid')return r.base;
    const q=ctx.createLinearGradient(x0,y0,x1,y1);
    for(const [a,b] of [[0,.55],[.22,1.12],[.44,.8],[.56,1.35],[.78,.83],[1,1.08]])q.addColorStop(a,tint(b));
    return q;
  }
  if(r.kind==='hand'){
    const x=p.x,y=p.y,a=r.width/2,top=4,tail=y+19;
    ctx.beginPath();
    if(r.shape==='dauphine'){ctx.moveTo(x,top);ctx.lineTo(x+a,y-8);ctx.lineTo(x,tail);ctx.lineTo(x-a,y-8);}
    else if(r.shape==='needle'){ctx.moveTo(x,top);ctx.lineTo(x+a*.35,y);ctx.lineTo(x+a*.55,tail);ctx.lineTo(x-a*.55,tail);ctx.lineTo(x-a*.35,y);}
    else{ctx.moveTo(x,top);ctx.lineTo(x+a,top+7);ctx.lineTo(x+a,tail);ctx.lineTo(x-a,tail);ctx.lineTo(x-a,top+7);}
    ctx.closePath();ctx.fillStyle=material(x-a,0,x+a,0);ctx.fill();ctx.strokeStyle=r.accent;ctx.lineWidth=1;ctx.stroke();
    if(r.shape==='dauphine'){ctx.beginPath();ctx.moveTo(x,top+2);ctx.lineTo(x,y-4);ctx.strokeStyle='rgba(255,255,255,.6)';ctx.stroke();}
    ctx.beginPath();ctx.arc(x,y,Math.min(a*.7,7),0,Math.PI*2);ctx.fillStyle=r.accent;ctx.fill();
    return g;
  }
  const cx=p.x,cy=p.y,rad=Math.min(w,h)/2-2;
  if(r.kind==='dial'||r.kind==='subdial'){
    // An opaque square dial stays suitable for later background compositing.
    if(r.kind==='dial'){ctx.fillStyle=r.base;ctx.fillRect(0,0,w,h);}
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,rad,0,Math.PI*2);ctx.clip();
    ctx.fillStyle=material(0,0,w,h);ctx.fillRect(0,0,w,h);
    if(r.finish==='brushed'){
      for(let i=0;i<h;i++){ctx.strokeStyle=i%3===0?'rgba(255,255,255,.075)':'rgba(0,0,0,.035)';ctx.beginPath();ctx.moveTo(0,i+.5);ctx.lineTo(w,i+.5);ctx.stroke();}
    }else if(r.finish==='sunburst'){
      for(let i=0;i<360;i++){const a=i*Math.PI/180;ctx.strokeStyle=i%3===0?'rgba(255,255,255,.08)':'rgba(0,0,0,.035)';ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+rad*Math.sin(a),cy+rad*Math.cos(a));ctx.stroke();}
    }
    ctx.restore();
    ctx.beginPath();ctx.arc(cx,cy,rad-1,0,Math.PI*2);ctx.strokeStyle=r.accent;ctx.lineWidth=2;ctx.stroke();
  }
  const outer=rad*.91;
  for(let i=0;i<r.ticks;i++){
    const a=i*Math.PI*2/r.ticks,major=i%Math.max(1,r.ticks/12)===0||r.ticks===12;
    const inner=outer-(major?rad*.105:rad*.045);
    ctx.beginPath();ctx.moveTo(cx+inner*Math.sin(a),cy-inner*Math.cos(a));ctx.lineTo(cx+outer*Math.sin(a),cy-outer*Math.cos(a));ctx.strokeStyle=r.accent;ctx.lineWidth=major?Math.max(1,rad*.017):1;ctx.stroke();
  }
  if(r.numbers){ctx.font=Math.max(8,Math.round(rad*.115))+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=r.accent;for(let i=1;i<=12;i++){const a=i*Math.PI/6;ctx.fillText(String(i),cx+rad*.69*Math.sin(a),cy-rad*.69*Math.cos(a));}}
  return g;
}

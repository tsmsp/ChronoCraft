// Original hardware-inspired dial artwork. No live values are baked into the face.
const styles={
 retro:{title:'FIELD CLASSIC',edition:'LCD / 01',top:'#dae1c9',bottom:'#a0b095',ink:'#26352b',caseHi:'#555e62',caseLo:'#101617',accent:'#d3e4b9'},
 databank:{title:'ULTRA RETRO',edition:'LCD / 02',top:'#ffd081',bottom:'#ce8b2e',ink:'#382508',caseHi:'#42474a',caseLo:'#080b0d',accent:'#f05c39'},
 sport:{title:'TACTICAL',edition:'LCD / 03',top:'#344438',bottom:'#161e16',ink:'#d6e3a9',caseHi:'#4d5249',caseLo:'#111610',accent:'#c0d695'},
 led:{title:'NIGHT DRIVE',edition:'LED / 04',top:'#321419',bottom:'#150609',ink:'#ff5445',caseHi:'#453e45',caseLo:'#100c13',accent:'#ff5445'},
 minimal:{title:'MONO SYSTEM',edition:'DIGITAL / 05',top:'#1b242e',bottom:'#10151c',ink:'#f1f3f5',caseHi:'#58616d',caseLo:'#131820',accent:'#a4bbd0'}
};
export function drawDigitalFace(canvas,name){
 if(name==='santos'){canvas.width=454;canvas.height=454;const c=canvas.getContext('2d');if(!c)throw Error('Canvas unavailable');drawSantosGold(c);return {width:454,height:454};}
 if(name==='amber2'){canvas.width=454;canvas.height=454;const c=canvas.getContext('2d');if(!c)throw Error('Canvas unavailable');drawAmberV2(c);return {width:454,height:454};}
 const s=styles[name];if(!s)throw Error('Unknown digital case');
 canvas.width=454;canvas.height=454;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 const gradient=(y,h,stops)=>{const g=ctx.createLinearGradient(0,y,0,y+h);for(const [at,color] of stops)g.addColorStop(at,color);return g;};
 const poly=(points,fill,stroke,width=1)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}};
 const chamfer=(x,y,w,h,c,fill,stroke,width=1)=>poly([[x+c,y],[x+w-c,y],[x+w,y+c],[x+w,y+h-c],[x+w-c,y+h],[x+c,y+h],[x,y+h-c],[x,y+c]],fill,stroke,width);
 const circle=(x,y,r,fill,stroke,width=1)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}};
 const line=(x,y,x2,y2,color,width=1)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
 const label=(text,x,y,size,color,weight='bold',align='center')=>{ctx.font=weight+' '+size+'px system-ui, sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,x,y);};
 ctx.fillStyle='#050709';ctx.fillRect(0,0,454,454);
 ctx.save();ctx.beginPath();ctx.arc(227,227,226,0,Math.PI*2);ctx.clip();
 circle(227,227,222,gradient(0,454,[[0,s.caseHi],[.22,'#171c20'],[.55,s.caseLo],[1,'#34393b']]),'#6c7274',2);
 circle(227,227,210,'#0b0e10','#353b40',2);
 // Molded outer case and machined inner bevel.
 chamfer(25,37,404,380,82,gradient(37,380,[[0,s.caseHi],[.12,'#272d30'],[.49,s.caseLo],[.8,'#1d2326'],[1,'#33393d']]),'#6a7071',1.5);
 chamfer(38,49,378,356,70,'#101416','#060809',3);
 chamfer(46,57,362,340,65,null,'#4d5354',1);
 for(let i=0;i<48;i++){const a=(i/48)*Math.PI*2;const r=i%4===0?214:218;line(227+Math.sin(a)*r,227+Math.cos(a)*r,227+Math.sin(a)*221,227+Math.cos(a)*221,i%4===0?'#798083':'#3b4145',i%4===0?1.5:.7);}
 for(const [x,y] of [[58,111],[396,111],[58,343],[396,343]]){
  circle(x,y,8,'#0c0f11','#63696a',1);circle(x,y,5,gradient(y-5,10,[[0,'#888c8e'],[1,'#23282b']]),'#101315',1);line(x-3,y+2,x+3,y-2,'#101315',1.6);
 }
 const screen=(x,y,w,h,c)=>{
  chamfer(x-6,y-6,w+12,h+12,c+3,'#050708','#505656',2);
  chamfer(x,y,w,h,c,gradient(y,h,[[0,s.top],[.45,s.top],[1,s.bottom]]),'#0b1010',2);
  ctx.save();ctx.beginPath();[[x+c,y],[x+w-c,y],[x+w,y+c],[x+w,y+h-c],[x+w-c,y+h],[x+c,y+h],[x,y+h-c],[x,y+c]].forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.clip();
  ctx.globalAlpha=.075;
  for(let j=y+2;j<y+h;j+=3)line(x,j,x+w,j,'#10120e',.5);
  ctx.globalAlpha=.13;line(x+3,y+3,x+w-3,y+3,'#fff',2);ctx.restore();
 };
 screen(78,87,298,91,13);
 screen(57,190,340,164,18);
 label(s.title,227,55,22,'#e3e5e3');
 label(s.edition,227,73,10,s.accent);
 ctx.fillStyle=s.accent;ctx.fillRect(106,68,32,3);ctx.fillRect(316,68,32,3);
 // Engraved labels, dividers, and fixed icons are purely decorative.
 label('PULSE',140,102,11,s.ink);label('STEPS',296,102,11,s.ink);
 line(214,99,214,166,s.ink,.8);
 label('BPM',140,160,9,s.ink);label('ACTIVITY',296,160,9,s.ink);
 line(75,227,379,227,s.ink,1);
 label('DAY',81,202,8,s.ink,'bold','left');label('DATE',350,202,8,s.ink);
 label('SEC',350,266,10,s.ink);
 line(79,319,375,319,s.ink,1);
 label('POWER',82,334,10,s.ink,'bold','left');
 ctx.strokeStyle=s.ink;ctx.lineWidth=1.5;ctx.strokeRect(133,327,17,12);ctx.fillStyle=s.ink;ctx.fillRect(151,330,3,6);
 label('QUARTZ',365,334,9,s.ink);
 label('CHRONOCRAFT',227,378,16,'#e4e6e3');label('DIGITAL INSTRUMENT',227,396,10,s.accent);
 for(const [x,y,t] of [[33,180,'MODE'],[421,180,'SET'],[33,274,'LIGHT'],[421,274,'ADJ']]){ctx.save();ctx.translate(x,y);ctx.rotate(x<227?-Math.PI/2:Math.PI/2);label(t,0,0,9,'#a5abad');ctx.restore();}
 ctx.restore();
 return {width:454,height:454};
}

// Ultra Retro Amber v2: molded black instrument case around a recessed,
// reflective amber LCD. Every legend, frame and icon here is static art; the
// live fields (see digitalPreset('amber2')) are drawn above it as native
// glyph sets. Geometry is shared with that preset — move both together.
function drawAmberV2(ctx){
 const INK='#2a1b0a',AMBER_TEXT='#f2bd66',RED='#e0402c',RED_DIM='#9c2a1e';
 let seed=0x2f6b1d;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const path=pts=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();};
 const cham=(x,y,w,h,c)=>{const [tl,tr,br,bl]=Array.isArray(c)?c:[c,c,c,c];return [[x+tl,y],[x+w-tr,y],[x+w,y+tr],[x+w,y+h-br],[x+w-br,y+h],[x+bl,y+h],[x,y+h-bl],[x,y+tl]];};
 const fill=(pts,style)=>{path(pts);ctx.fillStyle=style;ctx.fill();};
 const stroke=(pts,style,w=1)=>{path(pts);ctx.strokeStyle=style;ctx.lineWidth=w;ctx.stroke();};
 const lin=(x0,y0,x1,y1,stops)=>{const g=ctx.createLinearGradient(x0,y0,x1,y1);for(const [a,c] of stops)g.addColorStop(a,c);return g;};
 const rad=(x,y,r0,r1,stops)=>{const g=ctx.createRadialGradient(x,y,r0,x,y,r1);for(const [a,c] of stops)g.addColorStop(a,c);return g;};
 const circle=(x,y,r,style,line,w=1)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(style){ctx.fillStyle=style;ctx.fill();}if(line){ctx.strokeStyle=line;ctx.lineWidth=w;ctx.stroke();}};
 const seg=(x,y,x2,y2,style,w=1)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=style;ctx.lineWidth=w;ctx.stroke();};
 const text=(t,x,y,size,style,{weight=700,align='center',spacing=0,font='system-ui, sans-serif'}={})=>{ctx.font=weight+' '+size+'px '+font;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=style;if('letterSpacing' in ctx)ctx.letterSpacing=spacing+'px';ctx.fillText(t,x,y);if('letterSpacing' in ctx)ctx.letterSpacing='0px';};
 const speckle=(x,y,w,h,n,dark,light)=>{for(let i=0;i<n;i++){ctx.fillStyle=rnd()<.5?dark:light;ctx.fillRect(x+rnd()*w,y+rnd()*h,1,1);}};
 const C=227;
 ctx.fillStyle='#030405';ctx.fillRect(0,0,454,454);
 ctx.save();ctx.beginPath();ctx.arc(C,C,227,0,Math.PI*2);ctx.clip();

 // Case body: bead-blasted black resin, lit from the upper left.
 circle(C,C,226,rad(150,110,20,330,[[0,'#2b3033'],[.45,'#111416'],[1,'#050607']]));
 speckle(0,0,454,454,9000,'rgba(0,0,0,0.35)','rgba(255,255,255,0.045)');
 // Molded front plate with a machined chamfer.
 const plate=cham(20,32,414,390,[92,92,96,96]);
 fill(plate,lin(0,32,0,422,[[0,'#2c3134'],[.18,'#171b1d'],[.62,'#0c0e10'],[1,'#1b1f22']]));
 stroke(plate,'rgba(255,255,255,0.13)',1.5);
 stroke(cham(27,39,400,376,[87,87,91,91]),'rgba(0,0,0,0.85)',3);
 stroke(cham(30,42,394,370,[85,85,89,89]),'rgba(255,255,255,0.05)',1);
 speckle(20,32,414,390,5000,'rgba(0,0,0,0.3)','rgba(255,255,255,0.035)');

 // Side cut-outs: recessed pusher guards with grip ribs (decorative).
 for(const side of [-1,1]){
  const x=side<0?20:418;
  fill(cham(x,190,16,74,[side<0?0:5,side<0?5:0,side<0?5:0,side<0?0:5]),'#050607');
  stroke(cham(x,190,16,74,[side<0?0:5,side<0?5:0,side<0?5:0,side<0?0:5]),'rgba(255,255,255,0.12)',1);
  for(let y=198;y<258;y+=6)seg(x+3,y,x+13,y,'rgba(255,255,255,0.10)',1.4);
 }
 // Upper/lower vents between plate and bezel.
 for(const y of [36,410])for(let i=-5;i<=5;i++){const x=C+i*9;fill(cham(x-2,y,4,8,1),'#040506');seg(x-2,y+8.5,x+2,y+8.5,'rgba(255,255,255,0.08)',1);}

 // Bezel ring: knurled outer edge, minute track and red 12 o'clock index.
 ctx.save();ctx.beginPath();ctx.arc(C,C,227,0,Math.PI*2);ctx.arc(C,C,209,0,Math.PI*2,true);ctx.clip('evenodd');
 circle(C,C,227,lin(0,0,0,454,[[0,'#3e4447'],[.3,'#15181a'],[.7,'#0a0c0d'],[1,'#2a2f32']]));
 for(let i=0;i<180;i++){const a=i/180*Math.PI*2;seg(C+Math.sin(a)*221,C-Math.cos(a)*221,C+Math.sin(a)*227,C-Math.cos(a)*227,i%2?'rgba(0,0,0,0.6)':'rgba(255,255,255,0.10)',1.2);}
 ctx.restore();
 circle(C,C,209,null,'rgba(0,0,0,0.9)',2);circle(C,C,220.5,null,'rgba(255,255,255,0.08)',1);
 for(let i=0;i<60;i++){const a=i/60*Math.PI*2,major=i%5===0,r0=major?211:214;seg(C+Math.sin(a)*r0,C-Math.cos(a)*r0,C+Math.sin(a)*218,C-Math.cos(a)*218,major?'#8a9093':'#41474a',major?1.6:.8);}
 path([[C,17],[C-4.5,8],[C+4.5,8]]);ctx.fillStyle=RED;ctx.fill();
 // Bezel screws at the diagonals.
 for(const a of [45,135,225,315]){
  const r=a*Math.PI/180,x=C+Math.sin(r)*215,y=C-Math.cos(r)*215;
  circle(x,y,6.2,'#050607','rgba(255,255,255,0.18)',1);
  circle(x,y,4.6,rad(x-1.5,y-1.5,.5,6,[[0,'#a2a7a9'],[.5,'#4b5154'],[1,'#1a1e20']]));
  ctx.save();ctx.translate(x,y);ctx.rotate(r+.6);ctx.fillStyle='#0b0d0e';ctx.fillRect(-3.4,-.7,6.8,1.4);ctx.fillRect(-.7,-3.4,1.4,6.8);ctx.restore();
 }

 // Header: branding, red pin-stripes, edition line.
 text('CHRONOCRAFT',C,57,15,'#e6e8e6',{weight:800,spacing:3});
 ctx.fillStyle=RED;ctx.fillRect(102,55,40,2.4);ctx.fillRect(312,55,40,2.4);
 ctx.fillStyle='#6b7174';ctx.fillRect(102,59.5,40,1);ctx.fillRect(312,59.5,40,1);
 text('ULTRA RETRO AMBER',C-9,72,7.5,'#9ba1a3',{weight:700,spacing:1.6});
 ctx.fillStyle=RED;ctx.fillRect(C+55,69,1.2,6);
 text('V2',C+67,72,7.5,RED,{weight:800,spacing:1});

 // LCD gasket (recessed black frame).
 const gasket=cham(50,82,354,290,58),lcd=cham(58,90,338,274,52);
 fill(cham(46,78,362,298,61),lin(0,78,0,376,[[0,'#000'],[1,'#2b3033']]));
 fill(gasket,'#060708');stroke(gasket,'rgba(0,0,0,1)',2);
 stroke(cham(53,85,348,284,56),'rgba(255,255,255,0.06)',1);

 // Amber LCD: tonal gradient, hotspot, texture, scan lines, vignette, recess shadow.
 fill(lcd,lin(0,90,0,364,[[0,'#f5c877'],[.32,'#e9b25d'],[.68,'#dda24b'],[1,'#c4852f']]));
 ctx.save();path(lcd);ctx.clip();
 ctx.fillStyle=rad(140,120,10,280,[[0,'rgba(255,238,196,0.32)'],[1,'rgba(255,238,196,0)']]);ctx.fillRect(58,90,338,274);
 ctx.fillStyle=lin(58,0,396,0,[[0,'rgba(120,70,10,0.10)'],[.5,'rgba(120,70,10,0)'],[1,'rgba(120,70,10,0.14)']]);ctx.fillRect(58,90,338,274);
 speckle(58,90,338,274,7000,'rgba(80,45,5,0.10)','rgba(255,244,214,0.12)');
 for(let y=91;y<364;y+=2){ctx.fillStyle='rgba(70,40,5,0.035)';ctx.fillRect(58,y,338,1);}
 ctx.fillStyle=rad(C,C,110,250,[[0,'rgba(90,50,5,0)'],[1,'rgba(90,50,5,0.28)']]);ctx.fillRect(58,90,338,274);
 ctx.save();ctx.shadowColor='rgba(20,10,0,0.75)';ctx.shadowBlur=14;ctx.shadowOffsetX=2;ctx.shadowOffsetY=5;
 ctx.beginPath();ctx.rect(0,0,454,454);lcd.slice().reverse().forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle='#000';ctx.fill('evenodd');ctx.restore();

 // Printed LCD legends: inner fillet frame and status icon row.
 stroke(cham(64,96,326,262,47),'rgba(42,27,10,0.55)',1);
 const icon=(x,kind)=>{
  ctx.strokeStyle='rgba(42,27,10,0.5)';ctx.fillStyle='rgba(42,27,10,0.5)';ctx.lineWidth=1.2;const y=99.5;
  if(kind==='bell'){ctx.beginPath();ctx.moveTo(x-3.5,y+2.5);ctx.quadraticCurveTo(x-3.5,y-3.5,x,y-3.5);ctx.quadraticCurveTo(x+3.5,y-3.5,x+3.5,y+2.5);ctx.closePath();ctx.fill();ctx.fillRect(x-1,y+3,2,1.5);}
  else if(kind==='wave'){for(const r of [2,4.5])for(const d of [-1,1]){ctx.beginPath();ctx.arc(x,y,r,d<0?Math.PI*.75:-Math.PI*.25,d<0?Math.PI*1.25:Math.PI*.25);ctx.stroke();}circle(x,y,1,'rgba(42,27,10,0.5)');}
  else if(kind==='light'){circle(x,y,2,'rgba(42,27,10,0.5)');for(let i=0;i<8;i++){const a=i*Math.PI/4;seg(x+Math.cos(a)*3.4,y+Math.sin(a)*3.4,x+Math.cos(a)*5,y+Math.sin(a)*5,'rgba(42,27,10,0.5)',1);}}
  else if(kind==='lap'){ctx.strokeRect(x-4,y-3,8,6);seg(x-4,y,x+4,y,'rgba(42,27,10,0.5)',1);}
 };
 icon(146,'bell');text('ALM',160,99.5,6.5,'rgba(42,27,10,0.55)',{weight:800});
 icon(190,'wave');text('SIG',204,99.5,6.5,'rgba(42,27,10,0.55)',{weight:800});
 icon(236,'light');text('EL',248,99.5,6.5,'rgba(42,27,10,0.55)',{weight:800});
 icon(276,'lap');text('LAP',291,99.5,6.5,'rgba(42,27,10,0.55)',{weight:800});

 // Sub-panel: tinted cell, double fillet, inverted legend tab, unit legend.
 const tab=(t,x,y,w)=>{fill(cham(x,y,w,10,[0,3,0,3]),INK);text(t,x+w/2,y+5.3,6.8,AMBER_TEXT,{weight:800,spacing:.8});};
 const cell=(pts,inner)=>{fill(pts,'rgba(120,68,8,0.09)');stroke(pts,'rgba(42,27,10,0.8)',1.2);stroke(inner,'rgba(42,27,10,0.28)',.8);};
 cell(cham(76,106,146,58,[30,0,0,0]),cham(79,109,140,52,[28,0,0,0]));
 cell(cham(232,106,146,58,[0,30,0,0]),cham(235,109,140,52,[0,28,0,0]));
 tab('PULSE',104,111,40);text('BPM',208,116,6.5,INK,{weight:800});
 // heart glyph beside the tab
 ctx.fillStyle=INK;ctx.beginPath();ctx.moveTo(154,121);ctx.bezierCurveTo(146,115,147,109.5,151,110);ctx.bezierCurveTo(153,110.3,154,112,154,113);ctx.bezierCurveTo(154,112,155,110.3,157,110);ctx.bezierCurveTo(161,109.5,162,115,154,121);ctx.fill();
 tab('STEPS',240,111,40);text('STEP',350,116,6.5,INK,{weight:800,align:'right'});
 // footprint glyph
 ctx.fillStyle=INK;ctx.beginPath();ctx.ellipse(291,114,2.4,3.6,-.2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(297,117,2.4,3.6,.2,0,Math.PI*2);ctx.fill();
 // goal ticks along the panel floor (printed scale only, not live)
 for(let i=0;i<=20;i++){const x=246+i*6;seg(x,161,x,i%5?159:157,'rgba(42,27,10,0.45)',1);}
 for(let i=0;i<=12;i++){const x=100+i*9;seg(x,161,x,i%4?159:157,'rgba(42,27,10,0.45)',1);}

 // Intermediate band: inverted strip of function legends.
 fill(cham(64,169,326,16,[4,4,4,4]),'rgba(36,22,8,0.92)');
 seg(66,170.5,388,170.5,'rgba(255,220,160,0.12)',1);
 text('◂ MODE',72,177.4,6.6,AMBER_TEXT,{weight:800,align:'left',spacing:.6});
 text('ALARM · CHRONO · TIMER · DUAL TIME',C,177.4,6.6,AMBER_TEXT,{weight:800,spacing:1.1});
 text('SET ▸',382,177.4,6.6,AMBER_TEXT,{weight:800,align:'right',spacing:.6});

 // Main time chamber: hairline frame, corner brackets, separators.
 stroke([[66,214],[388,214],[388,305],[66,305]],'rgba(42,27,10,0.32)',.8);
 for(const [x,y,dx,dy] of [[66,214,1,1],[388,214,-1,1],[388,305,-1,-1],[66,305,1,-1]]){ctx.beginPath();ctx.moveTo(x+dx*14,y);ctx.lineTo(x,y);ctx.lineTo(x,y+dy*12);ctx.strokeStyle='rgba(42,27,10,0.85)';ctx.lineWidth=1.8;ctx.stroke();}
 ctx.save();ctx.translate(76,259);ctx.rotate(-Math.PI/2);text('TIME',0,0,6.8,'rgba(42,27,10,0.75)',{weight:800,spacing:1.4});ctx.restore();
 seg(325,222,325,298,'rgba(42,27,10,0.3)',.8);
 text('SEC',356,246.5,6.4,'rgba(42,27,10,0.75)',{weight:800,spacing:1});
 for(let i=0;i<6;i++)seg(330+i*10,301,334+i*10,301,'rgba(42,27,10,0.45)',1.2);

 // Lower cells: date and power.
 cell(cham(80,310,142,44,[0,0,0,28]),cham(83,313,136,38,[0,0,0,26]));
 cell(cham(232,310,142,44,[0,0,28,0]),cham(235,313,136,38,[0,0,26,0]));
 tab('DATE',90,314,34);text('D · M',212,319,6.2,INK,{weight:800,align:'right'});
 tab('POWER',242,314,40);
 ctx.strokeStyle=INK;ctx.lineWidth=1.2;ctx.strokeRect(347,315.5,15,7);ctx.fillStyle=INK;ctx.fillRect(362.5,317.5,2,3);ctx.fillRect(349,317.5,7,3);
 text('LCD-454 · AMBER RF · 24H',C,358.5,5.6,'rgba(42,27,10,0.5)',{weight:800,spacing:1.2});

 // Glass: diagonal glare and a bright top lip.
 ctx.fillStyle=lin(58,90,240,300,[[0,'rgba(255,255,255,0.13)'],[.42,'rgba(255,255,255,0.03)'],[.43,'rgba(255,255,255,0)'],[1,'rgba(255,255,255,0)']]);ctx.fillRect(58,90,338,274);
 ctx.restore();
 stroke(lcd,'rgba(0,0,0,0.6)',1.5);
 seg(112,91.2,342,91.2,'rgba(255,248,225,0.28)',1);

 // Footer engraving and side function legends; LIGHT carries the red accent.
 text('DIGITAL INSTRUMENT',C,388,8.5,'#c9cdcc',{weight:800,spacing:2.4});
 ctx.fillStyle=RED;ctx.fillRect(C-3,398,6,2);
 text('QUARTZ',C-34,400,6.2,'#7c8285',{weight:800,spacing:1.2});text('24-HOUR',C+36,400,6.2,'#7c8285',{weight:800,spacing:1.2});
 for(const [x,y,t,color] of [[40,150,'MODE','#a3a9ab'],[414,150,'START','#a3a9ab'],[40,304,'LIGHT',RED],[414,304,'RESET','#a3a9ab']]){
  ctx.save();ctx.translate(x,y);ctx.rotate(x<C?-Math.PI/2:Math.PI/2);text(t,0,0,7.4,color,{weight:800,spacing:1.2});ctx.restore();
  seg(x<C?33:421,y-14,x<C?33:421,y+14,x===40&&y===304?RED_DIM:'#2d3235',2);
 }
 ctx.restore();
}

// Santos FC Gold Edition: deep black brushed dial, gold minute track and
// legends, hairline gold frames. No live values; the emblem is a separate
// replaceable layer (drawGoldEmblem). Geometry pairs with digitalPreset('santos').
const GOLD_STOPS=[[0,'#fff0c0'],[.28,'#f2c862'],[.55,'#c99634'],[.8,'#e7bd5c'],[1,'#8f6220']];
function drawSantosGold(ctx){
 const C=227,FONT="'Avenir Next','Helvetica Neue',system-ui,sans-serif",IVORY='#e9e4d8';
 let seed=0x51a7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const lin=(x0,y0,x1,y1,stops)=>{const g=ctx.createLinearGradient(x0,y0,x1,y1);for(const [o,c] of stops)g.addColorStop(o,c);return g;};
 const rad=(x,y,r0,r1,stops)=>{const g=ctx.createRadialGradient(x,y,r0,x,y,r1);for(const [o,c] of stops)g.addColorStop(o,c);return g;};
 const path=pts=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();};
 const text=(t,x,y,size,style,{weight=600,align='center',spacing=0,italic=false}={})=>{ctx.font=(italic?'italic ':'')+weight+' '+size+'px '+FONT;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=style;if('letterSpacing' in ctx)ctx.letterSpacing=spacing+'px';ctx.fillText(t,x+(align==='center'?spacing/2:0),y);if('letterSpacing' in ctx)ctx.letterSpacing='0px';};
 const gold=(y0,y1)=>lin(0,y0,0,y1,GOLD_STOPS);
 ctx.fillStyle='#000';ctx.fillRect(0,0,454,454);
 ctx.save();ctx.beginPath();ctx.arc(C,C,227,0,Math.PI*2);ctx.clip();
 // Dial: warm black, lifted centre, diagonal brushed micro-texture, vignette.
 ctx.fillStyle=rad(C,205,0,240,[[0,'#1b1915'],[.55,'#0e0d0b'],[1,'#040404']]);ctx.fillRect(0,0,454,454);
 for(let i=-454;i<454;i+=1.5){ctx.strokeStyle=rnd()<.5?'rgba(255,255,255,'+(rnd()*.03).toFixed(3)+')':'rgba(0,0,0,'+(rnd()*.25).toFixed(3)+')';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+454,454);ctx.stroke();}
 for(let i=0;i<5000;i++){ctx.fillStyle=rnd()<.5?'rgba(255,255,255,0.03)':'rgba(0,0,0,0.3)';ctx.fillRect(rnd()*454,rnd()*454,1,1);}
 ctx.fillStyle=rad(C,C,150,228,[[0,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,0.55)']]);ctx.fillRect(0,0,454,454);
 // Rim: thin warm metal edge (no bezel).
 ctx.beginPath();ctx.arc(C,C,224.5,0,Math.PI*2);ctx.strokeStyle=lin(0,0,454,454,[[0,'rgba(201,150,52,0.55)'],[.5,'rgba(70,52,20,0.35)'],[1,'rgba(201,150,52,0.45)']]);ctx.lineWidth=1.2;ctx.stroke();
 // Minute track: gold cardinals, ivory-gold hour bars, fine minute ticks.
 for(let i=0;i<60;i++){
  const a=i/60*Math.PI*2,sx=Math.sin(a),cy=-Math.cos(a);
  ctx.save();ctx.translate(C+sx*214,C+cy*214);ctx.rotate(a);
  if(i%15===0){ctx.shadowColor='rgba(255,180,60,0.5)';ctx.shadowBlur=4;ctx.fillStyle=lin(-2.5,0,2.5,0,[[0,'#9a6a22'],[.45,'#ffe7a3'],[1,'#b9842e']]);ctx.fillRect(-2.4,-7,4.8,13);}
  else if(i%5===0){ctx.fillStyle=lin(-1.8,0,1.8,0,[[0,'#8d7a58'],[.5,'#fbf3df'],[1,'#a8936b']]);ctx.fillRect(-1.6,-6,3.2,10);}
  else{ctx.fillStyle='rgba(214,206,190,0.55)';ctx.fillRect(-.55,-4.5,1.1,6);}
  ctx.restore();
 }
 // Header: flank rules, club lettering, founding year.
 for(const d of [-1,1]){
  const x0=C+d*35,x1=C+d*100;
  ctx.fillStyle=lin(x0,0,x1,0,[[0,'rgba(240,200,110,0.95)'],[.6,'rgba(200,150,60,0.55)'],[1,'rgba(200,150,60,0)']]);
  ctx.fillRect(Math.min(x0,x1),73.4,Math.abs(x1-x0),1.3);
  ctx.fillStyle=lin(x0,0,x1,0,[[0,'rgba(255,255,255,0.35)'],[1,'rgba(255,255,255,0)']]);
  ctx.fillRect(Math.min(x0,x1)+(d<0?18:0),76.6,Math.abs(x1-x0)-18,.7);
 }
 // Everything below is laid out on the reference grid, scaled 4% about the centre.
 ctx.save();ctx.translate(C,C);ctx.scale(1.04,1.04);ctx.translate(-C,-C);
 ctx.save();ctx.shadowColor='rgba(0,0,0,0.8)';ctx.shadowOffsetY=1;ctx.shadowBlur=2;
 text('SANTOS F.C.',C,100,15.5,lin(0,92,0,108,[[0,'#ffffff'],[.6,'#e6e0d3'],[1,'#a8a092']]),{weight:600,spacing:5.4,italic:true});
 ctx.restore();
 text('DESDE 1912',C,116,8,gold(112,120),{weight:600,spacing:3.8});
 // Hairline gold frame with a faint inner glow.
 const frame=pts=>{
  path(pts);ctx.fillStyle='rgba(255,255,255,0.022)';ctx.fill();
  ctx.save();ctx.shadowColor='rgba(240,180,70,0.35)';ctx.shadowBlur=5;path(pts);ctx.strokeStyle=lin(0,pts[0][1]-4,0,pts[0][1]+64,[[0,'#f5d48a'],[.5,'#b58431'],[1,'#e2b357']]);ctx.lineWidth=1.1;ctx.stroke();ctx.restore();
 };
 frame([[80,127],[214,127],[222,135],[222,177],[214,185],[76,185],[60,160]]);
 frame([[374,127],[240,127],[232,135],[232,177],[240,185],[378,185],[394,160]].map(p=>p));
 frame([[94,321],[218,321],[226,328],[226,353],[218,360],[94,360],[83,340.5]]);
 frame([[360,321],[246,321],[238,328],[238,353],[246,360],[360,360],[371,340.5]]);
 // Weekday band: soft capsule with gold underline fading to the ends.
 ctx.beginPath();ctx.roundRect(60,193,334,24,9);ctx.fillStyle='rgba(255,255,255,0.025)';ctx.fill();ctx.strokeStyle='rgba(255,255,255,0.08)';ctx.lineWidth=1;ctx.stroke();
 ctx.fillStyle=lin(64,0,390,0,[[0,'rgba(201,150,52,0)'],[.5,'rgba(230,180,80,0.55)'],[1,'rgba(201,150,52,0)']]);ctx.fillRect(70,220,314,.9);
 // Legends and gold icons.
 const icon=(draw)=>{ctx.save();ctx.shadowColor='rgba(255,180,60,0.35)';ctx.shadowBlur=3;draw();ctx.restore();};
 icon(()=>{ // heart with pulse trace
  ctx.fillStyle=gold(133,149);ctx.beginPath();ctx.moveTo(97,149);ctx.bezierCurveTo(86,141,87,132.5,92.5,133);ctx.bezierCurveTo(95,133.3,96.5,135,97,136.5);ctx.bezierCurveTo(97.5,135,99,133.3,101.5,133);ctx.bezierCurveTo(107,132.5,108,141,97,149);ctx.fill();
  ctx.strokeStyle='#120e08';ctx.lineWidth=1.3;ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(88,140);ctx.lineTo(93,140);ctx.lineTo(95,136.5);ctx.lineTo(98,144);ctx.lineTo(100,139);ctx.lineTo(106,139);ctx.stroke();
 });
 text('PULSO',113,140,9.5,IVORY,{weight:600,spacing:1.5,align:'left'});
 text('BPM',182,172,9,IVORY,{weight:600,spacing:1,align:'left'});
 icon(()=>{ // footprints
  ctx.fillStyle=gold(132,150);
  for(const [x,y,r] of [[259,142,-.18],[268,139,.18]]){ctx.beginPath();ctx.ellipse(x,y,2.6,5.2,r,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(x+(r<0?-.4:.4),y+7.6,1.9,2.1,0,0,Math.PI*2);ctx.fill();}
 });
 text('PASSOS',279,140,9.5,IVORY,{weight:600,spacing:1.5,align:'left'});
 icon(()=>{ // calendar
  ctx.strokeStyle=gold(333,348);ctx.fillStyle=gold(333,348);ctx.lineWidth=1.4;
  ctx.beginPath();ctx.roundRect(114,334,15,13,2);ctx.stroke();ctx.fillRect(114,334,15,3.2);
  ctx.fillRect(117,331.5,1.6,4);ctx.fillRect(124.4,331.5,1.6,4);
  for(let r=0;r<2;r++)for(let c=0;c<3;c++)ctx.fillRect(116.5+c*4,339.5+r*3.6,2,2);
 });
 icon(()=>{ // battery
  ctx.strokeStyle=gold(335,347);ctx.lineWidth=1.4;ctx.beginPath();ctx.roundRect(265,335,23,11.5,2);ctx.stroke();
  ctx.fillStyle=gold(335,347);ctx.fillRect(288.6,338.3,2.2,5);
  for(let i=0;i<4;i++)ctx.fillRect(267.6+i*5,337.6,3.8,6.3);
 });
 text('SEC',366,246,10,gold(240,252),{weight:600,spacing:1.2,italic:true});
 // Ornament: gold and ivory swash.
 ctx.save();ctx.shadowColor='rgba(255,190,80,0.35)';ctx.shadowBlur=3;
 ctx.beginPath();ctx.moveTo(182,392);ctx.bezierCurveTo(210,381,238,393,271,374);ctx.bezierCurveTo(244,397,212,387,182,392);ctx.fillStyle=lin(182,0,271,0,[[0,'rgba(200,150,60,0)'],[.4,'#d9a443'],[.8,'#ffe3a0'],[1,'#c08a30']]);ctx.fill();
 ctx.beginPath();ctx.moveTo(192,387);ctx.bezierCurveTo(216,378,240,386,266,371);ctx.bezierCurveTo(242,390,216,383,192,387);ctx.fillStyle=lin(192,0,266,0,[[0,'rgba(255,255,255,0)'],[.5,'rgba(245,240,230,0.85)'],[1,'rgba(255,255,255,0.4)']]);ctx.fill();
 ctx.restore();
 ctx.restore();
 ctx.restore();
}
// Original gold heraldic emblem (crown, two stars, shield). A placeholder:
// the official club crest is not reproduced; import a licensed PNG instead.
export function drawGoldEmblem(canvas){
 canvas.width=60;canvas.height=66;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 const metal=(y0,y1)=>{const g=ctx.createLinearGradient(0,y0,0,y1);for(const [o,c] of GOLD_STOPS)g.addColorStop(o,c);return g;};
 const star=(cx,cy,r)=>{ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;ctx.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);}ctx.closePath();ctx.fill();};
 ctx.shadowColor='rgba(255,180,60,0.45)';ctx.shadowBlur=3;
 ctx.fillStyle=metal(2,12);star(13,9,4);star(47,9,4);
 // crown
 ctx.beginPath();ctx.moveTo(20,13);ctx.lineTo(21,4);ctx.lineTo(25.5,9);ctx.lineTo(30,2.5);ctx.lineTo(34.5,9);ctx.lineTo(39,4);ctx.lineTo(40,13);ctx.closePath();ctx.fill();
 for(const x of [21,30,39]){ctx.beginPath();ctx.arc(x,x===30?2.5:4,1.4,0,Math.PI*2);ctx.fill();}
 // shield
 const shield=()=>{ctx.beginPath();ctx.moveTo(10,16);ctx.lineTo(50,16);ctx.lineTo(50,38);ctx.bezierCurveTo(50,52,40,59,30,64);ctx.bezierCurveTo(20,59,10,52,10,38);ctx.closePath();};
 shield();ctx.fillStyle=metal(16,64);ctx.fill();ctx.shadowBlur=0;
 ctx.save();ctx.translate(30,40);ctx.scale(.84,.84);ctx.translate(-30,-40);shield();ctx.restore();
 ctx.fillStyle='#120d06';ctx.fill();
 // inner field: chevron and three pellets, engraved in gold
 ctx.save();ctx.translate(30,40);ctx.scale(.84,.84);ctx.translate(-30,-40);shield();ctx.clip();ctx.restore();
 ctx.strokeStyle=metal(20,60);ctx.lineWidth=3.2;ctx.lineJoin='miter';ctx.beginPath();ctx.moveTo(13,52);ctx.lineTo(30,34);ctx.lineTo(47,52);ctx.stroke();
 ctx.fillStyle=metal(20,30);for(const x of [21,30,39]){ctx.beginPath();ctx.arc(x,24.5,2.2,0,Math.PI*2);ctx.fill();}
 ctx.fillRect(14,29,32,1.2);
 return {width:60,height:66};
}

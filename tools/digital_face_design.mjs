// Original hardware-inspired dial artwork. No live values are baked into the face.
const styles={
 retro:{title:'FIELD CLASSIC',edition:'LCD / 01',top:'#dae1c9',bottom:'#a0b095',ink:'#26352b',caseHi:'#555e62',caseLo:'#101617',accent:'#d3e4b9'},
 databank:{title:'ULTRA RETRO',edition:'LCD / 02',top:'#ffd081',bottom:'#ce8b2e',ink:'#382508',caseHi:'#42474a',caseLo:'#080b0d',accent:'#f05c39'},
 sport:{title:'TACTICAL',edition:'LCD / 03',top:'#344438',bottom:'#161e16',ink:'#d6e3a9',caseHi:'#4d5249',caseLo:'#111610',accent:'#c0d695'},
 led:{title:'NIGHT DRIVE',edition:'LED / 04',top:'#321419',bottom:'#150609',ink:'#ff5445',caseHi:'#453e45',caseLo:'#100c13',accent:'#ff5445'},
 minimal:{title:'MONO SYSTEM',edition:'DIGITAL / 05',top:'#1b242e',bottom:'#10151c',ink:'#f1f3f5',caseHi:'#58616d',caseLo:'#131820',accent:'#a4bbd0'}
};
export function drawDigitalFace(canvas,name){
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

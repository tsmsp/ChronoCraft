// Deterministic, dependency-free Heritage 01 asset generator.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
function makeHeritage(){
const clamp=(v,a=0,b=255)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t,0,1));
const rgb=(a)=>a.map(v=>Math.round(clamp(v)));
const TAU=2*Math.PI;
const gold=[212,174,102], darkGold=[93,64,27], lightGold=[252,230,177];
const font={A:["01110","10001","10001","11111","10001","10001","10001"],C:["01111","10000","10000","10000","10000","10000","01111"],E:["11111","10000","10000","11110","10000","10000","11111"],F:["11111","10000","10000","11110","10000","10000","10000"],G:["01111","10000","10000","10111","10001","10001","01111"],H:["10001","10001","10001","11111","10001","10001","10001"],I:["111","010","010","010","010","010","111"],N:["10001","11001","10101","10011","10001","10001","10001"],O:["01110","10001","10001","10001","10001","10001","01110"],R:["11110","10001","10001","11110","10100","10010","10001"],T:["11111","00100","00100","00100","00100","00100","00100"],D:["11110","10001","10001","10001","10001","10001","11110"],"0":["01110","10001","10011","10101","11001","10001","01110"],"1":["010","110","010","010","010","010","111"]," ":["00","00","00","00","00","00","00"]};
function word(s,scale,y){const cells=[];let pos=0;for(const c of s){const f=font[c];for(let j=0;j<7;j++)for(let i=0;i<f[j].length;i++)if(f[j][i]==="1")cells.push([pos+i,j]);pos+=f[0].length+1;}const start=227-(pos-1)*scale/2;return {cells:new Set(cells.map(([x,y])=>`${x},${y}`)),start,y,scale,width:(pos-1)*scale};}
const words=[word("CHRONOCRAFT",2.2,128),word("HERITAGE",1.35,153),word("EDITION 01",1.3,313)];
function dial(x,y){
 const dx=x-227,dy=y-227,r=Math.hypot(dx,dy),a=Math.atan2(dx,-dy);
 if(r>=226)return [0,0,0,255];
 let c;
 if(r>207){
   const metal=0.5+0.26*Math.cos(a+0.8)+0.15*Math.cos(2*a-0.5);
   c=mix([13,20,18],[89,104,90],metal);
   if(r>223)c=mix(c,[0,0,0],(r-223)/3);
   else if(r>221)c=mix(darkGold,gold,metal);
   else if(r>219)c=mix([42,32,16],lightGold,metal);
   else if(r>217)c=mix([12,17,15],[89,95,75],metal);
   else if(r>211)c=mix([6,14,12],[27,48,38],metal);
   else c=mix([31,26,14],gold,metal);
 }else{
   const sun=0.48+0.22*Math.cos(a-0.7)+0.17*Math.cos(2*a+0.6);
   const brush=(Math.sin(a*337)+Math.sin(a*719+0.4)*0.55+Math.sin(a*1199)*0.25)*0.025;
   const radial=1-0.52*Math.pow(r/207,1.8);
   c=mix([5,19,16],[36,105,77],clamp((sun+brush)*radial*1.45,0,1));
   if(r>204)c=mix(c,[4,13,10],0.7);
   const tick=Math.round(a/TAU*60);
   const ta=tick*TAU/60,tx=dx*Math.cos(ta)+dy*Math.sin(ta),tr=dx*Math.sin(ta)-dy*Math.cos(ta);
   const major=tick%5===0;
   if(tr>=(major?193:198)&&tr<203&&Math.abs(tx)<(major?1.4:0.65))c=mix(darkGold,lightGold,major?0.8:0.48);
   const idx=Math.round(a/TAU*12),ia=idx*TAU/12;
   const u=dx*Math.cos(ia)+dy*Math.sin(ia),v=dx*Math.sin(ia)-dy*Math.cos(ia);
   const marker=(q,s)=>s>=164&&s<=189&&Math.abs(q)<(s-164)*0.105+3.8;
   if(marker(u-1.8,v+2.0))c=mix(c,[0,0,0],0.7);
   if(marker(u,v)){
     const w=(v-164)*0.105+3.8;
     c=u<0?mix(darkGold,lightGold,(u+w)/w):mix(gold,darkGold,u/w);
     if(Math.abs(u)<1.1&&v>168&&v<185)c=[235,228,192];
     if(v>187.5)c=mix(c,lightGold,0.65);
     if(v<165.4)c=mix(c,darkGold,0.65);
   }
   for(const w of words){if(x>=w.start&&x<w.start+w.width&&y>=w.y&&y<w.y+7*w.scale&&w.cells.has(`${Math.floor((x-w.start)/w.scale)},${Math.floor((y-w.y)/w.scale)}`))c=mix(gold,lightGold,0.65);}
   if(r<8.2)c=r>6.8?mix(darkGold,gold,0.8):[11,29,22];
 }
 return [...rgb(c),255];
}
function hand(kind,w,h,px,py){
 return (x,y)=>{
 const u=x-px,v=y-py;
 let c=null;
 if(kind==="second"){
   if(Math.abs(u)<1.15&&v>-188&&v<28)c=mix(darkGold,lightGold,(u+1.15)/2.3);
   if(Math.hypot(u,v-21)<4.5)c=gold;
 }else{
   const length=kind==="hour"?121:174,half=kind==="hour"?8:5.7;
   if(v>=-length&&v<=17){
     const span=v< -length+20?half*(v+length)/20: v>1?half*(1-(v-1)/26):half;
     if(Math.abs(u)<=span){
       c=u<0?mix(darkGold,lightGold,(u+span)/Math.max(span,0.01)):mix(gold,darkGold,u/Math.max(span,0.01));
       if(Math.abs(u)<half*0.27&&v>-length+24&&v<-12)c=[231,227,199];
       if(Math.abs(u)>span-0.8)c=darkGold;
     }
   }
 }
 const r=Math.hypot(u,v);
 if(r<5.3)c=r>4?darkGold:mix(gold,lightGold,clamp((u+4)/8,0,1));
 if(kind==="second"&&r<2.1)c=[73,52,26];
 return c?[...rgb(c),255]:[0,0,0,0];
 };
}
function render(w,h,pixel,ss=2){
 const out=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let r=0,g=0,b=0,a=0;
 for(let j=0;j<ss;j++)for(let i=0;i<ss;i++){const p=pixel(x+(i+0.5)/ss,y+(j+0.5)/ss);const f=p[3]/255;r+=p[0]*f;g+=p[1]*f;b+=p[2]*f;a+=f;}
 const k=(y*w+x)*4;if(a){out[k]=Math.round(r/a);out[k+1]=Math.round(g/a);out[k+2]=Math.round(b/a);}out[k+3]=Math.round(a*255/(ss*ss));
 }
 return {w,h,pixels:out};
}
function preview(base,hands){const out=new Uint8Array(base.pixels);const angles=[305,60,194];for(let j=0;j<hands.length;j++){const d=hands[j],a=angles[j]*Math.PI/180,co=Math.cos(a),si=Math.sin(a);for(let y=0;y<454;y++)for(let x=0;x<454;x++){const dx=x+0.5-227,dy=y+0.5-227;const sx=Math.floor(dx*co+dy*si+d.px),sy=Math.floor(-dx*si+dy*co+d.py);if(sx<0||sy<0||sx>=d.w||sy>=d.h)continue;const i=(sy*d.w+sx)*4,k=(y*454+x)*4,f=d.pixels[i+3]/255;if(!f)continue;for(let c=0;c<3;c++)out[k+c]=Math.round(out[k+c]*(1-f)+d.pixels[i+c]*f);}}return {w:454,h:454,pixels:out};}
const base=render(454,454,dial,2);
const hands=[["hour",32,151,16,125],["minute",26,205,13,178],["second",20,224,10,192]].map(([kind,w,h,px,py])=>({...render(w,h,hand(kind,w,h,px,py),3),kind,px,py}));
return [{...base,path:"assets/backgrounds/heritage-dial-emerald-v01.png"},...hands.map(h=>({...h,path:`assets/hands/heritage-hand-${h.kind}-gold-v01.png`})),{...preview(base,hands),path:"assets/previews/heritage-emerald-gold-v01.png"}];
}
function encodePng(img){
 const {w,h,pixels}=img;
 const u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
 const crcTable=Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
 const chunk=(name,data)=>{const t=Array.from(name,c=>c.charCodeAt(0));let crc=0xffffffff;for(const a of [t,data])for(const b of a)crc=crcTable[(crc^b)&255]^(crc>>>8);return [...u32(data.length),...t,...data,...u32((crc^0xffffffff)>>>0)];};
 const raw=new Uint8Array(h*(1+w*4));for(let y=0;y<h;y++){const row=y*(1+w*4);raw[row]=1;for(let x=0;x<w*4;x++){const i=y*w*4+x;raw[row+1+x]=(pixels[i]-(x>=4?pixels[i-4]:0))&255;}}
 // Fixed Huffman DEFLATE with short-distance LZ77 matches. No dependencies.
 const out=[0x78,0x01];let bits=0,nb=0;
 function put(v,n){bits|=v<<nb;nb+=n;while(nb>=8){out.push(bits&255);bits>>>=8;nb-=8;}}
 function rev(v,n){let r=0;for(let i=0;i<n;i++){r=(r<<1)|(v&1);v>>>=1;}return r;}
 function lit(v){if(v<=143)put(rev(48+v,8),8);else if(v<=255)put(rev(400+v-144,9),9);else if(v<=279)put(rev(v-256,7),7);else put(rev(192+v-280,8),8);}
 const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
 const db=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],de=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
 const prev=new Map();const key=i=>(raw[i]<<16)|(raw[i+1]<<8)|raw[i+2];function remember(i){if(i+2<raw.length)prev.set(key(i),i);}
 put(3,3);
 for(let i=0;i<raw.length;){let len=0,dist=0;if(i+2<raw.length){const p=prev.get(key(i));if(p!==undefined&&i-p<=32768){dist=i-p;const max=Math.min(258,raw.length-i);while(len<max&&raw[p+len]===raw[i+len])len++;}}if(len>=3){let l=lb.length-1;while(lb[l]>len)l--;lit(257+l);if(le[l])put(len-lb[l],le[l]);let d=db.length-1;while(db[d]>dist)d--;put(rev(d,5),5);if(de[d])put(dist-db[d],de[d]);for(let j=0;j<len;j++)remember(i+j);i+=len;}else{lit(raw[i]);remember(i);i++;}}
 lit(256);if(nb)out.push(bits&255);
 let aa=1,bb=0;for(const v of raw){aa=(aa+v)%65521;bb=(bb+aa)%65521;}out.push(...u32(((bb<<16)|aa)>>>0));
 return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk("IHDR",[...u32(w),...u32(h),8,6,0,0,0]),...chunk("IDAT",out),...chunk("IEND",[])]);
}
const root = fileURLToPath(new URL('../', import.meta.url));
for (const asset of makeHeritage()) {
  const path = resolve(root, asset.path);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, encodePng(asset));
  console.log(asset.path, asset.w + 'x' + asset.h);
}

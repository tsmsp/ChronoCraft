// Native conversion proof of concept, based on observed legacy descriptors and
// the public GTR2 field schema. No third-party implementation is incorporated.
import { scanDial,legacyIndex,decodeLegacyDial,decodeUIHH,heritageMapping,readZip } from './watch_importer.mjs';


export function createConversionEngine({scanDial,legacyIndex,decodeLegacyDial,decodeUIHH,heritageMapping,readZip}){
function fields(data){
  let p=0;const list=[];
  function v(){let n=0n;for(let i=0;i<10;i++){if(p>=data.length)throw Error('Truncated varint');const b=data[p++];n|=BigInt(b&127)<<BigInt(i*7);if(!(b&128))return n;}throw Error('Oversized varint');}
  while(p<data.length){
    const key=v(),tag=Number(key>>3n),wire=Number(key&7n);if(!tag||tag>1024)throw Error('Invalid field tag');
    let value;if(wire===0)value=v();else if([1,2,5].includes(wire)){const n=wire===2?Number(v()):wire===1?8:4;if(!Number.isSafeInteger(n)||n<0||n>data.length-p)throw Error('Truncated field');value=data.subarray(p,p+n);p+=n;}else throw Error('Unsupported wire type');
    list.push({tag,wire,value});
  }return list;
}
function one(list,tag,wire){const a=list.filter(f=>f.tag===tag);if(a.length!==1||a[0].wire!==wire)throw Error('Expected field '+tag);return a[0].value;}
function number(list,tag){const n=Number(one(list,tag,0));if(!Number.isSafeInteger(n)||n<0||n>0xffffffff)throw Error('Invalid numeric field');return n;}
function sub(list,tag){return fields(one(list,tag,2));}
function exact(list,tags){if(list.length!==tags.length||tags.some(t=>list.filter(f=>f.tag===t).length!==1))throw Error('Unexpected fields');}
function join(parts){const out=new Uint8Array(parts.reduce((n,b)=>n+b.length,0));let p=0;for(const b of parts){out.set(b,p);p+=b.length;}return out;}
function vi(n){if(!Number.isSafeInteger(n)||n<0||n>0xffffffff)throw Error('Invalid unsigned integer');const a=[];while(n>=128){a.push(n%128+128);n=Math.floor(n/128);}a.push(n);return Uint8Array.from(a);}
const num=(tag,n)=>join([vi(tag*8),vi(n)]);
// GTR2 Text.Spacing is a signed long. Encode negative values as the
// documented 64-bit two's-complement varint, not as unsigned 32-bit values.
function signedNum(tag,n){
  if(!Number.isInteger(n)||n < -64||n > 64)throw Error('Invalid signed spacing');
  if(n>=0)return num(tag,n);
  let value=BigInt.asUintN(64,BigInt(n));const bytes=[];
  while(value>=128n){bytes.push(Number(value&127n)|128);value>>=7n;}
  bytes.push(Number(value));return join([vi(tag*8),Uint8Array.from(bytes)]);
}
const msg=(tag,b)=>join([vi(tag*8+2),vi(b.length),b]);
const le=(n)=>{const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n,true);return a;};

// Legacy group 10 stores bitmap clock hands. GTR offsets are relative
// to screen center; target coordinates are absolute (454 / 2).
function signed(list,tag){
  const raw=one(list,tag,0);
  if(raw>0xffffffffn && raw<0xffffffff80000000n)throw Error('Invalid signed offset');
  return Number(BigInt.asIntN(32,raw));
}
function parseAnalog(group,blocks,omitted){
  const fs=fields(group),hands=[];
  for(const [tag,kind] of [[1,'hour'],[2,'minute'],[3,'second']]){
    if(!fs.some(f=>f.tag===tag))continue;
    const hand=sub(fs,tag);
    if(!hand.some(f=>f.tag===5))throw Error('Unsupported '+kind+' hand: bitmap pointer required');
    if(hand.some(f=>f.tag===6))throw Error('Unsupported '+kind+' hand: custom angle sector');
    const image=sub(hand,5);exact(image,[1,2,3]);
    const index=number(image,3),px=number(image,1),py=number(image,2),b=blocks[index];
    const center=hand.some(f=>f.tag===3)?sub(hand,3):null;
    if(center)exact(center,[1,2]);
    const x=227+(center?signed(center,1):0),y=227+(center?signed(center,2):0);
    if(!b||index===0||px>=b.width||py>=b.height||x<0||x>=454||y<0||y>=454||b.width>454||b.height>454)throw Error('Unsupported '+kind+' pointer geometry');
    // For bitmap hands, the legacy vector color and outline are not
    // consumed by the image renderer. Do not label zero/default values as lost.
    for(const f of hand)if(![3,5].includes(f.tag)&&!([1,2].includes(f.tag)&&f.wire===0&&f.value===0n))omitted.push(kind+' hand field '+f.tag);
    const coverTag={hour:5,minute:6,second:4}[kind];
    let cover;
    if(fs.some(f=>f.tag===coverTag)){
      const layer=sub(fs,coverTag);
      exact(layer,[1,2,3]);
      const cx=number(layer,1),cy=number(layer,2),ci=number(layer,3),asset=blocks[ci];
      if(!asset||ci===0||cx+asset.width>454||cy+asset.height>454)throw Error('Unsupported '+kind+' center cover geometry');
      cover={index:ci,x:cx,y:cy};
    }
    hands.push({kind,index,px,py,x,y,...(cover?{cover}:{})});
  }
  if(!hands.some(h=>h.kind==='hour')||!hands.some(h=>h.kind==='minute'))throw Error('Analog hour and minute pointers required');
  for(const f of fs)if(![1,2,3].includes(f.tag)&&!hands.some(h=>h.cover&&{hour:5,minute:6,second:4}[h.kind]===f.tag))omitted.push('analog overlay field '+f.tag);
  return hands;
}
// Legacy Number bounding boxes and target System.Activity bitmap digits.
// Only validated ten-glyph integer fields. Preserve unsupported subfields as omissions.
const metricTypes={battery:1,steps:2,calories:3,pulse:4,distance:6,temperature:8,month:1,day:2,year:0};
const metricDigits={battery:3,steps:5,calories:4,pulse:3,distance:5,temperature:2,month:2,day:2,year:4};
function metricNumber(fs,blocks,kind,extras={}){
  exact(fs,[1,2,3,4,5,6,7,8]);
  const left=number(fs,1),top=number(fs,2),right=number(fs,3),bottom=number(fs,4);
  const align=number(fs,5),spacing=signed(fs,6),base=number(fs,7),count=number(fs,8);
  if(count!==10||base===0||base+10>blocks.length||spacing< -64||spacing>64||left>=right||top>=bottom||right>454||bottom>454)throw Error('Unsupported numeric bounds/font');
  const font=blocks.slice(base,base+10),w=font[0].width,h=font[0].height;
  if(!font.every(b=>b.width===w&&b.height===h))throw Error('Variable-size number font');
  if(w+spacing<=0)throw Error('Invalid overlapping numeric glyphs');
  const extraImages=[extras.decimal,extras.unit,extras.minus].filter(i=>i!==undefined);
  for(const i of [...extraImages,...(extras.noData!==undefined?[extras.noData]:[])])if(!blocks[i]||i===0||blocks[i].height>(kind==='temperature'?h+12:h))throw Error('Unsupported numeric symbol resource');
  const drawHeight=Math.max(h,...extraImages.map(i=>blocks[i].height),...(extras.noData!==undefined?[blocks[extras.noData].height]:[]));
  const maxWidth=metricDigits[kind]*w+(metricDigits[kind]-1)*spacing+extraImages.reduce((sum,i)=>sum+blocks[i].width+spacing,0);
  const horizontal=align&14,vertical=align&112;
  const excessWidth=Math.max(0,maxWidth-(right-left+1)),excessHeight=Math.max(0,drawHeight-(bottom-top+1));
  // Legacy rendering treats the box as an alignment rectangle, not a clip.
  // Keep the relaxation bounded: distance rounding by one pixel, battery
  // by one digit horizontally and up to four pixels vertically.
  const widthTolerance=kind==='battery'?w+spacing:kind==='distance'?1:kind==='temperature'?3:0;
  const heightTolerance=kind==='battery'?4:kind==='temperature'?12:0;
  if(![0,2,4,8].includes(horizontal)||![0,16,32,64].includes(vertical)||(align&~126)||excessWidth>widthTolerance||excessHeight>heightTolerance)throw Error('Unsupported numeric alignment or width');
  const alignment=horizontal===2?0:horizontal===4?2:1;
  const x=Math.max(left,alignment===2?right-maxWidth+1:alignment===1?Math.floor((left+right-maxWidth)/2):left);
  const y=Math.max(top,vertical===32?bottom-drawHeight+1:vertical===16?top:Math.floor((top+bottom-drawHeight)/2));
  if(x<0||y<0||x+maxWidth>454||y+drawHeight>454)throw Error('Numeric field outside canvas');
  return {kind,type:metricTypes[kind],base,count,width:w,height:h,x,y,spacing,alignment,maxWidth,...extras,...(excessWidth||excessHeight?{expanded:true,excessWidth,excessHeight}:{})};
}
function parseMetrics(groups,blocks,omitted){
  const metrics=[];
  function read(groupTag,spec){
    if(!groups.has(groupTag))return;
    const fs=fields(groups.get(groupTag)),handled=new Set();
    for(const [tag,kind,wrapped] of spec){
      if(!fs.some(f=>f.tag===tag))continue;
      try{
        const outer=sub(fs,tag),value=wrapped?sub(outer,1):outer;
        let extras={};
        if(kind==='distance'){
          if(!outer.some(f=>f.tag===3))throw Error('Distance decimal resource required');
          extras.decimal=number(outer,3);
          if(outer.some(f=>f.tag===2)&&number(outer,2)!==0)extras.unit=number(outer,2);
        }
        const metric=metricNumber(value,blocks,kind,extras);
        metrics.push(metric);handled.add(tag);
        if(metric.expanded)omitted.push(kind+' bounding box expanded for '+(kind==='battery'?'100%':'full numeric range')+' (alignment approximate; '+metric.excessWidth+'px horizontal, '+metric.excessHeight+'px vertical)');
        if(wrapped)for(const f of outer)if(!(kind==='distance'?[1,2,3]:[1]).includes(f.tag))omitted.push(kind+' formatting field '+f.tag);
      }catch(error){omitted.push(kind+' digits ('+error.message+')');handled.add(tag);}
    }
    for(const f of fs)if(!handled.has(f.tag)&&!(groupTag===4&&f.tag===12)&&!(groupTag===9&&f.tag===3))omitted.push((groupTag===4?'activity':'battery')+' field '+f.tag);
  }
  read(4,[[2,'calories',false],[3,'pulse',false],[4,'distance',true],[5,'steps',true]]);
  read(9,[[1,'battery',false]]);
  if(groups.has(6)){
    const weather=fields(groups.get(6));
    for(const f of weather)if(f.tag!==2)omitted.push(f.tag===1?'weather icon set (legacy weather-code mapping not established)':'weather field '+f.tag);
    if(weather.some(f=>f.tag===2)){
      try{
        const temp=sub(weather,2),extras={};
        if(temp.some(f=>f.tag===3)){
          const symbols=sub(temp,3);
          for(const [tag,name] of [[2,'minus'],[3,'unit'],[4,'noData']]){
            if(symbols.some(f=>f.tag===tag)){const id=number(symbols,tag);if(id!==0)extras[name]=id;}
          }
          for(const f of symbols)if(![2,3,4].includes(f.tag)&&!(f.tag===1&&f.wire===0&&f.value===0n))omitted.push('temperature symbol field '+f.tag);
        }
        const metric=metricNumber(sub(temp,1),blocks,'temperature',extras);
        metrics.push(metric);
        if(metric.expanded)omitted.push('temperature bounding box expanded (alignment approximate; '+metric.excessWidth+'px horizontal, '+metric.excessHeight+'px vertical)');
        for(const f of temp)if(![1,3].includes(f.tag))omitted.push('temperature field '+f.tag);
      }catch(error){omitted.push('temperature digits ('+error.message+')');}
    }
  }
  return metrics;
}
// Legacy per-image coordinates become cumulative GTR2 Activity.ImageProgress.
// The legacy reference scales pulse over 150 and battery over 150; the
// GTR2 reference uses 250 and 100 respectively. Preserve thresholds as
// closely as possible via transparent slots, not by fixing a sensor value.
function parseProgress(groups,blocks,omitted){
  const result=[];
  for(const [groupTag,tag,kind,targetMax] of [[4,12,'pulse',250],[9,3,'battery',100]]){
    if(!groups.has(groupTag))continue;
    const fs=fields(groups.get(groupTag));
    if(!fs.some(f=>f.tag===tag))continue;
    try{
      const layer=sub(fs,tag),base=number(layer,1);
      const coords=layer.filter(f=>f.tag===2).map(f=>{if(f.wire!==2)throw Error('Invalid progress coordinate');const p=fields(f.value);exact(p,[1,2]);return {x:number(p,1),y:number(p,2)};});
      const count=coords.length;
      if(layer.some(f=>![1,2].includes(f.tag))||count<2||count>16||base===0||base+count>blocks.length)throw Error('Unsupported progress set');
      if(coords.some((p,i)=>p.x+blocks[base+i].width>454||p.y+blocks[base+i].height>454))throw Error('Progress image outside canvas');
      const targetCount=Math.max(2,Math.round(targetMax*count/150)+1);
      const slots=Array.from({length:targetCount},()=>null);
      for(let i=0;i<count;i++){
        const at=Math.round(i*150/count/targetMax*(targetCount-1));
        if(at>=targetCount)continue;
        if(slots[at]!==null)throw Error('Overlapping progress thresholds');
        slots[at]={index:base+i,...coords[i]};
      }
      result.push({kind,type:metricTypes[kind],targetMax,slots});
      omitted.push(kind+' graphic thresholds approximated from legacy scale; verify on watch');
    }catch(error){omitted.push(kind+' graphic ('+error.message+')');}
  }
  return result;
}
// Calendar fields are dynamic. Month names are indexed 1–12 by the
// target's image-per-value mode; weekday uses the 0–6 single-digit selector.
function calendarImages(fs,blocks,kind,omitted){
  exact(fs,[1,2,3,4]);
  const x=number(fs,1),y=number(fs,2),originalBase=number(fs,3),originalCount=number(fs,4);
  const count=kind==='month name'?12:7;
  if(originalBase===0||originalBase+originalCount>blocks.length||
    (kind==='month name'?originalCount!==12:![7,14,21].includes(originalCount)))throw Error('Unsupported calendar image set');
  // The legacy non-Chinese renderer selects the last seven images for
  // multilingual weekday sets. Preserve that subset, not a guessed translation.
  const base=originalBase+originalCount-count;
  const images=blocks.slice(base,base+count);
  const width=Math.max(...images.map(b=>b.width)),height=Math.max(...images.map(b=>b.height));
  if(x+width>454||y+height>454)throw Error('Calendar image outside canvas');
  if(originalCount!==count)omitted.push('weekday alternate language images (non-Chinese set retained)');
  return {kind,type:kind==='month name'?1:0,base,count,width,height,x,y,spacing:0,alignment:0,maxWidth:width,pad:false,imageSet:true};
}
function parseCalendar(groups,blocks,omitted){
  const dates=[];
  if(!groups.has(5))return dates;
  const date=fields(groups.get(5));
  for(const f of date)if(![1,2,5].includes(f.tag))omitted.push('calendar field '+f.tag);
  function attempt(kind,fn){try{dates.push(fn());}catch(error){omitted.push(kind+' ('+error.message+')');}}
  if(date.some(f=>f.tag===1)){
    try{
      const md=sub(date,1);
      for(const f of md)if(![1,3,4].includes(f.tag))omitted.push('calendar month/day field '+f.tag);
      if(md.some(f=>f.tag===1)){
        const separate=sub(md,1);
        for(const [tag,kind,padTag] of [[1,'month',3],[3,'day',4]]){
          if(!separate.some(f=>f.tag===tag))continue;
          attempt(kind+' digits',()=>{
            const pad=md.some(f=>f.tag===padTag)?number(md,padTag):0;
            if(pad>1)throw Error('Unknown date padding flag');
            return metricNumber(sub(separate,tag),blocks,kind,{pad:Boolean(pad)});
          });
        }
        if(separate.some(f=>f.tag===2))attempt('month name',()=>calendarImages(sub(separate,2),blocks,'month name',omitted));
        for(const f of separate)if(![1,2,3].includes(f.tag))omitted.push('calendar separate field '+f.tag);
      }
    }catch(error){omitted.push('calendar layout ('+error.message+')');}
  }
  if(date.some(f=>f.tag===2))attempt('weekday',()=>calendarImages(sub(date,2),blocks,'weekday',omitted));
  if(date.some(f=>f.tag===5))attempt('year digits',()=>{
    const year=sub(date,5),line=sub(year,1);
    for(const f of year)if(f.tag!==1)omitted.push('year field '+f.tag);
    let unit;
    if(line.some(f=>f.tag===2)){const id=number(line,2);if(id!==0)unit=id;}
    for(const f of line)if(![1,2].includes(f.tag))omitted.push('year line field '+f.tag);
    return metricNumber(sub(line,1),blocks,'year',{pad:false,...(unit!==undefined?{unit}:{})});
  });
  return dates;
}
function parseLegacyClock(data){
  const blocks=scanDial(data),index=legacyIndex(data,blocks);
  if(!index||index.resolution!==454||data[16]!==40)throw Error('Only indexed GTR 47 mm / 454x454 legacy format is supported in this proof of concept');
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength),length=v.getUint32(56,true);
  if(v.getUint32(60,true)!==64||!length||64+length>=blocks[0].offset)throw Error('Invalid legacy descriptor');
  const desc=fields(data.subarray(64,64+length)),meta=sub(desc,1);exact(meta,[1,2]);
  const total=number(meta,1),start=64+length,tableEnd=start+total+4*blocks.length;
  if(number(meta,2)!==blocks.length||tableEnd+index.alignment!==blocks[0].offset)throw Error('Descriptor/resource mismatch');
  let cursor=0;const groups=new Map();
  for(const f of desc.filter(f=>f.tag!==1)){
    if(f.wire!==2||groups.has(f.tag))throw Error('Unexpected descriptor');
    const g=fields(f.value);exact(g,[1,2]);const offset=number(g,1),len=number(g,2);
    if(offset!==cursor||len===0||offset+len>total)throw Error('Descriptor offsets invalid');
    groups.set(f.tag,data.subarray(start+offset,start+offset+len));cursor+=len;
  }
  if(cursor!==total||!groups.has(2)||(!groups.has(3)&&!groups.has(10)))throw Error('Legacy background or supported clock group missing');
  const bg=fields(groups.get(2)),background=sub(bg,1);exact(background,[1,2,3]);
  if(number(background,1)!==0||number(background,2)!==0||number(background,3)!==0)throw Error('Unsupported background mapping');
  const omitted=[...groups.keys()].filter(k=>![2,3,4,5,6,9,10].includes(k)).map(k=>'legacy group '+k);
  for(const f of bg)if(![1,3].includes(f.tag))omitted.push('background field '+f.tag);
  const metrics=parseMetrics(groups,blocks,omitted);
  const progress=parseProgress(groups,blocks,omitted);
  const dates=parseCalendar(groups,blocks,omitted);
  const hands=groups.has(10)?parseAnalog(groups.get(10),blocks,omitted):[];
  const time=groups.has(3)?fields(groups.get(3)):[],pairs=[];
  for(const [tag,kind] of [[1,'hour'],[2,'minute'],[3,'second']]){
    if(!time.some(f=>f.tag===tag))continue;
    const pair=sub(time,tag);exact(pair,[1,2]);
    const a=sub(pair,1),b=sub(pair,2);exact(a,[1,2,3,4]);exact(b,[1,2,3,4]);
    const x=number(a,1),y=number(a,2),base=number(a,3),count=number(a,4);
    const x2=number(b,1);
    if(count!==10||number(b,4)!==10||number(b,3)!==base||number(b,2)!==y||base+10>blocks.length)throw Error('Unsupported separate digit font or layout: '+kind);
    const font=blocks.slice(base,base+10),w=font[0].width,h=font[0].height,spacing=x2-x-w;
    if(!font.every(g=>g.width===w&&g.height===h)||spacing<0||spacing>64||x2+w>454||y+h>454)throw Error('Unsupported digit geometry: '+kind);
    pairs.push({kind,x,y,base,count:10,width:w,height:h,spacing});
  }
  if(groups.has(3)&&(!pairs.some(p=>p.kind==='hour')||!pairs.some(p=>p.kind==='minute')))throw Error('Digital hour/minute pair required');
  let separator=null;
  if(time.some(f=>f.tag===10)){
    const a=sub(time,10);exact(a,[1,2,3]);const x=number(a,1),y=number(a,2),base=number(a,3),b=blocks[base];
    if(!b||x+b.width>454||y+b.height>454)throw Error('Invalid separator');
    separator={x,y,base};
  }
  for(const f of time)if(![1,2,3,10].includes(f.tag))omitted.push('time field '+f.tag+(f.tag===4?' (AM/PM; output uses 24h)':''));
  return {resolution:454,background:0,pairs,hands,metrics,dates,progress,separator,omitted,blocks};
}
function bitmap(w,h,pixels){return join([Uint8Array.from([66,77,255,255]),le(w),le(h),le(32),le(24),le(1),pixels]);}
function previewBitmap(data,plan){
  const bg=plan.blocks[0],pixels=data.slice(bg.start,bg.end);
  // Transparent background pixels are composited over black, not made
  // opaque with their hidden RGB values. Preserve the source bitmap on export.
  for(let i=0;i<pixels.length;i+=4){
    const a=pixels[i+3];
    if(a!==255)for(let k=0;k<3;k++)pixels[i+k]=Math.round(pixels[i+k]*a/255);
    pixels[i+3]=255;
  }
  function draw(index,x,y){const b=plan.blocks[index];for(let row=0;row<b.height;row++)for(let col=0;col<b.width;col++){
    const a=b.start+(row*b.width+col)*4,j=((y+row)*454+x+col)*4,alpha=data[a+3];
    for(let k=0;k<3;k++)pixels[j+k]=Math.round((data[a+k]*alpha+pixels[j+k]*(255-alpha))/255);
  }}
  // Fixed illustrative values only for the thumbnail, never encoded as
  // constants in the watch face. Firmware System.Activity supplies live data.
  const samples={battery:'68',steps:'6200',calories:'320',pulse:'189',distance:'6.20',temperature:'-3',month:'12',day:'03',year:'2026'};
  for(const p of plan.progress){
    const end=Math.min(p.slots.length-1,Math.floor(Number(samples[p.kind])*(p.slots.length-1)/p.targetMax));
    for(const slot of p.slots.slice(0,end+1))if(slot)draw(slot.index,slot.x,slot.y);
  }
  for(const m of [...plan.metrics,...plan.dates]){
    if(m.imageSet){draw(m.base+(m.kind==='month name'?11:3),m.x,m.y);continue;}
    const sample=m.kind==='temperature'&&m.minus===undefined?'3':samples[m.kind];
    const digits=(m.kind==='month'||m.kind==='day')&&!m.pad?String(Number(sample)):sample;
    const indices=[...digits].map(d=>d==='.'?m.decimal:d==='-'?m.minus:m.base+Number(d));
    if(m.unit!==undefined)indices.push(m.unit);
    const width=indices.reduce((n,i)=>n+plan.blocks[i].width,0)+(indices.length-1)*m.spacing;
    let x=m.x+(m.alignment===2?m.maxWidth-width:m.alignment===1?Math.floor((m.maxWidth-width)/2):0);
    for(const i of indices){draw(i,x,m.y);x+=plan.blocks[i].width+m.spacing;}
  }
  for(const p of plan.pairs){const value={hour:10,minute:8,second:32}[p.kind];draw(p.base+Math.floor(value/10),p.x,p.y);draw(p.base+value%10,p.x+p.width+p.spacing,p.y);}
  if(plan.separator)draw(plan.separator.base,plan.separator.x,plan.separator.y);
  // Render actual rotating bitmap pointers at sample time 10:08:32.
  for(const h of plan.hands){
    const b=plan.blocks[h.index],angle=({hour:10+8/60,minute:8+32/60,second:32}[h.kind])/({hour:12,minute:60,second:60}[h.kind])*2*Math.PI;
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let y=0;y<454;y++)for(let x=0;x<454;x++){
      const dx=x-h.x,dy=y-h.y,sx=Math.round(dx*c+dy*s+h.px),sy=Math.round(-dx*s+dy*c+h.py);
      if(sx<0||sx>=b.width||sy<0||sy>=b.height)continue;
      const a=b.start+(sy*b.width+sx)*4,j=(y*454+x)*4,alpha=data[a+3];
      for(let k=0;k<3;k++)pixels[j+k]=Math.round((data[a+k]*alpha+pixels[j+k]*(255-alpha))/255);
    }
    if(h.cover)draw(h.cover.index,h.cover.x,h.cover.y);
  }
  const out=new Uint8Array(306*306*4);
  for(let y=0;y<306;y++)for(let x=0;x<306;x++){const i=(Math.floor(y*454/306)*454+Math.floor(x*454/306))*4;out.set(pixels.subarray(i,i+4),(y*306+x)*4);}
  return bitmap(306,306,out);
}
// Structural baseline extracted from the owner's original official Heritage ZAB.
// No original bitmap is embedded. This preserves the previous experimental
// header semantics; independent identity and hardware compatibility remain open.
const fromHex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const BASE_DIAL_HEADER='ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff01490000001000000030000000';
const BASE_BACKGROUND='0a0808021204080110011002';
const BASE_SOURCE_HEADER='554948480200ffffffffff01368e00003b00f3240000d7520500ffffffffffff8c31130000ffffff';

function compileDigitalClock(data,referenceDial,{allowPartial=false}={}){
  if(referenceDial!==null&&!heritageMapping(referenceDial,scanDial(referenceDial)))throw Error('Exact Heritage reference layout required');
  return compilePlan(data,parseLegacyClock(data),referenceDial,{allowPartial});
}
function compilePlan(data,plan,referenceDial,{allowPartial=false}={}){
  if(plan.omitted.length&&!allowPartial)throw Error('Conversion would omit: '+plan.omitted.join(', ')+'; explicitly opt in to the partial clock experiment');
  const bitmaps=[previewBitmap(data,plan),data.slice(plan.blocks[0].offset,plan.blocks[0].end)];
  const ids=new Map();
  function add(index){if(ids.has(index))return ids.get(index);const b=plan.blocks[index],rid=bitmaps.length+1;bitmaps.push(data.slice(b.offset,b.end));ids.set(index,rid);return rid;}
  // Preserve each contiguous image set; different counts can share a base.
  const sets=new Map(),setKey=p=>p.base+':'+p.count;
  for(const p of [...plan.pairs,...plan.metrics,...plan.dates]){
    const key=setKey(p);
    if(!sets.has(key)){const rid=bitmaps.length+1;for(let i=0;i<p.count;i++){const b=plan.blocks[p.base+i];bitmaps.push(data.slice(b.offset,b.end));}sets.set(key,rid);}
  }
  const separator=plan.separator?msg(4,join([msg(1,join([num(1,plan.separator.x),num(2,plan.separator.y)])),num(2,add(plan.separator.base))])):null;
  const entries=plan.pairs.map(p=>{
    const lang=join([num(1,2),msg(2,join([num(1,sets.get(setKey(p))),num(2,10)]))]);
    const image=join([num(1,p.x),num(2,p.y),msg(4,lang)]);
    const text=join([msg(1,image),num(3,0),num(4,p.spacing),num(5,1)]);
    return msg(1,join([num(1,{hour:0,minute:1,second:2}[p.kind]),num(2,1),msg(3,text),...(p.kind==='hour'&&separator?[separator]:[])]));
  });
  // Target Time field 2 is analog; Pointer field 4 carries pivot + one-based
  // resource ID. The same shape occurs in the official Heritage sample.
  const pointers=plan.hands.map(h=>{
    const point=join([num(1,h.px),num(2,h.py)]);
    const pointer=join([msg(1,point),num(2,add(h.index))]);
    const fullCircle=Uint8Array.of(0x3d,0,0,0xb4,0x43);
    const cover=h.cover?msg(5,join([msg(1,join([num(1,h.cover.x),num(2,h.cover.y)])),num(2,add(h.cover.index))])):null;
    return msg({hour:1,minute:2,second:3}[h.kind],join([num(1,h.x),num(2,h.y),msg(4,pointer),...(cover?[cover]:[]),fullCircle]));
  });
  const bg=referenceDial===null?fromHex(BASE_BACKGROUND):referenceDial.slice(64,76);
  const time=join([...(entries.length?[msg(1,join(entries))]:[]),...(pointers.length?[msg(2,join(pointers))]:[])]);
  // GTR2 root group 5 = System; System field 3 = repeated Activity.
  // Activity type is the actual sensor selector, field 5 = digit descriptor.
  function metricText(m){
    const language=(id,count)=>join([num(1,2),msg(2,join([num(1,id),num(2,count)]))]);
    const image=join([num(1,m.x),num(2,m.y),msg(4,language(sets.get(setKey(m)),m.count)),...(m.decimal!==undefined?[num(5,add(m.decimal))]:[]),...(m.unit!==undefined?[msg(6,language(add(m.unit),1))]:[]),...(m.minus!==undefined?[num(7,add(m.minus))]:[]),...(m.noData!==undefined?[num(3,add(m.noData))]:[])]);
    return join([msg(1,image),num(3,m.alignment),signedNum(4,m.spacing),num(5,m.pad?1:0),...(m.kind==='month name'?[num(6,1)]:[])]);
  }
  const date=join(plan.dates.map(m=>m.kind==='weekday'?msg(2,join([num(2,1),msg(3,metricText(m))])):msg(1,join([num(1,m.type),num(2,1),msg(3,metricText(m))]))));
  const activity=new Map();
  for(const m of plan.metrics){
    const digit=msg(5,join([num(2,1),msg(3,metricText(m))]));
    if(!activity.has(m.type))activity.set(m.type,[]);
    activity.get(m.type).push(digit);
  }
  for(const p of plan.progress){
    const first=bitmaps.length+1,coords=[];
    for(const slot of p.slots){
      if(slot){const b=plan.blocks[slot.index];bitmaps.push(data.slice(b.offset,b.end));coords.push(msg(1,join([num(1,slot.x),num(2,slot.y)])));}
      else {bitmaps.push(bitmap(1,1,new Uint8Array(4)));coords.push(msg(1,join([num(1,0),num(2,0)])));}
    }
    const graphic=msg(4,join([...coords,msg(2,join([num(1,first),num(2,p.slots.length)])),num(3,1)]));
    if(!activity.has(p.type))activity.set(p.type,[]);
    activity.get(p.type).push(graphic);
  }
  const system=join([...(date.length?[msg(2,date)]:[]),...Array.from(activity,([type,parts])=>msg(3,join([num(1,type),...parts])))]);
  const params=join([bg,time,system]);
  const desc=join([msg(1,join([num(1,params.length),num(2,bitmaps.length+1)])),msg(3,num(2,bg.length)),msg(4,join([num(1,bg.length),num(2,time.length)])),...(system.length?[msg(5,join([num(1,bg.length+time.length),num(2,system.length)]))]:[])]);
  const head=referenceDial===null?fromHex(BASE_DIAL_HEADER):referenceDial.slice(0,48),v=new DataView(head.buffer,head.byteOffset,head.byteLength);
  v.setUint32(36,Math.max(bg.length,time.length,system.length),true);v.setUint32(40,desc.length,true);
  const prefix=join([head,desc,params]),tableEnd=prefix.length+4*bitmaps.length,pad=(4-tableEnd%4)%4;
  let at=pad;const offsets=bitmaps.map(b=>{const offset=at;at+=b.length;return le(offset);});
  const dial=join([prefix,...offsets,new Uint8Array(pad).fill(255),...bitmaps]);
  const result=scanDial(dial);
  if(result.length!==bitmaps.length||result.at(-1).end!==dial.length||!result.every((b,i)=>b.offset-tableEnd===new DataView(offsets[i].buffer).getUint32(0,true)))throw Error('Target resource index validation failed');
  return {dial,report:{experimental:true,deviceValidated:false,sourceModel:'GTR 47 mm',targetModel:'GTR 2',converted:[...plan.pairs.map(p=>p.kind),...plan.hands.flatMap(h=>['analog '+h.kind,...(h.cover?[h.kind+' center cover']:[])]),...plan.metrics.map(m=>m.kind+' digits'),...plan.dates.map(m=>m.imageSet?m.kind+' images':m.kind+' digits'),...plan.progress.map(p=>p.kind+' graphic')],separator:Boolean(plan.separator),omitted:plan.omitted,resources:result.length,referenceIdentityRetained:true}};
}
function encodeRawReference(dial,reference){
  if(reference.length<40||String.fromCharCode(...reference.subarray(0,4))!=='UIHH')throw Error('Invalid UIHH reference');
  // Raw blocks are recognized by the existing decoder; hardware acceptance is not established.
  const chunks=[],head=reference.slice(0,40);
  let p=0;while(p+4096<=dial.length){chunks.push(Uint8Array.of(78),le(4105),le(4096),dial.subarray(p,p+4096));p+=4096;}
  chunks.push(dial.subarray(p));
  const body=join(chunks),v=new DataView(head.buffer,head.byteOffset,head.byteLength);
  v.setUint32(22,40+body.length,true);v.setUint32(32,dial.length,true);
  const source=join([head,body]),decoded=decodeUIHH(source);
  if(decoded.length!==dial.length||!decoded.every((b,i)=>b===dial[i]))throw Error('Target decode round-trip mismatch');
  return source;
}


async function readReferencePackage(bytes){
  const z=await readZip(bytes),member=async n=>{const entries=z.entries.filter(e=>e.name===n);if(entries.length!==1)throw Error('Missing or ambiguous '+n);return z.read(entries[0]);};
  const manifest=JSON.parse(new TextDecoder().decode(await member('manifest.json')));
  if(manifest.configVersion!=='nonOS'||manifest.zpks?.length!==1)throw Error('Use the original Heritage ZAB');
  const dial=await member('dial.bin'),inner=await readZip(await member(manifest.zpks[0].name));
  const entries=inner.entries.filter(e=>e.name==='source.bin');if(entries.length!==1)throw Error('Missing source.bin');
  const source=await inner.read(entries[0]),decoded=decodeUIHH(source);
  if(!heritageMapping(dial,scanDial(dial))||decoded.length!==dial.length||!decoded.every((b,i)=>b===dial[i]))throw Error('Reference layout or source/dial mismatch');
  return {dial,source};
}
function inspectConversionInput(bytes){
  const data=decodeLegacyDial(bytes),{blocks,...plan}=parseLegacyClock(data);
  return {...plan,resources:blocks.length};
}
function finishConversion({dial,report},referenceSource){
  const source=encodeRawReference(dial,referenceSource);
  const b=scanDial(dial)[0],rgba=new Uint8ClampedArray(b.end-b.start);
  for(let i=0;i<rgba.length;i+=4){rgba[i]=dial[b.start+i+2];rgba[i+1]=dial[b.start+i+1];rgba[i+2]=dial[b.start+i];rgba[i+3]=dial[b.start+i+3];}
  return {source,preview:{name:'Converted clock preview',width:b.width,height:b.height,rgba},report:{...report,bytes:source.length,decodedMatchesDial:true}};
}

function convertWatchBinary(bytes,reference,options={}){
  return finishConversion(compileDigitalClock(decodeLegacyDial(bytes),reference===null?null:reference.dial,options),reference===null?fromHex(BASE_SOURCE_HEADER):reference.source);
}
// Direct Studio input, with no fabricated legacy descriptor or intermediate
// file. The same native writer/preview/round-trip checks serve both paths.
function compileStudioAnalog({background,hands}){
  if(!Array.isArray(hands)||hands.length<2)throw Error('Required hand order: hour, minute, optional second');
  return compileStudioNative({background,hands,fields:[]});
}
function compileStudioNative({background,hands,fields=[]}){
  const validImage=(a)=>a&&Number.isInteger(a.width)&&Number.isInteger(a.height)&&a.width>=1&&a.height>=1&&a.width<=454&&a.height<=454&&!(a.width===390&&a.height===390)&&(a.rgba instanceof Uint8Array||a.rgba instanceof Uint8ClampedArray)&&a.rgba.length===a.width*a.height*4;
  if(!validImage(background)||background.width!==454||background.height!==454)throw Error('Studio background must be 454 × 454 RGBA');
  if(!Array.isArray(hands)||(hands.length!==0&&(hands.length<2||hands.length>3||hands[0]?.kind!=='hour'||hands[1]?.kind!=='minute'||(hands.length===3&&hands[2]?.kind!=='second'))))throw Error('Required hand order: hour, minute, optional second');
  function pack(a){
    if(!validImage(a))throw Error('Invalid Studio bitmap');
    const pixels=new Uint8Array(a.rgba.length);
    for(let i=0;i<pixels.length;i+=4){pixels[i]=a.rgba[i+2];pixels[i+1]=a.rgba[i+1];pixels[i+2]=a.rgba[i];pixels[i+3]=a.rgba[i+3];}
    return bitmap(a.width,a.height,pixels);
  }
  if(background.rgba.some((v,i)=>i%4===3&&v!==255))throw Error('Studio background must be opaque');
  const resources=[pack(background)],pointers=[];
  for(const [i,h] of hands.entries()){
    if(!validImage(h)||![h.x,h.y,h.px,h.py].every(Number.isInteger)||h.x<=0||h.x>=454||h.y<=0||h.y>=454||h.px<0||h.px>=h.width||h.py<0||h.py>=h.height)throw Error('Invalid Studio '+h.kind+' pointer geometry');
    resources.push(pack(h));pointers.push({kind:h.kind,index:i+1,x:h.x,y:h.y,px:h.px,py:h.py});
  }
  const pairs=[],metrics=[],dates=[],seen=new Set();
  if(!Array.isArray(fields))throw Error('Invalid Studio digital fields');
  for(const f of fields){
    const kind=f.kind,isTime=['hour','minute','second'].includes(kind),weekday=kind==='weekday',monthName=kind==='monthName';
    const sizes={hour:2,minute:2,second:2,battery:3,steps:5,pulse:3,month:2,day:2,weekday:1,monthName:1};
    if(!Object.hasOwn(sizes,kind)||seen.has(kind))throw Error('Unsupported or duplicate Studio field: '+kind);
    seen.add(kind);
    const count=weekday?7:monthName?12:10,alignment=f.alignment??0,spacing=f.spacing??0;
    if(!Array.isArray(f.glyphs)||f.glyphs.length!==count||!f.glyphs.every(validImage)||![f.x,f.y,spacing,alignment].every(Number.isInteger)||f.x<0||f.y<0||spacing<0||spacing>64||alignment<0||alignment>2)throw Error('Invalid Studio digital field: '+kind);
    const {width,height}=f.glyphs[0];
    if(!f.glyphs.every(g=>g.width===width&&g.height===height))throw Error('Nonuniform glyph dimensions: '+kind);
    if(f.unit&&(!validImage(f.unit)||f.unit.height>height||kind!=='battery'))throw Error('Unsupported unit: '+kind);
    const maxWidth=sizes[kind]*width+(sizes[kind]-1)*spacing+(f.unit?f.unit.width+spacing:0);
    if(f.x+maxWidth>454||f.y+height>454)throw Error('Digital field outside canvas: '+kind);
    const base=resources.length;for(const g of f.glyphs)resources.push(pack(g));
    const unit=f.unit?resources.push(pack(f.unit))-1:undefined;
    const descriptor={kind,x:f.x,y:f.y,base,count,width,height,spacing,alignment,maxWidth,pad:kind==='day'||kind==='month',...(unit===undefined?{}:{unit})};
    if(isTime)pairs.push(descriptor);
    // Month names reuse the writer's existing image-per-value month encoding.
    else if(monthName)dates.push({...descriptor,kind:'month name',type:metricTypes.month,imageSet:true});
    else if(['month','day','weekday'].includes(kind))dates.push({...descriptor,type:kind==='weekday'?0:metricTypes[kind],...(weekday?{imageSet:true}:{})});
    else metrics.push({...descriptor,type:metricTypes[kind]});
  }
  if(seen.has('month')&&seen.has('monthName'))throw Error('Use month digits or month names, not both');
  if(seen.has('hour')!==seen.has('minute')||(!hands.length&&!seen.has('hour'))||(seen.has('second')&&!seen.has('hour')))throw Error('Digital clock requires hour and minute fields');
  pairs.sort((a,b)=>['hour','minute','second'].indexOf(a.kind)-['hour','minute','second'].indexOf(b.kind));
  const data=join(resources),blocks=scanDial(data);
  if(blocks.length!==resources.length||blocks[0].offset!==0||blocks.at(-1).end!==data.length)throw Error('Studio bitmap stream mismatch');
  const plan={resolution:454,background:0,pairs,hands:pointers,metrics,dates,progress:[],separator:null,omitted:[],blocks};
  const result=finishConversion(compilePlan(data,plan,null),fromHex(BASE_SOURCE_HEADER));
  if(result.source.length>2*1024*1024)throw Error('Compiled Studio BIN exceeds 2 MiB transfer limit');
  return {...result,report:{...result.report,sourceModel:'ChronoCraft Studio',targetModel:'GTR 2e'}};
}

return {parseLegacyClock,compileDigitalClock,encodeRawReference,readReferencePackage,inspectConversionInput,convertWatchBinary,compileStudioAnalog,compileStudioNative};
}
export const {parseLegacyClock,compileDigitalClock,encodeRawReference,readReferencePackage,inspectConversionInput,convertWatchBinary,compileStudioAnalog,compileStudioNative}=createConversionEngine({scanDial,legacyIndex,decodeLegacyDial,decodeUIHH,heritageMapping,readZip});

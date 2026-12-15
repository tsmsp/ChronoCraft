// Bounded, read-only importer; no archive member is written to disk.
export function crc32(bytes){
  let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;
}
export async function readZip(data){
  const limit=64*1024*1024,v=new DataView(data.buffer,data.byteOffset,data.byteLength),u=p=>v.getUint32(p,true),h=p=>v.getUint16(p,true);
  if(data.length<22||data.length>limit)throw Error('Invalid ZIP size');
  let end=-1;for(let i=data.length-22;i>=Math.max(0,data.length-65557);i--)if(u(i)===0x06054b50&&i+22+h(i+20)===data.length){end=i;break;}
  if(end<0)throw Error('ZIP directory not found');
  const n=h(end+10),start=u(end+16);if(h(end+4)||h(end+6)||h(end+8)!==n||n>512||start+u(end+12)!==end)throw Error('Unsupported ZIP directory');
  let p=start,total=0;const entries=[],names=new Set();
  for(let i=0;i<n;i++){
    if(p+46>end||u(p)!==0x02014b50)throw Error('Invalid ZIP entry');
    const flags=h(p+8),method=h(p+10),crc=u(p+16),packed=u(p+20),length=u(p+24),nl=h(p+28),xl=h(p+30),cl=h(p+32),local=u(p+42);
    if(p+46+nl+xl+cl>end||local+30>start||u(local)!==0x04034b50||h(p+34))throw Error('Invalid ZIP entry bounds');
    const decode=(a,b)=>new TextDecoder().decode(data.subarray(a,b)).replace(/^\/+/,'');
    const name=decode(p+46,p+46+nl),offset=local+30+h(local+26)+h(local+28);
    if(!name||name.includes('\\')||name.includes('\0')||name.split('/').includes('..')||names.has(name)||name!==decode(local+30,local+30+h(local+26))||h(local+8)!==method||h(local+6)!==flags||(flags&1)||offset+packed>start||![0,8].includes(method)||length>limit)throw Error('Unsupported or unsafe ZIP member');
    names.add(name);total+=length;if(total>limit)throw Error('ZIP expansion limit exceeded');entries.push({name,method,crc,packed,length,offset});p+=46+nl+xl+cl;
  }
  if(p!==end)throw Error('Unexpected ZIP directory data');
  return {entries,async read(e){
    const raw=data.subarray(e.offset,e.offset+e.packed);let bytes;
    if(e.method===0)bytes=raw;
    else{
      if(typeof DecompressionStream==='undefined')throw Error('Use current Chrome for compressed ZIP');
      const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let n=0;const chunks=[];
      try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>e.length||n>limit){await reader.cancel();throw Error('ZIP expansion exceeds declared size');}chunks.push(value);}}finally{reader.releaseLock();}
      bytes=new Uint8Array(n);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
    }
    if(bytes.length!==e.length||crc32(bytes)!==e.crc)throw Error('ZIP CRC/size mismatch: '+e.name);return bytes;
  }};
}
export function decodeUIHH(data){
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
  if(data.length<40||String.fromCharCode(...data.subarray(0,4))!=='UIHH'||v.getUint16(4,true)!==2)throw Error('Unsupported UIHH header');
  const total=v.getUint32(32,true);if(!total||total>64*1024*1024)throw Error('Invalid UIHH output size');
  const out=new Uint8Array(total);let p=40,o=0;
  while(o+4096<=total){
    if(p+9>data.length)throw Error('Truncated block');const flag=data[p],packed=v.getUint32(p+1,true),size=v.getUint32(p+5,true),end=p+packed,start=o;
    p+=9;if(![78,79].includes(flag)||size!==4096||packed<9||end>data.length)throw Error('Invalid block');
    if(flag===78){if(end-p!==4096)throw Error('Invalid raw block');out.set(data.subarray(p,end),o);o+=4096;p=end;continue;}
    while(o-start<4096){
      if(p+4>end)throw Error('Truncated control word');const ctrl=v.getUint32(p,true);p+=4;if(!(ctrl>>>31))throw Error('Invalid control word');
      for(let bit=0;bit<31&&o-start<4096;bit++){
        if(p>=end)throw Error('Truncated token');if(!((ctrl>>>bit)&1)){out[o++]=data[p++];continue;}
        let word=0;for(let j=0;j<4&&p+j<end;j++)word=(word|(data[p+j]<<(8*j)))>>>0;
        let width,dist,length;
        if((word&3)===0){width=1;dist=(word&255)>>>2;length=3;}
        else if((word&3)===1){width=2;dist=(word&65535)>>>2;length=3;}
        else if((word&3)===2){width=2;dist=(word&65535)>>>6;length=((word>>>2)&15)+3;}
        else if((word&127)===3){width=4;dist=word>>>15;length=((word>>>7)&255)+3;}
        else{width=3;dist=(word&0xffffff)>>>7;length=((word>>>2)&31)+2;}
        if(p+width>end||dist<1||dist>o-start||o-start+length>4096)throw Error('Invalid match');p+=width;for(let i=0;i<length;i++){out[o]=out[o-dist];o++;}
      }
    }
    if(p!==end)throw Error('Unexpected block remainder');
  }
  if(data.length-p!==total-o)throw Error('Invalid tail');out.set(data.subarray(p),o);return out;
}
export function scanDial(data){
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength),blocks=[];
  for(let p=0;p+24<=data.length;){
    if(data[p]!==66||data[p+1]!==77||data[p+2]!==255||data[p+3]!==255){p++;continue;}
    const w=v.getUint32(p+4,true),h=v.getUint32(p+8,true),end=p+24+w*h*4;
    if(!w||!h||w>1024||h>1024||end>data.length||v.getUint32(p+12,true)!==32||v.getUint32(p+16,true)!==24||v.getUint32(p+20,true)!==1){p++;continue;}
    blocks.push({offset:p,width:w,height:h,start:p+24,end});if(blocks.length>512)throw Error('Too many resources');p=end;
  }return blocks;
}
// Observed legacy HMDIAL format: QuickLZ frames without the 40-byte UIHH envelope.
export function decodeLegacyDial(bytes){
  if(bytes.length>64*1024*1024)throw Error('Legacy input limit exceeded');
  // Some distributions already contain the unpacked HMDIAL payload.
  // Accept it only when the existing resource index validates every offset.
  if(String.fromCharCode(...bytes.subarray(0,6))==='HMDIAL'){
    if(!legacyIndex(bytes,scanDial(bytes)))throw Error('Unpacked HMDIAL detected; resource index variant not supported');
    return bytes;
  }
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let p=0,n=0;
  while(p+9<=bytes.length){
    const flag=bytes[p],packed=v.getUint32(p+1,true),size=v.getUint32(p+5,true);
    if(![78,79].includes(flag)||size!==4096||packed<9||packed>bytes.length-p)break;
    p+=packed;n++;if(n*4096>64*1024*1024)throw Error('Legacy output limit exceeded');
  }
  const tail=bytes.length-p,total=n*4096+tail;
  if(!n||tail>=4096||total>64*1024*1024)throw Error('Invalid legacy frame stream');
  // Build an in-memory adapter for the existing decoder, not an installable package.
  const wrapped=new Uint8Array(bytes.length+40);wrapped.set([85,73,72,72,2,0]);new DataView(wrapped.buffer).setUint32(32,total,true);wrapped.set(bytes,40);
  const dial=decodeUIHH(wrapped);
  if(!legacyIndex(dial,scanDial(dial)))throw Error('Legacy HMDIAL resource index not recognized');
  return dial;
}
export function legacyIndex(data,blocks){
  if(data.length<64||String.fromCharCode(...data.subarray(0,6))!=='HMDIAL'||blocks.length<2||blocks.at(-1).end!==data.length)return null;
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
  // The index is followed by 1–3 FF alignment bytes in observed files.
  // Validate every offset and the full contiguous resource extent.
  let alignment=null;
  for(let pad=0;pad<=3;pad++){
    const end=blocks[0].offset-pad,start=end-blocks.length*4;
    if(start<64||!data.subarray(end,blocks[0].offset).every(b=>b===255))continue;
    if(blocks.every((b,i)=>v.getUint32(start+i*4,true)===b.offset-end&&(!i||blocks[i-1].end===b.offset))){alignment=pad;break;}
  }
  if(alignment===null)return null;
  const first=blocks[0],background=first.width===first.height&&[390,454].includes(first.width)?0:null;
  const second=blocks[1],preview=background===0&&second.width===second.height&&[266,306].includes(second.width)?1:null;
  return {background,preview,resourceCount:blocks.length,alignment,resolution:background===0?first.width:null};
}

export function heritageMapping(data,blocks){
  // Exact reference layout only; do not infer unknown data bindings.
  const prefix='ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff014900000010000000300000000a04085510061a02100c2204080c10490a080802120408011001100212470a1508e30110e30122080a040810107d10033d0000b443121608e30110e30122090a05080d10b20110043d0000b4431a1608e30110e30122090a05080a10c00110053d0000b443030000002bb70500d34b12006b971200cbea1200ffffff';
  if(blocks.length!==5||data.length!==1257868||Array.from(data.subarray(0,172),b=>b.toString(16).padStart(2,'0')).join('')!==prefix)return null;
  if(JSON.stringify(blocks.map(b=>[b.offset,b.width,b.height]))!==JSON.stringify([[172,306,306],[374740,454,454],[1199228,32,151],[1218580,26,205],[1239924,20,224]]))return null;
  return {background:1,hands:[{index:2,source:'hour',pivot:{x:16,y:125}},{index:3,source:'minute',pivot:{x:13,y:178}},{index:4,source:'second',pivot:{x:10,y:192}}]};
}
export async function inspectWatchPackage(name,data){
  const packages=[],warnings=[];let budget=96*1024*1024,visited=0,count=0;
  async function visit(label,bytes,depth){
    if(++visited>512||depth>3||(budget-=bytes.length)<0)throw Error('Import expansion limit exceeded');
    const magic=String.fromCharCode(...bytes.subarray(0,4));
    if(magic.startsWith('PK')){
      const z=await readZip(bytes),members=z.entries.filter(e=>!e.name.endsWith('/')&&!e.name.startsWith('__MACOSX/'));
      const dial=members.find(e=>e.name==='dial.bin'),source=members.find(e=>e.name==='source.bin');
      if(dial||source){await visit(label,await z.read(dial??source),depth+1);return;}
      const pngs=[];
      for(const e of members){
        try{
          if(/\.(zip|zab|bin)$/i.test(e.name))await visit(label+' / '+e.name,await z.read(e),depth+1);
          else if(/\.png$/i.test(e.name)){
            const b=await z.read(e);if(b.length<33||b.length>4*1024*1024||![137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)||String.fromCharCode(...b.subarray(12,16))!=='IHDR')throw Error('Invalid PNG header');
            const v=new DataView(b.buffer,b.byteOffset,b.byteLength),width=v.getUint32(16),height=v.getUint32(20);
            if(!width||!height||width>454||height>454)throw Error('PNG outside canvas limit');if(++count>128)throw Error('Asset limit exceeded');
            pngs.push({name:e.name,width,height,png:b});
          }else if(/\.json$/i.test(e.name))warnings.push('Configuration not mapped: '+e.name);
        }catch(err){warnings.push(e.name+': '+err.message);}
      }
      if(pngs.length)packages.push({name:label,kind:'PNG assets',assets:pngs,mapping:null});return;
    }
    const rawLegacy=bytes.length>=9&&[78,79].includes(bytes[0])&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(5,true)===4096;
    const dial=magic==='UIHH'?decodeUIHH(bytes):rawLegacy?decodeLegacyDial(bytes):bytes;if(dial!==bytes&&(budget-=dial.length)<0)throw Error('Decoded data limit exceeded');
    const blocks=scanDial(dial);if(!blocks.length)throw Error('Unknown binary; no supported BGRA resources');
    const mapping=heritageMapping(dial,blocks),legacy=legacyIndex(dial,blocks),assets=[];
    for(const [index,b] of blocks.entries()){
      if(b.width>454||b.height>454){warnings.push(label+': oversized resource '+index);continue;}
      if(++count>128)throw Error('Asset limit exceeded');
      const rgba=new Uint8ClampedArray(b.end-b.start);for(let i=0;i<rgba.length;i+=4){rgba[i]=dial[b.start+i+2];rgba[i+1]=dial[b.start+i+1];rgba[i+2]=dial[b.start+i];rgba[i+3]=dial[b.start+i+3];}
      assets.push({name:'Resource '+index,index,width:b.width,height:b.height,rgba});
    }
    if(assets.length)packages.push({name:label,kind:mapping?'Known Heritage layout':legacy?'HMDIAL indexed resources':'Recovered BGRA resources',assets,mapping,legacy,original:rawLegacy&&legacy?bytes.slice():null});
  }
  await visit(name,data,0);if(!packages.length)throw Error('No supported resources found'+(warnings.length?': '+warnings[0]:''));return {packages,warnings};
}

// Collection intake is independent of asset recovery and editor layer limits.
// Preserve complete input members, including unsupported binaries, without claiming compatibility.
export async function collectWatchFiles(name,data){
  const packages=[],warnings=[];let budget=128*1024*1024,visited=0;
  async function visit(label,bytes,depth){
    if(++visited>512||depth>3||(budget-=bytes.length)<0)throw Error('Collection expansion limit exceeded');
    const filename=label.split(' / ').at(-1).split('/').at(-1);
    const ext=filename.toLowerCase().split('.').at(-1);
    if(ext==='bin'){
      if(!bytes.length)throw Error('Empty BIN');
      if(packages.length>=128)throw Error('Collection file limit reached');
      packages.push({name:label,filename,format:'BIN',original:bytes.slice()});return;
    }
    if(!['zip','zab'].includes(ext))throw Error('Unsupported file extension');
    const z=await readZip(bytes),members=z.entries.filter(e=>!e.name.endsWith('/')&&!e.name.startsWith('__MACOSX/'));
    // A ZAB is an entire package; do not expose its internal dial as a separately installable BIN.
    if(ext==='zab'||(members.some(e=>e.name==='manifest.json')&&members.some(e=>e.name==='dial.bin')&&members.some(e=>/\.zip$/i.test(e.name)))){
      if(packages.length>=128)throw Error('Collection file limit reached');
      packages.push({name:label,filename,format:ext==='zab'?'ZAB':'ZIP package',original:bytes.slice()});return;
    }
    for(const e of members){
      if(!/\.(bin|zip|zab)$/i.test(e.name))continue;
      try{await visit(label+' / '+e.name,await z.read(e),depth+1);}catch(err){warnings.push(e.name+': '+err.message);}
    }
  }
  await visit(name,data,0);
  if(!packages.length)throw Error('No compiled BIN or ZAB files found'+(warnings.length?': '+warnings[0]:''));
  return {packages,warnings};
}
export function choosePackagePreview(p){
  const a=p?.assets??[];
  const preferred=p?.legacy?.preview;
  if(preferred!==null&&preferred!==undefined){const v=a.find(x=>x.index===preferred);if(v)return {asset:v,complete:true};}
  if(p?.mapping){const v=a.find(x=>x.index===0&&x.width===306&&x.height===306);if(v)return {asset:v,complete:true};}
  // This size/order is only a candidate preview, not a validated layout.
  const candidate=a.find(x=>x.index===1&&x.width===266&&x.height===266);
  if(candidate)return {asset:candidate,complete:false};
  const fallback=a.find(x=>x.index===p?.legacy?.background&&x.width===x.height&&[390,454].includes(x.width))??a.find(x=>x.width===x.height&&[390,454].includes(x.width));
  return fallback?{asset:fallback,complete:false}:null;
}

export function assessWatchPackage(p){
  const a=p?.assets??[];
  const size=p?.mapping?454:p?.legacy?.resolution??null;
  const candidate=a.find(x=>x.width===x.height&&[390,454].includes(x.width));
  if(size!==null&&size!==454)return {resolution:size,status:'mismatch',label:'Not GTR 2 size — '+size+' × '+size};
  if(size===454)return {resolution:size,status:'unverified',label:'454 × 454 — device compatibility unverified'};
  return {resolution:null,status:'unknown',label:candidate?'Possible '+candidate.width+' × '+candidate.height+' — unverified':'Unknown format / target device'};
}

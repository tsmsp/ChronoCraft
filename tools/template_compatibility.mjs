import {readZip,decodeUIHH,decodeLegacyDial,scanDial,legacyIndex} from './watch_importer.mjs';

const MAX = 64*1024*1024;
const CONTROL = 'bb21658400c82fade206397d83e90c4ea8db59f45b3f6a9466a41986cdd9751d';
const magic = b => String.fromCharCode(...b.subarray(0,4));
const equal = (a,b) => a.length===b.length && a.every((v,i)=>v===b[i]);
const result = (kind, model, resolution, detail, extra={}) => ({kind,model,resolution,detail,hardwareVerified:false,...extra});

async function digest(bytes) {
  if (!globalThis.crypto?.subtle) return null;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes))),b=>b.toString(16).padStart(2,'0')).join('');
}

async function readNativeArchive(bytes) {
  const archive=await readZip(bytes);
  const member=async (zip,name,max=MAX)=>{
    const entry=zip.entries.find(e=>e.name===name);
    if(!entry||entry.length>max)throw Error('Missing or oversized '+name);
    return zip.read(entry);
  };
  const manifest=JSON.parse(new TextDecoder().decode(await member(archive,'manifest.json',65536)));
  if(manifest.configVersion!=='nonOS'||!Array.isArray(manifest.zpks)||manifest.zpks.length!==1)throw Error('Unsupported package manifest; expected one nonOS ZPK');
  const name=manifest.zpks[0]?.name;
  if(typeof name!=='string'||!name)throw Error('Missing ZPK name');
  const dial=await member(archive,'dial.bin');
  const inner=await readZip(await member(archive,name));
  const source=await member(inner,'source.bin');
  const decoded=decodeUIHH(source);
  if(!equal(decoded,dial))throw Error('Source/dial content mismatch');
  return {source,dial};
}

async function nativeInfo(source,dial,archiveVerified) {
  const blocks=scanDial(dial);
  if(!blocks.length)throw Error('No recognized image resources');
  const fullSizes=[...new Set(blocks.filter(b=>b.width===b.height&&[390,454,466,480].includes(b.width)).map(b=>b.width))];
  const resolution=fullSizes.length===1?fullSizes[0]:null;
  const sha256=await digest(source);
  const extra={sha256,resources:blocks.length,archiveVerified,sourceBytes:source.length};
  if(sha256===CONTROL)return result('control','Heritage original',454,'Exact reference BIN; eligible for experimental installation.',extra);
  if(resolution===454)return result('native-candidate','GTR 2 / 2e candidate',454,'UIHH v2 decoded successfully; 454 px resource found. Exact device compatibility and installation remain unverified.',extra);
  return result('native-other','UIHH v2 / target unknown',resolution,'Native family detected but a unique 454 px canvas could not be established.',extra);
}

export async function inspectTemplate(bytes) {
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MAX)throw Error('Invalid file size');
  try {
    if(magic(bytes).startsWith('PK')){
      const {source,dial}=await readNativeArchive(bytes);
      return await nativeInfo(source,dial,true);
    }
    if(magic(bytes)==='UIHH')return await nativeInfo(bytes,decodeUIHH(bytes),false);
    const unpacked=String.fromCharCode(...bytes.subarray(0,6))==='HMDIAL';
    if(unpacked||([78,79].includes(bytes[0])&&bytes.length>=9)){
      let dial;
      try { dial=decodeLegacyDial(bytes); }
      catch(error) {
        if(unpacked) return result('unknown','HMDIAL — unpacked',null,error.message+'. Preview recovery alone does not establish conversion support.');
        throw error;
      }
      const index=legacyIndex(dial,scanDial(dial));
      if(index?.resolution===454)return result('convert-47','GTR 1 — 47 mm',454,'Legacy HMDIAL; experimental digital / bitmap analog conversion available. Direct installation not supported.',{resources:index.resourceCount});
      if(index?.resolution===390)return result('convert-42','GTR 1 — 42 mm',390,'Legacy HMDIAL; conversion and scaling required, not implemented.',{resources:index.resourceCount});
      return result('unknown','HMDIAL — legacy',null,'Indexed HMDIAL recognized but target resolution is unknown.',{resources:index?.resourceCount});
    }
    return result('unknown','Unknown model',null,'Unsupported or unidentified binary. Do not install directly.');
  }catch(error){
    return result('unknown','Unknown model',null,error instanceof Error?error.message:String(error));
  }
}

export async function extractNativeSource(bytes) {
  const info=await inspectTemplate(bytes);
  if(!['control','native-candidate'].includes(info.kind))throw Error('Not a recognized 454 px native candidate');
  return magic(bytes).startsWith('PK')?(await readNativeArchive(bytes)).source.slice():bytes.slice();
}

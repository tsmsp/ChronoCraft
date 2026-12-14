// Local CLI. Originals are read only; existing outputs are never overwritten.
import { readFile,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readZip,decodeUIHH,decodeLegacyDial,heritageMapping,scanDial } from './watch_importer.mjs';
import { parseLegacyClock,compileDigitalClock,encodeRawReference,readReferencePackage } from './conversion_engine.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
async function reference(path){return readReferencePackage(await readFile(path));}
async function main(){
  const [command,input,ref,output,...flags]=process.argv.slice(2);
  if(command==='control'&&input&&ref&&!output){
    const {source}=await reference(input);await writeFile(ref,source,{flag:'wx'});console.log(JSON.stringify({kind:'unchanged official source BIN',bytes:source.length,sha256:hash(source),physicalDirectTransferValidated:false},null,2));return;
  }
  if(command==='inspect'&&input&&!ref){
    const raw=await readFile(input),data=decodeLegacyDial(raw),{blocks,...plan}=parseLegacyClock(data);console.log(JSON.stringify({...plan,resources:blocks.length},null,2));return;
  }
  if(command==='convert'&&input&&ref&&output&&flags.every(f=>f==='--allow-partial')){
    const raw=await readFile(input),data=decodeLegacyDial(raw),r=await reference(ref);
    const {dial,report}=compileDigitalClock(data,r.dial,{allowPartial:flags.includes('--allow-partial')});
    const source=encodeRawReference(dial,r.source);
    await writeFile(output,source,{flag:'wx'});console.log(JSON.stringify({...report,bytes:source.length,sha256:hash(source),decodedMatchesDial:true},null,2));return;
  }
  throw Error('Usage: node tools/convert_gtr.mjs control <Heritage.zab> <output.bin> | inspect <legacy.bin> | convert <legacy.bin> <Heritage.zab> <output.bin> [--allow-partial]');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});

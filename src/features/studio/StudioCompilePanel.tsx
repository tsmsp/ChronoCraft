
import {useRef,useState} from 'react';
import {useWatchTransfer} from '../device/transfer-context';
import {saveBin} from '../../services/native-runtime';
import {compileProject} from './studio-compile';
import type {CompiledStudio} from './studio-compile';
import type {Project} from './studio-types';

export function StudioCompilePanel({project,editorBusy}:{project:Project;editorBusy:boolean}){
 const transfer=useWatchTransfer();
 const [compiled,setCompiled]=useState<{project:Project;output:CompiledStudio}|null>(null);
 const [busy,setBusy]=useState('');
 const [message,setMessage]=useState('');
 const [confirmed,setConfirmed]=useState<Project|null>(null);
 const operation=useRef(false);
 const current=compiled?.project===project?compiled.output:null;
 const locked=editorBusy||!!busy||transfer.deviceBusy;
 async function run(label:string,task:()=>Promise<void>){
  if(operation.current||locked)return;operation.current=true;setBusy(label);setMessage('');
  try{await task();}catch(e){setMessage(String(e));}finally{operation.current=false;setBusy('');}
 }
 function compile(){void run('Compiling…',async()=>{
  setCompiled(null);setConfirmed(null);
  const output=await compileProject(project);
  setCompiled({project,output});setMessage('Compiled BIN passed format and SHA-256 validation.');
 });}
 function exportBin(){if(current)void run('Exporting…',async()=>{
  const saved=await saveBin(current.filename,current.prepared.bytes);
  setMessage(saved?'BIN exported.':'Export canceled.');
 });}
 function install(){if(!current||confirmed!==project||!transfer.canInstall||locked||operation.current)return;
  setConfirmed(null);setMessage('');void transfer.onInstall(current.prepared,current.filename,current.thumbnail);
 }
 return <section className="studio-compile">
  <div className="studio-panel-head"><div><h3>Build & install</h3><p>Experimental GTR 2e analog and digital compiler · native UIHH BIN</p></div><button className="primary" disabled={locked} onClick={compile}>{busy||'Compile Watchface'}</button></div>
  <p>Supports ordered analog hands, 24-hour digital clocks, date, weekday, battery, steps and heart rate. Decorative LCD panels are preserved. For 24-hour projects, legacy AM/PM indicators become static 24H labels in the compiled BIN. Native 12-hour mode remains unsupported.</p>
  {compiled&&!current&&<p className="diagnostic">Design changed. Recompile before export or installation.</p>}
  {current&&<div className="studio-compiled-result">
    <img src={current.preview} alt="Preview decoded from compiled BIN at 10:08:32"/>
    <div><h4>{current.filename}</h4><p>{Math.ceil(current.prepared.bytes.length/1024)} KB · Format and SHA-256 checked</p>
    <p>Preserved: {current.preserved.join(', ')}. Preview at 10:08:32; watch rendering not verified.</p>
    {current.warnings.length>0&&<div className="diagnostic" role="status"><strong>Compatibility adjustments:</strong>{current.warnings.map(w=><p key={w}>{w}</p>)}</div>}
    {current.hidden.length>0&&<p>Hidden layers deliberately excluded: {current.hidden.join(', ')}.</p>}
    <p>Uses the existing experimental native header; may replace a previously installed custom face. Verify on the watch.</p>
    <div className="studio-mini-actions"><button className="secondary" disabled={locked} onClick={exportBin}>Export BIN</button></div>
    <label className="partial-opt"><input type="checkbox" checked={confirmed===project} disabled={locked} onChange={e=>setConfirmed(e.target.checked?project:null)}/> I confirm installation of this experimental GTR 2e BIN.</label>
    <button className="primary" disabled={locked||!transfer.canInstall||confirmed!==project} onClick={install}>Install on Watch</button>
    {!transfer.canInstall&&<p>{transfer.installReason||'Device busy. Wait for the current operation.'} Use Watch Library to manage the connection.</p>}</div>
  </div>}
  {message&&<p role="status">{message}</p>}
  {(transfer.transferName||transfer.transferError)&&<div className="transfer-summary" role="status">
   <strong>Last transfer: {transfer.transferName||'Transfer'}{transfer.installed?' — watch acknowledged finalization':''}</strong>
   {transfer.progress&&<><p>{transfer.progress.stage}</p><progress value={transfer.progress.acknowledged} max={transfer.progress.total}/></>}
   {transfer.transferring&&<button className="secondary" disabled={transfer.cancelRequested} onClick={()=>void transfer.onCancel()}>{transfer.cancelRequested?'Cancel requested':'Cancel transfer'}</button>}
   {transfer.transferError&&<p className="diagnostic">{transfer.transferError}</p>}
   {transfer.installed&&<p>Verify the displayed face on the physical watch.</p>}
  </div>}
 </section>;
}

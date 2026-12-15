import { useRef, useState } from 'react';
import type { WatchFace } from '../../domain/watch-face';
import { downloadOriginal, importWatchFaces, previewAsset } from '../../services/watch-import';
import { convertTemplateFile, planTemplateConversion } from '../../services/template-inspection';
import { prepareControlFile } from '../device/prepare-control';
import type { PreparedWatchface } from '../device/prepare-control';
import type { TransferProgress } from '../../services/native-runtime';
import { WatchManager } from './WatchManager';
import type { TransferReceipt } from './transfer-history.mjs';

// Small local thumbnail for transfer history; never a watch-side image.
async function receiptThumbnail(url:string|null):Promise<string|null>{
 if(!url)return null;
 try{
   const img=new Image();img.src=url;await img.decode();
   const canvas=document.createElement('canvas');canvas.width=120;canvas.height=120;
   const ctx=canvas.getContext('2d');if(!ctx)return null;
   ctx.fillStyle='#111';ctx.fillRect(0,0,120,120);
   const scale=Math.min(120/img.naturalWidth,120/img.naturalHeight);
   const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
   ctx.drawImage(img,(120-w)/2,(120-h)/2,w,h);
   const result=canvas.toDataURL('image/jpeg',0.8);
   return result.length<=48000&&result.startsWith('data:image/jpeg;base64,')?result:null;
 }catch{return null;}
}

// Keep raw engine diagnostics, but describe well-known legacy groups in the UI.
const describeOmission = (value: string) => {
  const groups: Record<string,string> = {'4':'Activity / health','5':'Calendar','6':'Weather','7':'Step progress','8':'Status icons','9':'Battery','15':'Day progress','16':'Shortcuts'};
  const match=/^legacy group (\d+)$/.exec(value);
  return match && groups[match[1]] ? groups[match[1]] : value;
};
const labels = {
  control: 'Original Heritage',
  'native-candidate': 'Native candidate',
  'native-other': 'Other native format',
  'convert-47': 'Conversion required',
  'convert-42': 'Scaling required',
  unknown: 'Not supported yet',
} as const;

interface TransferProps {
  deviceId:string|null;
  deviceName:string;
  authenticated:boolean;
  receipts:TransferReceipt[];
  historyWarning:string;
  onRefresh:()=>Promise<void>;
  canInstall: boolean;
  installReason: string;
  deviceBusy: boolean;
  transferring: boolean;
  progress: TransferProgress | null;
  transferName: string;
  transferError: string;
  installed: boolean;
  cancelRequested: boolean;
  onCancel: () => Promise<void>;
  onInstall: (prepared: PreparedWatchface, filename: string, thumbnail:string|null) => Promise<void>;
}

function TemplateActions({face, canInstall, installReason, deviceBusy, onInstall}: Pick<TransferProps,'canInstall'|'installReason'|'deviceBusy'|'onInstall'> & {face: WatchFace}) {
  const [prepared, setPrepared] = useState<PreparedWatchface | null>(null);
  const [thumbnail,setThumbnail]=useState<string|null>(null);
  const [converted, setConverted] = useState<{url:string; omitted:string[]; preserved:string[]} | null>(null);
  const [allowPartial, setAllowPartial] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const native = face.template.kind === 'control' || face.template.kind === 'native-candidate';
  const legacy = face.template.kind === 'convert-47';

  async function prepare() {
    if (pending.current || deviceBusy || (!native && !legacy)) return;
    pending.current = true; setPreparing(true); setError(''); setPrepared(null); setConverted(null); setConfirmed(false);
    try {
      if (native) {
        const candidate=await prepareControlFile(new File([new Uint8Array(face.original)],face.filename));
        setThumbnail(await receiptThumbnail(face.previewUrl));
        setPrepared(candidate);
      } else {
        const plan = await planTemplateConversion(face.filename,face.original);
        if (plan.omitted.length && !allowPartial) {
          setError('Partial conversion would omit: '+plan.omitted.map(describeOmission).join('; ')+'. Enable Allow partial conversion to continue.');
          return;
        }
        const result = await convertTemplateFile(face.filename,face.original,allowPartial);
        const preview = await previewAsset(result.preview);
        const candidate = await prepareControlFile(new File([new Uint8Array(result.source)],'converted-gtr2.bin'));
        setConverted({url:preview,omitted:result.report.omitted,preserved:result.report.converted});
        setThumbnail(await receiptThumbnail(preview));
        setPrepared(candidate);
      }
    } catch (e) { setError(String(e)); }
    finally { pending.current = false; setPreparing(false); }
  }

  if (!native && !legacy) return <div className="template-action-block">
    <strong>Installation unavailable</strong>
    <p>{face.template.kind === 'convert-42' ? 'This 390 px template requires a scaling and conversion engine that is not implemented.' : 'The current decoder cannot convert this template. See File details for the detected format and reason. A recovered image is not an installable watch face.'}</p>
  </div>;

  return <div className="template-action-block">
    {legacy && !prepared && <><p>Built-in GTR 2e conversion. Supports time, bitmap hands, center covers and recognized sensor digits (steps, calories, heart rate, battery, distance) and separate calendar fields (day, month, month name, weekday and year). Other complications may be missing.</p>
      <label className="partial-opt"><input type="checkbox" checked={allowPartial} disabled={preparing || deviceBusy} onChange={e=>setAllowPartial(e.target.checked)}/> Allow partial conversion</label></>}
    {!prepared && <button className="primary action-wide" disabled={preparing || deviceBusy} onClick={()=>void prepare()}>{preparing?'Preparing…':native?'Prepare for installation':'Convert for GTR 2e'}</button>}
    {error && <p className="diagnostic" role="alert">{error}</p>}
    {converted && <><div className="detail-preview"><img src={converted.url} alt="Converted partial time preview"/></div><p>Converted preview · sample date Dec 3, 2026 · 10:08:32 — not hardware verified. Sensor values in the converted preview are illustrative (including pulse 189 and temperature −3). Original preview may show a different time, mode or sensor values.</p><p>Preserved: background, {converted.preserved.join(', ')}.</p>{converted.omitted.length > 0 && <p className="diagnostic">Not converted: {converted.omitted.map(describeOmission).join('; ')}</p>}</>}
    {prepared && <>
      <p className="auth-confirmed" role="status">File ready — format and SHA-256 checked.</p>
      <p>{Math.ceil(prepared.bytes.length/1024)} KB · {prepared.kind === 'control' ? 'Original reference' : 'Experimental candidate'}</p>
      <label className="partial-opt"><input type="checkbox" checked={confirmed} disabled={deviceBusy} onChange={e=>setConfirmed(e.target.checked)}/> I confirm this is intended for GTR 2/2e and accept experimental installation.</label>
      <button className="primary action-wide" disabled={!confirmed || !canInstall || deviceBusy} onClick={()=>{if(!confirmed || !canInstall || deviceBusy)return;setConfirmed(false);void onInstall(prepared,face.filename,thumbnail);}}>Install on Watch</button>
      {!canInstall && <p>{installReason}</p>}
    </>}
  </div>;
}

export function WatchLibrary(transfer: TransferProps) {
  const [items, setItems] = useState<WatchFace[]>([]);
  const [tab,setTab]=useState<'local'|'watch'>('local');
  const [selected, setSelected] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState('all');
  const busyRef = useRef(false);
  const visible = items.filter(p => filter === 'all' || (filter === 'native' ? ['control','native-candidate'].includes(p.template.kind) : filter === 'conversion' ? ['convert-47','convert-42'].includes(p.template.kind) : ['native-other','unknown'].includes(p.template.kind)));
  const face = visible.find(p => p.id === selected);
  const locked = transfer.transferring;

  async function importFiles(files: File[]) {
    if (!files.length || busyRef.current || locked) return;
    busyRef.current = true; setBusy(true); setWarnings([]);
    try {
      const result = await importWatchFaces(files, items);
      setItems(result.items); setWarnings(result.warnings); setFilter('all');
      setSelected(old => old ?? result.items[0]?.id ?? null);
    } catch (error) { setWarnings([String(error)]); }
    finally { busyRef.current = false; setBusy(false); }
  }

  return <section className="library unified-library">
    <div className="section-top"><div><h2>Watch faces</h2><p>Import once. Select a design to prepare, convert or install it.</p></div>
      <button className="primary" hidden={tab==='watch'} disabled={busy || locked} onClick={() => input.current?.click()}>{busy ? 'Importing…' : 'Import ZIP / BIN / ZAB'}</button>
      <input ref={input} type="file" multiple accept=".zip,.bin,.zab" hidden onChange={e=>{const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value='';void importFiles(files);}}/>
    </div>
    {(transfer.transferName || transfer.transferError) && <div className="transfer-summary" role="status">
      <strong>{transfer.transferName || 'Installation'}{transfer.installed ? ' — watch acknowledged finalization' : ''}</strong>
      {transfer.progress && <><p>{transfer.progress.stage}</p><progress max={transfer.progress.total} value={transfer.progress.acknowledged}/><p>{Math.floor(transfer.progress.acknowledged*100/transfer.progress.total)}% data acknowledged</p></>}
      {transfer.transferring && <button className="secondary" disabled={transfer.cancelRequested} onClick={()=>void transfer.onCancel()}>{transfer.cancelRequested?'Cancel requested':'Cancel transfer'}</button>}
      {transfer.transferError && <p className="diagnostic" role="alert">{transfer.transferError}</p>}
      {transfer.installed && <p>Check the actual design on the physical watch.</p>}
    </div>}
    <div className="watch-tabs" role="group" aria-label="Watch face library view"><button className={tab==='local'?'primary':'secondary'} aria-pressed={tab==='local'} disabled={locked} onClick={()=>setTab('local')}>Local Library</button><button className={tab==='watch'?'primary':'secondary'} aria-pressed={tab==='watch'} disabled={locked} onClick={()=>setTab('watch')}>On My Watch</button></div>
    {tab==='watch'?<WatchManager deviceId={transfer.deviceId} deviceName={transfer.deviceName} authenticated={transfer.authenticated} receipts={transfer.receipts} storageWarning={transfer.historyWarning} busy={transfer.deviceBusy} onRefresh={transfer.onRefresh}/>:<>
    <div className="conversion-actions"><label>Target: Amazfit GTR 2e · <select disabled={locked} value={filter} onChange={e=>{setFilter(e.target.value);setSelected(null);}}><option value="all">All templates ({items.length})</option><option value="native">Native candidates</option><option value="conversion">Requires conversion</option><option value="unknown">Unknown / other</option></select></label></div>
    <div className="library-grid">
      <div className="collection" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void importFiles(Array.from(e.dataTransfer.files));}}>
        {!items.length ? <div className="empty"><span className="empty-dial" aria-hidden="true">◷</span><h3>Import watch faces</h3><p>Drop ZIP, BIN or ZAB files here.</p></div> : visible.length===0 ? <p>No templates in this category.</p> :
          <div className="cards">{visible.map(p=><button key={p.id} disabled={locked} className={'watch-card'+(p.id===selected?' selected':'')} onClick={()=>setSelected(p.id)} aria-pressed={p.id===selected}>
            <div className="thumbnail">{p.previewUrl?<img src={p.previewUrl} alt={p.previewKind==='embedded'?'Embedded preview':'Partial preview'}/>:<span>Preview unavailable</span>}</div>
            <strong>{p.filename}</strong><small>{p.format} · {Math.ceil(p.original.length/1024)} KB</small><small>{labels[p.template.kind]}</small>
          </button>)}</div>}
      </div>
      <aside className="detail">
        <h3>Selected watch face</h3>
        {!face ? <p>Select a design to view available actions.</p> : <>
          <div className="detail-preview">{face.previewUrl?<img src={face.previewUrl} alt={face.previewKind+' preview'}/>:<span>Preview unavailable</span>}</div>
          <h4>{face.filename}</h4><p><strong>{labels[face.template.kind]}</strong></p>
          <p>{face.template.model}{face.template.resolution?' · '+face.template.resolution+' × '+face.template.resolution:''}</p>
          <TemplateActions key={face.id} face={face} canInstall={transfer.canInstall} installReason={transfer.installReason} deviceBusy={transfer.deviceBusy} onInstall={transfer.onInstall}/>
          <details className="template-diagnostics"><summary>File details</summary>
            <p>{face.template.detail}</p>
            <p>{face.previewKind==='embedded'?'Embedded preview':face.previewKind==='partial'?'Recovered image, not a complete rendering':'No supported preview recovered'}</p>
            {face.diagnostic && <p className="diagnostic">{face.diagnostic}</p>}
            <p>Header: {Array.from(face.original.subarray(0,16),b=>b.toString(16).padStart(2,'0')).join(' ')}</p>
            <button className="secondary" onClick={()=>downloadOriginal(face)}>Download original</button>
          </details>
        </>}
      </aside>
    </div>
    {warnings.length>0 && <details className="warnings"><summary>{warnings.length} import notice(s)</summary><ul>{warnings.map((w,i)=><li key={i}>{w}</li>)}</ul></details>}
    </>}
  </section>;
}

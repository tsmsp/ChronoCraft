import { useRef, useState } from 'react';
import type { WatchFace } from '../../domain/watch-face';
import { ConversionPanel } from '../conversion/ConversionPanel';
import { downloadOriginal, importWatchFaces } from '../../services/watch-import';

import { extractTemplateFile } from '../../services/template-inspection';
import { saveBin } from '../../services/native-runtime';

const labels = {
  control: 'Original Heritage control',
  'native-candidate': 'Native format candidate',
  'native-other': 'Other / unknown native target',
  'convert-47': 'GTR 47 mm · conversion',
  'convert-42': 'GTR 42 mm · scaling required',
  unknown: 'Unsupported / unidentified',
} as const;

export function WatchLibrary() {
  const [items, setItems] = useState<WatchFace[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState('all');
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const busyRef = useRef(false);
  const face = items.find(p => p.id === selected);
  const visible = items.filter(p => filter === 'all' || (filter === 'native' ? ['control','native-candidate'].includes(p.template.kind) : filter === 'conversion' ? ['convert-47','convert-42'].includes(p.template.kind) : ['native-other','unknown'].includes(p.template.kind)));
  async function exportSource() {
    if (!face || exporting || busy || !['control','native-candidate'].includes(face.template.kind)) return;
    setExporting(true); setExportMessage('');
    try {
      const bytes = await extractTemplateFile(face.filename,face.original);
      const filename = face.filename.replace(/\.(bin|zab|zip)$/i,'').replace(/[^a-z0-9._-]/gi,'_').slice(0,150)+'-original-source.bin';
      setExportMessage(await saveBin(filename,bytes) ? 'Original BIN exported unchanged. Load it in the GTR 2e installer for an experimental transfer.' : 'Export canceled.');
    } catch (e) { setExportMessage(String(e)); }
    finally { setExporting(false); }
  }
  async function importFiles(files: File[]) {
    if (!files.length || busyRef.current) return;
    busyRef.current = true; setBusy(true); setWarnings([]);
    try {
      const result = await importWatchFaces(files, items);
      setItems(result.items); setWarnings(result.warnings);
      setSelected(old => old ?? result.items[0]?.id ?? null);
    } catch (error) { setWarnings([String(error)]); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <section className="library">
    <div className="section-top"><div><h2>Watch faces</h2><p>Original packages · session library</p></div>
      <button className="primary" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Importing…' : 'Import ZIP / BIN / ZAB'}</button>
      <input ref={input} type="file" multiple accept=".zip,.bin,.zab" hidden onChange={e => { const files = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ''; void importFiles(files); }} />
    </div>
    <div className="conversion-actions"><label>Target: Amazfit GTR 2e · <select value={filter} onChange={e=>{setFilter(e.target.value);setSelected(null);setExportMessage('');}}><option value="all">All templates ({items.length})</option><option value="native">Native candidates</option><option value="conversion">Requires conversion</option><option value="unknown">Unknown / other</option></select></label></div>
    <div className="library-grid">
      <div className="collection" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void importFiles(Array.from(e.dataTransfer.files)); }}>
        {!items.length ? <div className="empty"><span className="empty-dial" aria-hidden="true">◷</span><h3>Import a watch face collection</h3><p>Drop ZIP, BIN or ZAB files here. One card per complete package; no manual asset selection.</p></div> :
          visible.length === 0 ? <p>No templates in this category.</p> : <div className="cards">{visible.map(p => <button key={p.id} className={'watch-card' + (p.id === selected ? ' selected' : '')} onClick={() => {setSelected(p.id);setExportMessage('');}} aria-pressed={p.id === selected}>
            <div className="thumbnail">{p.previewUrl ? <img src={p.previewUrl} alt={p.previewKind === 'embedded' ? 'Embedded preview' : 'Partial preview'} /> : <span>Preview unavailable</span>}</div>
            <strong>{p.filename}</strong><small>{p.format} · {Math.ceil(p.original.length / 1024)} KB</small>
            <small>{labels[p.template.kind]}</small></button>)}</div>}
      </div>
      <aside className="detail">
        <h3>Package details</h3>
        {!face ? <p>Select a watch face to inspect it.</p> : <>
          <div className="detail-preview">{face.previewUrl ? <img src={face.previewUrl} alt={face.previewKind + ' preview'} /> : <span>Preview unavailable</span>}</div>
          <h4>{face.filename}</h4><p><strong>{labels[face.template.kind]}</strong></p>
          <p>{face.template.model}{face.template.resolution ? ' · '+face.template.resolution+' × '+face.template.resolution : ''}</p>
          <p>{face.template.detail}</p>
          {face.template.resources !== undefined && <p>{face.template.resources} recognized image resources{face.template.archiveVerified ? ' · source/dial match verified' : ''}</p>}
          {face.template.kind === 'convert-47' && <p>Use the conversion lab below to generate a partial digital BIN, save it, then load it in the installer.</p>}
          {face.template.kind === 'convert-42' && <p>390 px resizing is not yet supported.</p>}
          {['control','native-candidate'].includes(face.template.kind) && <button className="secondary" disabled={exporting || busy} onClick={()=>void exportSource()}>{exporting?'Extracting…':'Export original source BIN…'}</button>}
          {exportMessage && <p role="status">{exportMessage}</p>}
          <p>{face.previewKind === 'embedded' ? 'Embedded preview' : face.previewKind === 'partial' ? 'Recovered background or partial preview, not full rendering.' : 'No supported preview recovered.'}</p>
          {face.diagnostic && <p className="diagnostic">{face.diagnostic}</p>}
          <button className="secondary" onClick={() => downloadOriginal(face)}>Download original</button>
          <p className="fine">Native 454 px candidates can be loaded in Install watch face on GTR 2e for experimental transfer. Candidate classification is not hardware certification.</p>
        </>}
      </aside>
    </div>
    <ConversionPanel face={face} />
    {warnings.length > 0 && <details className="warnings"><summary>{warnings.length} import notice(s)</summary><ul>{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></details>}
  </section>;
}

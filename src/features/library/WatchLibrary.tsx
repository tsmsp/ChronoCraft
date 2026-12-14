import { useRef, useState } from 'react';
import type { WatchFace } from '../../domain/watch-face';
import { ConversionPanel } from '../conversion/ConversionPanel';
import { downloadOriginal, importWatchFaces } from '../../services/watch-import';

export function WatchLibrary() {
  const [items, setItems] = useState<WatchFace[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const face = items.find(p => p.id === selected);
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
    <div className="library-grid">
      <div className="collection" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void importFiles(Array.from(e.dataTransfer.files)); }}>
        {!items.length ? <div className="empty"><span className="empty-dial" aria-hidden="true">◷</span><h3>Import a watch face collection</h3><p>Drop ZIP, BIN or ZAB files here. One card per complete package; no manual asset selection.</p></div> :
          <div className="cards">{items.map(p => <button key={p.id} className={'watch-card' + (p.id === selected ? ' selected' : '')} onClick={() => setSelected(p.id)} aria-pressed={p.id === selected}>
            <div className="thumbnail">{p.previewUrl ? <img src={p.previewUrl} alt={p.previewKind === 'embedded' ? 'Embedded preview' : 'Partial preview'} /> : <span>Preview unavailable</span>}</div>
            <strong>{p.filename}</strong><small>{p.format} · {Math.ceil(p.original.length / 1024)} KB</small>
            <small>{p.compatibility.label}</small></button>)}</div>}
      </div>
      <aside className="detail">
        <h3>Package details</h3>
        {!face ? <p>Select a watch face to inspect it.</p> : <>
          <div className="detail-preview">{face.previewUrl ? <img src={face.previewUrl} alt={face.previewKind + ' preview'} /> : <span>Preview unavailable</span>}</div>
          <h4>{face.filename}</h4><p>{face.compatibility.label}</p>
          <p>{face.previewKind === 'embedded' ? 'Embedded preview' : face.previewKind === 'partial' ? 'Recovered background or partial preview, not full rendering.' : 'No supported preview recovered.'}</p>
          {face.diagnostic && <p className="diagnostic">{face.diagnostic}</p>}
          <button className="secondary" onClick={() => downloadOriginal(face)}>Download original</button>
          <p className="fine">Native conversion and watch transfer remain unvalidated. This is not an install action.</p>
        </>}
      </aside>
    </div>
    <ConversionPanel face={face} />
    {warnings.length > 0 && <details className="warnings"><summary>{warnings.length} import notice(s)</summary><ul>{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></details>}
  </section>;
}

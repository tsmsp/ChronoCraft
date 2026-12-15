import { useMemo, useRef, useState } from 'react';
import { readReferencePackage, inspectConversionInput, convertWatchBinary } from '../../../tools/conversion_engine.mjs';
import type { ReferencePackage, ConversionResult } from '../../../tools/conversion_engine.mjs';
import type { WatchFace } from '../../domain/watch-face';
import { saveBin } from '../../services/native-runtime';
import { previewAsset } from '../../services/watch-import';

function SelectedConversion({ face, reference }: { face: WatchFace; reference: ReferencePackage | null }) {
  const plan = useMemo(() => {
    try {
      if (face.format !== 'BIN') throw new Error('Only recognized legacy GTR 47 mm BINs are convertible in this experiment.');
      return { value: inspectConversionInput(face.original), error: '' };
    } catch (e) { return { value: null, error: String(e) }; }
  }, [face]);
  const [allowPartial, setAllowPartial] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [output, setOutput] = useState<{ result: ConversionResult; url: string } | null>(null);
  const lock = useRef(false);
  async function convert() {
    if (!reference || !plan.value || lock.current || (plan.value.omitted.length && !allowPartial)) return;
    lock.current = true; setBusy(true); setOutput(null); setMessage('');
    try {
      const result = convertWatchBinary(face.original, reference, { allowPartial });
      const url = await previewAsset(result.preview);
      setOutput({ result, url }); setMessage('Desktop binary round-trip passed. Not tested on the watch.');
    } catch (e) { setMessage(String(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  async function save() {
    if (!output || lock.current) return;
    lock.current = true; setBusy(true);
    try {
      const name = face.filename.replace(/\.bin$/i,'').replace(/[\\/\u0000-\u001f\u007f]/g,'_').slice(0,180)+'-gtr2-experimental.bin';
      setMessage(await saveBin(name, output.result.source) ? 'Experimental BIN saved. Load it in Install watch face on GTR 2e to attempt transfer; omitted features will remain absent.' : 'Save canceled.');
    } catch (e) { setMessage(String(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <div className="selected-conversion"><h3>Selected package: {face.filename}</h3>
    {plan.error && <p className="diagnostic">{plan.error}</p>}
    {plan.value && <>
      <p>GTR 47 mm → GTR 2 · {plan.value.pairs.map(p => p.kind).join(', ')} · {plan.value.resources} input resources</p>
      {plan.value.omitted.length > 0 && <><p className="diagnostic">Not mapped: {plan.value.omitted.join('; ')}</p><label className="partial-opt"><input type="checkbox" checked={allowPartial} disabled={busy} onChange={e => { setAllowPartial(e.target.checked); setOutput(null); setMessage(''); }} /> Allow incomplete experimental conversion</label></>}
      <button className="primary" disabled={busy || !reference || (plan.value.omitted.length > 0 && !allowPartial)} onClick={() => void convert()}>Generate experimental BIN</button>
      {!reference && <p>Load the official reference above first.</p>}
    </>}
    {output && <div className="converted-result"><img src={output.url} alt="Reconstructed experimental converted time preview" /><div><p>Partial clock preview · {Math.ceil(output.result.source.length / 1024)} KB · hardware unverified</p><button className="secondary" disabled={busy} onClick={() => void save()}>Save experimental BIN…</button></div></div>}
    {message && <p role="status">{message}</p>}
  </div>;
}

export function ConversionPanel({ face }: { face: WatchFace | undefined }) {
  const [reference, setReference] = useState<ReferencePackage | null>(null);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('No official reference loaded.');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  async function load(file: File | undefined) {
    if (!file || lock.current) return;
    lock.current = true; setBusy(true); setReference(null); setRevision(n => n+1);
    try {
      if (file.size > 64 * 1024 * 1024) throw new Error('Reference exceeds 64 MiB.');
      const r = await readReferencePackage(new Uint8Array(await file.arrayBuffer()));
      setReference(r); setMessage(file.name + ' · source/dial round-trip verified. Direct transfer unverified.');
    } catch (e) { setMessage(String(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  async function control() {
    if (!reference || lock.current) return;
    lock.current = true; setBusy(true);
    try { setMessage(await saveBin('heritage-control.bin', reference.source) ? 'Original source BIN saved unchanged. Test transfer independently.' : 'Save canceled.'); }
    catch (e) { setMessage(String(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className="conversion-panel"><h2>GTR 2 conversion lab</h2><p>Load your original Heritage ZAB and select an imported legacy watch face. This reuses the tested desktop conversion experiment; it does not certify hardware compatibility.</p>
    <div className="conversion-actions"><button className="secondary" disabled={busy} onClick={() => input.current?.click()}>Load official reference ZAB</button><button className="secondary" disabled={busy || !reference} onClick={() => void control()}>Save original control BIN…</button></div>
    <input ref={input} type="file" accept=".zab,.zip" hidden onChange={e => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; void load(f); }} />
    <p role="status">{message}</p>
    {face ? <SelectedConversion key={face.id + ':' + revision} face={face} reference={reference} /> : <p>Import and select a watch face to inspect conversion support.</p>}
  </section>;
}

import { useRef, useState } from 'react';
import { scanNearby } from '../../services/native-runtime';
import type { ScanResult } from '../../services/native-runtime';

export function DevicePanel({ transport }: { transport: string }) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const lock = useRef(false);
  async function scan() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setResult(null); setSelected(null);
    try { setResult(await scanNearby()); }
    catch (e) { setError(String(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  const device = result?.devices.find(d => d.id === selected);
  return <section className="device-panel device-discovery">
    <div className="section-top"><div><h2>Device discovery</h2><p>{transport}</p></div><button className="primary" disabled={busy} onClick={() => void scan()}>{busy ? 'Scanning Bluetooth…' : 'Scan for watches'}</button></div>
    <p>Enable Bluetooth and keep the GTR 2 nearby. Allow Bluetooth access if macOS asks. Discovery only; no pairing, connection or writes.</p>
    {error && <p className="diagnostic" role="alert">{error}</p>}
    {result && <><p role="status">{result.devices.length} named device(s) · {result.unnamed_count} unnamed · {result.read_errors} property errors. Advertising names do not confirm the model.</p>
      {!result.devices.length && <p>No named peripherals found. Check permissions and whether your watch is advertising.</p>}
      <div className="ble-list">{result.devices.map(d => <button key={d.id} className={'ble-device' + (selected === d.id ? ' selected' : '')} aria-pressed={selected === d.id} onClick={() => setSelected(d.id)}><strong>{d.name}</strong><small>{d.candidate ? 'Possible Amazfit / Zepp device' : 'Other peripheral'} · {d.rssi === null ? 'RSSI unavailable' : d.rssi + ' dBm'}</small></button>)}</div>
      {device && <div className="ble-detail"><strong>{device.name} — advertisement details</strong><p>Advertised service UUIDs: {device.advertised_services.join(', ') || 'None reported'}</p><p>Selected candidate only. Model and authentication unverified.</p></div>}
    </>}
    <p className="fine">Watch-face transfer is not implemented. D2 is not passed until a known-good package is installed on the physical watch.</p>
  </section>;
}

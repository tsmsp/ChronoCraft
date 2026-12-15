import { useEffect, useRef, useState } from 'react';
import { scanNearby, connectWatch, watchConnectionStatus, disconnectWatch, cancelBleOperation, inspectWatch, authenticateWatch, installWatchface } from '../../services/native-runtime';
import type { ScanResult, ConnectionReport, TransferProgress } from '../../services/native-runtime';

import { prepareControlFile } from './prepare-control';
import type { PreparedWatchface } from './prepare-control';

export function DevicePanel({ transport, onConnection }: { transport: string; onConnection: (report: ConnectionReport | null) => void }) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [report, setReport] = useState<ConnectionReport | null>(null);
  const [session, setSession] = useState(false);
  const lock = useRef(false);
  const keyInput = useRef<HTMLInputElement>(null);
  const controlInput = useRef<HTMLInputElement>(null);
  const fileLock = useRef(false);
  const pollTask = useRef<Promise<void> | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [fileError, setFileError] = useState('');
  const [control, setControl] = useState<(PreparedWatchface & {name:string}) | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [progress, setProgress] = useState<TransferProgress | null>(null);
  const [installed, setInstalled] = useState(false);
  const [cancelRequested, setCancelRequested] = useState(false);
  const [statusWarning, setStatusWarning] = useState('');
  const device = result?.devices.find(d => d.id === selected);
  function publish(value: ConnectionReport | null) { setReport(value); onConnection(value); }
  // One status request at a time, only while the session is idle.
  // Never enqueue polling behind a scan/connection/read operation.
  useEffect(() => {
    if (!session) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (!alive) return;
      if (!lock.current && !pollTask.current) {
        const task = (async () => {
          try {
            const value = await watchConnectionStatus();
            if (alive) { setReport(value); onConnection(value); setSession(value !== null); setStatusWarning(''); }
          } catch { if (alive) setStatusWarning('Connection status unavailable; retrying.'); }
        })();
        pollTask.current = task;
        try { await task; }
        finally { if (pollTask.current === task) pollTask.current = null; }
      }
      if (alive) timer = setTimeout(() => void poll(), 5000);
    }
    timer = setTimeout(() => void poll(), 5000);
    return () => { alive = false; clearTimeout(timer); };
  }, [session, onConnection]);
  async function operation(label: string, action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(label); setError(''); setCancelRequested(false); setStatusWarning('');
    try { await pollTask.current; await action(); }
    catch (e) { setError(String(e)); }
    finally { lock.current = false; setBusy(''); setCancelRequested(false); }
  }
  function scan() {
    return operation('Scanning Bluetooth…', async () => {
      setResult(null); setSelected(null); publish(null);
      setResult(await scanNearby());
    });
  }
  function connect() {
    if (!device?.candidate || session) return;
    return operation('Connecting…', async () => {
      setSession(true); publish(null);
      const value = await connectWatch(device.id);
      publish(value);
      if (value.link_state === 'disconnected') {
        const actual = await watchConnectionStatus();
        setSession(actual !== null);
      }
    });
  }
  async function cancel() {
    if (cancelRequested) return;
    setCancelRequested(true);
    try { await cancelBleOperation(); }
    catch (e) { setError(String(e)); setCancelRequested(false); }
  }
  function inspect() {
    return operation('Reading device information…', async () => { publish(await inspectWatch()); });
  }
  function authenticate() {
    if (lock.current || report?.link_state !== 'connected' || report.auth_state !== 'not attempted' || !keyInput.current) return;
    const key = keyInput.current.value.trim();
    keyInput.current.value = '';
    if (!/^(?:0x)?[0-9a-f]{32}$/i.test(key)) {
      setError('Enter the 32-digit hexadecimal auth key for your own watch.'); return;
    }
    return operation('Authenticating Huami…', async () => { publish(await authenticateWatch(key)); });
  }
  async function loadControl(file: File | undefined) {
    if (!file || fileLock.current) return;
    fileLock.current = true; setPreparing(true); setFileError('');
    setControl(null); setConfirmed(false); setProgress(null); setInstalled(false);
    try {
      const prepared = await prepareControlFile(file);
      setControl({ name: file.name, ...prepared });
    } catch (e) { setFileError(String(e)); }
    finally { fileLock.current = false; setPreparing(false); }
  }
  function install() {
    if (fileLock.current || !control || !confirmed || statusWarning || report?.link_state !== 'connected' || report.auth_state !== 'authenticated' || report.transfer_attempted) return;
    return operation('Installing watch face…', async () => {
      setProgress(null); setInstalled(false); setConfirmed(false);
      try {
        publish(await installWatchface(control.bytes, control.sha256, setProgress));
        setInstalled(true);
      } catch (e) {
        try { publish(await watchConnectionStatus()); } catch { publish(null); }
        throw e;
      }
    });
  }
  function refresh() {
    return operation('Checking connection…', async () => {
      const value = await watchConnectionStatus();
      publish(value); setSession(value !== null);
    });
  }
  function disconnect() {
    return operation('Disconnecting…', async () => {
      await disconnectWatch();
      setSession(false); publish(null); setResult(null); setSelected(null);
    });
  }
  return <section className="device-panel device-discovery">
    <div className="section-top"><div><h2>Device connection</h2><p>{transport}</p></div><button className="primary" disabled={!!busy || session} onClick={() => void scan()}>Scan for watches</button></div>
    <p>Connect only to your own watch. Keep it nearby; if the phone holds the connection, temporarily turn Bluetooth off in iPhone Settings and try again. Do not unpair or reset the watch.</p>
    <div className="link-status" role="status"><span className={'link-dot ' + (busy ? 'pending' : statusWarning ? 'unknown' : report?.link_state === 'connected' ? 'online' : report?.link_state === 'disconnected' ? 'offline' : 'unknown')} />
      <strong>{cancelRequested ? 'Cancel requested — releasing Bluetooth…' : busy || (statusWarning ? 'Status unknown' : report?.link_state === 'connected' ? 'BLE connected' : report?.link_state === 'disconnected' ? 'Disconnected' : session ? 'Connection status unknown — disconnect before retrying' : 'Not connected')}</strong>
      {(busy === 'Connecting…' || busy === 'Reading device information…' || busy === 'Authenticating Huami…' || busy === 'Installing watch face…') && <button className="secondary" disabled={cancelRequested} onClick={() => void cancel()}>Cancel</button>}
    </div>
    {statusWarning && <p className="diagnostic">{statusWarning}</p>}
    {error && <p className="diagnostic" role="alert">{error}</p>}
    {result && <><p>{result.devices.length} named device(s) · {result.unnamed_count} unnamed · {result.read_errors} property errors.</p>
      <div className="ble-list">{result.devices.map(d => <button key={d.id} disabled={!!busy || session} className={'ble-device' + (selected === d.id ? ' selected' : '')} aria-pressed={selected === d.id} onClick={() => setSelected(d.id)}><strong>{d.name}</strong><small>{d.candidate ? 'Possible Amazfit / Zepp device' : 'Other peripheral'} · {d.rssi === null ? 'RSSI unavailable' : d.rssi + ' dBm'}</small></button>)}</div>
      {device && <div className="ble-detail"><strong>{device.name} — advertised name</strong><p>Advertised service UUIDs: {device.advertised_services.join(', ') || 'None reported'}</p><p>Model identification is not established by advertising alone.</p>
        <button className="primary" disabled={!device.candidate || !!busy || session} onClick={() => void connect()}>Connect to selected watch</button>
      </div>}
    </>}
    {session && <div className="connection-actions"><button className="secondary" disabled={!!busy} onClick={() => void refresh()}>Refresh connection status</button><button className="secondary" disabled={!!busy} onClick={() => void disconnect()}>Disconnect</button><button className="secondary" disabled={!!busy || report?.link_state !== 'connected' || report.notices.some(n => n.startsWith('Information read interrupted'))} onClick={() => void inspect()}>Read device information (optional)</button></div>}
    {report && <div className="connection-report">
      <h3>{report.name}</h3>
      {report.link_state === 'unknown' && <p className="diagnostic">Current connection is unconfirmed. No additional native status probes after timeout. Use Disconnect before reconnecting.</p>}
      <p><strong>BLE link:</strong> {report.link_state} (last checked) · <strong>Huami authentication:</strong> {report.auth_state}</p>
      {report.link_state === 'connected' && report.auth_state === 'not attempted' && <div className="auth-panel">
        <h4>Authenticate your watch</h4><p>Use the existing auth key from your own Zepp-paired watch. No pairing reset, key replacement, or firmware update. Key is not stored.</p>
        <label htmlFor="huami-key">Auth key (32 hexadecimal digits)</label>
        <div className="conversion-actions"><input id="huami-key" ref={keyInput} type="password" autoComplete="off" spellCheck={false} maxLength={34} disabled={!!busy} placeholder="Enter auth key" /><button className="primary" disabled={!!busy} onClick={() => void authenticate()}>Authenticate</button></div>
      </div>}
      {report.link_state === 'connected' && report.auth_state === 'authenticated' && <p className="auth-confirmed" role="status">Authenticated — watch acknowledged the challenge response.</p>}
      {progress && <div className="auth-panel" role="status"><strong>{progress.stage}</strong><progress max={progress.total} value={progress.acknowledged} style={{width:'100%'}}/><p>{Math.floor(progress.acknowledged * 100 / progress.total)}% data acknowledged · {progress.acknowledged.toLocaleString()} / {progress.total.toLocaleString()} bytes</p>{!installed && !busy && <p>Installation not confirmed.</p>}</div>}
      {installed && <p className="auth-confirmed">Watch acknowledged finalization. Confirm the actual design on the physical watch.</p>}
      <dl className="device-info">{Object.entries(report.information).map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value ?? 'Not reported'}</dd></div>)}</dl>
      <p>{report.services.length} cached GATT service(s) from initial connection. Available even if the link later drops; device information is optional.</p>
      {report.notices.map((notice,i) => <p className="diagnostic" key={i}>{notice}</p>)}
      <details><summary>GATT services and characteristic properties (cached)</summary>{report.services.map(service => <div className="gatt-service" key={service.uuid}><strong>{service.uuid}</strong>{service.characteristics.map(characteristic => <p key={characteristic.uuid}>{characteristic.uuid} · {characteristic.properties}</p>)}</div>)}</details>
    </div>}
    <div className="auth-panel install-panel">
      <h4>Install watch face on GTR 2e</h4>
      <p>Choose a GTR 2/2e native template or a ChronoCraft experimental converted BIN. Preparing a file does not send anything to the watch.</p>
      <input ref={controlInput} type="file" accept=".zab,.zip,.bin" hidden onChange={e => {const file=e.currentTarget.files?.[0];e.currentTarget.value='';void loadControl(file);}} />
      <button className="secondary" disabled={!!busy || preparing} onClick={() => controlInput.current?.click()}>{preparing ? 'Validating file…' : 'Load watch face ZIP / ZAB / BIN'}</button>
      {preparing && <p role="status">Preparing file locally — Bluetooth controls remain available.</p>}
      {fileError && <p className="diagnostic" role="alert">{fileError}</p>}
      {control ? <p className="auth-confirmed" role="status">File ready — format and SHA-256 checked. {control.name} · {control.bytes.length.toLocaleString()} bytes · {control.kind === 'control' ? 'Original Heritage' : 'Experimental 454 px candidate'}</p> : !preparing && !fileError && <p>No validated file selected.</p>}
      <label className="partial-opt"><input type="checkbox" checked={confirmed} disabled={!!busy || preparing || !control} onChange={e=>setConfirmed(e.target.checked)} /> I confirm this file is intended for GTR 2/2e or generated by ChronoCraft for this target. I accept that installation and rendering are experimental.</label>
      <button className="primary" disabled={!!busy || preparing || !control || !confirmed || !!statusWarning || report?.name.toLowerCase() !== 'amazfit gtr 2e' || report?.link_state !== 'connected' || report?.auth_state !== 'authenticated' || report?.transfer_attempted} onClick={() => void install()}>Install on Watch</button>
      {report?.transfer_attempted ? <p>Reconnect before another attempt.</p> : report?.link_state !== 'connected' || report?.auth_state !== 'authenticated' || !!statusWarning ? <p>Connect and authenticate the GTR 2e to enable installation.</p> : null}
    </div>
    <p className="fine">Native UIHH v2 candidates and structurally valid converted BINs are experimental. Legacy BINs require conversion. Watch acknowledgement does not establish visual correctness.</p>
  </section>;
}

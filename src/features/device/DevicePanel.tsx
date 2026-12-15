import { useEffect, useRef, useState } from 'react';
import type {ReactNode} from 'react';
import {TransferContext} from './transfer-context';
import { scanNearby, connectWatch, watchConnectionStatus, disconnectWatch, cancelBleOperation, inspectWatch, authenticateWatch, installWatchface } from '../../services/native-runtime';
import type { ScanResult, ConnectionReport, TransferProgress } from '../../services/native-runtime';

import { WatchLibrary } from '../library/WatchLibrary';
import type { PreparedWatchface } from './prepare-control';
import { addReceipt, readReceipts } from '../library/transfer-history.mjs';
import type { TransferReceipt } from '../library/transfer-history.mjs';

export function DevicePanel({ transport, onConnection, libraryVisible=true, children }: { transport: string; onConnection: (report: ConnectionReport | null) => void; libraryVisible?:boolean; children?:ReactNode }) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [report, setReport] = useState<ConnectionReport | null>(null);
  const [session, setSession] = useState(false);
  const lock = useRef(false);
  const keyInput = useRef<HTMLInputElement>(null);
  const pollTask = useRef<Promise<void> | null>(null);
  const [progress, setProgress] = useState<TransferProgress | null>(null);
  const [installed, setInstalled] = useState(false);
  const [transferName, setTransferName] = useState('');
  const [transferError, setTransferError] = useState('');
  const [cancelRequested, setCancelRequested] = useState(false);
  const [statusWarning, setStatusWarning] = useState('');
  const [receipts,setReceipts]=useState<TransferReceipt[]>([]);
  const [historyWarning,setHistoryWarning]=useState('');
  useEffect(()=>{
    try {setReceipts(readReceipts(window.localStorage));}
    catch {setHistoryWarning('Local transfer history could not be loaded.');}
  },[]);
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
          } catch { if (alive) setStatusWarning('Connection status unavailable; use Refresh or Disconnect if it persists.'); }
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
      try {
        const value = await connectWatch(device.id);
        publish(value);
        if (value.link_state !== 'connected') {
          const actual = await watchConnectionStatus();
          setSession(actual !== null);
          if (!actual) {
            setResult(null); setSelected(null);
            setError(value.notices.join(' ') || 'Connection failed. Scan again.');
          } else {
            publish(actual);
            setError(value.notices.join(' ') || 'Connection not confirmed. Disconnect before retrying.');
          }
        }
      } catch (e) {
        // Reconcile with native ownership instead of leaving a phantom session.
        try {
          const actual = await watchConnectionStatus();
          setSession(actual !== null); publish(actual);
          if (!actual) { setResult(null); setSelected(null); }
        } catch {
          setSession(true); setStatusWarning('Native session unknown. Use Disconnect before retrying.');
        }
        throw e;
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
    if (lock.current || statusWarning || report?.link_state !== 'connected' || report.auth_state !== 'not attempted' || !keyInput.current) return;
    const key = keyInput.current.value.trim();
    if (!/^(?:0x)?[0-9a-f]{32}$/i.test(key)) {
      setError('Enter the 32-digit hexadecimal auth key for your own watch.'); return;
    }
    keyInput.current.value = '';
    return operation('Authenticating Huami…', async () => { publish(await authenticateWatch(key)); });
  }
  const canInstall = !busy && !statusWarning && report?.name.toLowerCase() === 'amazfit gtr 2e' && report.link_state === 'connected' && report.auth_state === 'authenticated' && !report.transfer_attempted;
  const installReason = report?.transfer_attempted ? 'Reconnect before another transfer.' : !canInstall ? 'Connect and authenticate your GTR 2e.' : '';
  async function install(prepared: PreparedWatchface, filename: string, thumbnail: string | null) {
    if (lock.current || !canInstall || !selected) { setTransferError('The authenticated session is not ready. Check device status.'); return; }
    const deviceId=selected;
    return operation('Installing watch face…', async () => {
      setTransferName(filename); setTransferError(''); setProgress(null); setInstalled(false);
      try {
        publish(await installWatchface(prepared.bytes, prepared.sha256, setProgress));
        setInstalled(true);
        try {
          setReceipts(addReceipt(window.localStorage,{deviceId,filename:filename.slice(0,300),sha256:prepared.sha256,bytes:prepared.bytes.length,at:new Date().toISOString(),thumbnail}));
          setHistoryWarning('');
        } catch {setHistoryWarning('Transfer acknowledged, but local history could not be saved.');}
      } catch (e) {
        setTransferError(String(e));
        try { publish(await watchConnectionStatus()); } catch { publish(null); }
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
  const transfer={canInstall,installReason,deviceBusy:!!busy,transferring:busy==='Installing watch face…',progress,transferName,transferError,installed,cancelRequested,onCancel:cancel,onInstall:install};
  return <TransferContext.Provider value={transfer}><div hidden={!libraryVisible}><section className="device-panel device-discovery compact-device">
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
    <div className="auth-panel persistent-auth">
      <h4>Auth Key</h4>
      <label htmlFor="huami-key">Existing Zepp key · 32 hexadecimal digits</label>
      <div className="conversion-actions">
        <input id="huami-key" ref={keyInput} type="password" autoComplete="off" spellCheck={false} maxLength={34} disabled={!!busy} placeholder="Paste Auth Key here" />
        <button className="primary" disabled={!!busy || !!statusWarning || report?.link_state !== 'connected' || report?.auth_state !== 'not attempted'} onClick={() => void authenticate()}>Authenticate</button>
      </div>
      <p>{report?.link_state !== 'connected' ? '1. Scan and connect your watch. You can paste your key now.' : report.auth_state === 'authenticated' ? 'Authenticated. The key is not stored.' : report.auth_state === 'not attempted' ? '2. Click Authenticate using the existing key.' : 'Disconnect and reconnect before authenticating again.'}</p>
    </div>
    {report && <div className="connection-report">
      <h3>{report.name}</h3>
      {report.link_state === 'unknown' && <p className="diagnostic">Current connection is unconfirmed. No additional native status probes after timeout. Use Disconnect before reconnecting.</p>}
      <p><strong>BLE link:</strong> {report.link_state} (last checked) · <strong>Huami authentication:</strong> {report.auth_state}</p>
      {report.link_state === 'connected' && report.auth_state === 'authenticated' && <p className="auth-confirmed" role="status">Authenticated — watch acknowledged the challenge response.</p>}
      <details className="device-diagnostics"><summary>Device diagnostics</summary><dl className="device-info">{Object.entries(report.information).map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value ?? 'Not reported'}</dd></div>)}</dl>
      <p>{report.services.length} cached GATT service(s) from initial connection. Available even if the link later drops; device information is optional.</p>
      {report.notices.map((notice,i) => <p className="diagnostic" key={i}>{notice}</p>)}
      <details><summary>GATT services and characteristic properties (cached)</summary>{report.services.map(service => <div className="gatt-service" key={service.uuid}><strong>{service.uuid}</strong>{service.characteristics.map(characteristic => <p key={characteristic.uuid}>{characteristic.uuid} · {characteristic.properties}</p>)}</div>)}</details></details>
    </div>}
  </section>
  <WatchLibrary deviceId={selected} deviceName={report?.name ?? 'Amazfit GTR 2e'} authenticated={!statusWarning && report?.link_state==='connected' && report.auth_state==='authenticated'} receipts={receipts} historyWarning={historyWarning} onRefresh={refresh} canInstall={canInstall} installReason={installReason} deviceBusy={!!busy} transferring={busy === 'Installing watch face…'} progress={progress} transferName={transferName} transferError={transferError} installed={installed} cancelRequested={cancelRequested} onCancel={cancel} onInstall={install} />
  </div>{children}</TransferContext.Provider>;
}

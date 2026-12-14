import { useEffect, useRef, useState } from 'react';
import { scanNearby, connectWatch, watchConnectionStatus, disconnectWatch, cancelBleOperation, inspectWatch } from '../../services/native-runtime';
import type { ScanResult, ConnectionReport } from '../../services/native-runtime';

export function DevicePanel({ transport, onConnection }: { transport: string; onConnection: (report: ConnectionReport | null) => void }) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [report, setReport] = useState<ConnectionReport | null>(null);
  const [session, setSession] = useState(false);
  const lock = useRef(false);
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
      if (!lock.current) {
        lock.current = true;
        try {
          const value = await watchConnectionStatus();
          if (alive) { setReport(value); onConnection(value); setSession(value !== null); setStatusWarning(''); }
        } catch { if (alive) setStatusWarning('Connection status unavailable; retrying.'); }
        finally { lock.current = false; }
      }
      if (alive) timer = setTimeout(() => void poll(), 5000);
    }
    timer = setTimeout(() => void poll(), 5000);
    return () => { alive = false; clearTimeout(timer); };
  }, [session, onConnection]);
  async function operation(label: string, action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(label); setError(''); setCancelRequested(false); setStatusWarning('');
    try { await action(); }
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
      {(busy === 'Connecting…' || busy === 'Reading device information…') && <button className="secondary" disabled={cancelRequested} onClick={() => void cancel()}>Cancel</button>}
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
      <p><strong>BLE link:</strong> {report.link_state} (last checked) · <strong>Huami authentication:</strong> not attempted</p>
      <dl className="device-info">{Object.entries(report.information).map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value ?? 'Not reported'}</dd></div>)}</dl>
      <p>{report.services.length} cached GATT service(s) from initial connection. Available even if the link later drops; device information is optional.</p>
      {report.notices.map((notice,i) => <p className="diagnostic" key={i}>{notice}</p>)}
      <details><summary>GATT services and characteristic properties (cached)</summary>{report.services.map(service => <div className="gatt-service" key={service.uuid}><strong>{service.uuid}</strong>{service.characteristics.map(characteristic => <p key={characteristic.uuid}>{characteristic.uuid} · {characteristic.properties}</p>)}</div>)}</details>
    </div>}
    <p className="fine">Watch-face transfer is not implemented. BLE connection does not establish Huami authentication or format compatibility. D2 remains open.</p>
  </section>;
}

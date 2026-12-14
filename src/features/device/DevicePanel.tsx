import { useRef, useState } from 'react';
import { scanNearby, connectWatch, watchConnectionStatus, disconnectWatch } from '../../services/native-runtime';
import type { ScanResult, ConnectionReport } from '../../services/native-runtime';

export function DevicePanel({ transport, onConnection }: { transport: string; onConnection: (report: ConnectionReport | null) => void }) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [report, setReport] = useState<ConnectionReport | null>(null);
  const [session, setSession] = useState(false);
  const lock = useRef(false);
  const device = result?.devices.find(d => d.id === selected);
  function publish(value: ConnectionReport | null) { setReport(value); onConnection(value); }
  async function operation(label: string, action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(label); setError('');
    try { await action(); }
    catch (e) { setError(String(e)); }
    finally { lock.current = false; setBusy(''); }
  }
  function scan() {
    return operation('Scanning Bluetooth…', async () => {
      setResult(null); setSelected(null); publish(null);
      setResult(await scanNearby());
    });
  }
  function connect() {
    if (!device?.candidate || session) return;
    return operation('Connecting and reading GATT…', async () => {
      setSession(true); publish(null);
      publish(await connectWatch(device.id));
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
    {busy && <p role="status">{busy}</p>}
    {error && <p className="diagnostic" role="alert">{error}</p>}
    {result && <><p>{result.devices.length} named device(s) · {result.unnamed_count} unnamed · {result.read_errors} property errors.</p>
      <div className="ble-list">{result.devices.map(d => <button key={d.id} disabled={!!busy || session} className={'ble-device' + (selected === d.id ? ' selected' : '')} aria-pressed={selected === d.id} onClick={() => setSelected(d.id)}><strong>{d.name}</strong><small>{d.candidate ? 'Possible Amazfit / Zepp device' : 'Other peripheral'} · {d.rssi === null ? 'RSSI unavailable' : d.rssi + ' dBm'}</small></button>)}</div>
      {device && <div className="ble-detail"><strong>{device.name} — advertised name</strong><p>Advertised service UUIDs: {device.advertised_services.join(', ') || 'None reported'}</p><p>Model identification is not established by advertising alone.</p>
        <button className="primary" disabled={!device.candidate || !!busy || session} onClick={() => void connect()}>Connect to selected watch</button>
      </div>}
    </>}
    {session && <div className="connection-actions"><button className="secondary" disabled={!!busy} onClick={() => void refresh()}>Refresh connection status</button><button className="secondary" disabled={!!busy} onClick={() => void disconnect()}>Disconnect</button></div>}
    {report && <div className="connection-report">
      <h3>{report.name}</h3>
      <p><strong>BLE link:</strong> {report.link_state} (last checked) · <strong>Huami authentication:</strong> not attempted</p>
      <dl className="device-info">{Object.entries(report.information).map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value ?? 'Not reported'}</dd></div>)}</dl>
      <p>{report.services.length} discovered GATT service(s). Only public device information strings were read.</p>
      {report.notices.map((notice,i) => <p className="diagnostic" key={i}>{notice}</p>)}
      <details><summary>GATT services and characteristic properties</summary>{report.services.map(service => <div className="gatt-service" key={service.uuid}><strong>{service.uuid}</strong>{service.characteristics.map(characteristic => <p key={characteristic.uuid}>{characteristic.uuid} · {characteristic.properties}</p>)}</div>)}</details>
    </div>}
    <p className="fine">Watch-face transfer is not implemented. BLE connection does not establish Huami authentication or format compatibility. D2 remains open.</p>
  </section>;
}

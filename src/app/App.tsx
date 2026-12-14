import { useEffect, useState } from 'react';
import { DevicePanel } from '../features/device/DevicePanel';
import { WatchLibrary } from '../features/library/WatchLibrary';
import { readRuntime } from '../services/native-runtime';
import type { RuntimeInfo, ConnectionReport } from '../services/native-runtime';

export function App() {
  const [runtime, setRuntime] = useState<RuntimeInfo | null>(null);
  const [connection, setConnection] = useState<ConnectionReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void readRuntime().then(info => { if (active) setRuntime(info); }).catch(e => { if (active) setError(String(e)); });
    return () => { active = false; };
  }, []);
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><span className="mark">C</span><div>ChronoCraft<small>DESKTOP</small></div></div>
      <div className="nav-label">WORKSPACE</div><div className="nav-current">Watch library</div>
      <div className="nav-label">TARGET DEVICE</div><div className="device"><strong>{connection?.name ?? 'Amazfit GTR 2 / 2e'}</strong><small>{connection?.information.model ? 'Reported model: ' + connection.information.model : 'Model not confirmed'}</small><small className="text-amber-300">{connection ? 'BLE: ' + connection.link_state + ' (last checked)' : 'No active session'} · {connection?.auth_state ?? 'not authenticated'}</small></div>
      <div className="runtime"><small>RUNTIME</small><strong>{runtime?.platform ?? 'Checking native runtime…'}</strong><small>{runtime?.version ?? '—'}</small>{error && <small>{error}</small>}</div>
    </aside>
    <main><header className="header"><div><div className="eyebrow">DEVICE-FIRST FOUNDATION</div><h1>Watch library</h1></div><span className="version">D3 · v0.6 library</span></header>
      <DevicePanel transport={runtime?.transport ?? 'Checking application runtime…'} onConnection={setConnection} />
      <WatchLibrary />
      <footer>Local session · No cloud · Research engine retained · Editor deferred</footer>
    </main>
  </div>;
}

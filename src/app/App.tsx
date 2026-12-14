import { useEffect, useState } from 'react';
import { WatchLibrary } from '../features/library/WatchLibrary';
import { readRuntime } from '../services/native-runtime';
import type { RuntimeInfo } from '../services/native-runtime';

export function App() {
  const [runtime, setRuntime] = useState<RuntimeInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void readRuntime().then(info => { if (active) setRuntime(info); }).catch(e => { if (active) setError(String(e)); });
    return () => { active = false; };
  }, []);
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><span className="mark">C</span><div>ChronoCraft<small>DESKTOP</small></div></div>
      <div className="nav-label">WORKSPACE</div><div className="nav-current">Watch library</div>
      <div className="nav-label">TARGET DEVICE</div><div className="device"><strong>Amazfit GTR 2</strong><small>454 × 454 · non-Zepp OS</small><small className="text-amber-300">Not connected / not tested</small></div>
      <div className="runtime"><small>RUNTIME</small><strong>{runtime?.platform ?? 'Checking native runtime…'}</strong><small>{runtime?.version ?? '—'}</small>{error && <small>{error}</small>}</div>
    </aside>
    <main><header className="header"><div><div className="eyebrow">DEVICE-FIRST FOUNDATION</div><h1>Watch library</h1></div><span className="version">D1 · v0.1</span></header>
      <section className="device-panel"><div><h2>Device connection</h2><p>{runtime?.transport ?? 'Checking application runtime…'}</p></div><p>Watch-face transfer is not implemented. D2 requires an authenticated GTR 2 transport and physical validation before conversion is certified.</p></section>
      <WatchLibrary />
      <footer>Local session · No cloud · Research engine retained · Editor deferred</footer>
    </main>
  </div>;
}

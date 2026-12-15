import { useEffect, useState } from 'react';
import { DevicePanel } from '../features/device/DevicePanel';
import { Studio } from '../features/studio/Studio';
import { readRuntime } from '../services/native-runtime';
import type { RuntimeInfo, ConnectionReport } from '../services/native-runtime';

export function App() {
  const [runtime, setRuntime] = useState<RuntimeInfo | null>(null);
  const [connection, setConnection] = useState<ConnectionReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [workspace,setWorkspace]=useState<'library'|'studio'>('library');
  const [studioVisited,setStudioVisited]=useState(false);
  useEffect(() => {
    let active = true;
    void readRuntime().then(info => { if (active) setRuntime(info); }).catch(e => { if (active) setError(String(e)); });
    return () => { active = false; };
  }, []);
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><span className="mark">C</span><div>ChronoCraft<small>DESKTOP</small></div></div>
      <div className="nav-label">WORKSPACE</div><nav className="workspace-nav" aria-label="Workspace"><button className={workspace==='library'?'nav-current':'nav-option'} aria-pressed={workspace==='library'} onClick={()=>setWorkspace('library')}>Watch Library</button><button className={workspace==='studio'?'nav-current':'nav-option'} aria-pressed={workspace==='studio'} onClick={()=>{setStudioVisited(true);setWorkspace('studio');}}>Studio</button></nav>
      <div className="nav-label">TARGET DEVICE</div><div className="device"><strong>{connection?.name ?? 'Amazfit GTR 2 / 2e'}</strong><small>{connection?.information.model ? 'Reported model: ' + connection.information.model : 'Model not confirmed'}</small><small className="text-amber-300">{connection ? 'BLE: ' + connection.link_state + ' (last checked)' : 'No active session'} · {connection?.auth_state ?? 'not authenticated'}</small></div>
      <div className="runtime"><small>RUNTIME</small><strong>{runtime?.platform ?? 'Checking native runtime…'}</strong><small>{runtime?.version ?? '—'}</small>{error && <small>{error}</small>}</div>
    </aside>
    <main><header className="header"><div><div className="eyebrow">{workspace==='studio'?'DESIGN WORKSPACE':'DEVICE WORKSPACE'}</div><h1>{workspace==='studio'?'Watchface Studio':'Watch library'}</h1></div><span className="version">v0.11 · studio compiler</span></header>
      <DevicePanel transport={runtime?.transport ?? 'Checking application runtime…'} onConnection={setConnection} libraryVisible={workspace==='library'}>
      {studioVisited&&<div hidden={workspace!=='studio'}><Studio active={workspace==='studio'}/></div>}
      </DevicePanel>
      <footer>Local workspace · No cloud · Library and Studio</footer>
    </main>
  </div>;
}

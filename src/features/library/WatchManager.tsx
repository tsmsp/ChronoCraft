import { useState } from 'react';
import type { TransferReceipt } from './transfer-history.mjs';
import { forDevice } from './transfer-history.mjs';

export function WatchManager({deviceId,deviceName,authenticated,receipts,storageWarning,busy,onRefresh}:{
 deviceId:string|null;deviceName:string;authenticated:boolean;receipts:TransferReceipt[];
 storageWarning:string;busy:boolean;onRefresh:()=>Promise<void>;
}){
 const [showDetails,setShowDetails]=useState(false);
 const records=forDevice(receipts,deviceId);
 return <div className="watch-manager">
   <div className="section-top"><div><h3>{deviceName}</h3><p>{authenticated?'Connected · Authenticated':'Connect and authenticate to associate a watch'}</p></div>
     <button className="secondary" disabled={!authenticated||busy} onClick={()=>void onRefresh()}>Refresh connection</button></div>
   <div className="inventory-state" role="status"><strong>Device inventory — not available yet</strong>
     <p>The GTR 2e legacy protocol has no verified inventory query in ChronoCraft. Installed faces, active face, storage and watch-side thumbnails are unknown. This is not an empty inventory.</p>
     <button className="secondary" onClick={()=>setShowDetails(v=>!v)}>{showDetails?'Hide protocol details':'Protocol details'}</button>
     {showDetails&&<p>Only connection status is refreshed. No speculative commands, reads of private files, deletion or activation are performed. The records below come from transfer finalization acknowledgements received by ChronoCraft.</p>}
   </div>
   <h3>ChronoCraft transfer history</h3>
   <p>Saved locally on this Mac. Acknowledged transfers may have been replaced or removed on the watch. Previews come from the local source, not the watch.</p>
   {storageWarning&&<p className="diagnostic" role="alert">{storageWarning}</p>}
   {!deviceId?<p>Connect to a watch to see its history.</p>:records.length===0?<p>No recorded transfers for this watch yet. Earlier transfers and faces installed via Zepp are not included.</p>:
    <div className="cards manager-cards">{records.map(r=><article className="watch-card" key={r.sha256}>
      <div className="thumbnail">{r.thumbnail?<img src={r.thumbnail} alt="Local transfer preview"/>:<span>Preview unavailable</span>}</div>
      <strong>{r.filename}</strong><small>Transfer acknowledged</small><small>{new Date(r.at).toLocaleString()} · {Math.ceil(r.bytes/1024)} KB</small>
      <small>Current presence unknown</small>
    </article>)}</div>}
 </div>;
}

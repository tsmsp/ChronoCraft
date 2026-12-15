// Local transfer receipts, not device inventory. Never stores authentication keys.
export const HISTORY_KEY='chronocraft.watch-transfer-receipts.v1';
const MAX_RECORDS=40;
export function validReceipt(r){
 return !!r && typeof r.deviceId==='string' && r.deviceId.length>0 && r.deviceId.length<=200 &&
 typeof r.filename==='string' && r.filename.length>0 && r.filename.length<=300 &&
 typeof r.sha256==='string' && /^[a-f0-9]{64}$/.test(r.sha256) &&
 Number.isSafeInteger(r.bytes) && r.bytes>0 && r.bytes<=2097152 &&
 typeof r.at==='string' && Number.isFinite(Date.parse(r.at)) &&
 (r.thumbnail===null || typeof r.thumbnail==='string' && r.thumbnail.length<=48000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.thumbnail));
}
export function readReceipts(storage){
 const raw=storage.getItem(HISTORY_KEY);
 if(!raw)return [];
 if(raw.length>2200000)throw Error('Transfer history exceeds storage limit');
 const data=JSON.parse(raw);
 if(!Array.isArray(data))throw Error('Invalid transfer history');
 return data.filter(validReceipt).slice(0,MAX_RECORDS);
}
export function addReceipt(storage,receipt){
 if(!validReceipt(receipt))throw Error('Invalid transfer receipt');
 // Only store explicit fields, even if caller supplies additional data.
 const {deviceId,filename,sha256,bytes,at,thumbnail}=receipt;
 const record={deviceId,filename,sha256,bytes,at,thumbnail};
 const next=[record,...readReceipts(storage).filter(r=>r.deviceId!==deviceId||r.sha256!==sha256)].slice(0,MAX_RECORDS);
 storage.setItem(HISTORY_KEY,JSON.stringify(next));
 return next;
}
export function forDevice(receipts,id){
 return id?receipts.filter(r=>r.deviceId===id):[];
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {HISTORY_KEY,readReceipts,addReceipt,forDevice} from '../../src/features/library/transfer-history.mjs';
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const entry=(id='watch-a',sha='a'.repeat(64))=>({deviceId:id,filename:'face.bin',sha256:sha,bytes:500,at:'2026-12-14T00:00:00Z',thumbnail:null});
test('receipts persist and are scoped by device, not face name',()=>{
 const storage=mem();addReceipt(storage,entry());addReceipt(storage,entry('watch-b'));
 assert.equal(forDevice(readReceipts(storage),'watch-a').length,1);
 assert.equal(forDevice(readReceipts(storage),'watch-b').length,1);
 assert.equal(forDevice(readReceipts(storage),null).length,0);
 addReceipt(storage,{...entry(),filename:'updated.bin'});
 assert.equal(forDevice(readReceipts(storage),'watch-a')[0].filename,'updated.bin');
});
test('receipt storage rejects invalid data and does not retain extra properties',()=>{
 const storage=mem();assert.throws(()=>addReceipt(storage,{...entry(),sha256:'invalid'}));
 addReceipt(storage,{...entry(),key:'never store this'});
 assert.equal(storage.getItem(HISTORY_KEY).includes('never store this'),false);
 storage.setItem(HISTORY_KEY,'bad json');assert.throws(()=>readReceipts(storage));
});
test('receipt history has a bounded size',()=>{
 const storage=mem();for(let i=0;i<45;i++)addReceipt(storage,entry('watch-a',i.toString(16).padStart(64,'0')));
 assert.equal(readReceipts(storage).length,40);
});

export interface TransferReceipt {deviceId:string;filename:string;sha256:string;bytes:number;at:string;thumbnail:string|null}
export const HISTORY_KEY:string;
export function validReceipt(r:unknown):boolean;
export function readReceipts(storage:Pick<Storage,'getItem'>):TransferReceipt[];
export function addReceipt(storage:Pick<Storage,'getItem'|'setItem'>,receipt:TransferReceipt):TransferReceipt[];
export function forDevice(receipts:TransferReceipt[],id:string|null):TransferReceipt[];

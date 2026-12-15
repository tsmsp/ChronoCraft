
import {createContext,useContext} from 'react';
import type {PreparedWatchface} from './prepare-control';
import type {TransferProgress} from '../../services/native-runtime';
export interface SharedTransfer {
 canInstall:boolean;installReason:string;deviceBusy:boolean;transferring:boolean;
 progress:TransferProgress|null;transferName:string;transferError:string;installed:boolean;cancelRequested:boolean;
 onCancel:()=>Promise<void>;
 onInstall:(prepared:PreparedWatchface,filename:string,thumbnail:string|null)=>Promise<void>;
}
export const TransferContext=createContext<SharedTransfer|null>(null);
export function useWatchTransfer(){const value=useContext(TransferContext);if(!value)throw Error('Shared device session unavailable');return value;}

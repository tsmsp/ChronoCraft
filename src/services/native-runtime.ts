import { Channel, invoke, isTauri } from '@tauri-apps/api/core';

export interface RuntimeInfo {
  version: string;
  platform: string;
  transport: string;
}

export async function readRuntime(): Promise<RuntimeInfo> {
  if (!isTauri()) return { version: '0.11.0', platform: 'Browser development', transport: 'Native runtime unavailable' };
  return invoke<RuntimeInfo>('runtime_info');
}

export interface NearbyDevice {
  id: string;
  name: string;
  rssi: number | null;
  candidate: boolean;
  advertised_services: string[];
}
export interface ScanResult {
  devices: NearbyDevice[];
  unnamed_count: number;
  read_errors: number;
}
export async function scanNearby(): Promise<ScanResult> {
  if (!isTauri()) throw new Error('Launch ChronoCraft in Tauri to scan Bluetooth.');
  return invoke<ScanResult>('scan_nearby');
}
export async function saveBin(filename: string, bytes: Uint8Array): Promise<boolean> {
  if (!isTauri()) throw new Error('Native BIN export requires ChronoCraft Desktop.');
  if (!bytes.length || bytes.length > 16 * 1024 * 1024) throw new Error('BIN export exceeds native size limit.');
  return invoke<boolean>('save_bin', { filename, bytes: Array.from(bytes) });
}

export interface ConnectionReport {
  name: string;
  link_state: 'connected' | 'disconnected' | 'unknown';
  auth_state: string;
  transfer_attempted: boolean;
  information: {
    manufacturer: string | null;
    model: string | null;
    firmware: string | null;
    hardware: string | null;
    software: string | null;
  };
  services: { uuid: string; characteristics: { uuid: string; properties: string }[] }[];
  notices: string[];
}
export async function connectWatch(id: string): Promise<ConnectionReport> {
  if (!isTauri()) throw new Error('Launch ChronoCraft Desktop to connect.');
  return invoke<ConnectionReport>('connect_watch', { id });
}
export async function watchConnectionStatus(): Promise<ConnectionReport | null> {
  return invoke<ConnectionReport | null>('watch_connection_status');
}
export async function disconnectWatch(): Promise<void> {
  return invoke<void>('disconnect_watch');
}

export async function cancelBleOperation(): Promise<void> {
  return invoke<void>('cancel_ble_operation');
}
export async function inspectWatch(): Promise<ConnectionReport> {
  return invoke<ConnectionReport>('inspect_watch');
}

export async function authenticateWatch(key: string): Promise<ConnectionReport> {
  if (!isTauri()) throw new Error('Native authentication requires ChronoCraft Desktop.');
  return invoke<ConnectionReport>('authenticate_watch', { key });
}

export interface TransferProgress {
  stage: string;
  acknowledged: number;
  total: number;
}
export async function installWatchface(bytes: Uint8Array, expectedSha256: string, onProgress: (progress: TransferProgress) => void): Promise<ConnectionReport> {
  if (!isTauri()) throw new Error('Native transfer requires ChronoCraft Desktop.');
  if (bytes.length < 40 || bytes.length > 2 * 1024 * 1024) throw new Error('Invalid watch-face BIN size.');
  if (!/^[0-9a-f]{64}$/.test(expectedSha256)) throw new Error('Prepared SHA-256 required.');
  const progress = new Channel<TransferProgress>();
  progress.onmessage = onProgress;
  return invoke<ConnectionReport>('install_watchface', { bytes: Array.from(bytes), expectedSha256, progress });
}

import { invoke, isTauri } from '@tauri-apps/api/core';

export interface RuntimeInfo {
  version: string;
  platform: string;
  transport: string;
}

export async function readRuntime(): Promise<RuntimeInfo> {
  if (!isTauri()) return { version: '0.2.0', platform: 'Browser development', transport: 'Native runtime unavailable' };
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

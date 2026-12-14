import { invoke, isTauri } from '@tauri-apps/api/core';

export interface RuntimeInfo {
  version: string;
  platform: string;
  transport: string;
}

export async function readRuntime(): Promise<RuntimeInfo> {
  if (!isTauri()) return { version: '0.1.0', platform: 'Browser development', transport: 'Native runtime unavailable' };
  return invoke<RuntimeInfo>('runtime_info');
}

// File preparation has its own bounded worker lifecycle, independent of BLE polling.
export interface PreparedWatchface {
  bytes: Uint8Array;
  sha256: string;
  kind: 'control' | 'native-candidate';
}
export function prepareControlFile(file: File): Promise<PreparedWatchface> {
  if (!file.size || file.size > 64 * 1024 * 1024) return Promise.reject(new Error('File must be between 1 byte and 64 MiB.'));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./prepare-control.worker.mjs', import.meta.url), {type: 'module'});
    const cleanup = () => { clearTimeout(timer); worker.terminate(); };
    const timer = setTimeout(() => { cleanup(); reject(new Error('File validation timed out. Try an extracted native BIN.')); }, 30000);
    worker.onmessage = (event: MessageEvent<Partial<PreparedWatchface> & {error?: string}>) => {
      cleanup();
      if (event.data.bytes instanceof Uint8Array && typeof event.data.sha256 === 'string' && /^[0-9a-f]{64}$/.test(event.data.sha256) && (event.data.kind === 'control' || event.data.kind === 'native-candidate')) resolve({bytes:event.data.bytes,sha256:event.data.sha256,kind:event.data.kind});
      else reject(new Error(event.data.error || 'File validation failed.'));
    };
    worker.onerror = () => { cleanup(); reject(new Error('File validation worker failed.')); };
    worker.onmessageerror = () => { cleanup(); reject(new Error('File validation result unreadable.')); };
    try { worker.postMessage(file); }
    catch (e) { cleanup(); reject(e); }
  });
}

import type { TemplateReport } from '../../tools/template_compatibility.mjs';
import type { Compatibility, RecoveredAsset } from '../../tools/watch_importer.mjs';

export interface Inspection {
  report: TemplateReport;
  compatibility: Compatibility;
  chosen: { asset: RecoveredAsset; complete: boolean } | null;
  diagnostic: string | null;
}

function run<T>(action: 'inspect' | 'extract', filename: string, bytes: Uint8Array): Promise<T> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../features/library/template-inspection.worker.mjs', import.meta.url), {type:'module'});
    const cleanup = () => { clearTimeout(timer); worker.terminate(); };
    const timer = setTimeout(() => { cleanup(); reject(new Error('Template inspection timed out.')); }, 30000);
    worker.onmessage = event => {
      cleanup();
      if (event.data.error) reject(new Error(event.data.error));
      else resolve(event.data as T);
    };
    worker.onerror = () => { cleanup(); reject(new Error('Template worker unavailable.')); };
    worker.onmessageerror = () => { cleanup(); reject(new Error('Template result unreadable.')); };
    try { worker.postMessage({action, filename, bytes}); }
    catch (error) { cleanup(); reject(error); }
  });
}
export function inspectTemplateFile(filename: string, bytes: Uint8Array): Promise<Inspection> {
  return run<Inspection>('inspect', filename, bytes);
}
export async function extractTemplateFile(filename: string, bytes: Uint8Array): Promise<Uint8Array> {
  return (await run<{bytes: Uint8Array}>('extract', filename, bytes)).bytes;
}

import { collectWatchFiles, assessWatchPackage } from '../../tools/watch_importer.mjs';
import type { RecoveredAsset } from '../../tools/watch_importer.mjs';
import type { ImportResult, WatchFace } from '../domain/watch-face';

import { inspectTemplateFile } from './template-inspection';
import type { TemplateReport } from '../../tools/template_compatibility.mjs';

const MAX_FILE = 64 * 1024 * 1024;
const MAX_LIBRARY = 128 * 1024 * 1024;
const MAX_ITEMS = 128;
const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

export async function previewAsset(asset: RecoveredAsset): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = asset.width;
  canvas.height = asset.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not available');
  if (asset.rgba) {
    ctx.putImageData(new ImageData(new Uint8ClampedArray(asset.rgba), asset.width, asset.height), 0, 0);
  } else if (asset.png) {
    const url = URL.createObjectURL(new Blob([new Uint8Array(asset.png)], { type: 'image/png' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (img.naturalWidth !== asset.width || img.naturalHeight !== asset.height) throw new Error('Image dimensions mismatch');
      ctx.drawImage(img, 0, 0);
    } finally { URL.revokeObjectURL(url); }
  } else throw new Error('No supported image data');
  return canvas.toDataURL('image/png');
}

export async function importWatchFaces(files: File[], previous: WatchFace[]): Promise<ImportResult> {
  const items = [...previous];
  const warnings: string[] = [];
  let budget = items.reduce((n, p) => n + p.original.length + (p.previewUrl?.length ?? 0), 0);
  for (const file of files.slice(0, 32)) {
    try {
      if (file.size > MAX_FILE) throw new Error('File exceeds 64 MiB');
      const result = await collectWatchFiles(file.name, new Uint8Array(await file.arrayBuffer()));
      warnings.push(...result.warnings);
      for (const pkg of result.packages) {
        if (items.some(p => sameBytes(p.original, pkg.original))) { warnings.push(pkg.filename + ': duplicate skipped'); continue; }
        if (items.length >= MAX_ITEMS || budget + pkg.original.length > MAX_LIBRARY) throw new Error('Session library limit reached');
        let previewUrl: string | null = null;
        let previewKind: WatchFace['previewKind'] = 'unavailable';
        let compatibility = assessWatchPackage(null);
        let diagnostic: string | null = null;
        let template: TemplateReport = {kind:'unknown',model:'Unknown model',resolution:null,detail:'Inspection unavailable.',hardwareVerified:false};
        try {
          const inspection = await inspectTemplateFile(pkg.filename, pkg.original);
          template = inspection.report;
          compatibility = inspection.compatibility;
          diagnostic = inspection.diagnostic;
          if (inspection.chosen) {
            previewUrl = await previewAsset(inspection.chosen.asset);
            previewKind = inspection.chosen.complete ? 'embedded' : 'partial';
          }
        } catch (error) { diagnostic = error instanceof Error ? error.message : String(error); }
        if (budget + pkg.original.length + (previewUrl?.length ?? 0) > MAX_LIBRARY) {
          previewUrl = null; previewKind = 'unavailable'; diagnostic = 'Preview exceeds session budget';
        }
        budget += pkg.original.length + (previewUrl?.length ?? 0);
        items.push({ ...pkg, id: String(items.length + 1), previewUrl, previewKind, compatibility, template, diagnostic });
      }
    } catch (error) { warnings.push(file.name + ': ' + (error instanceof Error ? error.message : String(error))); }
  }
  if (files.length > 32) warnings.push('Only the first 32 input files were processed.');
  return { items, warnings };
}

export function downloadOriginal(face: WatchFace): void {
  const url = URL.createObjectURL(new Blob([new Uint8Array(face.original)], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url; a.download = face.filename.replace(/[\\/\0]/g, '_');
  a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

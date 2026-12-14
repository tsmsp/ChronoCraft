import type { OriginalPackage, Compatibility } from '../../tools/watch_importer.mjs';

export interface WatchFace extends OriginalPackage {
  id: string;
  previewUrl: string | null;
  previewKind: 'embedded' | 'partial' | 'unavailable';
  compatibility: Compatibility;
  diagnostic: string | null;
}
export interface ImportResult {
  items: WatchFace[];
  warnings: string[];
}

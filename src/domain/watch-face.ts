import type { OriginalPackage, Compatibility } from '../../tools/watch_importer.mjs';

import type { TemplateReport } from '../../tools/template_compatibility.mjs';

export interface WatchFace extends OriginalPackage {
  id: string;
  previewUrl: string | null;
  previewKind: 'embedded' | 'partial' | 'unavailable';
  compatibility: Compatibility;
  template: TemplateReport;
  diagnostic: string | null;
}
export interface ImportResult {
  items: WatchFace[];
  warnings: string[];
}

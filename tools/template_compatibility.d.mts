export interface TemplateReport {
  kind: 'control' | 'native-candidate' | 'native-other' | 'convert-47' | 'convert-42' | 'unknown';
  model: string;
  resolution: number | null;
  detail: string;
  hardwareVerified: false;
  sha256?: string | null;
  resources?: number;
  archiveVerified?: boolean;
  sourceBytes?: number;
}
export function inspectTemplate(bytes: Uint8Array): Promise<TemplateReport>;
export function extractNativeSource(bytes: Uint8Array): Promise<Uint8Array>;

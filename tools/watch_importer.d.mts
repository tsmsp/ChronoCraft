export interface OriginalPackage {
  name: string;
  filename: string;
  format: 'BIN' | 'ZAB' | 'ZIP package';
  original: Uint8Array;
}
export interface RecoveredAsset {
  name: string;
  index?: number;
  width: number;
  height: number;
  rgba?: Uint8ClampedArray;
  png?: Uint8Array;
}
export interface RecoveredPackage {
  name: string;
  kind: string;
  assets: RecoveredAsset[];
  mapping?: unknown;
  legacy?: { background: number | null; preview: number | null; resolution?: number | null } | null;
}
export interface Compatibility {
  resolution: number | null;
  status: 'mismatch' | 'unverified' | 'unknown';
  label: string;
}
export function collectWatchFiles(name: string, bytes: Uint8Array): Promise<{ packages: OriginalPackage[]; warnings: string[] }>;
export function inspectWatchPackage(name: string, bytes: Uint8Array): Promise<{ packages: RecoveredPackage[]; warnings: string[] }>;
export function choosePackagePreview(p: RecoveredPackage): { asset: RecoveredAsset; complete: boolean } | null;
export function assessWatchPackage(p: RecoveredPackage | null): Compatibility;

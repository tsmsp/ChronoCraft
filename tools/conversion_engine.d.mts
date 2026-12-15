export interface ReferencePackage { dial: Uint8Array; source: Uint8Array }
export interface ConversionPlan {
  resolution: number;
  background: number;
  pairs: { kind: 'hour'|'minute'|'second'; x: number; y: number; base: number; count: number; width: number; height: number; spacing: number }[];
  hands: {kind:'hour'|'minute'|'second';index:number;px:number;py:number;x:number;y:number;cover?:{index:number;x:number;y:number}}[];
  metrics: {kind:'battery'|'steps'|'calories'|'pulse'|'distance'|'temperature';type:number;base:number;count:number;width:number;height:number;x:number;y:number;spacing:number;alignment:number;maxWidth:number;decimal?:number;unit?:number;minus?:number;noData?:number;expanded?:boolean;excessWidth?:number;excessHeight?:number}[];
  dates: {kind:'month'|'day'|'year'|'month name'|'weekday';type:number;base:number;count:number;width:number;height:number;x:number;y:number;spacing:number;alignment:number;maxWidth:number;pad:boolean;imageSet?:boolean;unit?:number}[];
  progress: {kind:'pulse'|'battery';type:number;targetMax:number;slots:({index:number;x:number;y:number}|null)[]}[];
  separator: { x: number; y: number; base: number } | null;
  omitted: string[];
  resources: number;
}
export interface ConversionResult {
  source: Uint8Array;
  preview: { name: string; width: number; height: number; rgba: Uint8ClampedArray };
  report: { experimental: true; deviceValidated: false; sourceModel: string; targetModel: string; converted: string[]; separator: boolean; omitted: string[]; resources: number; referenceIdentityRetained: true; bytes: number; decodedMatchesDial: true };
}
export function readReferencePackage(bytes: Uint8Array): Promise<ReferencePackage>;
export function inspectConversionInput(bytes: Uint8Array): ConversionPlan;
export function convertWatchBinary(bytes: Uint8Array, reference: ReferencePackage | null, options?: { allowPartial?: boolean }): ConversionResult;

export interface StudioBitmap {width:number;height:number;rgba:Uint8Array|Uint8ClampedArray}
export interface StudioAnalogHand extends StudioBitmap {kind:'hour'|'minute'|'second';x:number;y:number;px:number;py:number}
export function compileStudioAnalog(input:{background:StudioBitmap;hands:StudioAnalogHand[]}):ConversionResult;

export interface StudioNativeField {kind:'hour'|'minute'|'second'|'battery'|'steps'|'pulse'|'month'|'day'|'weekday'|'monthName';x:number;y:number;spacing:number;alignment?:0|1|2;glyphs:StudioBitmap[];unit?:StudioBitmap}
export function compileStudioNative(input:{background:StudioBitmap;hands:StudioAnalogHand[];fields:StudioNativeField[]}):ConversionResult;

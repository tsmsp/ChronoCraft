import { extractNativeSource, inspectTemplate } from '../../../tools/template_compatibility.mjs';
import { decodeUIHH, scanDial, collectWatchFiles } from '../../../tools/watch_importer.mjs';

self.onmessage = async ({data: file}) => {
  try {
    let raw = new Uint8Array(await file.arrayBuffer());
    let info = await inspectTemplate(raw);
    // A collection is installable only if it contains one complete candidate.
    // For multiple members, select one in the library and export its BIN.
    if (info.kind === 'unknown' && /\.zip$/i.test(file.name)) {
      const collection = await collectWatchFiles(file.name, raw);
      if (collection.packages.length !== 1) throw new Error('ZIP contains multiple templates. Import it in Watch Library, select a template and export its source BIN.');
      raw = collection.packages[0].original;
      info = await inspectTemplate(raw);
    }
    if (info.kind === 'convert-47') throw new Error('GTR 47 mm template: use the conversion lab and save the experimental converted BIN first.');
    if (info.kind === 'convert-42') throw new Error('GTR 42 mm template requires scaling and conversion; not supported yet.');
    if (!['control','native-candidate'].includes(info.kind)) throw new Error(info.detail || 'Not a supported GTR 2/2e candidate.');
    const bytes = await extractNativeSource(raw);
    if (bytes.length > 2 * 1024 * 1024) throw new Error('BIN exceeds the 2 MiB experimental transfer limit.');
    const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if (v.getUint32(22,true) !== bytes.length || v.getUint32(32,true) > 16 * 1024 * 1024) throw new Error('Unsupported UIHH size fields.');
    const dial = decodeUIHH(bytes), blocks = scanDial(dial);
    if (!blocks.some(b=>b.width===454 && b.height===454) || blocks.at(-1)?.end !== dial.length ||
        blocks.some((b,i)=>b.width>454 || b.height>454 || (b.width===390 && b.height===390) || (i>0 && blocks[i-1].end!==b.offset))) {
      throw new Error('The observed contiguous 454 px resource layout is required.');
    }
    const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
    const result = bytes.slice();
    self.postMessage({bytes: result, sha256, kind:info.kind}, [result.buffer]);
  } catch (error) {
    self.postMessage({error: error instanceof Error ? error.message : String(error)});
  }
};

import { readReferencePackage } from '../../../tools/conversion_engine.mjs';

self.onmessage = async ({data: file}) => {
  try {
    const raw = new Uint8Array(await file.arrayBuffer());
    const bytes = /\.bin$/i.test(file.name) ? raw : (await readReferencePackage(raw)).source;
    if (bytes.length !== 348887) throw new Error('Select the unchanged original Heritage file.');
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
    if (hash !== 'bb21658400c82fade206397d83e90c4ea8db59f45b3f6a9466a41986cdd9751d') throw new Error('Original Heritage checksum mismatch.');
    const result = bytes.slice();
    self.postMessage({bytes: result}, [result.buffer]);
  } catch (error) {
    self.postMessage({error: error instanceof Error ? error.message : String(error)});
  }
};

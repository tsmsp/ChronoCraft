import { readReferencePackage, convertWatchBinary, inspectConversionInput } from '../../../tools/conversion_engine.mjs';
import { inspectTemplate, extractNativeSource } from '../../../tools/template_compatibility.mjs';
import { inspectWatchPackage, choosePackagePreview, assessWatchPackage } from '../../../tools/watch_importer.mjs';

self.onmessage = async ({data}) => {
  try {
    if (data.action === 'plan') {
      self.postMessage({plan:inspectConversionInput(data.bytes)});
      return;
    }
    if (data.action === 'convert') {
      const reference = await readReferencePackage(data.reference);
      const result = convertWatchBinary(data.bytes, reference, {allowPartial:data.allowPartial});
      self.postMessage({result}, [result.source.buffer, result.preview.rgba.buffer]);
      return;
    }
    if (data.action === 'extract') {
      const bytes = await extractNativeSource(data.bytes);
      self.postMessage({ bytes }, [bytes.buffer]);
      return;
    }
    const report = await inspectTemplate(data.bytes);
    let compatibility = assessWatchPackage(null), chosen = null, diagnostic = null;
    try {
      const recovered = await inspectWatchPackage(data.filename, data.bytes);
      if (recovered.packages.length !== 1) throw Error('Multiple resource groups; no single preview');
      compatibility = assessWatchPackage(recovered.packages[0]);
      chosen = choosePackagePreview(recovered.packages[0]);
      if (!chosen) throw Error('No recognized preview or background');
    } catch (error) { diagnostic = error instanceof Error ? error.message : String(error); }
    self.postMessage({report, compatibility, chosen, diagnostic});
  } catch (error) { self.postMessage({error: error instanceof Error ? error.message : String(error)}); }
};

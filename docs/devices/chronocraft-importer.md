# Studio v0.7 — Watch face importer

Use Import watch face or drop ZIP, ZAB or BIN files on the library. Up to 16 files per batch, 32 packages per session, bounded ZIP expansion, CRC verification and no filesystem extraction. Stored and Deflate ZIP supported (current Chrome recommended), nested archives to depth 3. Imports PNG resources and recognized 32-bit BGRA blocks, with UIHH v2 QuickLZ decoding for standalone source.bin. For outer packages with root dial.bin, recovery uses that binary; it does not verify source/dial equality. Exact Heritage reference prefix and resource offsets enable reconstruction of the three main pointers. Other layouts are resource recovery only: choose a 454x454 background and select assets to add as static layers, then configure geometry/bindings manually. Original JSON configuration, unknown binary formats, digital digit mapping and sensor semantics are not inferred. Imported library is session-only; export project JSON for persistence. No firmware installation, no cloud, no added dependencies.

Run from repo root:
```sh
node --test tools/test_*.mjs
OUTPUT="$HOME/Downloads/chronocraft-studio-v07-$(date +%s).html"
node tools/studio.mjs templates/panda-01/manifest.json "$OUTPUT" && open "$OUTPUT"
```
Optional local reference test:
```sh
CHRONO_REFERENCE_ZAB="$HOME/Downloads/29459-ChronoCraft Heritage 01.zab" node --test tools/test_watch_importer.mjs
```
Private sample is not checked into repository. Browser QA and full Node suite remain pending.

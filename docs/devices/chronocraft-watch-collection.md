# Studio v0.9 — Original watch face library

Import ready-made watch faces as complete BIN/ZAB files. ZIP collections are recursively inspected for compiled files, not exploded into editor layers. Original bytes and filenames are preserved; a ZAB remains a whole archive. Preview recovery is best effort, not required for intake. No automatic inspector modal. Each library card has Download original and Inspect assets. The inspector is optional; editor limits of 64 layers do not apply to original files. Library is session-only (128 entries, 128 MiB original+preview budget), no autosave. A ZIP without compiled files is not a ready-made watch face. Unknown BINs can be retained/downloaded but are not verified for GTR 2. No direct Bluetooth transfer or firmware conversion. For an iPhone, transfer the original compatible BIN via AirDrop/Files and use a compatible third-party watchface installer; exact app/firmware compatibility requires hardware testing. Do not rename arbitrary ZIP/ZAB to BIN.

Run: node --test tools/test_*.mjs
Generate: node tools/studio.mjs templates/panda-01/manifest.json "$HOME/Downloads/chronocraft-studio-v09.html"

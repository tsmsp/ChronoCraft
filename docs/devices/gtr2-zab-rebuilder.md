# Experimental GTR 2 ZAB rebuilder

Local, standard-library-only Python. Rebuilds source.bin and the ZIP container from an existing five-resource Heritage-style package. It does not change dial.bin, the manifest, app ID or watch face design. It is not a general compiler or device installer.

## Usage
```sh
python3 tools/rebuild_zab.py "$HOME/Downloads/29459-ChronoCraft Heritage 01.zab" "$HOME/Downloads/heritage-rebuilt.zab"
python3 tools/decode_source.py "$HOME/Downloads/heritage-rebuilt.zab"
python3 -m unittest discover -s tools -p 'test_*.py' -v
```
Output must not exist. Keep the original package. Do not attempt firmware modification or installation until the supported transfer path and remaining header fields are understood.

## Observed index
At dial offset 149, five uint32 little-endian entries are relative to offset 169: 3, 374571, 1199059, 1218411, 1239755. These point to the five image headers at offsets 172, 374740, 1199228, 1218580, 1239924. This layout is not generalized.

## Desktop reference result
Original source 348887 bytes; rebuilt 906481 bytes. Decoded dial 1257868 bytes; identical to original. Manifest unchanged. 296 compressed blocks, 11 raw blocks, 396-byte tail. The test used the actual reference and a local equivalent of the existing decoder/reader; run the published suite and CLI against the reference on the target Mac.

The initial encoder prioritizes correct round-trip, not original compression ratio. Source size at header byte 22 and decompressed size at byte 32 are updated; other fields are copied from the reference and may have semantics not yet understood. No signature or device acceptance is established. The next phase will improve compression, map the remaining header and parameter fields, and encode new assets/layouts.

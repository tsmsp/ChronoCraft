# GTR 2 binary inspector

Read-only, local-first Python 3 standard-library CLI. No package installs, cloud, or Actions.

## Run
From the repository root, with your own exported nonOS package:
```sh
python3 tools/inspect_zab.py inspect "$HOME/Downloads/29459-ChronoCraft Heritage 01.zab" --out ./heritage-inspection
```
The output directory must be new. The tool writes PNGs and report.json.
Compare two exports:
```sh
python3 tools/inspect_zab.py diff before.zab after.zab
```

## Observations from the installed Heritage 01 reference
The outer ZIP contains /manifest.json, /dial.bin and one nested ZIP containing /source.bin. dial.bin is 1257868 bytes; source.bin is 348887 bytes and begins UIHH. Five contiguous image blocks were observed, each with 24-byte little-endian header (BM FF FF; width; height; 32; 24; 1) followed by width*height*4 BGRA bytes. Offsets: AC, 5B7D4, 124C7C, 129814, 12EB74 (hex). Dimensions: 306x306, 454x454, 32x151, 26x205, 20x224. The decoded images matched a separate BGRA decoder pixel-for-pixel. The inferred pointer message returned center (227,227) and pivots (16,125), (13,178), (10,192), resource IDs 3,4,5. Same-package diff returned an empty object. Only this package has been tested; the pointer parser is heuristic and not a complete schema.

## Next
Decode source.bin compression and header/index semantics; compare a second exported sample with a single controlled change; implement encoder and reproducibility tests before attempting installation of modified packages. Duplicate seconds pointers remain an unverified firmware capability. No reference binary is committed. No compiler or installer is provided yet.

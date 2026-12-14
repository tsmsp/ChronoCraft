# GTR 2 experimental variable layout compiler

The serializer reconstructs the observed Heritage descriptor, background parameter and three-pointer message. It regenerates image headers, dimensions, resource offsets and variable-length pointer coordinates. The uploaded original dial was reconstructed byte-for-byte (SHA256 f27644261c22c4ffd73ec00447755d86389781fc67a8de4a1faafd3f8a9327f7). Synthetic variable bitmaps (32x145,28x192,14x42) with a relocated seconds center produced a 1241712-byte dial and a first bitmap offset of 168. The new compiler and unit suite still need execution with the actual repository PNGs on the target Mac.

## Run

```sh
python3 -m unittest discover -s tools -p 'test_*.py' -v
python3 tools/layout_compiler.py "$HOME/Downloads/29459-ChronoCraft Heritage 01.zab" templates/panda-01/manifest-small-seconds.json "$HOME/Downloads/panda-small-seconds-experimental.zab"
python3 tools/inspect_zab.py inspect "$HOME/Downloads/panda-small-seconds-experimental.zab" --out ./panda-small-seconds-inspection
```

The output and inspection directory must not exist. Small-seconds variant: hour and minute at (227,227), second at (145,226), pivot (7,31), image 14x42. The central red seconds hand is absent. No duplicate seconds, battery or steps needles are encoded. The generated thumbnail reflects the actual layout.

## Limits

Exact Heritage reference required. Three pointers and five bitmaps only. Descriptor field count 6 and unknown header fields are retained. Four-byte alignment of a changed prefix is a hypothesis tested on desktop, not hardware. No new app/bin identity: the reference manifest is retained. Do not install this experimental package. No claim of firmware acceptance. Compression remains unchanged. The original source package is not committed. No GitHub Actions, external dependencies or firmware changes.

Next: validate the full variable-layout package locally; collect differential samples with additional supported components before encoding new resource types; resolve device identity and transfer route.

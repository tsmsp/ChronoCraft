# GTR 2 fixed-layout asset encoder (experimental)

Replace five image resources in the exact installed Heritage 01 reference dial: 306x306 thumbnail, opaque 454x454 background and three analog hands. Read non-interlaced 8-bit RGBA PNGs without dependencies. Reposition hands within the original slots using transparent padding and reject any visible clipping. The original pivots, header, resource offsets and total dial length stay unchanged. The new thumbnail uses only the three supported main hands. Re-encode the source and verify the result against the modified dial.

## Run locally

```sh
python3 -m unittest discover -s tools -p 'test_*.py' -v
python3 tools/asset_encoder.py "$HOME/Downloads/29459-ChronoCraft Heritage 01.zab" templates/panda-01/manifest.json "$HOME/Downloads/panda-01-experimental.zab"
python3 tools/inspect_zab.py inspect "$HOME/Downloads/panda-01-experimental.zab" --out ./panda-inspection
```

Output paths must not already exist. Keep the original unchanged. The report should show layoutPreserved and decodedMatchesDial true. All five image resources are expected to change with the Panda design.

## Validation and limits

The original uploaded Heritage ZAB was tested in a local environment using the new encoder and equivalent reader/QuickLZ helpers, with synthetic RGBA images matching the Panda dimensions and pivots. All five slots changed, the 172-byte layout prefix and resource offsets remained identical, and the regenerated source decoded exactly to the new dial. The real repository Panda PNGs and the published unit suite require a target Mac test. The compressor is still inefficient.

The package retains Heritage's original app ID (29459), bin ID and manifest. It is NOT an independent new device identity and could replace Heritage if installed. Do not install this experimental artifact. Remaining header semantics, compression efficiency and the independent transfer route require investigation. This phase does not implement new complications, additional pointers or arbitrary layouts. The Panda subdial faces are static; no subdial needles or sensor readings are encoded. The reference package is not committed.

No external dependencies, GitHub Actions, cloud infrastructure, or firmware modifications.

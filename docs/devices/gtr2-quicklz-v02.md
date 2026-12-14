# QuickLZ encoder v0.2

Uses a bounded 32-position history per three-byte sequence, matches of up to 258 bytes and all five observed token forms. Preserves four literal bytes at each compressed block's tail. Raw block fallback remains in rebuild_zab.encode_source. Existing CLI interfaces are unchanged; both asset_encoder and layout_compiler use the updated encoder automatically.

## Desktop benchmark: original Heritage 01

- Input dial: 1,257,868 bytes.
- Official source: 348,887 bytes.
- Previous experimental encoder: 906,481 bytes (previously documented baseline).
- New encoder: 340,076 bytes, 307 compressed blocks, 0 raw blocks, 396-byte raw tail.
- Decoded SHA-256: f27644261c22c4ffd73ec00447755d86389781fc67a8de4a1faafd3f8a9327f7.

Five new unit tests passed locally using the new module and an equivalent copy of the existing decoder. The original uploaded source decoded to the reference dial; the new compressor framed with the existing header rules decoded to the identical dial. The published integration and complete repository suite still need execution on the Mac. Results only cover the Heritage reference and synthetic test inputs, not firmware acceptance or a universal compression advantage.

## Run
```sh
python3 -m unittest discover -s tools -p 'test_*.py' -v
python3 tools/rebuild_zab.py "$HOME/Downloads/29459-ChronoCraft Heritage 01.zab" "$HOME/Downloads/heritage-rebuilt-v02.zab"
python3 tools/decode_source.py "$HOME/Downloads/heritage-rebuilt-v02.zab"
```

Output must not exist. No new dependencies or GitHub Actions. Do not install experimental packages. Header semantics, independent identity, variable layout Mac validation, device transfer and sensor complications remain pending.

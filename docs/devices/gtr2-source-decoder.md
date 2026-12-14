# UIHH source decoder

Heritage 01 reference: QuickLZ level 3 framing, 40-byte UIHH v2 header, little-endian decoded length at offset 32. Each full 4096-byte block begins with a 9-byte header (0x4F compressed or 0x4E raw; packed and decoded sizes as uint32). The final partial block is uncompressed. The decoder rejects unexpected layout, invalid distances, truncated tokens and inconsistent lengths.

Reference test: 348887 source bytes, 307 compressed blocks, 0 raw blocks, 396 raw tail bytes. Decoded 1257868 bytes, identical to dial.bin. SHA-256 f27644261c22c4ffd73ec00447755d86389781fc67a8de4a1faafd3f8a9327f7. Raw block and malformed data tests also exercised locally. No reference binary is committed.

Run:
```sh
python3 tools/decode_source.py "$HOME/Downloads/29459-ChronoCraft Heritage 01.zab"
python3 -m unittest discover -s tools -p 'test_*.py' -v
```

The decoder is read-only and requires only Python standard library. This is not a full UIHH header specification, encoder or installation tool. Further samples are needed to verify index and header fields.

Technical reference for the compression hypothesis: https://github.com/fathahnoor/telu-amazfit-trex-pro-watchface/blob/main/tools/trexpro_wf.py (related device; validated independently against the GTR 2 sample).

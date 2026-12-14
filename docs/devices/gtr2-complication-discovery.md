# GTR 2 complication discovery

Read-only differential probe, no dependency or GitHub Actions. Retains repeated wire tags, raw payloads, descriptor bytes, bitmap fingerprints and resource offsets. If a descriptor/index hypothesis fails, retains the raw prefix and flags the structure as unrecognized. Does not assign sensor semantics or encode unknown fields.

## Local validation
Five new unit tests passed against synthetic inputs, using equivalent copies of repository helper modules. The uploaded Heritage 01 package was read successfully: source matches dial, prefix 172 bytes, five resource offsets [3, 374571, 1199059, 1218411, 1239755], top-level parameter tags [1, 2, 2]. Repeated tag 2 is preserved. No actual sensor complication sample was available; synthetic tag 6 has no real sensor meaning. Run the full published suite on the Mac.

## Collect controlled samples
Prefer an official nonOS 454x454 export of a known project with three analog hands and no extra indicators, then export the same project after adding just a Battery Level / Pointer Progress indicator. Keep assets and all other parameters unchanged. If the original Heritage project is still available, it can be the baseline and only one new export is needed. An existing compatible Panda export with a battery pointer is also useful, but non-identical designs make comparison less conclusive. A third export adding only steps can follow after battery is understood. This is temporary format calibration, not the production editor workflow.

```sh
python3 -m unittest discover -s tools -p 'test_*.py' -v
python3 tools/complication_probe.py "$HOME/Downloads/29459-ChronoCraft Heritage 01.zab"
python3 tools/complication_probe.py "$HOME/Downloads/29459-ChronoCraft Heritage 01.zab" "$HOME/Downloads/battery-reference.zab" --out battery-inspection.json
```

The second input path is illustrative: use the actual exported filename. Keep packages local; do not commit samples. The probe does not install or modify packages. Sensor compilation, duplicated seconds, independent identity and device acceptance remain unvalidated.

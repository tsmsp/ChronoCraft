# Device-first conversion milestone

Freeze new editor/design functionality until device transfer is validated. Native proof of concept maps the GTR 47 mm indexed HMDIAL background and uniform ten-glyph hour/minute/second pairs, plus optional delimiter, into GTR2 digital time fields using the existing official Heritage layout as reference. Source schema facts: https://github.com/ghtalpo/py_amazfit_tools and https://github.com/bigdigital/py_amazfit_tools/tree/GTR2 ; no upstream code incorporated. Community converter release https://github.com/SashaCX75/AmazFit_Watchface_Editor_2/releases documents incomplete element support. The generated BIN retains reference identity/header fields of uncertain meaning, uses raw QuickLZ frames, and is an experimental desktop artifact, NOT a verified installable watch face. 390x390, variable-width glyphs, unknown descriptors, analog hands and other complications are outside this milestone. Default conversion refuses dropped components; --allow-partial explicitly allows the incomplete digital clock experiment and reports omissions. No source overwrite, no new dependencies/CI. The library/editor are unchanged. Direct transfer is not implemented.

First establish a positive control: extract the unmodified source.bin from the user's official Heritage ZAB (previously installed via official QR). Test direct BIN transfer using a compatible phone installer. If that fails, stop and diagnose transport before attempting a converted BIN. No hardware acceptance is claimed. Do not distribute or commit private sample files.

Commands:
node tools/convert_gtr.mjs control <Heritage.zab> <control.bin>
node tools/convert_gtr.mjs inspect <legacy454.bin>
node tools/convert_gtr.mjs convert <legacy454.bin> <Heritage.zab> <experimental.bin> --allow-partial

The final command is a limited proof of concept, not a full port. Validate the original control first.

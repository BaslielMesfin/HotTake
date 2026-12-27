# IBM Plex Sans

`IBMPlexSans-Variable.ttf` is the unmodified variable upright font from the Google Fonts repository:

https://github.com/google/fonts/blob/main/ofl/ibmplexsans/IBMPlexSans%5Bwdth%2Cwght%5D.ttf

The accompanying `OFL-IBM-Plex-Sans.txt` is its SIL Open Font License. The app serves this font locally for interface text and share-card rendering. No Google Fonts stylesheet request is needed.

The interface serves `IBMPlexSans-Variable.woff2`, a lossless WOFF2 conversion of that TTF made with `wawoff2@2.0.1` (Google's WOFF2 encoder). All glyphs, weights and width axes are retained. The original TTF remains available for provenance and font-rendering checks. The conversion tool is not a runtime dependency.

HotTakesUI-Latin.woff2 is an OFL subset of the original TTF, renamed HotTakes UI. The first load uses the normal width and keeps variable weights. Other scripts can still use the full original WOFF2. Rebuild with python scripts/subset-font.py using the versions listed in the script.

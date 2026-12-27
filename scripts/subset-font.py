"""Build with fonttools 4.69.1 and brotli 1.2.1 from the repo root."""
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.ttLib import TTFont

font = TTFont("public/fonts/IBMPlexSans-Variable.ttf", recalcTimestamp=False)
options = subset.Options()
options.name_IDs = ["*"]
options.layout_features = ["*"]
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=subset.parse_unicodes("U+0000-00FF,U+0100-017F,U+0300-036F,U+2000-206F,U+20AC,U+2122,U+2190-2199,U+2212,U+FEFF,U+FFFD"))
subsetter.subset(font)
instantiateVariableFont(font, {"wdth": 100}, inplace=True)
# Rename the derivative while retaining original copyright and license records.
for record in font["name"].names:
    if record.nameID in (1, 3, 4, 6, 16, 21, 25):
        name = record.toUnicode().replace("IBM Plex Sans", "HotTakes UI").replace("IBMPlexSans", "HotTakesUI")
        record.string = name.encode(record.getEncoding())
font.flavor = "woff2"
font.save("public/fonts/HotTakesUI-Latin.woff2")

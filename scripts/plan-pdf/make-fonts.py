"""Cuts the fonts of the printed plan out of the app's web font (src/features/planPdf/fonts/README.md).

Needs: pip install fonttools brotli. Run from the repository's root after `pnpm install`.
"""

import tempfile
from pathlib import Path

from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SOURCE = Path("node_modules/@fontsource-variable/inter/files")
TARGET = Path("src/features/planPdf/fonts")
PARTS = ("latin", "latin-ext", "cyrillic")
WEIGHTS = {400: "Inter-Regular.ttf", 600: "Inter-SemiBold.ttf"}
# Layout and variation tables: the PDF library reads none of them.
DROPPED = ("GSUB", "GPOS", "GDEF", "STAT", "HVAR", "MVAR", "avar")
CHARACTERS = [
    *range(0x20, 0x7F),
    *range(0xA0, 0x180),
    *range(0x218, 0x21C),
    *range(0x400, 0x460),
    0x490, 0x491, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E,
    0x2022, 0x2026, 0x20AC, 0x2122, 0x2212,
]


def options() -> subset.Options:
    chosen = subset.Options()
    chosen.layout_features = []
    chosen.hinting = False
    chosen.notdef_outline = True
    chosen.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    chosen.glyph_names = False
    chosen.legacy_cmap = False
    return chosen


def make(weight: int, name: str, folder: Path) -> None:
    parts = []
    for part in PARTS:
        font = TTFont(SOURCE / f"inter-{part}-wght-normal.woff2")
        font.flavor = None
        font = instancer.instantiateVariableFont(font, {"wght": weight})
        for table in DROPPED:
            if table in font:
                del font[table]
        path = folder / f"{part}-{weight}.ttf"
        font.save(path)
        parts.append(str(path))
    merged = folder / f"merged-{weight}.ttf"
    Merger().merge(parts).save(merged)
    font = TTFont(merged)
    subsetter = subset.Subsetter(options())
    subsetter.populate(unicodes=CHARACTERS)
    subsetter.subset(font)
    font.save(TARGET / name)
    print(name, len(font.getBestCmap()), "characters")


with tempfile.TemporaryDirectory() as temporary:
    for weight, name in WEIGHTS.items():
        make(weight, name, Path(temporary))

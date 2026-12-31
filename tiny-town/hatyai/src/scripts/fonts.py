#!/usr/bin/env python3
"""The hands that wrote the boards of the shops: small copies of open fonts, only with the letters the town needs.

    python3 fonts.py FONTS_DIR PLAN.json OUT.js

FONTS_DIR holds the Fontsource packages of the fonts named below, unpacked as <pack>/x/package/. All of them are under the
SIL Open Font License 1.1. What is written: one entry for each hand, two files of it (Thai and Latin letters), and the Chinese
and Japanese characters that stand on the boards of this plan. Needs fontTools and brotli.
"""
import base64
import glob
import io
import json
import sys

from fontTools import merge, subset
from fontTools.ttLib import TTFont

HANDS = {
    'plain': ('sarabun', 700),
    'bold': ('kanit', 600),
    'round': ('mitr', 600),
    'show': ('chonburi', 400),
    'brush': ('pattaya', 400),
    'serif': ('trirong', 700),
    'pen': ('charm', 700),
}
HAN = ('lxgw-wenkai-tc', 700)
LATIN = ''.join(map(chr, range(0x20, 0x7F))) + 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜàáâãäåæçèéêëìíîïñòóôõöøùúûüß°²½·×–—‘’“”•…'
THAI = ''.join(map(chr, range(0xE01, 0xE3B))) + ''.join(map(chr, range(0xE3F, 0xE5C))) + '\u25cc\u200b\u200c\u200d'


def small(path, letters):
    """a font with only these letters, in memory"""
    options = subset.Options(layout_features=['*'], name_IDs=[0, 1, 2, 13, 14], notdef_outline=False, hinting=False, drop_tables=['DSIG'])
    font = TTFont(path)
    cut = subset.Subsetter(options)
    cut.populate(text=letters)
    cut.subset(font)
    return font


def packed(font):
    font.flavor = 'woff2'
    out = io.BytesIO()
    font.save(out)
    return base64.b64encode(out.getvalue()).decode()


def main(fonts, plan, out):
    town = json.load(open(plan, encoding='utf8'))
    wanted = {c for b in town['boards'] for t in (b[0], b[5] if len(b) > 5 else '', b[7] if len(b) > 7 else '') for c in t or '' if ord(c) >= 0x2E80}
    lines, notes = [], []
    for hand, (pack, weight) in HANDS.items():
        files = f'{fonts}/{pack}/x/package'
        thai, latin = (small(f'{files}/files/{pack}-{part}-{weight}-normal.woff2', letters) for part, letters in (('thai', THAI), ('latin', LATIN)))
        a, b = packed(thai), packed(latin)
        lines.append(f"  {hand}: ['{a}', '{b}'],")
        notes.append(f'//   {hand}: {pack} {weight}. ' + open(f'{files}/LICENSE', encoding='utf8').readline().strip())
        print(hand, pack, weight, len(a) // 1024, '+', len(b) // 1024, 'KB')
    # the Chinese font comes in a hundred slices: take the ones that have what is wanted
    pack, weight = HAN
    files = f'{fonts}/{pack}/x/package'
    left, parts = set(wanted), []
    for path in sorted(glob.glob(f'{files}/files/{pack}-*-{weight}-normal*.woff2')):
        has = left & set(map(chr, TTFont(path, lazy=True).getBestCmap()))
        if has:
            left -= has
            part = small(path, ''.join(has))
            part.flavor = None
            for table in ('GSUB', 'GPOS', 'GDEF', 'vhea', 'vmtx', 'VORG', 'BASE'):
                if table in part:
                    del part[table]
            name = io.BytesIO()
            part.save(name)
            name.seek(0)
            parts.append(name)
    whole = merge.Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
    han = packed(whole)
    lines.append(f"  han: ['{han}'],")
    notes.append(f'//   han: {pack} {weight}. ' + open(f'{files}/LICENSE', encoding='utf8').readline().strip())
    print('han', len(wanted - left), 'of', len(wanted), 'characters from', len(parts), 'slices,', len(han) // 1024, 'KB; not there:', ''.join(sorted(left)))
    head = """// ---- the hands that wrote the boards of the shops ----
// Written by src/scripts/fonts.py, do not edit. Small copies (only the letters that are needed) of these open fonts, all under
// the SIL Open Font License, Version 1.1 (https://openfontlicense.org):
""" + '\n'.join(notes)
    open(out, 'w', encoding='utf8').write(head + '\nconst SIGN_HANDS = {\n' + '\n'.join(lines) + '\n}\n')


main(*sys.argv[1:4])

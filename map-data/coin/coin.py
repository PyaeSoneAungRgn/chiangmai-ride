# The Trip Coin sign: a font with a single letter, U+24C9, drawn as a gold coin with a T on it. So the coin can stand in any text of the game, also in the middle of a sentence.
# A browser without colour letters shows the same coin in the colour of the text, and without this font it is a plain T in a circle.
#   python coin.py <index.html>    writes the font into the page's @font-face line (needs fonttools and brotli)
import base64, io, math, re, sys
from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

X, Y, R, FACE = 445, 342, 425, 352  # the middle (halfway up the digits), the whole coin, and the face inside its rim
WIDE = 1010                          # with the gap before the number
COLOURS = ['#a8620c', '#fbc638', '#ffe48c', '#7a4205']  # rim, face, shine, letter

def ring(pen, x, y, r, n=16, back=False):  # a circle out of n curves
    k = r / math.cos(math.pi / n); L = [(x + k * math.cos((2 * i + 1) * math.pi / n), y + k * math.sin((2 * i + 1) * math.pi / n)) for i in range(n)]
    pen.qCurveTo(*[(round(a), round(b)) for a, b in (L if back else L[::-1])], None); pen.closePath()

def tee(pen, back=False):  # the letter, with short feet at the ends of its bar
    L = [(-205, 208), (205, 208), (205, 60), (128, 60), (128, 96), (64, 96), (64, -212), (-64, -212), (-64, 96), (-128, 96), (-128, 60), (-205, 60)]
    L = [(X + a, Y + b) for a, b in (L[::-1] if back else L)]; pen.moveTo(L[0]); [pen.lineTo(q) for q in L[1:]]; pen.closePath()

def shine(pen):  # a sickle of light along the upper left of the face
    r, a = FACE - 34, 34; n = 12; arc = lambda q, s, cx, cy: [(cx + q * math.cos(t), cy + q * math.sin(t)) for t in s]
    ts = [math.radians(70 + 130 * i / n) for i in range(n + 1)]; L = arc(r, ts, X, Y) + arc(r + 6, ts[::-1], X + a, Y - a)
    pen.moveTo(tuple(map(round, L[0]))); [pen.lineTo(tuple(map(round, q))) for q in L[1:]]; pen.closePath()

def glyph(*draw):
    pen = TTGlyphPen(None); [d(pen) for d in draw]; return pen.glyph()

def font():
    G = {'.notdef': glyph(), 'coin': glyph(lambda p: ring(p, X, Y, R), lambda p: tee(p, True)), 'rim': glyph(lambda p: ring(p, X, Y, R)), 'face': glyph(lambda p: ring(p, X, Y, FACE)), 'shine': glyph(shine), 'tee': glyph(tee)}
    f = FontBuilder(1000, isTTF=True); f.setupGlyphOrder(list(G)); f.setupCharacterMap({0x24C9: 'coin'}); f.setupGlyf(G); f.setupHorizontalMetrics({g: (WIDE, getattr(f.font['glyf'][g], 'xMin', 0) if G[g].numberOfContours else 0) for g in G})
    f.setupHorizontalHeader(ascent=1150, descent=-420); f.setupNameTable({'familyName': 'Coin', 'styleName': 'Regular'}); f.setupOS2(sTypoAscender=750, sTypoDescender=-250, usWinAscent=1150, usWinDescent=420); f.setupPost(keepGlyphNames=False)
    f.font['COLR'] = buildCOLR({'coin': [('rim', 0), ('face', 1), ('shine', 2), ('tee', 3)]}, version=0); f.font['CPAL'] = buildCPAL([[tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)) + (1,) for c in COLOURS]])
    f.font.flavor = 'woff2'; b = io.BytesIO(); f.save(b); return b.getvalue()

if __name__ == '__main__':
    b = font(); line = '@font-face{font-family:Coin;src:url(data:font/woff2;base64,' + base64.b64encode(b).decode() + ') format("woff2");unicode-range:U+24C9}'
    s = open(sys.argv[1], encoding='utf-8').read(); s, n = re.subn(r'@font-face\{font-family:Coin;[^}]*\}', lambda m: line, s); s = s if n else s.replace('<style>\n', '<style>\n' + line + '\n', 1); open(sys.argv[1], 'w', encoding='utf-8').write(s); print(len(b), 'bytes,', 'replaced' if n else 'added')

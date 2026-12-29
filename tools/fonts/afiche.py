"""arma la fuente del titulo: arimo negrita angostada a lo ancho, como las letras del videoclip.

uso: python afiche.py arimo-latin-700-normal.woff2 ../../src/assets/fonts/afiche.woff2
"""
import sys
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

# angostar conserva el alto de linea; estirar a lo alto obligaria a compensarlo en cada estilo.
WIDTH = 0.42
# las letras casi se tocan: se quita aire entre ellas antes de angostar.
TRACKING = -70
# engorde a cada lado, ya angostada: dos copias corridas ensanchan los trazos verticales sin tocar la altura.
BOLD = 34
KERNING = "feature kern { pos P A -70; pos A Y -60; pos L T -50; pos T A -60; pos D Y -20; } kern;"
HINTING = ("GPOS", "GSUB", "GDEF", "fpgm", "prep", "cvt ", "hdmx", "VDMX", "LTSH", "DSIG", "gasp")


def main(source, target):
    font = TTFont(source)
    glyphs, metrics = font.getGlyphSet(), font["hmtx"].metrics
    drawn = {}
    for name in font.getGlyphOrder():
        # los acentos son piezas compuestas: se dibujan enteras para que la escala no corra sus partes.
        outline, pen = DecomposingRecordingPen(glyphs), TTGlyphPen(None)
        glyphs[name].draw(outline)
        shift = TRACKING / 2 if metrics[name][0] else 0
        for side in (0, 2 * BOLD):
            outline.replay(TransformPen(pen, (WIDTH, 0, 0, 1, shift * WIDTH + side, 0)))
        drawn[name] = pen.glyph()
    for name, glyph in drawn.items():
        font["glyf"][name] = glyph
        advance = metrics[name][0]
        glyph.recalcBounds(font["glyf"])
        metrics[name] = (round((advance + TRACKING) * WIDTH) + 2 * BOLD if advance else 0, getattr(glyph, "xMin", 0))
    for table in HINTING:
        if table in font:
            del font[table]
    addOpenTypeFeaturesFromString(font, KERNING)
    # la licencia pide otro nombre para una version modificada.
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6, 16):
            record.string = "Afiche"
    font.flavor = "woff2"
    font.save(target)


if __name__ == "__main__":
    main(*sys.argv[1:3])

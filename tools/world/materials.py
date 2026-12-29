"""color de rebote y emision de cada material durante el horneado."""


def rgb(value):
    """convierte un color srgb hexadecimal a lineal."""
    channels = [(value >> shift & 255) / 255 for shift in (16, 8, 0)]
    return tuple(c / 12.92 if c < 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels)


MATERIALS = {
    'concrete': dict(color=rgb(0x5a5a68)),
    'concreteDark': dict(color=rgb(0x2c2c3a)),
    'metal': dict(color=rgb(0x5c6078)),
    'metalDark': dict(color=rgb(0x2a2c3c)),
    'panel': dict(color=rgb(0x54607a)),
    'hazard': dict(color=rgb(0xb08a30)),
    'chrome': dict(color=rgb(0x9a9cab)),
    'copper': dict(color=rgb(0x8a5238)),
    'brass': dict(color=rgb(0xb98238)),
    'rubber': dict(color=rgb(0x15151c)),
    'cable': dict(color=rgb(0x101018)),
    'wood': dict(color=rgb(0x4a3630)),
    'frame': dict(color=rgb(0x1a1820)),
    'trim': dict(color=rgb(0xe4dccf)),
    'carpet': dict(color=rgb(0x7a1c4c)),
    'velvet': dict(color=rgb(0x6d1238)),
    'velvetDark': dict(color=rgb(0x2a0716)),
    'cushion': dict(color=rgb(0x5a1a6a)),
    'logo': dict(color=rgb(0x7a35c0)),
    'tableGlass': dict(color=rgb(0xb8c4e0)),
    'steel': dict(color=rgb(0x7a7c90)),
    'wallBlue': dict(color=rgb(0x868aa6)),
    'wallCurved': dict(color=rgb(0x9a9cb8)),
    'wallWarm': dict(color=rgb(0xb09078)),
    'floorPolished': dict(color=rgb(0x4a4860)),
    'panelViolet': dict(color=rgb(0x6a2fc0)),
    'fur': dict(color=rgb(0xc0a6d0)),
    'furDark': dict(color=rgb(0x5a4468)),
    'leaf': dict(color=rgb(0x2c4a3a)),
    'redDrink': dict(color=rgb(0xc02030)),
    'signGlass': dict(color=rgb(0xc030a0), glow=rgb(0xe030b0), power=1.6),
    'screen': dict(color=rgb(0xa050ff), glow=rgb(0xa050ff), power=2.5),
    'coveBlue': dict(color=rgb(0x3a7cff), glow=rgb(0x4a80ff), power=30),
    'spotBlue': dict(color=rgb(0x3a6cff), glow=rgb(0x5a86ff), power=80),
    'spotViolet': dict(color=rgb(0x9a4dff), glow=rgb(0xa066ff), power=80),
    'glassBright': dict(color=rgb(0xffdcaa), glow=rgb(0xffb668), power=2.6),
    'glass': dict(color=rgb(0x000000)),
    'silhouette': dict(color=rgb(0x000000)),
    'windowDark': dict(color=rgb(0x0a0c18)),
    'windowCool': dict(color=rgb(0x4d86c8), glow=rgb(0x7fc0ff), power=1.6),
    'windowWarm': dict(color=rgb(0xc89a60), glow=rgb(0xffbf78), power=1.6),
    'glassBlock': dict(color=rgb(0xe8c79a), glow=rgb(0xffb668), power=1.5),
    'lamp': dict(color=rgb(0xffe2b8), glow=rgb(0xffc684), power=9),
    'neonViolet': dict(color=rgb(0x8a3dff), glow=rgb(0x8a3dff), power=26),
    'neonMagenta': dict(color=rgb(0xff3fb4), glow=rgb(0xff3fb4), power=22),
    'neonBlue': dict(color=rgb(0x2f6ad0), glow=rgb(0x3f7cff), power=1.2),
    'neonGold': dict(color=rgb(0xffa638), glow=rgb(0xffa638), power=26),
}

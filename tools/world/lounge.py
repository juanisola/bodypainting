"""mobiliario de la alcoba: pozo de terciopelo, mesa con la clave de sol y objetos de la artista."""
import numpy as np
from scipy.interpolate import CubicSpline
from kit import unit, turn_y, turn_z

# mitad del ancho del pozo.
PIT = 2.5
CLEF = np.array([(0.02, -0.52), (-0.16, -0.5), (-0.17, -0.36), (-0.02, -0.34), (0.08, -0.46), (0.05, -0.1), (0.0, 0.2), (0.06, 0.47),
                 (0.18, 0.36), (0.1, 0.16), (-0.2, 0.02), (-0.27, -0.16), (-0.08, -0.3), (0.2, -0.22), (0.2, -0.04), (0.04, 0.02), (-0.06, -0.08), (0.0, -0.16)])
TABLE_BASE = np.array([(-0.5, 0.27), (-0.66, 0.36), (-0.8, 0.24), (-0.7, 0.08), (-0.45, 0.12), (-0.2, 0.4), (0.05, 0.47), (0.2, 0.34), (0.1, 0.17),
                       (-0.08, 0.17), (-0.12, 0.31), (0.06, 0.38), (0.3, 0.2), (0.55, 0.07), (0.8, 0.12), (0.84, 0.31), (0.68, 0.38), (0.6, 0.27)])


def build(kit, center, floor):
    sofa(kit, center)
    table(kit, np.array([center, 0.03, -3.25]))
    sign(kit, center)
    records(kit, center - 4.0, -4.9)
    coat_rack(kit, center - 2.95, floor, -6.25)
    heels(kit, center - 3.35, floor, -3.7)
    stereo(kit, center + 2.75, floor, -6.35)
    wall_logo(kit, center + 3.98, 2.95, -4.75)
    headphones(kit, center + 3.1, floor, -3.6)


def smooth(points, count):
    return CubicSpline(np.arange(len(points)), points)(np.linspace(0, len(points) - 1, count))


def lounge_path(center, inset, drop=0.0, count=22):
    """recorrido en u con esquinas redondeadas; drop hunde los extremos, que bajan hacia la camara."""
    x0, x1, z0, z1, radius = center - PIT + inset, center + PIT - inset, -2.35, -5.5 + inset, 1.0
    corner = np.linspace(0, np.pi / 2, count)
    left = np.c_[x0 + radius - radius * np.cos(corner), z1 + radius - radius * np.sin(corner)]
    right = np.c_[x1 - radius + radius * np.sin(corner), z1 + radius - radius * np.cos(corner)]
    run = np.linspace(z0, z1 + radius, 16, endpoint=False)
    middle = np.c_[np.linspace(x0 + radius, x1 - radius, 14)[1:-1], np.full(12, z1)]
    flat = np.r_[np.c_[np.full(16, x0), run], left, middle, right, np.c_[np.full(16, x1), run[::-1]]]
    near = np.clip((flat[:, 1] + 4.1) / 1.75, 0, 1)
    return np.c_[flat[:, 0], -drop * near * near * (3 - 2 * near), flat[:, 1]]


def rounded(width, height, radius, count=6):
    a = np.linspace(0, np.pi / 2, count)
    corner = np.c_[np.cos(a), np.sin(a)] * radius
    w, h = width / 2 - radius, height / 2 - radius
    return np.r_[corner + [w, h], np.c_[-corner[::-1, 0], corner[::-1, 1]] + [-w, h], -corner + [-w, -h], np.c_[corner[::-1, 0], -corner[::-1, 1]] + [w, -h]]


def sofa(kit, center):
    """sofa bajo por modulos: el respaldo desciende en curva hasta apoyarse en la alfombra."""
    for inset, y, width, height, radius, drop in ((0.6, 0.14, 1.1, 0.24, 0.05, 0), (0.66, 0.34, 1.0, 0.26, 0.11, 0.05), (0.2, 0.55, 0.36, 0.6, 0.16, 0.3)):
        path = lounge_path(center, inset, drop)
        path[:, 1] += y
        kit.sweep('velvet', path, rounded(width, height, radius), closed=True)
        for end in (0, -1):
            kit.box('velvet', path[end] + [0, 0, 0.0], (width - 0.02, height - 0.02, 0.2), 0.09, 0.2)
    path = lounge_path(center, 0.385, 0.3)
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    for s in np.arange(0.55, length[-1], 0.72):
        p = [np.interp(s, length, path[:, k]) for k in range(3)]
        kit.tube('velvetDark', [(p[0], 0.46 + p[1] * 0.2, p[2]), (p[0], 0.8 + p[1], p[2])], 0.011, 5)
    for dx, z, angle, lean in ((-1.75, -4.5, 0.75, 0.2), (-1.3, -4.75, 0.25, -0.15), (-1.85, -3.7, 1.2, 0.1), (1.75, -4.35, -0.8, -0.2), (1.85, -3.6, -1.2, 0.1)):
        kit.box('cushion', (center + dx, 0.66, z), (0.5, 0.44, 0.17), 0.08, 0.12, turn_y(angle) @ turn_z(lean))


def table(kit, base):
    """vidrio ovalado sobre una cinta cromada que dibuja el logo de la artista acostado."""
    kit.lathe('tableGlass', base * 0, [(1e-3, 0.018), (1.08, 0.018), (1.08, 0.018), (1.1, 0), (1.08, -0.018), (1.08, -0.018), (1e-3, -0.018)], 'y', 72)
    v, f, n, uv = kit.parts['tableGlass'].pop()
    kit.add('tableGlass', v * [1, 1, 0.62] + base + [0, 0.55, 0], f, unit(n * [1, 1, 1.6]), uv)
    curve = smooth(TABLE_BASE, 120)
    ribbon(kit, base, curve)
    top = base + [0, 0.57, 0]
    laptop(kit, top + [0.42, 0, -0.12], -0.25)
    for i, (material, angle) in enumerate((('cushion', 0.2), ('trim', -0.1), ('panelViolet', 0.35))):
        kit.box(material, top + [-0.42, 0.015 + i * 0.03, 0.12], (0.36, 0.028, 0.26), 0.005, 0.2, turn_y(angle))
    kit.lathe('chrome', top + [-0.02, 0, 0.05], [(0.06, 0), (0.06, 0.02), (0.04, 0.03)], 'y', 20)
    kit.ball('logo', top + [-0.02, 0.12, 0.05], (0.095, 0.095), 16, 28)
    kit.box('frame', top + [0.2, 0.05, 0.36], (0.26, 0.09, 0.1), 0.03, 0.1)
    kit.box('screen', top + [0.2, 0.052, 0.412], (0.17, 0.04, 0.004), 0.001)
    kit.box('cushion', top + [-0.72, 0.05, 0.1], (0.16, 0.09, 0.07), 0.02, 0.1, turn_y(0.5))
    kit.lathe('chrome', top + [-0.70, 0.05, 0.15], [(0.036, 0), (0.036, 0.04), (0.028, 0.045), (1e-3, 0.03)], 'z', 18)
    kit.lathe('tableGlass', top + [0.62, 0, 0.3], [(1e-3, 0), (0.05, 0), (0.055, 0.1), (0.052, 0.1)], 'y', 20)
    kit.lathe('redDrink', top + [0.62, 0.008, 0.3], [(1e-3, 0), (0.046, 0), (0.049, 0.055), (1e-3, 0.055)], 'y', 20)


def ribbon(kit, base, curve):
    """cinta ancha en profundidad: el perfil corre a lo largo de z."""
    path = np.c_[curve, np.zeros(len(curve))] + base + [0, 0.02, 0]
    kit.sweep('chrome', path, rounded(0.085, 0.34, 0.02, 3), (0, 0, 1.0), closed=True)


def laptop(kit, place, angle):
    turn = turn_y(angle)
    kit.box('metal', place + [0, 0.012, 0], (0.42, 0.018, 0.29), 0.006, 0.2, turn)
    kit.box('frame', place + turn @ [0, 0.022, -0.02], (0.37, 0.004, 0.15), 0.001, 0.2, turn)
    kit.box('metal', place + turn @ [0, 0.155, -0.17], (0.42, 0.275, 0.012), 0.005, 0.2, turn)
    kit.box('screen', place + turn @ [0, 0.158, -0.162], (0.385, 0.235, 0.004), 0.001, 0.2, turn)


def sign(kit, center):
    """cartel de acrilico magenta colgado frente al ventanal."""
    place = np.array([center, 4.0, -5.7])
    kit.sweep('signGlass', [place + [-1.0, 0, 0], place, place + [1.0, 0, 0]], rounded(0.2, 0.44, 0.09), closed=True)
    for side in (-1, 1):
        kit.box('signGlass', place + [side * 1.0, 0, 0], (0.04, 0.42, 0.18), 0.018)
        kit.tube('cable', [place + [side * 0.95, 0.2, 0], place + [side * 0.95, 1.1, 0]], 0.008, 5)
    for y in (-0.09, 0.09):
        kit.tube('neonMagenta', [place + [-0.92, y, 0.115], place + [0.92, y, 0.115]], 0.012, 6)


def records(kit, x, z):
    """panel violeta con discos de vinilo sobre la pared izquierda."""
    turn = turn_y(1.27)
    place = np.array([x - 0.2, 2.75, z])
    kit.box('panelViolet', place, (1.15, 1.3, 0.05), 0.01, 0.2, turn)
    for i in range(5):
        kit.box('frame', place + turn @ [(-0.46 + i * 0.23), 0, 0.027], (0.006, 1.28, 0.004), 0.001, 0.5, turn)
        kit.box('frame', place + turn @ [0, -0.52 + i * 0.26, 0.027], (1.13, 0.006, 0.004), 0.001, 0.5, turn)
    for u, y in ((0.0, 0.5), (0.05, 0.2), (0.28, 0.1), (0.42, -0.05), (-0.18, 0.02), (-0.32, 0.12), (-0.45, 0.24), (0.02, -0.22), (-0.03, -0.48)):
        disc(kit, place + turn @ [u, y, 0.045], turn)


def disc(kit, place, turn):
    before = len(kit.parts.get('rubber', []))
    kit.lathe('rubber', (0, 0, 0), [(0.105, 0), (0.105, 0.008), (0.04, 0.01)], 'z', 28)
    kit.lathe('logo', (0, 0, 0), [(0.04, 0.011), (1e-3, 0.012)], 'z', 18)
    for material, index in (('rubber', before), ('logo', -1)):
        v, f, n, uv = kit.parts[material].pop(index)
        kit.add(material, v @ turn.T + place, f, n @ turn.T, uv)


def coat_rack(kit, x, y, z):
    """perchero de cano curvo con el tapado de piel lila."""
    kit.lathe('chrome', (x, y, z), [(1e-3, 0), (0.22, 0), (0.22, 0.02), (0.04, 0.05), (0.03, 0.09)], 'y', 32)
    kit.pipe('chrome', [(x, y + 0.05, z), (x, y + 1.35, z), (x - 0.3, y + 1.35, z), (x - 0.3, y + 1.8, z), (x - 0.85, y + 1.8, z), (x - 0.85, y + 2.15, z)], 0.024, 0.1, 12)
    kit.ball('brass', (x - 0.85, y + 2.18, z), (0.045, 0.045), 10, 16)
    fur_coat(kit, np.array([x - 0.72, y + 1.74, z + 0.06]))


def fur_coat(kit, top):
    """pelo largo en capas sobre un cuerpo conico: cada mechon cae siguiendo la prenda."""
    rng = np.random.default_rng(8)
    girth = lambda h: 0.07 + 0.22 * h ** 0.6 + 0.05 * np.sin(h * 5)
    kit.lathe('furDark', top, [(girth(h) * 0.8, -1.5 * h) for h in np.linspace(0, 1, 12)], 'y', 20)
    for i in range(520):
        h = rng.uniform(0, 0.93)
        angle = i * 2.39996
        out = np.array([np.cos(angle), 0, np.sin(angle) * 0.8])
        root = top + out * girth(h) * 0.85 + [0, -1.5 * h, 0]
        down = unit(np.array([0, -1.0, 0]) + out * rng.uniform(0.25, 0.6) + rng.normal(size=3) * 0.12)
        side = unit(np.cross(down, out))
        length, width = rng.uniform(0.2, 0.32), rng.uniform(0.06, 0.1)
        s = np.linspace(0, 1, 5)[:, None]
        spine = root + down * length * s - out * 0.05 * s * s
        v = np.stack([spine - side * width / 2, spine + side * width / 2], 1).reshape(-1, 3)
        u = 0.005 + 0.123 * rng.integers(3)
        uv = np.stack([np.c_[np.full(5, u), 0.02 + 0.46 * s[:, 0]], np.c_[np.full(5, u + 0.118), 0.02 + 0.46 * s[:, 0]]], 1).reshape(-1, 2)
        f = np.array([q for k in range(4) for q in ([2 * k, 2 * k + 2, 2 * k + 1], [2 * k + 1, 2 * k + 2, 2 * k + 3])])
        n = np.tile(unit(out + [0, 0.35, 0]), (10, 1))
        kit.add('fur', v, kit.orient(v, n, f), n, uv)


def heels(kit, x, y, z):
    """par de stilettos plateados sobre el escalon."""
    for dx, angle in ((0, 0.4), (0.3, 0.75)):
        turn = turn_y(angle)
        at = lambda *p: np.array([x + dx, y, z]) + turn @ np.array(p)
        kit.sweep('chrome', smooth(np.array([at(-0.1, 0.13, 0), at(-0.04, 0.1, 0), at(0.04, 0.035, 0), at(0.1, 0.016, 0), at(0.16, 0.014, 0)]), 16), rounded(0.06, 0.022, 0.009, 3), closed=True)
        kit.lathe('chrome', at(-0.1, 0, 0), [(0.005, 0), (0.006, 0.06), (0.018, 0.12), (1e-3, 0.13)], 'y', 10)
        kit.ball('chrome', at(0.12, 0.022, 0), (0.042, 0.024), 8, 14)


def stereo(kit, x, y, z):
    """equipo de musica: torre de aparatos, dos bafles, bandeja, copa y revistero."""
    for dx in (-0.55, 0.62):
        kit.box('rubber', (x + dx, y + 0.5, z), (0.46, 1.0, 0.4), 0.02, 0.2)
        cone(kit, x + dx, y + 0.32, z + 0.2, 0.17)
        cone(kit, x + dx, y + 0.68, z + 0.2, 0.09)
        cone(kit, x + dx, y + 0.87, z + 0.2, 0.05)
    kit.box('rubber', (x + 0.03, y + 0.5, z), (0.56, 1.0, 0.4), 0.015, 0.2)
    for i in range(3):
        level = y + 0.86 - i * 0.17
        kit.box('metal', (x + 0.03, level, z + 0.2), (0.52, 0.14, 0.03), 0.008, 0.2)
        kit.box('screen', (x - 0.07, level + 0.02, z + 0.217), (0.16, 0.035, 0.003), 0.001)
        for k in range(3):
            kit.drum('chrome', (x + 0.12 + k * 0.06, level - 0.02, z + 0.225), 0.02, 0.02, 'z', 0.004, 14)
    kit.box('wood', (x + 0.03, y + 1.05, z), (0.54, 0.09, 0.38), 0.015, 0.2)
    kit.drum('rubber', (x - 0.02, y + 1.11, z), 0.16, 0.02, segments=36)
    kit.pipe('chrome', [(x + 0.22, y + 1.1, z - 0.1), (x + 0.22, y + 1.15, z - 0.1), (x + 0.12, y + 1.14, z + 0.08)], 0.007, 0.02, 6)
    kit.box('tableGlass', (x + 0.03, y + 1.3, z - 0.2), (0.54, 0.38, 0.015), 0.004)
    glass = np.array([x + 0.62, y + 1.0, z])
    kit.lathe('tableGlass', glass, [(0.05, 0), (0.008, 0.012), (0.008, 0.14), (0.085, 0.25), (0.082, 0.25)], 'y', 20)
    kit.lathe('redDrink', glass, [(0.008, 0.142), (0.062, 0.215), (1e-3, 0.215)], 'y', 20)
    rack = np.array([x + 1.08, y, z + 0.35])
    for i, material in enumerate(('panelViolet', 'velvet', 'trim', 'frame')):
        kit.box(material, rack + [i * 0.025, 0.28 + 0.02 * i, -0.05 * i], (0.3, 0.42, 0.012), 0.003, 0.2, turn_y(-0.3))
    for dz in (0.05, -0.22):
        kit.tube('chrome', rack + np.array([[-0.17, 0.0, dz], [-0.17, 0.3, dz], [0.2, 0.3, dz], [0.2, 0.0, dz]]), 0.009, 6)


def cone(kit, x, y, z, r):
    kit.lathe('chrome', (x, y, z), [(r * 1.12, 0), (r * 1.12, 0.012), (r, 0.018), (r * 0.94, 0.01)], 'z', 32)
    kit.lathe('rubber', (x, y, z), [(r * 0.94, 0.01), (r * 0.82, 0.018), (r * 0.72, 0.004), (r * 0.3, -0.04)], 'z', 32)
    kit.ball('chrome', (x, y, z - 0.03), (r * 0.3, r * 0.3), 8, 16)


def wall_logo(kit, x, y, z):
    """clave de sol metalica, el logo de la artista, separada de la pared."""
    curve = smooth(CLEF, 150)
    turn = turn_y(-1.0)
    path = np.c_[curve[:, 0] * 1.75, curve[:, 1] * 1.75, 0.05 * np.sin(np.linspace(0, 17, 150))] @ turn.T + [x, y, z]
    kit.tube('logo', path, 0.052, 12)


def headphones(kit, x, y, z):
    a = np.linspace(0.1, np.pi - 0.1, 20)
    kit.tube('rubber', np.c_[x + 0.12 * np.cos(a), y + 0.06 + 0.17 * np.sin(a), z - 0.09 * np.sin(a)], 0.016, 8)
    for side in (-1, 1):
        kit.drum('rubber', (x + side * 0.12, y + 0.07, z), 0.065, 0.05, 'x', 0.015, 24)

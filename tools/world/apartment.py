"""departamento de la artista: alcoba con ventanal, muros curvos, ascensor y piso pulido."""
import numpy as np
from kit import unit, turn_y
import lounge

LEFT, RIGHT = -4.0, 16.0
MIDDLE = (LEFT + RIGHT) / 2
# eje de la alcoba y sus paredes laterales, que se abren hacia la camara.
CENTER = 8.4
BACK, MOUTH = -7.2, -3.5
HALF_BACK, HALF_MOUTH = 3.55, 4.75
PLATFORM = 0.66
CEILING = 4.9
HALF_WINDOW = 2.55


def build(kit):
    shell(kit)
    facade(kit)
    alcove(kit)
    window(kit)
    steps(kit)
    ceiling(kit)
    curved_wall(kit, 2.15, 1.75)
    curved_wall(kit, 14.5, 1.6)
    elevator(kit, -1.2, -3.3)
    palm(kit, -3.0, -1.9)
    for side in (-1, 1):
        sconce(kit, CENTER + side * 3.02, 2.95)
    lounge.build(kit, CENTER, PLATFORM)


def shell(kit):
    width = RIGHT - LEFT
    kit.box('floorPolished', (MIDDLE, -0.09, -0.95), (width, 0.18, 6.3), 0.03, 0.3)
    # la alfombra baja de la alcoba y termina antes de la franja por donde se corre.
    kit.box('carpet', (CENTER, 0.012, -3.3), (6.2, 0.03, 4.4), 0.012, 0.25)
    # canto de la losa: hormigon, moldura metalica y linea de luz.
    kit.box('concrete', (MIDDLE, -0.62, 1.95), (width, 0.86, 0.5), 0.03)
    kit.box('metal', (MIDDLE, -0.2, 2.24), (width, 0.12, 0.1), 0.02)
    kit.box('neonMagenta', (MIDDLE, -0.3, 2.23), (width - 0.3, 0.035, 0.04), 0.005)
    kit.box('wallBlue', (LEFT - 0.2, 2.6, -1.4), (0.4, 5.6, 7.2), 0.02, 0.3)
    kit.box('wallBlue', ((LEFT + 1.6) / 2, 2.6, -3.75), (1.6 - LEFT, 5.4, 0.5), 0.02, 0.25)
    # detras de los muros curvos no se ve la ciudad: la unica vista es el ventanal.
    for x0, x1 in ((1.4, CENTER - HALF_MOUTH + 0.1), (CENTER + HALF_MOUTH - 0.1, RIGHT)):
        kit.box('wallBlue', ((x0 + x1) / 2, 2.6, -4.75), (x1 - x0, 5.4, 0.3), 0.02, 0.25)
    kit.box('wallBlue', (RIGHT - 0.1, 2.6, -3.8), (0.3, 5.4, 2.0), 0.02, 0.25)
    kit.box('frame', (RIGHT - 0.1, 2.45, -2.75), (0.36, 4.9, 0.16), 0.03)
    kit.box('frame', (RIGHT - 0.1, CEILING - 0.2, -0.3), (0.3, 0.3, 4.8), 0.03)


def facade(kit):
    """frente del edificio por debajo de la losa."""
    width = RIGHT - LEFT
    kit.box('concreteDark', (MIDDLE, -15.5, 0.4), (width, 29, 2.6), 0.04, 0.8)
    for i in range(9):
        x = LEFT + 1.4 + i * (width - 2.8) / 8
        kit.box('concrete', (x, -6, 1.8), (0.42, 9.8, 0.5), 0.05, 0.7)
        if i == 8:
            continue
        middle = x + (width - 2.8) / 16
        for row in range(3):
            y = -2.35 - row * 2.5
            lit = (i * 5 + row * 3) % 4 == 0
            kit.box('frame', (middle, y, 1.72), (2.3, 1.7, 0.08), 0.02)
            kit.box('windowWarm' if lit else 'windowDark', (middle, y, 1.76), (2.1, 1.5, 0.04), 0.005, 0.4)
            kit.box('frame', (middle, y, 1.8), (0.06, 1.5, 0.07), 0.01)
            kit.box('concrete', (middle, y - 0.95, 1.9), (2.5, 0.1, 0.34), 0.03)


def alcove(kit):
    """paredes laterales abiertas como un escenario y pared del fondo alrededor del ventanal."""
    for side in (-1, 1):
        near = np.array([CENTER + side * HALF_MOUTH, 0, MOUTH])
        far = np.array([CENTER + side * HALF_BACK, 0, BACK])
        run = far - near
        turn = turn_y(np.arctan2(-run[2], run[0]))
        middle = (near + far) / 2 + [side * 0.1, 2.5, 0]
        kit.box('wallBlue', middle, (np.linalg.norm(run) + 0.1, 5.2, 0.2), 0.02, 0.22, turn)
        kit.box('brass', near + [side * 0.02, 2.5, 0.03], (0.1, 5.0, 0.12), 0.02)
        edge = CENTER + side * (HALF_WINDOW + HALF_BACK + 0.2) / 2
        kit.box('wallWarm', (edge, 2.5, BACK - 0.1), (HALF_BACK - HALF_WINDOW + 0.2, 5.2, 0.2), 0.02, 0.22)
    kit.box('wallWarm', (CENTER, 4.62, BACK - 0.1), (HALF_WINDOW * 2, 0.75, 0.2), 0.02, 0.22)


def window(kit):
    """dos hojas arriba y cuatro abajo, con marco oscuro."""
    left, right = CENTER - HALF_WINDOW, CENTER + HALF_WINDOW
    bottom, top = PLATFORM + 0.05, 4.24
    transom = top - (top - bottom) * 0.25
    for x, high, thick in ((left, top, 0.1), (right, top, 0.1), (CENTER, top, 0.1), (CENTER - HALF_WINDOW / 2, transom, 0.09), (CENTER + HALF_WINDOW / 2, transom, 0.09)):
        kit.box('frame', (x, (bottom + high) / 2, BACK), (thick, high - bottom, 0.16), 0.02, 0.4)
    for y in (bottom, transom, top):
        kit.box('frame', (CENTER, y, BACK), (right - left + 0.1, 0.09, 0.16), 0.02, 0.4)
    v = np.array([[left, bottom, BACK], [right, bottom, BACK], [right, top, BACK], [left, top, BACK]])
    kit.add('glass', v, [[0, 1, 2], [0, 2, 3]], np.tile([0, 0, 1.0], (4, 1)))


def step_front(side, inner, outer, z, depth, count=40):
    """borde curvo del escalon: sale recto del pozo y se recoge hacia la pared."""
    t = np.linspace(0, 1, count)
    x = CENTER + side * (inner + (outer - inner) * t)
    return np.c_[x, np.zeros(count), z - depth * t ** 2.6]


def tread(kit, front, back_z, back_scale, top):
    """huella de alfombra: une el borde curvo con el fondo y termina en un canto redondeado."""
    rows = np.linspace(0, 1, 14)[:, None, None]
    back = front.copy()
    back[:, 2] = back_z
    back[:, 0] = CENTER + (front[:, 0] - CENTER) * back_scale
    grid = front[None] * (1 - rows) + back[None] * rows
    grid[..., 1] = top
    n, m = grid.shape[:2]
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    q = (i * m + j).ravel()
    faces = np.r_[np.c_[q, q + 1, q + m], np.c_[q + 1, q + m + 1, q + m]]
    v = grid.reshape(-1, 3)
    normals = np.tile([0, 1.0, 0], (len(v), 1))
    kit.add('carpet', v, kit.orient(v, normals, faces), normals, v[:, [0, 2]])
    lip = front.copy()
    lip[:, 1] = top - 0.035
    kit.tube('carpet', lip, 0.036, 8)


def steps(kit):
    """dos escalones por lado; las contrahuellas son ladrillos de vidrio iluminados."""
    kit.box('carpet', (CENTER, PLATFORM / 2, -6.3), (HALF_BACK * 2 + 0.6, PLATFORM, 1.7), 0.03, 0.25)
    for side in (-1, 1):
        for inner, outer, z, top in ((lounge.PIT, 4.62, -2.75, PLATFORM), (lounge.PIT, 5.25, -2.3, PLATFORM / 2)):
            front = step_front(side, inner, outer, z, 0.85)
            tread(kit, front, -5.5 if top == PLATFORM else -4.0, 0.93, top)
            blocks(kit, front + [0, top - 0.185, -0.05], 8)
            wall = front + [0, top - 0.19, -0.12]
            kit.sweep('frame', wall, [(-0.02, -0.15), (0.02, -0.15), (0.02, 0.13), (-0.02, 0.13)], closed=True)
            # el costado que da al pozo queda cubierto de alfombra.
            kit.box('carpet', (front[0, 0] + side * 0.03, top / 2, z - 1.5), (0.06, top - 0.02, 3.0), 0.02, 0.25)


def blocks(kit, path, count):
    """ladrillos facetados: cada uno es una red de piramides que reparte la luz en rombos."""
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    size = length[-1] / count
    for i in range(count):
        s = (i + 0.5) * size
        place = np.array([np.interp(s, length, path[:, k]) for k in range(3)])
        ahead = np.array([np.interp(min(s + 0.05, length[-1]), length, path[:, k]) for k in range(3)])
        along = unit(ahead - place)
        if along[0] < 0:
            along = -along
        out = np.cross(along, [0, 1.0, 0])
        out = out if out[2] > 0 else -out
        half, tall = size / 2 - 0.022, 0.128
        turn = np.stack([along, [0, 1.0, 0], out], 1)
        kit.box('frame', place - out * 0.012, (size - 0.004, 0.29, 0.03), 0.008, 0.2, turn)
        for u in range(3):
            for w in range(3):
                facet(kit, place, along, out, ((u + 0.5) / 1.5 - 1) * half, ((w + 0.5) / 1.5 - 1) * tall, half / 3, tall / 3, (u + w) % 2)


def facet(kit, place, along, out, x, y, half, tall, flip):
    up = np.array([0, 1.0, 0])
    middle = place + along * x + up * y + out * 0.012
    corner = [middle + along * a * half + up * b * tall for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    tip = middle + out * 0.022
    for k in range(4):
        v = np.array([corner[k], corner[(k + 1) % 4], tip])
        n = np.cross(v[1] - v[0], v[2] - v[0])
        n = unit(n if n @ out > 0 else -n)
        normals = np.tile(n, (3, 1))
        kit.add('glassBright' if (k + flip) % 2 else 'glassBlock', v, kit.orient(v, normals, np.array([[0, 1, 2]])), normals)


def ceiling(kit):
    """cielorraso en bandeja sobre la alcoba: la luz azul sale de la garganta."""
    y = CEILING
    width = RIGHT - LEFT
    kit.box('wallBlue', (MIDDLE, y + 0.1, -0.7), (width, 0.2, 5.8), 0.03, 0.4)
    kit.box('wallBlue', (CENTER, y + 0.62, -5.4), (9.6, 0.1, 4.2), 0.02, 0.3)
    kit.box('wallWarm', (CENTER, y + 0.06, -7.05), (9.6, 0.14, 0.7), 0.02, 0.25)
    kit.box('wallWarm', (CENTER, y + 0.06, -3.55), (9.8, 0.14, 0.5), 0.02, 0.25)
    for side in (-1, 1):
        kit.box('wallWarm', (CENTER + side * 4.05, y + 0.06, -5.3), (1.5, 0.14, 4.0), 0.02, 0.25)
        kit.box('coveBlue', (CENTER + side * 3.36, y + 0.2, -5.3), (0.06, 0.06, 2.9), 0.01)
    for z in (-6.72, -3.86):
        kit.box('coveBlue', (CENTER, y + 0.2, z), (6.7, 0.06, 0.06), 0.01)
    kit.box('concrete', (MIDDLE, y + 0.95, 2.2), (width, 1.7, 0.3), 0.04, 0.5)
    kit.box('metal', (MIDDLE, y + 0.06, 2.24), (width, 0.1, 0.42), 0.03)
    kit.box('neonMagenta', (MIDDLE, y + 0.14, 2.39), (width - 0.3, 0.035, 0.04), 0.005)
    kit.box('metal', (MIDDLE, y + 1.85, 2.1), (width, 0.14, 0.7), 0.04)
    kit.box('concrete', (MIDDLE, y + 1.0, -2.9), (width, 1.5, 9.6), 0.04, 0.8)


def curved_wall(kit, x, radius):
    """muro cilindrico metalizado; los focos al ras dibujan franjas verticales de luz."""
    z = MOUTH - 1.05
    kit.lathe('wallCurved', (x, 0, z), [(radius, h) for h in np.linspace(0.05, 3.95, 20)], 'y', 72)
    kit.lathe('metal', (x, 0, z), [(radius + 0.02, 0), (radius + 0.02, 0.07), (radius, 0.08)], 'y', 72)
    kit.lathe('metal', (x, 3.95, z), [(radius, 0), (radius + 0.015, 0.02), (radius + 0.015, 0.05), (1e-3, 0.06)], 'y', 72)
    for angle, material in ((-0.62, 'spotViolet'), (0.5, 'spotBlue')):
        out = np.array([np.sin(angle), 0, np.cos(angle)])
        spot = np.array([x, 0, z]) + out * (radius + 0.13)
        kit.drum(material, spot + [0, 4.75, 0], 0.09, 0.05, segments=16)
        kit.drum(material, spot + [0, 0.03, 0], 0.07, 0.03, segments=16)


def elevator(kit, x, z):
    """ascensor cromado con luz violeta por arriba y por abajo, y sus dos botoneras."""
    z += 0.06
    width, height = 1.5, 2.75
    for side in (-1, 1):
        kit.box('steel', (x + side * 0.37, height / 2, z), (0.72, height, 0.06), 0.012, 0.18)
        kit.box('frame', (x + side * (width / 2 + 0.05), height / 2, z + 0.05), (0.12, height + 0.1, 0.2), 0.02)
        kit.box('frame', (x + side * 1.12, 1.25, z - 0.02), (0.16, 0.44, 0.05), 0.02)
        for y in (1.14, 1.36):
            kit.lathe('neonViolet', (x + side * 1.12, y, z + 0.02), [(0.032, 0), (0.038, 0.008), (0.044, 0)], 'z', 20)
        kit.drum('spotBlue', (x + side * 1.55, 4.75, z + 0.16), 0.09, 0.05, segments=16)
        kit.drum('spotViolet', (x + side * 1.55, 0.03, z + 0.16), 0.07, 0.03, segments=16)
    kit.box('frame', (x, height + 0.06, z + 0.05), (width + 0.24, 0.12, 0.2), 0.02)
    kit.box('neonViolet', (x, height - 0.03, z + 0.06), (width - 0.04, 0.03, 0.03), 0.005)
    kit.box('neonViolet', (x, 0.025, z + 0.08), (width - 0.04, 0.03, 0.03), 0.005)


def palm(kit, x, z):
    """palmera en maceta plateada, a un costado del ascensor."""
    kit.lathe('chrome', (x, 0, z), [(1e-3, 0), (0.2, 0), (0.2, 0), (0.33, 0.85), (0.33, 0.85), (0.29, 0.85), (0.27, 0.76), (1e-3, 0.76)], 'y', 36)
    rng = np.random.default_rng(3)
    for k in range(4):
        lean = np.array([rng.uniform(-0.25, 0.25), 0, rng.uniform(-0.15, 0.15)])
        top = np.array([x, 1.6 + 0.28 * k, z]) + lean
        kit.tube('wood', np.array([[x + lean[0] * 0.2, 0.7, z], [x + lean[0] * 0.5, 1.2, z + lean[2] * 0.5], top]), 0.022, 7)
        for i in range(8):
            frond(kit, top, i * 0.785 + k * 0.4 + rng.uniform(-0.2, 0.2), rng.uniform(0.75, 1.1), rng)


def frond(kit, base, angle, length, rng):
    """hoja pinnada: un nervio curvo con foliolos solidos a cada lado."""
    out = np.array([np.cos(angle), 0, np.sin(angle)])
    s = np.linspace(0, 1, 12)[:, None]
    spine = base + out * length * s * (1 - 0.25 * s) + np.array([0, 1.0, 0]) * (0.55 * s - 0.95 * s * s) * length
    kit.tube('leaf', spine, 0.006, 4)
    side = np.cross(out, [0, 1.0, 0])
    for i in np.linspace(1, 11, 20):
        root = np.array([np.interp(i, range(12), spine[:, k]) for k in range(3)])
        reach = length * 0.36 * np.sin(np.pi * (0.12 + 0.8 * i / 11))
        for sign in (-1, 1):
            tip = root + (side * sign + out * 0.75 - np.array([0, 0.42 + rng.uniform(0, 0.2), 0])) * reach
            wide = out * 0.016
            middle = (root + tip) / 2 + [0, 0.02, 0]
            v = np.array([root, middle - wide, middle + wide, tip])
            n = unit(np.cross(tip - root, wide) * sign)
            normals = np.tile(n if n[1] > 0 else -n, (4, 1))
            kit.add('leaf', v, kit.orient(v, normals, np.array([[0, 1, 2], [1, 3, 2]])), normals)


def sconce(kit, x, y):
    """aplique doble del video: cuatro tubos esmerilados sobre una placa de bronce."""
    z = BACK + 0.1
    kit.box('brass', (x, y, z), (0.2, 0.34, 0.06), 0.02)
    for side in (-0.17, 0.17):
        kit.pipe('brass', [(x, y, z + 0.03), (x + side, y, z + 0.14), (x + side, y, z + 0.18)], 0.014, 0.04, 6)
        kit.drum('brass', (x + side, y, z + 0.2), 0.075, 0.09)
        for up in (-0.27, 0.27):
            kit.drum('lamp', (x + side, y + up, z + 0.2), 0.088, 0.4, segments=16)

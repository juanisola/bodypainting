"""azoteas industriales: superficies jugables con fachada, tuberias y luces."""
import numpy as np
from kit import turn_z

FRONT = 2.0


def platform(kit, spec):
    builder = {'roof': roof, 'gantry': gantry, 'block': block, 'mover': mover}.get(spec['kind'])
    if builder:
        builder(kit, spec['x'], spec['top'], spec['width'], spec['height'], np.random.default_rng(int(spec['x'] * 10)))


def roof(kit, x, top, width, height, rng, rows=3):
    center = x + width / 2
    # piso en losas con juntas: el plano jugable se lee por la moldura luminosa del canto.
    slabs = max(2, round(width / 2.4))
    size = width / slabs
    for i in range(slabs):
        kit.box('concrete', (x + size * (i + 0.5), top - 0.12, -0.75), (size - 0.025, 0.24, 5.3), 0.035, 0.35)
    kit.box('metal', (center, top - 0.2, FRONT), (width, 0.34, 0.24), 0.05, 0.5)
    kit.box('neonViolet', (center, top - 0.24, FRONT + 0.125), (width - 0.5, 0.04, 0.03), 0.005)
    kit.box('metalDark', (center, top - 0.55, FRONT - 0.12), (width - 0.2, 0.34, 0.3), 0.04, 0.5)
    for i in range(int(width / 0.9)):
        kit.drum('chrome', (x + 0.5 + i * 0.9, top - 0.55, FRONT + 0.04), 0.035, 0.04, 'z', 0.01, 8)
    kit.box('concreteDark', (center, top - height / 2 - 0.4, -0.9), (width - 0.3, height, 4.4), 0.04, 0.7)
    facade(kit, x, top, width, rng, rows)
    parapet(kit, x, top, width)


def parapet(kit, x, top, width):
    """murete trasero con baranda: cierra el espacio sin tapar la ciudad."""
    center, z = x + width / 2, -3.25
    kit.box('concrete', (center, top + 0.28, z), (width, 0.56, 0.3), 0.05, 0.35)
    kit.box('metal', (center, top + 0.6, z), (width + 0.06, 0.08, 0.42), 0.025, 0.6)
    posts = max(2, round(width / 1.7))
    for i in range(posts + 1):
        kit.drum('metal', (x + 0.15 + (width - 0.3) * i / posts, top + 0.95, z), 0.025, 0.7, segments=8)
    for y in (0.95, 1.28):
        kit.tube('metal', [(x + 0.1, top + y, z), (x + width - 0.1, top + y, z)], 0.024, 8)


def facade(kit, x, top, width, rng, rows=3):
    bays = max(1, round(width / 3.1))
    step = width / bays
    z = FRONT - 0.45
    for i in range(bays + 1):
        px = min(max(x + step * i, x + 0.3), x + width - 0.3)
        kit.box('metalDark', (px, top - 5.4, z + 0.12), (0.46, 9.4, 0.5), 0.05, 0.6)
        kit.box('metal', (px, top - 1.15, z + 0.2), (0.62, 0.7, 0.52), 0.06)
        for dy in (-0.2, 0.2):
            for dx in (-0.2, 0.2):
                kit.drum('chrome', (px + dx, top - 1.15 + dy, z + 0.47), 0.04, 0.04, 'z', 0.012, 8)
    for i in range(bays):
        cx, inner = x + step * (i + 0.5), step - 0.7
        for row in range(rows):
            y = top - 2 - row * 2.35
            [window_bay, vent_bay, panel_bay][(i * 2 + row + int(x)) % 3](kit, cx, y, z, inner, rng)
            kit.box('metalDark', (cx, y - 1.15, z + 0.06), (inner + 0.1, 0.16, 0.36), 0.04, 0.6)
    pipe_run(kit, x, top, width, z)


def window_bay(kit, x, y, z, width, rng):
    lit = rng.random() < 0.6
    kit.box('frame', (x, y, z - 0.08), (width, 1.9, 0.1), 0.02)
    panes = max(2, round(width / 0.8))
    size = width / panes
    for i in range(panes):
        name = ('windowCool' if rng.random() < 0.7 else 'windowWarm') if lit and rng.random() < 0.8 else 'windowDark'
        kit.box(name, (x - width / 2 + size * (i + 0.5), y, z), (size - 0.09, 1.7, 0.05), 0.01, 0.4)
        kit.box('frame', (x - width / 2 + size * (i + 0.5), y + 0.25, z + 0.04), (size - 0.06, 0.05, 0.05), 0.01)


def vent_bay(kit, x, y, z, width, rng):
    kit.box('metalDark', (x, y, z - 0.1), (width, 1.9, 0.1), 0.02)
    for i in range(9):
        kit.box('metal', (x, y - 0.8 + i * 0.2, z), (width - 0.12, 0.03, 0.2), 0.008, 0.8, None)
    if rng.random() < 0.6:
        kit.box('neonBlue', (x, y, z - 0.03), (width - 0.3, 1.7, 0.02), 0.004)


def panel_bay(kit, x, y, z, width, rng):
    kit.box('panel', (x, y, z - 0.03), (width, 1.9, 0.14), 0.05, 0.5)
    kit.box('metalDark', (x - width * 0.18, y + 0.1, z + 0.1), (width * 0.4, 1.1, 0.16), 0.05)
    for i in range(4):
        kit.box('metal', (x + width * 0.27, y + 0.5 - i * 0.24, z + 0.06), (width * 0.26, 0.07, 0.06), 0.02)
    kit.box('neonGold' if rng.random() < 0.5 else 'neonMagenta', (x - width * 0.18, y + 0.42, z + 0.19), (width * 0.14, 0.05, 0.02), 0.006)


def pipe_run(kit, x, top, width, z):
    for k, (dy, r, name) in enumerate(((-0.95, 0.075, 'copper'), (-1.16, 0.05, 'metal'), (-1.3, 0.035, 'cable'))):
        drop = x + width * (0.24 + 0.2 * k)
        kit.pipe(name, [(x + 0.1, top + dy, z + 0.55), (drop, top + dy, z + 0.55), (drop, top - 9, z + 0.55)], r, 0.22, 10)
        kit.pipe(name, [(drop + 0.3, top - 9, z + 0.62), (drop + 0.3, top + dy, z + 0.62), (x + width - 0.1, top + dy, z + 0.62)], r, 0.22, 10)
        for px in np.arange(x + 1, x + width - 0.6, 2.2):
            kit.drum('metalDark', (px, top + dy, z + 0.58), r + 0.03, 0.09, 'x', 0.01, 10)


def gantry(kit, x, top, width, height, rng):
    center = x + width / 2
    kit.box('metalDark', (center, top - 0.07, -0.2), (width - 0.1, 0.05, 2.7), 0.01, 0.5)
    for i in range(int(width / 0.16)):
        kit.box('metal', (x + 0.1 + i * 0.16, top - 0.025, -0.2), (0.045, 0.05, 2.72), 0.008, 0.9)
    for z in (-1.6, 1.2):
        for y in (top - 0.08, top - height - 0.12):
            kit.box('metal', (center, y, z), (width, 0.13, 0.13), 0.025, 0.5)
        bays = max(3, round(width / 0.62))
        size = width / bays
        for i in range(bays):
            angle = np.arctan2(height, size) * (1 if i % 2 else -1)
            kit.box('metalDark', (x + size * (i + 0.5), top - height / 2 - 0.1, z), (np.hypot(size, height), 0.055, 0.055), 0.012, 1, turn_z(angle))
    kit.box('neonMagenta', (center, top - 0.08, 1.275), (width - 0.24, 0.035, 0.03), 0.005)
    for side in (x + 0.12, x + width - 0.12):
        kit.box('hazard', (side, top - 0.08, 1.2), (0.26, 0.17, 0.2), 0.03)
        kit.drum('neonGold', (side, top - height - 0.24, 1.2), 0.05, 0.08, segments=12)
        for z in (-1.6,):
            kit.tube('cable', [(side, top, z), (side, top + 14, z)], 0.028, 6)
            kit.drum('metal', (side, top + 0.12, z), 0.07, 0.24, segments=10)
    for y in (0.5, 1.0):
        kit.tube('metal', [(x + 0.1, top + y, -1.6), (x + width - 0.1, top + y, -1.6)], 0.022, 7)
    for i in range(3):
        kit.drum('metal', (x + 0.4 + i * (width - 0.8) / 2, top + 0.5, -1.6), 0.02, 1, segments=7)
    kit.cable('cable', (x + 0.3, top - height - 0.15, 0.9), (x + width - 0.3, top - height - 0.15, 0.9), 0.35, 0.025)


def block(kit, x, top, width, height, rng):
    """tablero electrico abierto, como el que chispea en el videoclip."""
    center, middle, z = x + width / 2, top - height / 2, 0.98
    kit.box('metal', (center, middle, -0.35), (width, height, 2.6), 0.07, 0.3)
    kit.box('metalDark', (center, top - 0.03, -0.35), (width + 0.12, 0.1, 2.72), 0.03, 0.5)
    kit.box('hazard', (center, top - 0.13, z + 0.02), (width - 0.1, 0.11, 0.05), 0.01)
    kit.box('metalDark', (center - width * 0.2, middle - 0.08, z - 0.02), (width * 0.46, height * 0.66, 0.1), 0.02)
    for i in range(3):
        for j in range(4):
            px, py = center - width * 0.35 + j * width * 0.1, middle + 0.24 - i * 0.27
            kit.box('cable', (px, py, z + 0.05), (width * 0.075, 0.18, 0.08), 0.015)
            kit.box(['neonMagenta', 'neonGold', 'neonViolet'][(i + j) % 3], (px, py + 0.05, z + 0.095), (0.05, 0.025, 0.012), 0.003)
    for i in range(5):
        a = center - width * 0.38 + i * 0.13
        kit.cable('cable' if i % 2 else 'copper', (a, middle - 0.42, z + 0.07), (a + 0.36, middle - 0.44, z + 0.07), 0.12 + 0.03 * i, 0.013)
    for i in range(7):
        kit.box('metalDark', (center + width * 0.27, middle + height * 0.28 - i * height * 0.09, z), (width * 0.34, 0.05, 0.1), 0.012)
    kit.lathe('metalDark', (center, top + 0.01, -0.7), [(0.6, 0), (0.6, 0.03), (0.52, 0.03), (0.52, -0.01)], 'y', 28)


def mover(kit, x, top, width, height, rng):
    center = x + width / 2
    kit.box('metal', (center, top - 0.1, -0.1), (width, 0.2, 2.5), 0.05, 0.4)
    kit.box('metalDark', (center, top - 0.3, -0.1), (width - 0.4, 0.24, 2.1), 0.05, 0.4)
    for side in (x + 0.16, x + width - 0.16):
        kit.box('hazard', (side, top - 0.1, 1.14), (0.3, 0.17, 0.06), 0.015)
    kit.box('neonGold', (center, top - 0.1, 1.155), (width - 0.8, 0.05, 0.03), 0.006)
    for side in (x + 0.6, x + width - 0.6):
        kit.lathe('metalDark', (side, top - 0.6, 0), [(0.2, 0.25), (0.32, 0.12), (0.32, -0.1), (0.26, -0.14), (0.22, -0.14)], 'y', 24)
        kit.drum('neonGold', (side, top - 0.72, 0), 0.21, 0.04, segments=24)


def speaker_stack(kit, x, y, z, count):
    """torre de parlantes con conos y parrilla atornillada."""
    size = 1.2
    for i in range(count):
        c = y + size * (i + 0.5)
        kit.box('rubber', (x, c, z), (size, size - 0.04, 0.9), 0.06, 0.4)
        front = z + 0.45
        kit.lathe('chrome', (x, c - 0.12, front), [(0.41, 0), (0.41, 0.03), (0.37, 0.045), (0.34, 0.03)], 'z', 36)
        kit.lathe('rubber', (x, c - 0.12, front), [(0.34, 0.03), (0.31, 0.045), (0.28, 0.02), (0.1, -0.1)], 'z', 36)
        kit.lathe('neonViolet', (x, c - 0.12, front), [(0.352, 0.032), (0.345, 0.036)], 'z', 36)
        kit.ball('chrome', (x, c - 0.12, front - 0.06), (0.12, 0.12), 8, 16)
        for side in (-0.36, 0.36):
            kit.lathe('chrome', (x + side, c + 0.42, front), [(0.09, 0), (0.09, 0.02), (0.03, -0.03), (1e-3, -0.02)], 'z', 16)

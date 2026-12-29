"""utileria detras y delante del plano de juego."""
import numpy as np
from rooftops import speaker_stack


def build(kit):
    for x, y in ((20.6, -1), (78, 0), (110.8, 8), (129.8, 8), (57.4, 0)):
        air_unit(kit, x, y)
    for x, y in ((31.2, -1), (102.8, 8)):
        water_tank(kit, x, y)
    for x, y in ((84, 1.9), (113.4, 8), (26.2, -1)):
        antenna(kit, x, y)
    for x, y, count in ((56, 0, 3), (74.2, 0, 3), (141.2, 8, 2), (150.6, 8, 2)):
        speaker_stack(kit, x, y, -2.35, count)
    for x, y, width in ((22.6, -1, 3.4), (104.6, 8, 5.4), (132, 8, 6)):
        duct(kit, x, y, width)
    stage_frame(kit, 57.2, 72.8, 0.0)
    hanging_cables(kit)
    foreground(kit)


def air_unit(kit, x, y):
    z = -2.2
    kit.box('panel', (x, y + 0.72, z), (2, 1.24, 1.2), 0.06, 0.4)
    for side in (-0.8, 0.8):
        kit.box('metalDark', (x + side, y + 0.05, z), (0.2, 0.1, 1.2), 0.02)
    kit.lathe('metalDark', (x - 0.42, y + 0.74, z + 0.6), [(0.46, 0), (0.46, 0.05), (0.42, 0.05), (0.42, -0.02)], 'z', 30)
    for i in range(6):
        a = i * np.pi / 3
        kit.box('metal', (x - 0.42 + 0.2 * np.cos(a), y + 0.74 + 0.2 * np.sin(a), z + 0.61), (0.06, 0.06, 0.02), 0.005)
    for r in (0.12, 0.24, 0.36):
        kit.lathe('metal', (x - 0.42, y + 0.74, z + 0.64), [(r, 0), (r + 0.012, 0.008), (r + 0.024, 0)], 'z', 30)
    for i in range(7):
        kit.box('metalDark', (x + 0.52, y + 0.32 + i * 0.13, z + 0.61), (0.72, 0.045, 0.07), 0.012)
    kit.pipe('copper', [(x + 0.9, y + 0.4, z), (x + 1.35, y + 0.4, z), (x + 1.35, y + 0.05, z), (x + 2.3, y + 0.05, z)], 0.045, 0.12, 8)


def water_tank(kit, x, y):
    z = -2.7
    kit.lathe('wood', (x, y + 1.7, z), [(1e-3, 0), (1.1, 0), (1.1, 0), (1.14, 1.1), (1.1, 2.2), (1.1, 2.2)], 'y', 28)
    for h in (1.95, 2.5, 3.1, 3.65):
        kit.lathe('metalDark', (x, y + h, z), [(1.13, 0), (1.17, 0.02), (1.17, 0.05), (1.13, 0.07)], 'y', 28)
    kit.lathe('metal', (x, y + 3.9, z), [(1.28, 0), (1.28, 0.05), (0.1, 0.75), (1e-3, 0.8)], 'y', 28)
    for dx in (-0.8, 0.8):
        for dz in (-0.45, 0.6):
            kit.box('metalDark', (x + dx, y + 0.85, z + dz), (0.13, 1.7, 0.13), 0.02)
    kit.box('metalDark', (x, y + 1.62, z), (2.2, 0.14, 1.7), 0.03)
    kit.pipe('copper', [(x + 0.4, y + 1.7, z + 0.9), (x + 0.4, y + 0.3, z + 0.9), (x + 1.9, y + 0.3, z + 0.9), (x + 1.9, y, z + 0.9)], 0.05, 0.15, 8)


def antenna(kit, x, y):
    z = -2.6
    kit.drum('metalDark', (x, y + 0.1, z), 0.3, 0.2)
    kit.lathe('metal', (x, y + 0.2, z), [(0.07, 0), (0.05, 3), (0.025, 6), (1e-3, 6.02)], 'y', 10)
    for i in range(5):
        half = 0.8 - i * 0.13
        kit.tube('metal', [(x - half, y + 3 + i * 0.55, z), (x + half, y + 3 + i * 0.55, z)], 0.016, 6)
    kit.ball('neonMagenta', (x, y + 6.1, z), (0.07, 0.07), 6, 10)
    kit.lathe('panel', (x + 0.25, y + 2.1, z + 0.25), [(1e-3, 0), (0.25, 0.04), (0.45, 0.16), (0.46, 0.17), (0.25, 0.06), (1e-3, 0.02)], 'z', 24)


def duct(kit, x, y, width):
    z = -2.55
    kit.box('metal', (x + width / 2, y + 0.42, z), (width, 0.5, 0.6), 0.04, 0.5)
    for px in np.arange(x, x + width + 0.1, 1.15):
        kit.box('metalDark', (px, y + 0.42, z), (0.07, 0.6, 0.7), 0.02)
    kit.pipe('metal', [(x + width - 0.4, y + 0.6, z), (x + width - 0.4, y + 1.5, z), (x + width - 0.4, y + 1.6, z + 0.6)], 0.22, 0.3, 16)


def stage_frame(kit, left, right, y):
    """estructura con reflectores alrededor de la pared led."""
    z, top = -3.35, y + 6.55
    for x in (left, right):
        for dx in (-0.16, 0.16):
            kit.tube('chrome', [(x + dx, y, z), (x + dx, top, z)], 0.035, 8)
        for i in range(16):
            sign = 1 if i % 2 else -1
            kit.tube('metal', [(x - 0.16 * sign, y + i * 0.41, z), (x + 0.16 * sign, y + (i + 1) * 0.41, z)], 0.018, 5)
    for dy in (-0.16, 0.16):
        kit.tube('chrome', [(left, top + dy, z), (right, top + dy, z)], 0.035, 8)
    count = int((right - left) / 0.4)
    for i in range(count):
        sign = 1 if i % 2 else -1
        kit.tube('metal', [(left + i * 0.4, top - 0.16 * sign, z), (left + (i + 1) * 0.4, top + 0.16 * sign, z)], 0.018, 5)
    for i, x in enumerate(np.linspace(left + 1.2, right - 1.2, 6)):
        kit.lathe('rubber', (x, top - 0.55, z + 0.1), [(0.1, 0.3), (0.13, 0.22), (0.17, 0), (0.17, 0), (0.15, 0.02)], 'y', 18)
        kit.drum('neonViolet' if i % 2 else 'neonMagenta', (x, top - 0.53, z + 0.1), 0.145, 0.02, segments=18)


def hanging_cables(kit):
    rng = np.random.default_rng(12)
    for x in np.arange(18, 156, 5.2):
        height = 15 if x > 98 else 8.2
        z = -3.6 - rng.random() * 1.4
        kit.cable('cable', (x, height + rng.random(), z), (x + 9, height + rng.random(), z), 1.2 + rng.random() * 1.6, 0.03 + rng.random() * 0.025, 18)


def foreground(kit):
    """siluetas cercanas a camara: su paralaje rapido refuerza la profundidad."""
    z = 5.2
    for x, y in ((17.6, -7), (52.8, -6.6), (79.8, -6), (99.6, -1), (127.6, 0)):
        kit.box('silhouette', (x, y, z), (0.5, 9, 0.3), 0.04, 9)
        kit.box('silhouette', (x + 0.3, y + 3.7, z), (2.4, 0.18, 0.3), 0.03, 9)
        kit.pipe('silhouette', [(x + 0.55, y - 4, z), (x + 0.55, y + 2.6, z), (x + 1.5, y + 2.6, z), (x + 1.5, y + 3.7, z)], 0.07, 0.2, 8)
        kit.lathe('silhouette', (x + 1.0, y + 3.9, z), [(0.3, 0), (0.3, 0.3), (0.05, 0.42)], 'y', 14)
    for x in range(24, 158, 19):
        base = 15.2 if x > 98 else 7.7
        kit.cable('silhouette', (x, base, 4.6), (x + 12, base, 4.6), 1.2, 0.06, 20)

"""piezas sueltas para los niveles extra: se hornean una vez y el juego las repite donde haga falta."""
import sys
import numpy as np
import props
import rooftops
from build import ROOT, bake, export
from kit import Kit

# separacion entre piezas durante el horneado: con menos, la luz de una mancharia a la otra.
SPACING = 34
WALL_Z = -3.3
SHAFT = 9
STOREY = 6


def rng(seed):
    return np.random.default_rng(int(seed * 10))


def balcony(kit, width):
    """balcon angosto con baranda atras y un tubo de luz en el canto: el borde pisable se lee de lejos."""
    center = width / 2
    kit.box('concrete', (center, -0.11, -0.85), (width, 0.22, 4.5), 0.04, 0.4)
    kit.box('metal', (center, -0.13, 1.42), (width + 0.06, 0.26, 0.12), 0.03, 0.5)
    kit.box('neonMagenta', (center, -0.13, 1.49), (width - 0.3, 0.045, 0.03), 0.006)
    for side in (0.22, width - 0.22):
        kit.box('metalDark', (side, -0.42, -0.9), (0.12, 0.4, 4.1), 0.03, 0.6)
        kit.drum('metal', (side, 0.5, -2.9), 0.028, 1.0, segments=8)
    for y in (0.5, 0.98):
        kit.tube('metal', [(0.06, y, -2.9), (width - 0.06, y, -2.9)], 0.024, 7)
    kit.drum('metalDark', (center, -0.34, -0.4), 0.2, 0.16, segments=16)
    kit.drum('lamp', (center, -0.43, -0.4), 0.15, 0.03, segments=16)


def patio(kit, variant):
    """pared del fondo del hueco: ventanas, equipos de aire y canerias."""
    z = WALL_Z
    kit.box('concreteDark', (SHAFT / 2, STOREY / 2, z - 0.3), (SHAFT, STOREY, 0.5), 0.01, 0.6)
    random = rng(40 + variant)
    for row, y in enumerate((1.55, 4.55)):
        for i, x in enumerate((1.5, 4.5, 7.5)):
            kind = (i + row + variant) % 3
            if kind == 0:
                rooftops.panel_bay(kit, x, y, z + 0.05, 2.1, random)
            elif kind == 1:
                rooftops.window_bay(kit, x, y, z + 0.05, 2.1, random)
            else:
                rooftops.vent_bay(kit, x, y, z + 0.05, 2.1, random)
        kit.box('metalDark', (SHAFT / 2, y + 1.36, z + 0.05), (SHAFT, 0.16, 0.3), 0.03, 0.8)
    for x, radius, name in ((3.0, 0.08, 'copper'), (3.25, 0.05, 'metal'), (6.0, 0.1, 'metal'), (0.15, 0.09, 'copper'), (8.85, 0.09, 'metal')):
        kit.tube(name, [(x, 0, z + 0.22), (x, STOREY, z + 0.22)], radius, 9)
        for y in (1, 3, 5):
            kit.drum('metalDark', (x, y, z + 0.2), radius + 0.035, 0.1, segments=10)
    kit.cable('cable', (0, 5.6, z + 0.5), (SHAFT, 5.2, z + 0.4), 0.7, 0.03, 16)


def tower(kit, variant):
    """frente de los edificios que encierran el hueco; por dentro son macizos."""
    width, z = 6, 1.55
    kit.box('concreteDark', (width / 2, STOREY / 2, -1), (width, STOREY, 4.7), 0.02, 0.8)
    random = rng(60 + variant)
    for i in range(3):
        px = [0.25, width / 2, width - 0.25][i]
        kit.box('metalDark', (px, STOREY / 2, z - 0.05), (0.42, STOREY, 0.4), 0.05, 0.8)
    for row, y in enumerate((1.5, 4.5)):
        for i, x in enumerate((1.6, 4.4)):
            [rooftops.window_bay, rooftops.panel_bay, rooftops.vent_bay][(i * 2 + row + variant) % 3](kit, x, y, z - 0.12, 2.2, random)
        kit.box('metal', (width / 2, y + 1.36, z), (width, 0.18, 0.3), 0.04, 0.6)
    for side in (0.03, width - 0.03):
        kit.box('neonViolet', (side, STOREY / 2, z - 0.1), (0.05, STOREY - 0.4, 0.05), 0.006)


def modules():
    """nombre y constructor de cada pieza; el origen queda en su esquina izquierda, a la altura del piso."""
    yield from ((f'roof{w}{v}', lambda k, w=w, v=v: rooftops.roof(k, 0, 0, w, 10, rng(w * 7 + ord(v)), 2)) for w in (4, 5, 6) for v in 'ab')
    yield from ((f'balcony{w}', lambda k, w=w: balcony(k, w)) for w in (2.4, 3, 4))
    yield from ((f'gantry{w}', lambda k, w=w: rooftops.gantry(k, 0, 0, w, 0.6, rng(w))) for w in (4, 6))
    yield from ((f'mover{w}', lambda k, w=w: rooftops.mover(k, 0, 0, w, 0.5, rng(w))) for w in (2.4, 3))
    yield 'block2', lambda k: rooftops.block(k, 0, 0, 2, 2, rng(1))
    yield from ((f'patio{i}', lambda k, i=i: patio(k, i)) for i in range(2))
    yield from ((f'tower{i}', lambda k, i=i: tower(k, i)) for i in range(2))
    yield 'air', lambda k: props.air_unit(k, 0, 0)
    yield 'tank', lambda k: props.water_tank(k, 0, 0)
    yield 'antenna', lambda k: props.antenna(k, 0, 0)
    yield 'duct', lambda k: props.duct(k, 0, 0, 3.4)
    yield 'speakers', lambda k: rooftops.speaker_stack(k, 0, 0, -2.35, 3)
    yield 'frame', lambda k: props.stage_frame(k, 0, 15.6, 0)


def join(parts):
    start = np.cumsum([0] + [len(p[0]) for p in parts])
    return [np.concatenate([p[0] for p in parts]), np.concatenate([p[1] + s for p, s in zip(parts, start)]),
            np.concatenate([p[2] for p in parts]), np.concatenate([p[3] for p in parts])]


if __name__ == '__main__':
    pieces, origins = {}, {}
    for index, (name, build) in enumerate(modules()):
        kit = Kit()
        build(kit)
        origins[name] = np.array([index * SPACING, 0.0, 0.0])
        for material, parts in kit.offset(origins[name]).parts.items():
            pieces[name, material] = join(parts)
        print(name, sum(len(p[0]) for m in kit.parts.values() for p in m), flush=True)
    print('vertices', sum(len(p[0]) for p in pieces.values()), flush=True)
    export(pieces, bake(pieces), origins, sys.argv[3] if len(sys.argv) > 3 else f'{ROOT}/src/assets/world/modules.glb')

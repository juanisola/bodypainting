"""bocinas de los controles y del menu del telefono: python tools/ui/speakers.py src/assets/ui [pieza...]"""
import math
import os
import sys
import tempfile

import bpy
from mathutils import Vector
from PIL import Image

PIXELS = 170  # por unidad; el radio de un boton es una unidad
VIOLET, PINK = (.30, .05, 1), (1, .05, .42)
LEATHER, RUBBER, CONE = (.012, .009, .02), (.02, .016, .028), (.018, .013, .03)
RING = {'off': (.34, .07, 1), 'on': (.55, .25, 1), 'full': (1, .08, .42)}
GLOW = {'on': VIOLET, 'full': PINK}
STRETCH, WIDE = .80, 2.85  # medio largo recto de la palanca y del boton de jugar


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    world = scene.world = bpy.data.worlds.new('world')
    world.use_nodes = True
    background = world.node_tree.nodes['Background'].inputs
    background[0].default_value = (.10, .05, .22, 1)
    background[1].default_value = .7
    for position, energy, color, size in (
        ((-2.6, 3.4, 3.6), 190, (.93, .88, 1), 2.2), ((3.2, -1.4, 2), 120, (.55, .2, 1), 1.4),
        ((0, -3.6, 1.6), 70, (1, .25, .7), 2.4), ((1.2, 2.4, 5), 36, (1, 1, 1), .8),
    ):
        light = bpy.data.lights.new('light', 'AREA')
        light.energy, light.color, light.size = energy, color, size
        holder = bpy.data.objects.new('light', light)
        holder.location = position
        holder.rotation_euler = (-Vector(position)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(holder)


def material(color, roughness=.6, metallic=0, glow=None, strength=0, grain=False):
    # todo es mate a proposito: los reflejos blancos competian con el dibujo del boton.
    result = bpy.data.materials.new('material')
    result.use_nodes = True
    tree = result.node_tree
    inputs = tree.nodes['Principled BSDF'].inputs
    inputs['Base Color'].default_value = (*color, 1)
    inputs['Roughness'].default_value = roughness
    inputs['Metallic'].default_value = metallic
    if glow:
        inputs['Emission Color'].default_value = (*glow, 1)
        inputs['Emission Strength'].default_value = strength
    if grain:
        noise, bump = tree.nodes.new('ShaderNodeTexVoronoi'), tree.nodes.new('ShaderNodeBump')
        noise.inputs['Scale'].default_value = 42
        bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .25, .02
        tree.links.new(noise.outputs['Distance'], bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'], inputs['Normal'])
    return result


def lathe(profile, surface, x=0, y=0, z=0, scale=1, stretch=0, segments=96):
    """revoluciona pares de radio y alto; stretch separa las mitades para formar una capsula."""
    vertices, faces = [], []
    for radius, height in profile:
        for step in range(segments):
            angle = 2 * math.pi * step / segments
            side = stretch if math.cos(angle) > 0 else -stretch
            vertices.append(((radius * math.cos(angle) + side) * scale, radius * math.sin(angle) * scale, height * scale))
    for ring in range(len(profile) - 1):
        for step in range(segments):
            after = (step + 1) % segments
            faces.append((ring * segments + after, (ring + 1) * segments + after, (ring + 1) * segments + step, ring * segments + step))
    mesh = bpy.data.meshes.new('lathe')
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(surface)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    holder = bpy.data.objects.new('lathe', mesh)
    holder.location = (x, y, z)
    bpy.context.scene.collection.objects.link(holder)


def torus(inner, outer, low, high):
    middle, half = (inner + outer) / 2, (outer - inner) / 2
    return [(middle + half * math.cos(math.pi * i / 8), low + (high - low) * math.sin(math.pi * i / 8)) for i in range(9)]


def dome(radius, height, base=0):
    return [(max(radius * math.cos(math.pi * i / 28), 1e-4), base + height * math.sin(math.pi * i / 28)) for i in range(15)]


def cone():
    return [(.63 - .27 * t, .03 - .23 * t ** .75 + .012 * math.sin(t * 10 * math.pi)) for t in (i / 60 for i in range(61))]


def rim(strength, state='off', **place):
    """aro de cuero con su linea de luz, igual al del corpino."""
    lathe([(1, -.1), (1, 0), (.985, .03), (.95, .055), (.86, .075), (.80, .07)], material(LEATHER, grain=True), **place)
    lathe(torus(.735, .815, .055, .115), material((.05, .02, .12), .3, 0, RING[state], strength), **place)


def stud(x, y, z=0):
    lathe(dome(.042, .035, .06), material((.42, .38, .52), .45, 1), x, y, z, segments=20)


def speaker(state='off', z=0, scale=1):
    rim(1.7 if state == 'off' else 3, state, z=z, scale=scale)
    lathe(torus(.62, .735, .03, .115), material(RUBBER), z=z, scale=scale)
    glow = GLOW.get(state)
    lathe(cone(), material(CONE, .5, 0, glow, 1.6), z=z, scale=scale)
    for index in range(6):
        angle = index * math.pi / 3 + .26
        stud(.9 * scale * math.cos(angle), .9 * scale * math.sin(angle), z)
    # al encenderse el centro se hunde, como empujado por el golpe.
    lathe([(.47, -.2), (.47, -.02), *dome(.45, .20)], material((.022, .016, .036), .62), z=z - (.05 if state == 'on' else 0), scale=scale)


def studs(xs):
    for x in xs:
        for y in (.9, -.9):
            stud(x, y)


def grille(stretch, columns, surface):
    """rejilla perforada; surface elige el material de cada agujero segun donde esta."""
    lathe([(.74, .02), (.74, -.06), (.001, -.06)], material((.03, .022, .05), .45, .6), stretch=stretch)
    for column in range(-columns, columns + 1):
        for row in range(-6, 7):
            x, y = column * .125 + (row % 2) * .0625, row * .108
            if math.hypot(max(abs(x) - stretch, 0), y) < .67:
                lathe([(.040, -.055), (.0001, -.055)], surface(x, y), x, y, segments=12)


def track():
    rim(1.7, stretch=STRETCH)
    hole = material((.002, .001, .004), .9)
    grille(STRETCH, 13, lambda x, y: hole)
    studs((-STRETCH, 0, STRETCH))


def play():
    """boton de jugar: la luz sale por los agujeros y se apaga hacia los bordes."""
    rim(1.7, stretch=WIDE)
    lights = [material((.01, .004, .03), .9, 0, (.30, .06, 1), strength) for strength in (0, .05, .12, .24, .42, .7, 1.05, 1.5, 2, 2.6)]
    grille(WIDE, 31, lambda x, y: lights[round(9 * max(0, 1 - math.hypot(x / 3.4, y / 1.7)))])
    studs((-WIDE, -WIDE / 2, 0, WIDE / 2, WIDE))


def console():
    lathe([(1.6, -.1), (1.6, 0), (1.585, .03), (1.55, .05), (.001, .05)], material(LEATHER, grain=True), stretch=5)


def shoot(path, width, height):
    scene = bpy.context.scene
    camera = bpy.data.cameras.new('camera')
    camera.type, camera.ortho_scale = 'ORTHO', max(width, height)
    holder = bpy.data.objects.new('camera', camera)
    holder.location = (0, 0, 8)
    scene.collection.objects.link(holder)
    scene.camera = holder
    scene.render.resolution_x, scene.render.resolution_y = round(width * PIXELS), round(height * PIXELS)
    with tempfile.TemporaryDirectory() as folder:
        scene.render.filepath = os.path.join(folder, 'shot.png')
        bpy.ops.render.render(write_still=True)
        Image.open(scene.render.filepath).save(path, quality=86, method=6)


PIECES = {
    'speaker-off': (lambda: speaker('off'), 2.1, 2.1),
    'speaker-on': (lambda: speaker('on'), 2.1, 2.1),
    'speaker-full': (lambda: speaker('full'), 2.1, 2.1),
    'stick-track': (track, 3.7, 2.1),
    'play': (play, 7.8, 2.1),
    'console': (console, 8.2, 2.6),
    'stick-knob': (lambda: speaker(z=.2, scale=.74), 1.56, 1.56),
}

if __name__ == '__main__':
    for name in sys.argv[2:] or PIECES:
        build, width, height = PIECES[name]
        reset()
        build()
        shoot(os.path.join(sys.argv[1], f'{name}.webp'), width, height)

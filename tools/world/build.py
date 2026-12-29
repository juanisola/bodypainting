"""arma el nivel, hornea luz y oclusion por vertice y escribe world.glb."""
import json
import struct
import sys
import time
import bpy
import numpy as np
from scipy.spatial import cKDTree
import apartment
import props
import rooftops
from kit import Kit
from materials import MATERIALS

ROOT = sys.argv[1]
SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 48
# la luz horneada se guarda dividida por este valor para entrar en un entero sin signo.
LIGHT_RANGE = 4.0
CHUNK_EDGES = (3, 17.4, 34.5, 53, 66.5, 80, 99.8, 112, 126.5, 140, 151)


def gather():
    level = json.load(open(f'{ROOT}/src/level/level.json'))
    static, movers = Kit(), []
    apartment.build(static)
    props.build(static)
    for spec in level['platforms']:
        if 'motion' in spec:
            kit = Kit()
            rooftops.platform(kit, spec)
            movers.append((kit, np.array([spec['x'], spec['top'], 0.0])))
        else:
            rooftops.platform(static, spec)
    return static, movers


def split(static, movers):
    """divide por zonas para descartar lo que la camara no ve."""
    pieces = {}
    for material, parts in static.parts.items():
        for part in parts:
            zone = int(np.searchsorted(CHUNK_EDGES, part[0][:, 0].mean()))
            pieces.setdefault((f'zone{zone}', material), []).append(part)
    for i, (kit, _) in enumerate(movers):
        for material, parts in kit.parts.items():
            pieces[f'mover{i}', material] = parts
    merged = {}
    for key, parts in pieces.items():
        start = np.cumsum([0] + [len(p[0]) for p in parts])
        merged[key] = [np.concatenate([p[0] for p in parts]), np.concatenate([p[1] + s for p, s in zip(parts, start)]),
                       np.concatenate([p[2] for p in parts]), np.concatenate([p[3] for p in parts])]
    return merged


def make_material(name):
    spec = MATERIALS[name]
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*spec['color'], 1)
    shader.inputs['Roughness'].default_value = 0.8
    shader.inputs['Emission Color'].default_value = (*spec.get('glow', (0, 0, 0)), 1)
    shader.inputs['Emission Strength'].default_value = spec.get('power', 0)
    return material


def bake(pieces):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = SAMPLES
    scene.cycles.max_bounces = 4
    world = bpy.data.worlds.new('noche')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.10, 0.09, 0.34, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.35
    world.light_settings.distance = 1.6
    materials = {name: make_material(name) for name in MATERIALS}
    vertices, faces, slots, order, start = [], [], [], [], 0
    for key, (v, f, _, _) in pieces.items():
        if key[1] in ('glass', 'silhouette'):
            continue
        vertices.append(v), faces.append(f + start), order.append((key, start, len(v)))
        slots.append(np.full(len(f), list(MATERIALS).index(key[1])))
        start += len(v)
    v, f = np.concatenate(vertices).astype(np.float32), np.concatenate(faces)
    mesh = bpy.data.meshes.new('mundo')
    mesh.from_pydata(v.tolist(), [], f.tolist())
    for name in MATERIALS:
        mesh.materials.append(materials[name])
    mesh.polygons.foreach_set('material_index', np.concatenate(slots).astype(np.int32))
    mesh.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    item = bpy.data.objects.new('mundo', mesh)
    bpy.context.collection.objects.link(item)
    bpy.context.view_layer.objects.active = item
    item.select_set(True)
    scene.render.bake.target = 'VERTEX_COLORS'
    scene.render.bake.use_pass_color = False
    layers = {}
    for name, kind in (('light', 'DIFFUSE'), ('ao', 'AO')):
        layer = mesh.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
        mesh.color_attributes.active_color = layer
        began = time.time()
        if kind == 'DIFFUSE':
            bpy.ops.object.bake(type=kind, pass_filter={'DIRECT', 'INDIRECT'})
        else:
            bpy.ops.object.bake(type=kind)
        data = np.zeros(len(v) * 4, np.float32)
        mesh.color_attributes[name].data.foreach_get('color', data)
        layers[name] = data.reshape(-1, 4)[:, :3]
        print('horneado', kind, len(v), round(time.time() - began, 1), 's', flush=True)
    normals = np.concatenate([pieces[key][2] for key, _, _ in order])
    light = soften(v, normals, layers['light'])
    return {key: np.c_[light[s:s + n], layers['ao'][s:s + n, 0]] for key, s, n in order}


def soften(points, normals, light, radius=0.75):
    """promedia vecinos con la misma orientacion: quita el grano del muestreo sin mezclar caras distintas."""
    tree = cKDTree(np.c_[points, normals * 2.5])
    distance, index = tree.query(np.c_[points, normals * 2.5], k=40, distance_upper_bound=radius, workers=-1)
    weight = np.where(np.isfinite(distance), np.exp(-(distance / (radius * 0.55)) ** 2), 0)
    # el logaritmo evita que una muestra aislada muy brillante domine el promedio.
    safe = np.log1p(np.r_[light, np.zeros((1, 3))] * 4)
    return np.expm1((safe[index] * weight[..., None]).sum(1) / weight.sum(1, keepdims=True)) / 4


def prune(piece, light):
    """la camara siempre mira desde el frente: las caras traseras solo sirven durante el horneado."""
    v, f, n, uv = piece
    normal = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    f = f[normal[:, 2] > -0.3 * np.linalg.norm(normal, axis=1)]
    used, index = np.unique(f, return_inverse=True)
    return (v[used], index.reshape(-1, 3), n[used], uv[used]), light[used]


class Writer:
    def __init__(self):
        self.data, self.views, self.accessors = bytearray(), [], []

    def add(self, array, kind, target, normalized=False, bounds=False):
        types = {'f4': 5126, 'u2': 5123, 'u4': 5125, 'i1': 5120}
        self.data += b'\0' * (-len(self.data) % 4)
        self.views.append(dict(buffer=0, byteOffset=len(self.data), byteLength=array.nbytes, target=target))
        self.data += array.tobytes()
        accessor = dict(bufferView=len(self.views) - 1, componentType=types[array.dtype.str[1:]], count=len(array), type=kind)
        if normalized:
            accessor['normalized'] = True
        if bounds:
            accessor.update(min=array.min(0).tolist(), max=array.max(0).tolist())
        self.accessors.append(accessor)
        return len(self.accessors) - 1


def export(pieces, baked, origins, path):
    out, meshes, nodes = Writer(), [], []
    for key, (v, f, n, uv) in pieces.items():
        zone, material = key
        shift = origins.get(zone, np.zeros(3))
        light = baked.get(key, np.ones((len(v), 4)) * [0, 0, 0, 1])
        if material != 'fur':
            (v, f, n, uv), light = prune((v, f, n, uv), light)
        light = np.c_[np.clip(light[:, :3] / LIGHT_RANGE, 0, 1), np.clip(light[:, 3], 0, 1)]
        # normales en tres bytes mas relleno: el formato exige alinear a cuatro.
        packed = np.zeros((len(v), 4), 'i1')
        packed[:, :3] = np.round(np.clip(n, -1, 1) * 127)
        attributes = dict(POSITION=out.add((v - shift).astype('<f4'), 'VEC3', 34962, bounds=True),
                          _PACKED_NORMAL=out.add(packed, 'VEC4', 34962, True),
                          TEXCOORD_0=out.add(uv.astype('<f4'), 'VEC2', 34962),
                          _BAKE=out.add(np.round(light * 65535).astype('<u2'), 'VEC4', 34962, True))
        index = out.add(f.ravel().astype('<u2' if len(v) < 65536 else '<u4'), 'SCALAR', 34963)
        meshes.append(dict(primitives=[dict(attributes=attributes, indices=index)]))
        nodes.append(dict(name=f'{zone}-{material}', mesh=len(meshes) - 1))
    out.data += b'\0' * (-len(out.data) % 4)
    document = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes,
                    accessors=out.accessors, bufferViews=out.views, buffers=[dict(byteLength=len(out.data))])
    text = json.dumps(document, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as file:
        file.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(out.data)))
        file.write(struct.pack('<II', len(text), 0x4E4F534A) + text + struct.pack('<II', len(out.data), 0x004E4942) + bytes(out.data))


if __name__ == '__main__':
    static, movers = gather()
    pieces = split(static, movers)
    print('vertices', sum(len(p[0]) for p in pieces.values()), 'caras', sum(len(p[1]) for p in pieces.values()), 'mallas', len(pieces), flush=True)
    export(pieces, bake(pieces), {f'mover{i}': origin for i, (_, origin) in enumerate(movers)}, f'{ROOT}/src/assets/world/world.glb')

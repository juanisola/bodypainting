"""piezas basicas del escenario: cajas biseladas, tubos, revoluciones y uv en metros."""
import numpy as np

UP = np.array([0.0, 1.0, 0.0])


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Kit:
    """acumula mallas por material; todo queda en coordenadas del mundo."""

    def __init__(self):
        self.parts = {}

    def add(self, material, vertices, faces, normals, uv=None):
        vertices, normals = np.asarray(vertices, float), np.asarray(normals, float)
        if uv is None:
            uv = self.box_uv(vertices, normals)
        self.parts.setdefault(material, []).append((vertices, np.asarray(faces, int).reshape(-1, 3), normals, uv))

    @staticmethod
    def box_uv(v, n):
        """proyeccion por el eje dominante: la textura mantiene su escala en cualquier pieza."""
        axis = np.abs(n).argmax(1)
        u = np.where(axis == 0, v[:, 2], v[:, 0])
        w = np.where(axis == 1, v[:, 2], v[:, 1])
        return np.c_[u, w]

    def box(self, material, center, size, bevel=0.02, step=0.5, turn=None, skip=''):
        """caja biselada y subdividida: el bisel atrapa brillos y la grilla guarda la luz horneada."""
        half, center = np.asarray(size, float) / 2, np.asarray(center, float)
        bevel = min(bevel, half.min() * 0.6)
        count = np.clip(np.ceil(2 * half / step), 1, 80).astype(int)
        lines = [np.linspace(-(half[a] - bevel), half[a] - bevel, count[a] + 1) for a in range(3)]
        vertices, normals, faces, index = [], [], [], {}
        for a in range(3):
            b, c = (a + 1) % 3, (a + 2) % 3
            for sign in (-1, 1):
                grid = np.zeros((count[b] + 1, count[c] + 1), int)
                for i, p in enumerate(lines[b]):
                    for j, q in enumerate(lines[c]):
                        point, normal = np.zeros(3), np.zeros(3)
                        point[a], point[b], point[c], normal[a] = sign * half[a], p, q, sign
                        grid[i, j] = len(vertices)
                        vertices.append(point)
                        normals.append(normal)
                index[a, sign] = grid
                if 'xyz'[a] + ('+' if sign > 0 else '-') in skip:
                    continue
                for i in range(count[b]):
                    for j in range(count[c]):
                        quad = [grid[i, j], grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]]
                        faces += [quad[:3], [quad[0], quad[2], quad[3]]] if sign > 0 else [quad[2::-1], [quad[3], quad[2], quad[0]]]
        self._chamfer(index, faces)
        vertices, normals = np.array(vertices), np.array(normals)
        faces = self.orient(vertices, normals, np.array(faces))
        if turn is not None:
            vertices, normals = vertices @ turn.T, normals @ turn.T
        self.add(material, vertices + center, faces, normals)

    @staticmethod
    def _chamfer(index, faces):
        """une los bordes de caras vecinas; al compartir vertices la normal se interpola sola."""
        for a in range(3):
            b = (a + 1) % 3
            for sa in (-1, 1):
                for sb in (-1, 1):
                    # la cara a esta parametrizada por (b, c) y la cara b por (c, a).
                    row = index[a, sa][-1 if sb > 0 else 0, :]
                    other = index[b, sb][:, -1 if sa > 0 else 0]
                    for i in range(len(row) - 1):
                        faces += [[row[i], row[i + 1], other[i + 1]], [row[i], other[i + 1], other[i]]]
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    end = lambda s: -1 if s > 0 else 0
                    faces.append([index[0, sx][end(sy), end(sz)], index[1, sy][end(sz), end(sx)], index[2, sz][end(sx), end(sy)]])

    @staticmethod
    def orient(v, n, f):
        """garantiza que el orden de cada cara coincida con sus normales."""
        cross = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        flip = (cross * n[f].sum(1)).sum(1) < 0
        return np.where(flip[:, None], f[:, ::-1], f)

    def sweep(self, material, path, profile, normal_hint=UP, closed=False, uv_scale=1.0):
        """extruye un perfil (lateral, vertical) a lo largo de un recorrido."""
        path, profile = np.asarray(path, float), np.asarray(profile, float)
        tangent = unit(np.gradient(path, axis=0))
        side = unit(np.cross(tangent, normal_hint))
        up = np.cross(side, tangent)
        n, m = len(path), len(profile)
        v = path[:, None] + profile[None, :, 0:1] * side[:, None] + profile[None, :, 1:2] * up[:, None]
        edge = np.gradient(profile, axis=0)
        if closed:
            edge = (np.roll(profile, -1, 0) - np.roll(profile, 1, 0)) / 2
        flat = unit(np.c_[edge[:, 1], -edge[:, 0]])
        # el sentido hacia afuera se decide respecto del centro del perfil.
        if ((profile - profile.mean(0)) * flat).sum() < 0:
            flat = -flat
        nn = flat[None, :, 0:1] * side[:, None] + flat[None, :, 1:2] * up[:, None]
        around = m if closed else m - 1
        i, j = np.meshgrid(np.arange(n - 1), np.arange(around), indexing='ij')
        a, b = (i * m + j).ravel(), (i * m + (j + 1) % m).ravel()
        f = np.r_[np.c_[a, a + m, b], np.c_[b, a + m, b + m]]
        v, nn = v.reshape(-1, 3), nn.reshape(-1, 3)
        length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
        rim = np.r_[0, np.cumsum(np.linalg.norm(np.diff(profile, axis=0), axis=1))]
        uv = np.stack(np.meshgrid(length, rim, indexing='ij'), -1).reshape(-1, 2) * uv_scale
        self.add(material, v, self.orient(v, nn, f), nn, uv)

    def tube(self, material, path, radius, sides=8):
        a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
        hint = np.array([0.02, 0.05, 1.0]) if abs(unit(np.asarray(path[-1], float) - path[0])[1]) > 0.5 else UP
        self.sweep(material, path, np.c_[np.cos(a), np.sin(a)] * radius, hint, True)

    def pipe(self, material, points, radius, bend=0.25, sides=10):
        """caneria con codos redondeados entre tramos rectos."""
        points = [np.asarray(p, float) for p in points]
        path = [points[0]]
        for before, corner, after in zip(points, points[1:], points[2:]):
            start, end = corner + unit(before - corner) * bend, corner + unit(after - corner) * bend
            for t in np.linspace(0, 1, 6):
                path.append((1 - t) ** 2 * start + 2 * t * (1 - t) * corner + t * t * end)
        path.append(points[-1])
        self.tube(material, np.array(path), radius, sides)

    def cable(self, material, start, end, sag, radius, steps=14):
        t = np.linspace(0, 1, steps)[:, None]
        path = np.asarray(start, float) * (1 - t) + np.asarray(end, float) * t
        path[:, 1] -= sag * 4 * (t * (1 - t))[:, 0]
        self.tube(material, path, radius, 5)

    def lathe(self, material, center, profile, axis='y', segments=20):
        """revoluciona un perfil (radio, altura); repetir un punto crea una arista viva."""
        profile = np.asarray(profile, float)
        a = np.linspace(0, 2 * np.pi, segments + 1)
        edge = np.zeros_like(profile)
        for i in range(len(profile)):
            lo, hi = max(i - 1, 0), min(i + 1, len(profile) - 1)
            before, after = profile[i] - profile[lo], profile[hi] - profile[i]
            edge[i] = unit(after if not before.any() else before if not after.any() else unit(before) + unit(after))
        nr, nh = edge[:, 1], -edge[:, 0]
        r, h = profile[:, 0:1], profile[:, 1:2]
        v = np.stack([r * np.cos(a), np.repeat(h, len(a), 1), r * np.sin(a)], -1).reshape(-1, 3)
        n = np.stack([nr[:, None] * np.cos(a), np.repeat(nh[:, None], len(a), 1), nr[:, None] * np.sin(a)], -1).reshape(-1, 3)
        k, m = len(profile), segments + 1
        i, j = np.meshgrid(np.arange(k - 1), np.arange(segments), indexing='ij')
        q = (i * m + j).ravel()
        f = self.orient(v, n, np.r_[np.c_[q, q + m, q + 1], np.c_[q + 1, q + m, q + m + 1]])
        rim = np.r_[0, np.cumsum(np.linalg.norm(np.diff(profile, axis=0), axis=1))]
        uv = np.c_[np.tile(a * profile[:, 0].max(), k), np.repeat(rim, m)]
        order = {'y': [0, 1, 2], 'x': [1, 2, 0], 'z': [0, 2, 1]}[axis]
        v, n = v[:, order], n[:, order]
        self.add(material, v + np.asarray(center, float), self.orient(v, n, f), n, uv)

    def drum(self, material, center, radius, length, axis='y', bevel=0.02, segments=20):
        h = length / 2
        b = min(bevel, radius * 0.4, h * 0.5)
        self.lathe(material, center, [(1e-4, -h), (radius - b, -h), (radius - b, -h), (radius, -h + b), (radius, -h + b),
                                      (radius, h - b), (radius, h - b), (radius - b, h), (radius - b, h), (1e-4, h)], axis, segments)

    def ball(self, material, center, radii, rings=10, segments=20):
        a = np.linspace(-np.pi / 2, np.pi / 2, rings + 1)
        self.lathe(material, center, np.c_[np.maximum(np.cos(a) * radii[0], 1e-4), np.sin(a) * radii[1]], 'y', segments)

    def offset(self, shift):
        """copia desplazada, usada para llevar piezas moviles a su origen local."""
        moved = Kit()
        moved.parts = {m: [(v + shift, f, n, uv) for v, f, n, uv in ps] for m, ps in self.parts.items()}
        return moved


def turn_z(angle):
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


def turn_y(angle):
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[c, 0, s], [0, 1.0, 0], [-s, 0, c]])

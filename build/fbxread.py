# Minimal binary-FBX reader (FBX 7.x) — enough to pull mesh geometry + model names + transforms.
# Format: header (27 bytes), then nested node records:
#   EndOffset, NumProperties, PropertyListLen (u32, or u64 for version >= 7500), NameLen (u8), Name,
#   properties, child records, then a null record terminating the child list.
# Properties are typed by one char: Y i16, C bool, I i32, F f32, D f64, L i64,
#   f/d/l/i/b arrays (len, encoding, compressedLen, data; encoding 1 = zlib), S string, R raw.
import struct, zlib
import numpy as np

ARR = {'f': ('<f4', 4), 'd': ('<f8', 8), 'l': ('<i8', 8), 'i': ('<i4', 4), 'b': ('u1', 1)}


class Node:
    __slots__ = ('name', 'props', 'kids')

    def __init__(self, name, props, kids):
        self.name, self.props, self.kids = name, props, kids

    def find(self, name):
        # first direct child with this name (or None)
        for k in self.kids:
            if k.name == name:
                return k
        return None

    def all(self, name):
        return [k for k in self.kids if k.name == name]


def read(path):
    buf = open(path, 'rb').read()
    assert buf[:20] == b'Kaydara FBX Binary  ', 'not binary FBX'
    ver = struct.unpack_from('<I', buf, 23)[0]
    wide = ver >= 7500                       # 64-bit record header from 7.5 on
    hdr = 25 if wide else 13

    def prop(o):
        t = chr(buf[o]); o += 1
        if t == 'Y': return struct.unpack_from('<h', buf, o)[0], o + 2
        if t == 'C': return bool(buf[o]), o + 1
        if t == 'I': return struct.unpack_from('<i', buf, o)[0], o + 4
        if t == 'F': return struct.unpack_from('<f', buf, o)[0], o + 4
        if t == 'D': return struct.unpack_from('<d', buf, o)[0], o + 8
        if t == 'L': return struct.unpack_from('<q', buf, o)[0], o + 8
        if t in ARR:
            n, enc, clen = struct.unpack_from('<III', buf, o); o += 12
            raw = buf[o:o + clen]; o += clen
            if enc == 1:
                raw = zlib.decompress(raw)
            dt, _ = ARR[t]
            return np.frombuffer(raw, dt, n), o
        if t in 'SR':
            n = struct.unpack_from('<I', buf, o)[0]; o += 4
            s = buf[o:o + n]; o += n
            return (s.decode('utf8', 'replace') if t == 'S' else s), o
        raise ValueError('bad prop type %r at %d' % (t, o))

    def node(o):
        if wide:
            end, nprop, plen = struct.unpack_from('<QQQ', buf, o)
        else:
            end, nprop, plen = struct.unpack_from('<III', buf, o)
        nlen = buf[o + hdr - 1]
        if end == 0:                         # null record = end of list
            return None, o + hdr
        name = buf[o + hdr:o + hdr + nlen].decode()
        p = o + hdr + nlen
        props = []
        for _ in range(nprop):
            v, p = prop(p)
            props.append(v)
        kids = []
        while p < end:
            k, p = node(p)
            if k is None:
                break
            kids.append(k)
        return Node(name, props, kids), end

    top, o = [], 27
    while o < len(buf) - hdr:
        n, o = node(o)
        if n is None:
            break
        top.append(n)
    return Node('root', [], top)


def p70(node):
    # Properties70 -> dict name -> values tuple
    out = {}
    P = node.find('Properties70')
    if P:
        for p in P.kids:
            out[p.props[0]] = p.props[4:]
    return out


def euler_xyz(r):
    # FBX default rotation order XYZ: R = Rz * Ry * Rx (applied x first), degrees
    x, y, z = np.radians(r)
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def local_matrix(pr):
    # T * Rpre * R * S (ignores pivots; Blender exports usually have none)
    M = np.eye(4)
    t = pr.get('Lcl Translation', (0, 0, 0))
    r = pr.get('Lcl Rotation', (0, 0, 0))
    s = pr.get('Lcl Scaling', (1, 1, 1))
    pre = pr.get('PreRotation', (0, 0, 0))
    R = euler_xyz(pre) @ euler_xyz(r)
    M[:3, :3] = R * np.array(s)
    M[:3, 3] = t
    return M


def meshes(path):
    """Yield (model_name, vertices Nx3 world, triangles Mx3). Polygons are fan-triangulated."""
    root = read(path)
    objs = root.find('Objects')
    geoms, models = {}, {}
    for n in objs.kids:
        if n.name == 'Geometry' and n.props[2] == 'Mesh':
            geoms[n.props[0]] = n
        elif n.name == 'Model':
            models[n.props[0]] = (n.props[1].split('\x00')[0], local_matrix(p70(n)))
    parent, geo_of = {}, {}
    for c in root.find('Connections').kids:
        if c.props[0] != 'OO':
            continue
        a, b = c.props[1], c.props[2]          # child a -> parent b
        if a in geoms and b in models:
            geo_of[b] = a
        elif a in models:
            parent[a] = b

    def world(m):
        M = np.eye(4)
        while m in models:
            M = models[m][1] @ M
            m = parent.get(m, 0)
        return M

    for mid, gid in geo_of.items():
        g = geoms[gid]
        V = g.find('Vertices').props[0].reshape(-1, 3)
        P = g.find('PolygonVertexIndex').props[0]
        ends = np.where(P < 0)[0]
        idx = P.copy(); idx[ends] = -idx[ends] - 1
        tris, start = [], 0
        for e in ends:                         # fan triangulation of each polygon
            poly = idx[start:e + 1]
            for k in range(1, len(poly) - 1):
                tris.append((poly[0], poly[k], poly[k + 1]))
            start = e + 1
        M = world(mid)
        Vw = V @ M[:3, :3].T + M[:3, 3]
        yield models[mid][0], Vw, np.array(tris, np.int64)

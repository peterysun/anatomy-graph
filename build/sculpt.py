# Sculpted muscles for the ones the 3D source (BodyParts3D 4.0) does not include.
# Method (same idea as nerves.py): every muscle is placed from landmarks measured on THIS body's bones,
# then shaped as a slab between its origin line and insertion line.
#  - superficial muscles are shrink-wrapped to the inside of the skin at a set depth,
#  - layered muscles (internal oblique, transversus) are offset inward from the muscle above them,
#  - deep muscles (pterygoids, quadratus lumborum, perineum, foot) sit directly on their bone landmarks.
# These are anatomically placed but SIMPLIFIED shapes, labelled "sculpted" in the app.
import json, re, numpy as np
from scipy.spatial import cKDTree

D = json.load(open('/home/claude/codexpkg/study_app_prebuild/atlas/app/body.json'))
Z = np.load('/home/claude/studyapp/build/decoded.npz')
LO, SC = np.array(D['lo']), D['sc']
POS = Z['pos'].astype(np.float64) / 65535 * SC + LO
NOR = Z['nor'].astype(np.float64) / 127.0
IDX = Z['idx']
BY = {p['n']: p for p in D['parts']}
def find(q, side=None):
    c = [n for n in BY if q.lower() in n.lower() and (side is None or n.lower().startswith(side.lower()))]
    if not c: raise KeyError(q + ' ' + str(side))
    return min(c, key=len)
def cloud(n): v0, vc = BY[n]['v']; return POS[v0:v0 + vc]
def nrm(n): v0, vc = BY[n]['v']; return NOR[v0:v0 + vc]
def tris(n):
    p = BY[n]; v0 = p['v'][0]; i0, ic = p['i']; return IDX[i0:i0 + ic].reshape(-1, 3) - v0
X0 = np.mean([cloud(n).mean(0)[0] for n in BY if re.search(r'(cervical|thoracic|lumbar) vertebra$', n)])
RS = np.sign(cloud('Right humerus').mean(0)[0] - X0)            # sign of x on the body's right side
ANT, UP = np.array([0, -1.0, 0]), np.array([0, 0, 1.0])

# ---------- skin surface for shrink-wrapping (normals made to point outward) ----------
SKV, SKN = cloud('Skin'), nrm('Skin').copy()
axis = np.c_[np.full(len(SKV), X0), np.full(len(SKV), SKV[:, 1].mean()), SKV[:, 2]]
if np.mean(np.sum(SKN * (SKV - axis), 1)) < 0: SKN = -SKN
# keep only outward-facing skin (drops the inside of the mouth, nostrils and ear canals, which crumple the fit)
SKN /= np.linalg.norm(SKN, axis=1, keepdims=True) + 1e-9
_out = np.sum(SKN * (SKV - axis), 1) > 0
_head = SKV[:, 2] > np.percentile(SKV[:, 2], 85)          # the head is roughly a sphere: test against its centre too
_hc = SKV[_head].mean(0); _out |= _head & (np.sum(SKN * (SKV - _hc), 1) > 0)
SKV, SKN = SKV[_out], SKN[_out]
SKT = cKDTree(SKV)
def wrap(p, depth, tree=SKT, V=SKV, N=SKN, k=10):
    """Smoothed nearest surface point (inverse-distance average of k neighbours), moved `depth` mm inward."""
    p = np.atleast_2d(p); d, i = tree.query(p, k=k); w = 1 / (d + .5); w /= w.sum(1, keepdims=True)
    q = np.einsum('nk,nkc->nc', w, V[i]); n = np.einsum('nk,nkc->nc', w, N[i]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    return (q - n * depth).squeeze(), n.squeeze()
def smooth_grid(W, it=3):
    """Laplacian smoothing of a wrapped grid, keeping the border in place."""
    W = W.copy()
    for _ in range(it):
        W[1:-1, 1:-1] = .5 * W[1:-1, 1:-1] + .125 * (W[:-2, 1:-1] + W[2:, 1:-1] + W[1:-1, :-2] + W[1:-1, 2:])
    return W

# ---------- landmark helpers ----------
def dirv(s, **w):
    v = np.zeros(3)
    for k, a in w.items():
        v += a * {'lat': np.array([s, 0, 0]), 'med': np.array([-s, 0, 0]), 'ant': ANT, 'post': -ANT, 'up': UP, 'down': -UP}[k]
    return v
def ext(pts, s, **w):
    """Extreme vertex of a point set in a weighted direction (e.g. most anterior-inferior)."""
    d = dirv(s, **w); return pts[np.argmax((pts - pts.mean(0)) @ d)]
def side_pts(pts, s, mn=0): return pts[s * (pts[:, 0] - X0) > mn]
def vc(name): return cloud(name).mean(0)

# ---------- mesh builders ----------
def resample(poly, n):
    poly = np.asarray(poly, float); seg = np.linalg.norm(np.diff(poly, axis=0), axis=1); t = np.r_[0, np.cumsum(seg)]
    if t[-1] == 0: return np.repeat(poly[:1], n, 0)
    s = np.linspace(0, t[-1], n); return np.array([np.interp(s, t, poly[:, k]) for k in range(3)]).T
def grid(A, B, nu=18, nv=12, C=None):
    A, B = resample(A, nv), resample(B, nv)
    u = np.linspace(0, 1, nu)[:, None, None]
    if C is None: return A[None] * (1 - u) + B[None] * u
    C = resample(C, nv); return (1 - u) ** 2 * A[None] + 2 * u * (1 - u) * C[None] + u ** 2 * B[None]
def profile(nu, nv, thick, edge=.35):
    u = np.linspace(0, 1, nu)[:, None]; v = np.linspace(0, 1, nv)[None]
    return thick * (edge + (1 - edge) * np.sin(np.pi * v) ** .7) * (.45 + .55 * np.sin(np.pi * u) ** .5)
def slab(Out, Nn, T, closed_v=False):
    """Closed slab: outer surface, inner surface (Out - N*T), and side walls. Returns verts, normals, tris."""
    nu, nv = Out.shape[:2]; In = Out - Nn * T[..., None]
    V = np.concatenate([Out.reshape(-1, 3), In.reshape(-1, 3)]); off = nu * nv
    F = []
    vr = range(nv) if closed_v else range(nv - 1)
    for i in range(nu - 1):
        for j in vr:
            j2 = (j + 1) % nv; a, b, c, d = i * nv + j, i * nv + j2, (i + 1) * nv + j, (i + 1) * nv + j2
            F += [a, c, b, b, c, d, a + off, b + off, c + off, b + off, d + off, c + off]
    def wall(idxs):
        for k in range(len(idxs) - 1):
            a, b = idxs[k], idxs[k + 1]; F.extend([a, b, a + off, b, b + off, a + off])
    wall([j for j in range(nv)]); wall([(nu - 1) * nv + j for j in range(nv)][::-1])
    if not closed_v: wall([i * nv for i in range(nu)][::-1]); wall([i * nv + nv - 1 for i in range(nu)])
    F = np.array(F).reshape(-1, 3)
    # orient faces so the outer surface faces along +N
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    ref = np.concatenate([Nn.reshape(-1, 3), -Nn.reshape(-1, 3)])[F[:, 0]]
    flip = np.sum(fn * ref, 1) < 0; F[flip] = F[flip][:, [0, 2, 1]]
    return V, vnormals(V, F), F
def vnormals(V, F):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], fn)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)
def sheet_skin(A, B, depth, thick, C=None, nu=18, nv=12, bone_end=None, edge=.35):
    """Muscle under the skin. bone_end=(u0): from u0 to 1 the muscle leaves the skin toward its bony insertion."""
    P = grid(A, B, nu, nv, C); W, N = wrap(P.reshape(-1, 3), depth); W = smooth_grid(W.reshape(P.shape)); N = N.reshape(P.shape)
    if bone_end is not None:
        u = np.linspace(0, 1, nu)[:, None, None]; t = np.clip((u - bone_end) / (1 - bone_end), 0, 1) ** 1.5
        W = W * (1 - t) + P * t
    return slab(W, N, profile(nu, nv, thick, edge))
def sheet_free(A, B, thick, out, C=None, nu=14, nv=8, edge=.35):
    """Muscle placed directly on landmarks; `out` = direction its outer face points."""
    P = grid(A, B, nu, nv, C); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); N = np.cross(du, dv)
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9; N *= np.sign(np.sum(N * out, -1, keepdims=True) + 1e-9)
    T = profile(nu, nv, thick, edge); return slab(P + N * T[..., None] / 2, N, T)
def strap(a, b, width, thick, out, s=1, bulge=None, nu=14, nv=6):
    """Narrow muscle between two points (width across, perpendicular to `out`)."""
    a, b = np.asarray(a, float), np.asarray(b, float); L = b - a; side = np.cross(L, out); side /= np.linalg.norm(side) + 1e-9
    A, B = [a - side * width / 2, a + side * width / 2], [b - side * width / 2, b + side * width / 2]
    C = None if bulge is None else [(a + b) / 2 + out * bulge - side * width / 2, (a + b) / 2 + out * bulge + side * width / 2]
    return sheet_free(A, B, thick, out, C, nu, nv)
def strap_skin(a, b, width, depth, thick, bone_end=None):
    a, b = np.asarray(a, float), np.asarray(b, float); _, n = wrap((a + b) / 2, 0); side = np.cross(b - a, n); side /= np.linalg.norm(side) + 1e-9
    return sheet_skin([a - side * width / 2, a + side * width / 2], [b - side * width / 2, b + side * width / 2], depth, thick, nu=14, nv=6, bone_end=bone_end)
def ring_skin(c, ax1, ax2, r_out, r_in, depth, thick, nu=10, nv=36):
    # r_out = (horizontal, vertical) outer radii; r_in = inner horizontal radius (vertical scaled to match)
    ang = np.linspace(0, 2 * np.pi, nv, endpoint=False); fr = np.linspace(r_in / r_out[0], 1, nu)
    P = np.array([[c + ax1 * np.cos(a) * f * r_out[0] + ax2 * np.sin(a) * f * r_out[1] for a in ang] for f in fr])
    W, N = wrap(P.reshape(-1, 3), depth); W, N = W.reshape(P.shape), N.reshape(P.shape)
    for _ in range(2): W[1:-1] = .5 * W[1:-1] + .25 * (np.roll(W[1:-1], 1, 1) + np.roll(W[1:-1], -1, 1))
    u = np.linspace(0, 1, nu)[:, None]; T = thick * (.4 + .6 * np.sin(np.pi * u) ** .6) * np.ones((1, nv))
    return slab(W, N, T, closed_v=True)
def offset_layer(name, inward, keep=None, thick=4.0):
    """New layer from an existing muscle mesh, moved inward along its normals (e.g. internal oblique under external)."""
    V, N, F = cloud(name), nrm(name), tris(name)
    N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)
    if np.mean(np.sum(N * (V - np.c_[np.full(len(V), X0), np.full(len(V), V[:, 1].mean()), V[:, 2]]), 1)) < 0: N = -N
    if keep is not None:
        m = keep(V); F = F[m[F].all(1)]
    used = np.unique(F); remap = -np.ones(len(V), int); remap[used] = np.arange(len(used))
    Vo = V[used] - N[used] * inward; Vi = Vo - N[used] * thick; Fo = remap[F]
    VV = np.concatenate([Vo, Vi]); FF = np.concatenate([Fo, Fo[:, [0, 2, 1]] + len(used)])
    return VV, vnormals(VV, FF), FF
def tube_var(path, radii, sides=12):
    path = np.asarray(path, float); T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    n = np.cross(T[0], [1.0, 0, 0]); n /= np.linalg.norm(n); V = []; Nm = []
    for i in range(len(path)):
        n = n - (n @ T[i]) * T[i]; n /= np.linalg.norm(n); b = np.cross(T[i], n)
        for k in range(sides):
            a = 2 * np.pi * k / sides; d = np.cos(a) * n + np.sin(a) * b; V.append(path[i] + radii[i] * d); Nm.append(d)
    F = []
    for i in range(len(path) - 1):
        for k in range(sides):
            a, b2 = i * sides + k, i * sides + (k + 1) % sides; F += [a, a + sides, b2, b2, a + sides, b2 + sides]
    return np.array(V), np.array(Nm), np.array(F).reshape(-1, 3)
def blob(c, radii):
    u, v = np.meshgrid(np.linspace(0, np.pi, 8), np.linspace(0, 2 * np.pi, 12), indexing='ij')
    d = np.stack([np.sin(u) * np.cos(v), np.sin(u) * np.sin(v), np.cos(u)], -1).reshape(-1, 3)
    V = c + d * radii; F = []
    for i in range(7):
        for j in range(12):
            a, b = i * 12 + j, i * 12 + (j + 1) % 12; F += [a, a + 12, b, b, a + 12, b + 12]
    return V, d, np.array(F).reshape(-1, 3)
def merge(*ms):
    V, N, F, o = [], [], [], 0
    for v, n, f in ms: V.append(v); N.append(n); F.append(f + o); o += len(v)
    return np.concatenate(V), np.concatenate(N), np.concatenate(F)

# ---------- muscle recipes ----------
def build(s):
    S = 'Right' if s == RS else 'Left'
    out = {}
    vert = lambda k: vc(k + ' vertebra')
    hip = cloud(f'{S} hip bone'); hy, hz = hip[:, 1], hip[:, 2]
    pub_sym = hip[np.argmin(np.abs(hip[:, 0] - X0) * 3 + (hy - hy.min()) * .5)]
    pub_tub = ext(hip[hz < pub_sym[2] + 40], s, ant=1, lat=.25, up=.3)
    asis = ext(hip, s, ant=1, up=.6, lat=.4)
    isch = hip[np.argmin(hz + (hy.max() - hy) * .2)]
    crest_post = ext(hip, s, post=1, up=1)
    stern = cloud(find('sternum')) if any('sternum' in n.lower() for n in BY) else None
    xiph = stern[np.argmin(stern[:, 2])] if stern is not None else vc(f'{S} seventh costal cartilage')
    cc5 = ext(cloud(f'{S} fifth costal cartilage'), s, ant=1, down=.4)
    cc7 = ext(cloud(f'{S} seventh costal cartilage'), s, ant=.6, down=1)
    mid = lambda p, mm=0: np.array([X0 + s * mm, p[1], p[2]])
    # --- anterior abdominal wall ---
    out['rectus abdominis'] = sheet_skin([mid(pub_sym, 4), pub_tub], [mid(xiph, 6), cc7, cc5], depth=9, thick=9, nu=22, nv=8)
    out['pyramidalis'] = sheet_skin([mid(pub_sym, 3), pub_tub * .6 + mid(pub_sym, 3) * .4], [mid(pub_sym + UP * 70, 2), mid(pub_sym + UP * 70, 4)], depth=6, thick=4, nu=8, nv=5)
    eo = f'{S} external oblique'; zc = cc7[2]
    out['internal oblique'] = offset_layer(eo, 5.5, keep=lambda V: V[:, 2] < zc + 15, thick=4)
    out['transversus abdominis'] = offset_layer(eo, 11, keep=lambda V: V[:, 2] < zc + 40, thick=3)
    # --- back ---
    spines = [vert(k) + np.array([0, 38 if 'umbar' in k else 32, 0]) for k in ('Seventh thoracic', 'Ninth thoracic', 'Eleventh thoracic', 'First lumbar', 'Third lumbar', 'Fifth lumbar')]
    lat_orig = [mid(p) for p in spines] + [crest_post]
    H = cloud(f'{S} humerus'); hz2 = H[:, 2]; top = H[hz2 > np.percentile(hz2, 80)]
    groove = ext(top, s, ant=1, med=.6, down=.4)
    scap = cloud(f'{S} scapula'); inf_angle = scap[np.argmin(scap[:, 2])]
    fold = inf_angle + dirv(s, lat=40) + UP * 45
    ctrl = resample([inf_angle + dirv(s, lat=25) + UP * 10, vc(f'{S} ninth rib') + dirv(s, lat=50)], 6)
    out['latissimus dorsi'] = sheet_skin(lat_orig, [fold + UP * 12, fold - UP * 12], depth=6, thick=7, C=ctrl, nu=26, nv=14, edge=.25)
    out['latissimus dorsi'] = merge(out['latissimus dorsi'], strap(fold, groove, 26, 8, dirv(s, post=1, lat=.3), s))   # tendon sweeping into the axilla
    r12 = cloud(f'{S} twelfth rib'); r12m = side_pts(r12, s, 0); r12a = r12m[np.argsort(s * (r12m[:, 0] - X0))]
    ql_top = [r12a[len(r12a) // 20], r12a[len(r12a) // 3]]
    ql_bot = [crest_post + dirv(s, med=10, ant=15), crest_post + dirv(s, lat=45, ant=25)]
    out['quadratus lumborum'] = sheet_free(ql_bot, ql_top, 14, -ANT, nu=12, nv=6)
    path = [vc('Sacrum') + np.array([s * 14, 30, 30])]
    for k in ('Fifth lumbar', 'Third lumbar', 'First lumbar', 'Tenth thoracic', 'Sixth thoracic', 'Second thoracic', 'Sixth cervical', 'Third cervical'):
        v = vert(k); path.append(np.array([X0 + s * (14 if 'umbar' in k else 11), v[1] + (26 if 'umbar' in k else 22), v[2]]))
    rad = np.linspace(9, 3.5, len(path))
    out['multifidus'] = tube_var(resample(path, 40), np.interp(np.linspace(0, 1, 40), np.linspace(0, 1, len(rad)), rad))
    # psoas minor on the front of psoas major
    pm = f'{S} psoas major'; PT = cKDTree(cloud(pm)); PV = cloud(pm); PN = nrm(pm) / (np.linalg.norm(nrm(pm), axis=1, keepdims=True) + 1e-9)
    l1 = vert('First lumbar'); top_p = np.array([X0 + s * 25, l1[1] - 25, l1[2]]); eminence = ext(hip, s, ant=.6, med=.5, up=.6)
    line = resample([top_p, eminence], 14)
    def onpsoas(p, d):
        _, i = PT.query(p); n = PN[i] * np.sign(PN[i] @ (-ANT * -1)); return PV[i] + n * d, n
    A = [onpsoas(p, 2)[0] for p in line]; Nn = np.array([onpsoas(p, 2)[1] for p in line])
    side_d = np.cross(np.gradient(np.array(A), axis=0), Nn); side_d /= np.linalg.norm(side_d, axis=1, keepdims=True) + 1e-9
    W = np.stack([np.array(A) - side_d * 4, np.array(A) + side_d * 4], 1); NN = np.stack([Nn, Nn], 1)
    out['psoas minor'] = slab(W, NN, np.full(W.shape[:2], 2.5))
    # --- head ---
    mand = cloud('Mandible'); mS = side_pts(mand, s, 25)
    angle = ext(mS, s, down=.7, post=.8, lat=.4)
    coronoid = ext(mS[mS[:, 2] > np.percentile(mS[:, 2], 70)], s, up=.6, ant=1)
    condyle = ext(mS, s, up=1, post=.7)
    zyg = cloud(f'{S} zygomatic bone'); tmp = cloud(f'{S} temporal bone')
    zyg_low = ext(zyg, s, down=1, lat=.5, post=.3); arch_post = ext(tmp[tmp[:, 2] < np.percentile(tmp[:, 2], 30)], s, lat=1, ant=.6, down=.2)
    out['masseter'] = sheet_skin([zyg_low, arch_post], [angle + ANT * 28 + UP * 4, angle + UP * 3], depth=5, thick=12, nu=16, nv=8)
    fr = cloud('Frontal bone'); par = cloud(f'{S} parietal bone')
    zt = zyg_low[2]; arc = [ext(fr, s, lat=1, ant=.6), ext(fr, s, lat=1, up=.15, ant=.2), ext(par, s, lat=1, up=.15), ext(par, s, lat=1, post=.4), ext(tmp, s, lat=.6, up=.3, post=.7)]
    arc = [np.array([a[0], a[1], min(a[2], zt + 95)]) for a in arc]
    out['temporalis'] = sheet_skin(arc, [coronoid + UP * 6 + ANT * 4, coronoid + UP * 6 - ANT * 6], depth=4, thick=8, nu=22, nv=14, bone_end=.72)
    sph = side_pts(cloud('Sphenoid bone'), s, 8); plate = ext(sph, s, down=1, lat=.4)
    out['lateral pterygoid'] = strap(plate + UP * 10, condyle - UP * 9, 14, 9, dirv(s, lat=1), s)
    out['medial pterygoid'] = strap(plate - dirv(s, lat=5) - UP * 4, angle + dirv(s, med=7) + UP * 12, 16, 10, dirv(s, med=1), s)
    eye = vc(f'{S} sclera'); lip = cloud('Lip'); lipS = side_pts(lip, s, 0); corner = ext(lipS, s, lat=1)
    lipc = lip.mean(0); nas = cloud(f'{S} nasal bone'); nas_low = ext(nas, s, down=1, lat=.3); nas_up = ext(nas, s, up=1)
    occ = cloud('Occipital bone'); nuchal = ext(occ, s, post=1, down=.25)
    out['frontal belly of occipitofrontalis'] = sheet_skin([eye + UP * 22 + dirv(s, med=14), eye + UP * 24 + dirv(s, lat=28)],
                                                           [eye + UP * 80 + dirv(s, med=12) - ANT * 30, eye + UP * 85 + dirv(s, lat=24) - ANT * 35], depth=3, thick=3, nu=12, nv=8)
    out['occipital belly of occipitofrontalis'] = sheet_skin([nuchal + dirv(s, med=20 - 20), nuchal + dirv(s, lat=35)], [nuchal + UP * 38 + dirv(s, med=0), nuchal + UP * 40 + dirv(s, lat=30)], depth=3, thick=3, nu=8, nv=6)
    out['orbicularis oculi'] = ring_skin(eye + ANT * 8, np.array([1, 0, 0.]), UP, (30, 24), 13, depth=2, thick=3)
    out['corrugator supercilii'] = strap_skin(eye + UP * 16 + dirv(s, med=17), eye + UP * 22 + dirv(s, lat=4), 6, 4, 3)
    out['nasalis'] = strap_skin(nas_low + dirv(s, lat=12) - UP * 12, nas_low + dirv(s, med=4) - UP * 4, 6, 2, 2)
    out['buccinator'] = sheet_skin([corner + dirv(s, lat=4) + UP * 6, corner + dirv(s, lat=4) - UP * 6], [coronoid - UP * 24 + dirv(s, med=6), coronoid - UP * 40 + dirv(s, med=6)], depth=13, thick=4, nu=12, nv=6, bone_end=.7)
    out['zygomaticus major'] = strap_skin(ext(zyg, s, lat=.7, down=.6, ant=.2), corner + dirv(s, lat=2) + UP * 3, 9, 3, 4)
    out['zygomaticus minor'] = strap_skin(ext(zyg, s, ant=1, down=.2), corner + dirv(s, med=8) + UP * 8, 6, 3, 3)
    out['levator labii superioris'] = strap_skin(eye - UP * 18 + dirv(s, med=3), lipc + UP * 6 + dirv(s, lat=12), 10, 4, 3)
    out['levator labii superioris alaeque nasi'] = strap_skin(nas_up + dirv(s, lat=6) - UP * 6, lipc + UP * 9 + dirv(s, lat=6), 6, 3, 2.5)
    out['levator anguli oris'] = strap_skin(eye - UP * 34 + dirv(s, med=2), corner + UP * 2, 8, 7, 3)
    out['risorius'] = strap_skin(angle + ANT * 25 + UP * 25 + dirv(s, lat=6), corner, 7, 3, 2.5)
    out['depressor anguli oris'] = sheet_skin([angle * 0 + np.array([corner[0], corner[1] + 4, ext(mS, s, down=1)[2] + 6]) + dirv(s, lat=8), np.array([corner[0], corner[1] + 4, ext(mS, s, down=1)[2] + 6]) + dirv(s, med=8)],
                                              [corner - UP * 2 + dirv(s, lat=1), corner - UP * 2 + dirv(s, med=2)], depth=3, thick=3, nu=10, nv=5)
    chin_low = np.array([X0 + s * 16, lipc[1], ext(mand, s, down=1, ant=1)[2] + 8])
    out['depressor labii inferioris'] = strap_skin(chin_low, lipc - UP * 6 + dirv(s, lat=9), 10, 4, 3)
    out['mentalis'] = strap_skin(np.array([X0 + s * 6, lipc[1], lipc[2] - 18]), np.array([X0 + s * 7, lipc[1], lipc[2] - 34]), 8, 5, 4)
    ear = side_pts(cloud('External ear'), s, 30); eartop = ext(ear, s, up=1); earc = ear.mean(0)
    out['auricular muscles'] = merge(strap_skin(eartop + UP * 4, eartop + UP * 38 + ANT * 4, 14, 2, 2), strap_skin(earc + ANT * 14, earc + ANT * 34 + UP * 8, 8, 2, 2), strap_skin(earc - ANT * 12, earc - ANT * 30, 8, 2, 2))
    tng = side_pts(cloud('Tongue'), s, 4); styl = ext(tmp, s, down=1, med=.3, post=.1)
    out['styloglossus'] = strap(styl, ext(tng, s, lat=.8, post=.6) + dirv(s, lat=2), 6, 5, dirv(s, lat=1), s)
    pal = cloud(f'{S} palatine bone'); soft = ext(pal, s, post=1, down=.5) + -ANT * 12 - UP * 6
    out['palatoglossus'] = strap(soft, ext(tng, s, lat=.6, post=.9, up=.4), 5, 4, dirv(s, lat=1), s)
    mid_ear = earc + dirv(s, med=34)
    out['stapedius'] = blob(mid_ear - ANT * 3, np.array([2.0, 2.0, 2.5]))
    out['tensor tympani'] = blob(mid_ear + ANT * 8 + dirv(s, med=3), np.array([2.0, 6.0, 2.0]))
    # --- limbs ---
    pis = vc(f'{S} pisiform')
    out['palmaris brevis'] = sheet_skin([pis + ANT * 6 + dirv(s, lat=10), pis + ANT * 6 + dirv(s, lat=10) - UP * 28], [pis + ANT * 6 + dirv(s, med=14), pis + ANT * 6 + dirv(s, med=14) - UP * 28], depth=2, thick=2.5, nu=8, nv=6)
    F_ = cloud(f'{S} femur'); fz = F_[:, 2]; low = F_[(fz > np.percentile(fz, 8)) & (fz < np.percentile(fz, 16))]
    ag = ext(low, s, ant=1)
    out['articularis genus'] = sheet_free([ag + UP * 30 + dirv(s, lat=12), ag + UP * 30 + dirv(s, med=12)], [ag - UP * 5 + dirv(s, lat=10), ag - UP * 5 + dirv(s, med=10)], 4, ANT, nu=8, nv=6)
    calc = cloud(f'{S} calcaneus'); edb_o = ext(calc, s, up=.7, lat=.7, ant=.4)
    mts = [cloud(f'{S} {k} metatarsal bone') for k in ('first', 'second', 'third', 'fourth', 'fifth')]
    tips = [ext(m, s, ant=1, up=.6) for m in mts]
    out['extensor digitorum brevis'] = merge(*[strap_skin(edb_o + dirv(s, med=4 * k), tips[k] + UP * 3, 8 - k, 3, 5) for k in (1, 2, 3)])
    di = []
    for k in range(4):
        a = (mts[k].mean(0) + mts[k + 1].mean(0)) / 2; p0 = (ext(mts[k], s, post=1) + ext(mts[k + 1], s, post=1)) / 2; p1 = (ext(mts[k], s, ant=1) + ext(mts[k + 1], s, ant=1)) / 2
        di.append(strap(p0 + UP * 3, p1 + UP * 2, 7, 6, UP, s))
    out['set of dorsal interossei of foot'] = merge(*di)
    # --- perineum (paired parts) ---
    ram = hip[(hz < pub_sym[2] + 5) & (hz > isch[2]) & (np.abs(hip[:, 0] - X0) < np.abs(isch[0] - X0) + 5)]
    pub_low = ext(hip[hz < pub_sym[2]], s, med=1, down=.7)
    out['ischiocavernosus'] = strap(isch + dirv(s, med=6) + UP * 8, pub_low + dirv(s, med=6) - UP * 4, 9, 6, -UP + dirv(s, med=.5), s)
    eas = vc('External anal sphincter') if 'External anal sphincter' in BY else np.array([X0, isch[1], isch[2]])
    pb = np.array([X0 + s * 2, (eas[1] + pub_low[1]) / 2 + 10, eas[2] + 8])
    out['superficial transverse perineal'] = strap(isch + dirv(s, med=8) + UP * 4, pb, 8, 4, -UP, s)
    out['deep transverse perineal'] = strap(isch * .6 + pub_low * .4 + dirv(s, med=6) + UP * 8, pb + UP * 8 + ANT * 6, 10, 4, -UP, s)
    return out

def build_mid():
    out = {}
    lip = cloud('Lip'); lipc = lip.mean(0)
    out['orbicularis oris'] = ring_skin(lipc + ANT * 4, np.array([1, 0, 0.]), UP, (31, 17), 9, depth=3, thick=5)
    nasL, nasR = cloud('Left nasal bone'), cloud('Right nasal bone'); nas = np.concatenate([nasL, nasR])
    top = nas[np.argmax(nas[:, 2])]
    out['procerus'] = strap_skin(top - UP * 6, top + UP * 26, 11, 3, 2.5)
    cs = cloud('Corpus spongiosum of penis'); bulb_keep = lambda V: V[:, 1] > np.percentile(cs[:, 1], 72)
    out['bulbospongiosus'] = offset_layer('Corpus spongiosum of penis', -2.5, keep=bulb_keep, thick=3)
    ur, pr = cloud('Urethra'), cloud('Prostate'); seg = ur[(ur[:, 2] < pr[:, 2].min()) & (ur[:, 2] > pr[:, 2].min() - 16)]
    c = seg.mean(0) if len(seg) else pr.mean(0) - UP * 20
    ang = np.linspace(0, 2 * np.pi, 24, endpoint=False); ringp = np.array([c + 7 * np.array([np.cos(a), np.sin(a), 0]) for a in ang] + [c + 7 * np.array([1, 0, 0])])
    out['external urethral sphincter'] = tube_var(ringp, np.full(len(ringp), 3.0), sides=10)
    return out

PAIRED_TITLE = lambda n: n
def all_muscles():
    """[(name, side, V, N, F)]"""
    res = []
    for s in (RS, -RS):
        sd = 'right' if s == RS else 'left'
        for n, (V, N, F) in build(s).items(): res.append((n, sd, V, N, F))
    for n, (V, N, F) in build_mid().items(): res.append((n, '', V, N, F))
    return res

if __name__ == '__main__':
    ms = all_muscles(); print(len(ms), 'parts', sum(len(m[2]) for m in ms), 'verts')
    bad = [m[0] for m in ms if not np.isfinite(m[2]).all()]; print('non-finite:', bad)

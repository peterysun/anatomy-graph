"""Body-shape fields: how far every point of the atlas moves for a different build.
  female     measured on the Visible Human Female scan (HuBMAP CCF reference body, CC BY 4.0)
  fat, thin, muscle, old   differences between MakeHuman adult bodies (CC0)
Each limb segment and the trunk are treated as a tube: a point keeps its place along the tube and its angle round it, while length and
radius change by the ratio measured between two bodies. Skin and deeper tissue get different radii, so fat thickens under the skin.
Usage: shape.py <vhf.pkl> <makehuman/data>   Output: shape.bin, shape.json (field grid)"""
import gzip, json, pickle, sys
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
R = Path(__file__).resolve().parents[1]; P = json.loads((R / 'parts.json').read_text()); B = json.loads((R / 'body_maps.json').read_text()); lo, sc = np.array(P['lo']), P['sc']
sb = gzip.decompress((R / 'skin.bin').read_bytes()); sn = B['nv']; skin = np.frombuffer(sb, '<u2', sn * 3).reshape(-1, 3) / 65535 * sc + lo
sa, sbn, sw = (np.frombuffer(sb, 'u1', sn, sn * (11 + k)) for k in range(3))
g = gzip.decompress((R / 'geom.bin').read_bytes()); n = P['nv']; pos = np.frombuffer(g, '<u2', n * 3).reshape(-1, 3) / 65535 * sc + lo; rb = gzip.decompress((R / 'rig.bin').read_bytes()); ra, rbn, rw = (np.frombuffer(rb, 'u1', n, n * k) for k in range(3))
SEG = ['trunk', 'arm', 'fore', 'hand', 'thigh', 'leg', 'foot']; NT, NA = 48, 32
def W(a, b, w): m = np.zeros((len(a), 13), np.float32); m[np.arange(len(a)), a] += 1 - w / 255.; m[np.arange(len(a)), b] += w / 255.; return m
def nz(v): return v / np.linalg.norm(v)
def sect(X, z, lim=175):                                                             # front, back and side limits of the trunk at a height
    q = X[(np.abs(X[:, 2] - z) < 14) & (np.abs(X[:, 0]) < lim)]; return np.quantile(q[:, 1], [.01, .99]) if len(q) > 6 else None
class Body:
    """Joints + skin of one body, described as tubes."""
    def __init__(s, X, J, w, zl):                                                    # J[side][joint], w segment weights per skin vertex, zl trunk landmarks (low, hip, shoulder, head joint, top)
        s.X, s.J, s.zl = X, J, np.array(zl, float); s.w = w; zz = np.linspace(-.35, 3, 68); c = [sect(X, s.z(t)) for t in zz]
        ok = np.array([k is not None for k in c]); mid = np.array([np.mean(k) if k is not None else 0 for k in c]); s.tc, s.yc = zz[ok], gaussian_filter(mid[ok], 1.5, mode='nearest'); s.tab = {k: s.table(k) for k in (0, 1, 2, 4, 5)}
    def z(s, t): return np.interp(t, [-1, 0, 1, 2, 3], s.zl)
    def t(s, z): return np.interp(z, s.zl, [-1, 0, 1, 2, 3])
    def cen(s, t): return np.stack([np.zeros_like(t), np.interp(t, s.tc, s.yc), s.z(t)], -1)
    def limb(s, k, side):
        q = s.J[side]; a, b = {1: ('shoulder', 'elbow'), 2: ('elbow', 'wrist'), 4: ('hip', 'knee'), 5: ('knee', 'ankle')}[k]; A, Bb = np.array(q[a]), np.array(q[b]); d = nz(Bb - A); L = np.linalg.norm(Bb - A)
        f = np.array([0, -1., 0]); f = nz(f - d * (f @ d)); l = np.cross(f, d); l = l if (l[0] > 0) == (side == 'left') else -l; return A, d, L, l, f
    def coord(s, X, k, side):
        if k == 0: t = s.t(X[:, 2]); o = X - s.cen(t); return t, o[:, 0], -o[:, 1]
        A, d, L, l, f = s.limb(k, side); q = X - A; return q @ d / L, q @ l, q @ f
    def table(s, k):
        v = []
        for i, side in enumerate(('right', 'left')):
            j = k + 6 * i if k else 0; pick = s.w[:, j] > .55
            if k == 0 and i: continue
            t, x, y = s.coord(s.X[pick], k, side); v.append(np.c_[t, np.arctan2(x, y), np.hypot(x, y)])
        v = np.concatenate(v); t0, t1 = (-.35, 3.05) if k == 0 else (-.15, 1.15); a = np.clip((v[:, 0] - t0) / (t1 - t0) * (NT - 1), 0, NT - 1); b = (v[:, 1] + np.pi) / (2 * np.pi) * NA
        num, den = np.zeros((NT, NA)), np.zeros((NT, NA)); np.add.at(num, (a.round().astype(int), b.astype(int) % NA), v[:, 2]); np.add.at(den, (a.round().astype(int), b.astype(int) % NA), 1)
        f = lambda m, q: gaussian_filter(m, (q, q * .8), mode=('nearest', 'wrap')); out = None
        for q in (1., 2., 5., 12.):
            N, Dn = f(num, q), f(den, q); r = N / np.maximum(Dn, 1e-9); out = r if out is None else np.where(okk, out, r); okk = (Dn > .02) if q == 1. else okk | (Dn > .02)
        return (t0, t1, out)
    def rad(s, k, t, a):
        t0, t1, T = s.tab[k]; i = np.clip((t - t0) / (t1 - t0) * (NT - 1), 0, NT - 1.001); j = (a + np.pi) / (2 * np.pi) * NA - .5; i0, j0 = np.floor(i).astype(int), np.floor(j).astype(int); u, v = i - i0, j - j0
        return (T[i0, j0 % NA] * (1 - u) * (1 - v) + T[i0 + 1, j0 % NA] * u * (1 - v) + T[i0, (j0 + 1) % NA] * (1 - u) * v + T[i0 + 1, (j0 + 1) % NA] * u * v)
J = {s: {k: np.array(v) for k, v in B['joints'][s].items()} for s in B['joints']}; mid = lambda q, a: (q['right'][a][2] + q['left'][a][2]) / 2
atl = [p for p in P['parts'] if p['n'] == 'Atlas'][0]['c'][2]
BP = Body(skin, J, W(sa, sbn, sw), [mid(J, 'knee'), mid(J, 'hip'), mid(J, 'shoulder'), atl, skin[:, 2].max()])
bpw = BP.w
def carry(T, X, D, side_of=None):                                                    # segment weights for another body's skin: nearest tube
    w = np.zeros((len(X), 13), np.float32); score = np.full((len(X), 13), 9.)
    for i, side in enumerate(('right', 'left')):
        sg = 1 if side == 'left' else -1
        for k, (a, b) in {1: ('shoulder', 'elbow'), 2: ('elbow', 'wrist'), 4: ('hip', 'knee'), 5: ('knee', 'ankle')}.items():
            A, Bb = np.array(D[side][a]), np.array(D[side][b]); d = Bb - A; L = np.linalg.norm(d); u = (X - A) @ d / L ** 2; r = np.linalg.norm(X - A - np.clip(u, 0, 1)[:, None] * d, axis=1); lim = {1: 95, 2: 75, 4: 175, 5: 115}[k]
            ok = (r < lim) & (X[:, 0] * sg > (5 if k > 2 else abs(A[0]) - 15 if k == 1 else abs(A[0]))) & (u > (.0 if k in (1, 4) else -.02)) & (u < 1.02); score[ok, k + 6 * i] = r[ok] / lim
        W_ = np.array(D[side]['wrist']); E = np.array(D[side]['elbow']); d = nz(W_ - E); far = ((X - W_) @ d > 3) & (np.linalg.norm(X - W_, axis=1) < 240) & (X[:, 0] * sg > abs(W_[0]) - 60); score[far, 3 + 6 * i] = -1
        score[(X[:, 2] < D[side]['ankle'][2] - 2) & (X[:, 0] * sg > 0), 6 + 6 * i] = -1
    score[:, 0] = .99; w[np.arange(len(X)), score.argmin(1)] = 1; return w
def ratio(b0, b1, amt=1.): return lambda k, t, a: 1 + amt * (np.clip(b1.rad(k, t, a) / np.maximum(b0.rad(k, t, a), 1), .5, 2.6) - 1)
def warp(X, w, b1, L1, zl1, cen1, r_, hand, foot, J1, lean=0.):                      # move points X of the atlas onto the new build
    out = np.zeros_like(X)
    if (w[:, 0] > 0).any():
        t, x, y = BP.coord(X, 0, None); r = r_(0, t, np.arctan2(x, y)); c = cen1(t); out += w[:, :1] * np.stack([c[:, 0] + x * r, c[:, 1] - y * r, c[:, 2]], -1)
    for i, side in enumerate(('right', 'left')):
        jn = {}
        for k, (a, b) in {1: ('shoulder', 'elbow'), 2: ('elbow', 'wrist'), 4: ('hip', 'knee'), 5: ('knee', 'ankle')}.items():
            A, d, L, l, f = BP.limb(k, side); jn.update({} if a in jn else {a: np.array(J1[side][a], float)})
            if k < 3 and lean: s = 1 if side == 'left' else -1; an = lean * s; c_, s_ = np.cos(an), np.sin(an); rot = lambda v: np.array([v[0] * c_ - v[2] * s_, v[1], v[0] * s_ + v[2] * c_]); d1, l1, f1 = rot(d), rot(l), rot(f)
            else: d1, l1, f1 = d, l, f
            jn[b] = jn[a] + d1 * L * L1[side][k]; ww = w[:, k + 6 * i]
            if (ww > 0).any(): t, x, y = BP.coord(X, k, side); r = r_(k, t, np.arctan2(x, y)); out += ww[:, None] * (jn[a] + d1 * (t * L * L1[side][k])[:, None] + l1 * (x * r)[:, None] + f1 * (y * r)[:, None])
        for k, e, s in ((3, 'wrist', hand), (6, 'ankle', foot)):
            ww = w[:, k + 6 * i]
            if (ww > 0).any():
                q = (X - J[side][e]) * s
                if k == 3 and lean: g_ = 1 if side == 'left' else -1; an = lean * g_; q = np.stack([q[:, 0] * np.cos(an) - q[:, 2] * np.sin(an), q[:, 1], q[:, 0] * np.sin(an) + q[:, 2] * np.cos(an)], -1)
                out += ww[:, None] * (jn[e] + q)
    return out
# ---- the grid ----
gl_ = np.array([-430., -330, -110]); gh = np.array([430., 130, 1690]); num = np.array([54, 30, 116]); size = gh - gl_; ax = [gl_[i] + (np.arange(num[i]) + .5) / num[i] * size[i] for i in range(3)]
Gz, Gy, Gx = np.meshgrid(ax[2], ax[1], ax[0], indexing='ij'); Q = np.stack([Gx, Gy, Gz], -1).reshape(-1, 3)
allp = np.r_[skin, pos[::4]]; allw = np.r_[bpw, W(ra, rbn, rw)[::4]]; dd, ii = cKDTree(allp).query(Q, 8); iw = 1 / (dd + 4) ** 3; GW = (allw[ii] * iw[..., None]).sum(1); GW /= GW.sum(1, keepdims=True)
near = dd[:, 0]
fields, info = {}, {}
def add(name, skinf, innerf, note):
    a = innerf(Q, GW) - Q; b = skinf(Q, GW) - Q - a; sh = (num[2], num[1], num[0], 3); a, b = (gaussian_filter(v.reshape(sh), (.8, .8, .8, 0)) for v in (a, b)); fields[name] = (a, b); info[name] = note; print(name, 'inner max', np.abs(a[near.reshape(sh[:3]) < 12]).max().round(), 'skin max', np.abs(b[near.reshape(sh[:3]) < 12]).max().round())
# ---- MakeHuman builds ----
D = Path(sys.argv[2]); vs, gr, cur = [], {}, None
for l in open(D / '3dobjs/base.obj'):
    if l.startswith('v '): vs.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): cur = l.split()[1]
    elif l.startswith('f ') and cur and (cur.startswith('joint-') or cur == 'body'): gr.setdefault(cur, set()).update(int(x.split('/')[0]) - 1 for x in l.split()[1:])
base = np.array(vs)
def tgt(name):
    d = np.zeros_like(base)
    for l in open(D / f'targets/macrodetails/{name}.target'):
        q = l.split()
        if len(q) == 4 and q[0] != '#': d[int(q[0])] = [float(x) for x in q[1:]]
    return d
def mh(sex, age, mus, wt):
    v = base + tgt(f'universal-{sex}-{age}-{mus}muscle-{wt}weight') + sum(tgt(f'{e}-{sex}-{age}') for e in ('caucasian', 'african', 'asian')) / 3
    v = np.c_[v[:, 0], -v[:, 2], v[:, 1]] * 100; jc = lambda k: v[list(gr['joint-' + k])].mean(0); q = {}
    for s in 'lr': q['left' if s == 'l' else 'right'] = dict(shoulder=jc(s + '-shoulder'), elbow=jc(s + '-elbow'), wrist=jc(s + '-hand'), hip=jc(s + '-upper-leg'), knee=jc(s + '-knee'), ankle=jc(s + '-ankle'))
    X = v[list(gr['body'])]; return X, q, jc('head')[2]
def make(args, wref=None): X, q, hz = mh(*args); w = carry(None, X, q) if wref is None else wref; return Body(X, q, w, [mid(q, 'knee'), mid(q, 'hip'), mid(q, 'shoulder'), hz, X[:, 2].max()])
M0 = make(('male', 'young', 'average', 'average')); print('MakeHuman average man', round(np.ptp(M0.X[:, 2])), 'mm; atlas man', round(np.ptp(skin[:, 2])), 'mm')
one = {s: {k: 1. for k in (1, 2, 4, 5)} for s in J}
def mode(name, args, amt, kin, note, lean=0.):
    M1 = make(args, M0.w); r0 = ratio(M0, M1, amt); bump = lambda x, m, s: np.exp(-((x - m) / s) ** 2)
    def r(k, t, a):                                                                   # MakeHuman's heavy man is mild; add the usual central pattern on top
        v = r0(k, t, a)
        if name != 'fat': return v
        f = np.cos(a) * .5 + .5; return v + (bump(t, .36, .3) * (.16 + .34 * f ** 1.5) + bump(t, -.02, .16) * .14 + bump(t, .82, .2) * .1 * f + bump(t, 1.35, .25) * .1 if k == 0 else {1: .2, 2: .1, 4: .2, 5: .1}[k] * (1 - .5 * np.clip(t, 0, 1)))
    def build(rr):
        def c1(t): c = BP.cen(t).copy(); c[:, 1] += amt * (np.interp(t, M1.tc, M1.yc) - np.interp(t, M0.tc, M0.yc) - (np.interp(-.3, M1.tc, M1.yc) - np.interp(-.3, M0.tc, M0.yc))) * np.clip(t + .3, 0, 1) * (rr is r); return c
        dx = amt * (abs(M1.J['left']['shoulder'][0]) - abs(M0.J['left']['shoulder'][0])); J1 = {s: {**J[s], 'shoulder': J[s]['shoulder'] + [dx * (1 if s == 'left' else -1), 0, 0]} for s in J}
        return lambda X, w: warp(X, w, None, one, None, c1, rr, 1., 1., J1, lean)
    rin = lambda k, t, a: 1 + kin * (r(k, t, a) - 1) * (1 if name != 'fat' or k else 1 + 7 * bump(t, .36, .26) * np.clip(np.cos(a), 0, 1)); add(name, build(r), build(rin), note)
mode('fat', ('male', 'young', 'average', 'max'), 1.6, .04, 'more fat', .24); mode('thin', ('male', 'young', 'min', 'min'), 1., .55, 'less fat and muscle'); mode('muscle', ('male', 'young', 'max', 'average'), 1., .8, 'more muscle', .07); mode('old', ('male', 'old', 'min', 'average'), 1., .45, 'older')
# ---- the Visible Human Female ----
F = {x[0]: x[2] for x in pickle.load(open(sys.argv[1], 'rb'))}; fs = F['VH_F_skin']; q = {}
for s, c in (('left', 'L'), ('right', 'R')):
    fe, ti = F['VH_F_femur_' + c], F['VH_F_tibia_' + c]; top = fe[fe[:, 2] > fe[:, 2].max() - 45]; hd = top[np.argsort(np.abs(top[:, 0]))[:max(8, len(top) // 3)]].mean(0); g_ = 1 if s == 'left' else -1; tip = fs[(fs[:, 0] * g_).argmax()]
    sh = fs[(np.abs(fs[:, 2] - 555) < 12) & (fs[:, 0] * g_ > 120)]; S0 = np.array([g_ * 158, sh[:, 1].mean(), 552.]); arm = tip - S0; low = fs[(fs[:, 0] * g_ > 380)]; tip = low[low[:, 2].argmin()]; arm = tip - S0
    q[s] = dict(shoulder=S0, elbow=S0 + arm * .425, wrist=S0 + arm * .755, hip=hd, knee=(ti[ti[:, 2] > ti[:, 2].max() - 12].mean(0) + fe[fe[:, 2] < fe[:, 2].min() + 12].mean(0)) / 2, ankle=ti[ti[:, 2] < ti[:, 2].min() + 10].mean(0))
for s in q:
    for k in ('elbow', 'wrist'):                                                       # centre each arm joint in its own cross-section
        near_ = fs[np.linalg.norm(fs - q[s][k], axis=1) < 55]; q[s][k] = near_.mean(0)
print({s: {k: v.round().tolist() for k, v in q[s].items()} for s in q}); br = np.concatenate([v for k, v in F.items() if k.startswith('Allen_')]); hz = br[:, 2].min() - 18
VF = Body(fs, q, carry(None, fs, q), [mid(q, 'knee'), mid(q, 'hip'), mid(q, 'shoulder'), hz, fs[:, 2].max()])
hipB, hipF = np.mean([J[s]['hip'] for s in J], 0), np.mean([q[s]['hip'] for s in q], 0); Tm = np.array([0 - hipF[0], hipB[1] - hipF[1], 0.]); leg = lambda D_: np.mean([np.linalg.norm(D_[s]['hip'] - D_[s]['knee']) + np.linalg.norm(D_[s]['knee'] - D_[s]['ankle']) for s in D_])
Tm[2] = (mid(J, 'ankle') + leg(q)) - hipF[2]; print('female placed by', Tm.round(1), 'height', round(np.ptp(fs[:, 2])))
Lr = {s: {k: float(np.linalg.norm(q[s][b] - q[s][a]) / np.linalg.norm(J[s][b] - J[s][a])) for k, (a, b) in {1: ('shoulder', 'elbow'), 2: ('elbow', 'wrist'), 4: ('hip', 'knee'), 5: ('knee', 'ankle')}.items()} for s in J}; print('segment length ratios', Lr)
def cF(t): c = VF.cen(t) + Tm; return c
J1 = {s: {'shoulder': q[s]['shoulder'] + Tm, 'hip': q[s]['hip'] + Tm} for s in J}; rf = ratio(BP, VF)
fp = np.concatenate([v for k, v in F.items() if 'ilium_compact' in k]); bp = np.concatenate([pos[p['v'][0]:sum(p['v'])] for p in P['parts'] if 'hip bone' in p['n'].lower()]); px, py = np.ptp(fp[:, 0]) / np.ptp(bp[:, 0]), .97; print('pelvis width ratio', round(px, 3))
def rinner(k, t, a): 
    if k: return np.full(len(t), .93)
    return np.sqrt((np.sin(a) * np.interp(t, [0, .35, 1, 2], [px, px, .93, .93])) ** 2 + (np.cos(a) * py) ** 2)
hr = .94
add('female', lambda X, w: warp(X, w, None, Lr, None, cF, rf, hr, .95, J1, .1), lambda X, w: warp(X, w, None, Lr, None, cF, rinner, hr, .95, J1, .1), 'Visible Human Female')
# ---- the female skin itself: each trunk and thigh point of the atlas skin settles on the scanned surface ----
import trimesh
from scipy.interpolate import RegularGridInterpolator as RG
fa, fb = (RG((ax[2], ax[1], ax[0]), v, bounds_error=False, fill_value=None) for v in fields['female']); S = skin + fa(skin[:, ::-1]) + fb(skin[:, ::-1])
tri = np.frombuffer(sb, '<u4', B['ni'], (sn * 14 + 3) // 4 * 4).reshape(-1, 3); ff = [x for x in pickle.load(open(sys.argv[1], 'rb')) if x[0] == 'VH_F_skin'][0]; mesh = trimesh.Trimesh(ff[2] + Tm, ff[3], process=False); smp, fi = trimesh.sample.sample_surface(mesh, 900000, seed=1); smn = mesh.face_normals[fi]
nn = np.zeros_like(S); fn = np.cross(S[tri[:, 1]] - S[tri[:, 0]], S[tri[:, 2]] - S[tri[:, 0]]); [np.add.at(nn, tri[:, k], fn) for k in range(3)]; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
tree = cKDTree(np.c_[smp, smn * 45]); trunkish = np.clip((bpw[:, 0] + bpw[:, 4] + bpw[:, 10] - .5) * 2, 0, 1) * np.clip((S[:, 2] - 560) / 120, 0, 1) * np.clip((hz + Tm[2] - 60 - S[:, 2]) / 60, 0, 1)
gen = (np.abs(skin[:, 0]) < 42) & (skin[:, 1] < -150) & (skin[:, 2] > 640) & (skin[:, 2] < 800); e = np.r_[tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]; from scipy.sparse import coo_matrix, diags
A_ = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(sn, sn)).tocsr(); A_ = A_ + A_.T; A_ = diags(1 / np.maximum(np.asarray(A_.sum(1)).ravel(), 1)) @ A_
q0 = np.c_[S, nn * 45]; q0[gen, 3:] = [0, -40, -20]; hit = smp[tree.query(q0, 6)[1]].mean(1); off = (hit - S) * trunkish[:, None]
far = np.linalg.norm(off, axis=1) > 70; off[far & ~gen] *= (70 / np.linalg.norm(off, axis=1))[far & ~gen][:, None]
for _ in range(14): off = .5 * off + .5 * (A_ @ off)
T2 = S + off
for _ in range(3): hit = smp[cKDTree(smp).query(T2, 4)[1]].mean(1); T2 = T2 + (hit - T2) * trunkish[:, None] * .7; T2 = T2 + (A_ @ T2 - T2) * (.5 * trunkish[:, None])
rough = np.maximum(0, 1 - np.linalg.norm(np.c_[skin[:, 0] / 55, (skin[:, 2] - 715) / 90], axis=1)) * (skin[:, 1] < -90)
for _ in range(60): T2 = T2 + (A_ @ T2 - T2) * np.minimum(1, rough * 3)[:, None] * .8
# the atlas is male: stretch the skin of that patch flat between its edges, then lay it on the scan
from scipy.sparse.linalg import spsolve
from scipy.sparse.csgraph import connected_components as CC
isl = CC(A_, False)[1]; main = np.bincount(isl).argmax(); loose = (isl != main) & (np.abs(skin[:, 0]) < 60) & (skin[:, 1] < -60) & (skin[:, 2] > 640) & (skin[:, 2] < 800); print('loose skin points', loose.sum(), 'of', (isl != main).sum())
lj = json.loads((R / 'life.json').read_text()); lb = gzip.decompress((R / 'life.bin').read_bytes()); lm = lj['nv']; lp_ = np.frombuffer(lb, '<u2', lm * 3).reshape(-1, 3) / 65535 * lj['sc'] + np.array(lj['lo']); li = np.frombuffer(lb, '<u2', lm, lm * 12); mo = np.concatenate([lp_[li == k] for k, p in enumerate(lj['parts']) if any(w in p['n'].lower() for w in ('penis', 'testis', 'epididymis')) and 'arter' not in p['n'].lower() and 'vein' not in p['n'].lower()])
patch = ~loose & (cKDTree(mo).query(skin)[0] < 19) & (skin[:, 2] < 800); patch = ~loose & ((A_ @ (A_ @ (A_ @ patch.astype(float)))) > .02)
inn = np.where(patch)[0]; from scipy.sparse import identity
T2[loose] = [0, -70, 780]
for q in np.unique(isl[(isl != main) & (skin[:, 2] < 1400)]): T2[isl == q] = T2[isl == q].mean(0)     # scraps of the source mesh shrink to a point
Lp = (identity(sn) - A_).tocsr(); T2[inn] = np.stack([spsolve(Lp[inn][:, inn].tocsc(), -(Lp[inn][:, ~patch] @ T2[~patch][:, k])) for k in range(3)], 1)
fr = smn[:, 1] < -.05; tf = cKDTree(smp[fr][:, [0, 2]] ); 
for _ in range(4):
    dd_, jj = cKDTree(smp).query(T2[inn], 5); T2[inn] += (smp[jj].mean(1) - T2[inn]) * .8; T2[inn] += .6 * ((A_ @ T2)[inn] - T2[inn])
def heal(bad, T2, rings=5):                                                         # stretch the skin flat across a crumpled patch
    m = bad.astype(float)
    for _ in range(rings): m = np.maximum(m, (A_ @ m > .05).astype(float))
    p_ = (m > 0) & (isl == main); i_ = np.where(p_)[0]
    if len(i_): T2[i_] = np.stack([spsolve(Lp[i_][:, i_].tocsc(), -(Lp[i_][:, ~p_] @ T2[~p_][:, k])) for k in range(3)], 1)
    return len(i_)
print('healed', [heal((np.linalg.norm(T2 - A_ @ T2, axis=1) > lim_) & (skin[:, 2] > 640) & (skin[:, 2] < 1330) & (bpw[:, [2, 3, 8, 9]].sum(1) < .3), T2) for lim_ in (4.5, 3.5, 3.)])
ax_ = np.clip(1 - np.abs(np.c_[np.abs(T2[:, 0]) - 150, T2[:, 2] - 1215]) / [70, 120], 0, 1).min(1)
for _ in range(25): T2 = T2 + (A_ @ T2 - T2) * (ax_ * .9)[:, None]
fn = np.cross(T2[tri[:, 1]] - T2[tri[:, 0]], T2[tri[:, 2]] - T2[tri[:, 0]]); nF = np.zeros_like(T2); [np.add.at(nF, tri[:, k], fn) for k in range(3)]; nF = nF + A_ @ nF; nF /= np.linalg.norm(nF, axis=1, keepdims=True) + 1e-9; n8 = np.frombuffer(sb, 'i1', sn * 3, sn * 6).reshape(-1, 3)
if ((nn * n8).sum(1).mean() < 0): nF = -nF
for q in np.unique(isl[(isl != main) & (skin[:, 2] < 1400)]): T2[isl == q] = T2[isl == q].mean(0)
off = T2 - S; print('female skin settles by', np.quantile(np.linalg.norm(off, axis=1), [.5, .95, 1]).round(1)); fields_skin = np.round(off * 10).clip(-32767, 32767).astype('<i2')
SF = T2; ntri = tri
buf = b''.join(np.round(v * 10).clip(-32767, 32767).astype('<i2').tobytes() for k in fields for v in fields[k]) + fields_skin.tobytes() + np.round(nF * 127).astype('i1').tobytes(); (R / 'shape.bin').write_bytes(gzip.compress(buf, 9, mtime=0))
json.dump({'lo': gl_.tolist(), 'sz': size.tolist(), 'n': num.tolist(), 'modes': list(fields), 'move': Tm.round(2).tolist(), 'nskin': sn, 'floor': float(skin[:, 2].min())}, open(R / 'shape.json', 'w')); print('shape.bin', (R / 'shape.bin').stat().st_size)
if len(sys.argv) > 3:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    from scipy.interpolate import RegularGridInterpolator as RG
    tri = np.frombuffer(sb, '<u4', B['ni'], (sn * 14 + 3) // 4 * 4).reshape(-1, 3); fig, axs = plt.subplots(2, 6, figsize=(24, 19)); mp = pos[::9]
    for j, k in enumerate([None, *fields]):
        S, I_ = skin.copy(), mp.copy()
        if k: a, b = fields[k]; fa, fb = (RG((ax[2], ax[1], ax[0]), v, bounds_error=False, fill_value=None) for v in (a, b)); S = skin + fa(skin[:, ::-1]) + fb(skin[:, ::-1]); I_ = mp + fa(mp[:, ::-1])
        if k == 'female': S = SF
        for r, c in ((0, 0), (1, 1)): 
            x = axs[r, j]; nn = np.cross(S[tri[:, 1]] - S[tri[:, 0]], S[tri[:, 2]] - S[tri[:, 0]]); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; dp = S[tri].mean(1)[:, 1 - c] * (1 if c == 0 else -1); vis = np.argsort(-dp); sh_ = (nn[:, 1 - c] * (-1 if c == 0 else 1)).clip(0, 1); from matplotlib.collections import PolyCollection
            x.add_collection(PolyCollection(S[tri[vis]][:, :, [c, 2]], facecolors=np.repeat((.25 + .7 * sh_[vis])[:, None], 3, 1), edgecolors='none')); x.scatter(I_[::7, c], I_[::7, 2], s=.05, c='r', alpha=.25); x.set_xlim(-430, 430) if c == 0 else x.set_xlim(-430, 300); x.set_ylim(-110, 1700); x.set_aspect('equal'); x.set_title(k or 'atlas'); x.axis('off')
    plt.tight_layout(); plt.savefig(sys.argv[3], dpi=50)

"""Skin maps and joint rig, both measured from this body's own bones.
  skin.bin  (gzip) u16 pos[nv*3] i8 nor[nv*3] u8 derm[nv] u8 nerve[nv] u8 side[nv] pad u32 idx[ni]
  rig.bin   (gzip) u8 a[NV] u8 b[NV] u8 w[NV]   vertex = mix(J[a], J[b], w/255); 13 segments (trunk, then 6 per side)
  body_maps.json   zone names, joint centres and directions, sizes
Skin: BodyParts3D "Skin" (CC BY 4.0). Dermatomes: drawn so every ISNCSCI key sensory point falls in its own level.
Nerve areas: textbook cutaneous territories expressed as limb coordinates. Both are simplified; real borders overlap and vary."""
import gzip, json, re, sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
root = Path(__file__).resolve().parents[1]
P = json.loads((root / 'parts.json').read_text()); lo, sc = np.array(P['lo']), P['sc']
buf = gzip.decompress((root / 'geom.bin').read_bytes()); NV = P['nv']
IDX = np.frombuffer(buf[NV * 9:NV * 9 + P['ni'] * 4], '<u4')
pos = np.frombuffer(buf, '<u2', NV * 3).reshape(-1, 3) / 65535 * sc + lo
bone = {p['n'].lower(): pos[p['v'][0]:sum(p['v'])] for p in P['parts'] if p['k'] == 'bone'}
src = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/home/claude/codexpkg/study_app_prebuild/atlas/app/body.json')
dec = np.load(sys.argv[2] if len(sys.argv) > 2 else '/home/claude/studyapp/build/decoded.npz')
D = json.loads(src.read_text()); sk = next(p for p in D['parts'] if p['n'] == 'Skin')
a, c = sk['v']; i0, ic = sk['i']
SP = dec['pos'][a:a + c] * D['sc'] / 65535 + np.array(D['lo']); SN = dec['nor'][a:a + c].astype(float); SF = (dec['idx'][i0:i0 + ic] - a).reshape(-1, 3).astype(int)
SN /= np.maximum(np.linalg.norm(SN, axis=1, keepdims=True), 1e-9)
unit = lambda v: v / np.linalg.norm(v)
def refine(V, N, F, longest):
    """split every edge longer than `longest` mm at its midpoint, keeping the surface closed, so zone borders look clean"""
    E = np.sort(np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1); U, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.ravel()
    cut = np.linalg.norm(V[U[:, 0]] - V[U[:, 1]], axis=1) > longest; new = np.full(len(U), -1); new[cut] = len(V) + np.arange(cut.sum())
    V = np.r_[V, (V[U[cut, 0]] + V[U[cut, 1]]) / 2]; N = np.r_[N, N[U[cut, 0]] + N[U[cut, 1]]]; N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    m = new[inv].reshape(3, -1).T; out = []
    for (x, y, z), (p, q, r) in zip(F.tolist(), m.tolist()):
        k = (p >= 0) + (q >= 0) + (r >= 0)
        if k == 0: out.append((x, y, z)); continue
        if k == 3: out += [(x, p, r), (p, y, q), (r, q, z), (p, q, r)]; continue
        while p < 0 or (k == 2 and q < 0): x, y, z, p, q, r = y, z, x, q, r, p          # rotate so the split edges come first
        out += [(x, p, z), (p, y, z)] if k == 1 else [(p, y, q), (x, p, q), (x, q, z)]
    return V, N, np.array(out)
ss = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - e0) / (e1 - e0), 0, 1))
ANT, UP = np.array([0, -1., 0]), np.array([0, 0, 1.])
end = lambda v, top: v[np.argsort(v[:, 2])][-max(8, len(v) // 25):].mean(0) if top else v[np.argsort(v[:, 2])][:max(8, len(v) // 25)].mean(0)

# The source skin is a double-walled shell. Keep the outer wall: its normals point away from the muscles and bones inside.
body = np.concatenate([pos[p['v'][0]:sum(p['v'])] for p in P['parts'] if p['k'] in ('muscle', 'bone', 'ctx')])
near8 = body[cKDTree(body).query(SP, 8)[1]].mean(1); inward = near8 - SP; inner = (inward * SN).sum(1) > 0
tw = cKDTree(SP)
for _ in range(12):                                                              # neighbours facing the same way vote, which clears stray points
    d, j = tw.query(SP, 24); same = ((SN[j] * SN[:, None]).sum(2) > .3) & (d < 40); inner = (inner[j] * same).sum(1) > same.sum(1) / 2
keep = inner[SF].sum(1) < 2; SF = SF[keep]; used = np.unique(SF); re_ = np.full(len(SP), -1); re_[used] = np.arange(len(used)); SP, SN, SF = SP[used], SN[used], re_[SF]
print('outer wall', len(SP), 'of', len(inner))
for _ in range(3): SP, SN, SF = refine(SP, SN, SF, 9.0)
print('skin', len(SP), 'points', len(SF), 'triangles')

# ---------- joints ----------
J = {}
for s, sx in (('right', -1), ('left', 1)):
    B = lambda n: bone[n.replace('@', s)]
    LAT = np.array([sx, 0, 0.])
    hum, rad, uln, fem, tib, fib, tal = (B('@ ' + n) for n in ('humerus', 'radius', 'ulna', 'femur', 'tibia', 'fibula', 'talus'))
    # ball joints: centre of the head = points nearest the socket bone
    def head(ball, socket):
        d = cKDTree(socket).query(ball)[0]; q = ball[d < np.percentile(d, 6)]
        A = np.c_[2 * q, np.ones(len(q))]; x = np.linalg.lstsq(A, (q ** 2).sum(1), rcond=None)[0]; cen = x[:3]; r = np.sqrt(x[3] + cen @ cen)
        return cen if 12 < r < 40 else q.mean(0) + (ball.mean(0) - q.mean(0)) * .06
    sh, hp = head(hum, B('@ scapula')), head(fem, B('@ hip bone'))
    el = (end(hum, 0) + end(rad, 1)) / 2; wr = (end(rad, 0) + end(uln, 0)) / 2
    kn = (end(fem, 0) + end(tib, 1)) / 2; an = tal.mean(0) + UP * 8
    m3, m2, m5 = B('@ third metacarpal bone'), B('@ second metacarpal bone'), B('@ fifth metacarpal bone')
    handdir = unit(end(m3, 0) - end(m3, 1)); thumbward = m2.mean(0) - m5.mean(0); thumbward = unit(thumbward - handdir * (thumbward @ handdir))
    palm = np.cross(handdir, thumbward); thumb = B('proximal phalanx of @ thumb').mean(0)
    if palm @ (thumb - m2.mean(0)) < 0: palm = -palm                          # the thumb sits in front of the palm
    foot = B('@ calcaneus').mean(0); toes = np.mean([bone[f'proximal phalanx of {s} {t}'].mean(0) for t in ('second toe', 'third toe')], 0)
    J[s] = dict(shoulder=sh, elbow=el, wrist=wr, hip=hp, knee=kn, ankle=an, arm=unit(el - sh), fore=unit(wr - el), hand=handdir, palm=palm, thumbward=thumbward,
                thigh=unit(kn - hp), leg=unit(an - kn), foot=unit(toes - foot), lat=LAT, radial=unit(np.cross(np.cross(wr - el, end(rad, 0) - end(uln, 0)), wr - el)))
    print(s, {k: np.round(v, 2 if abs(v).max() < 2 else 0).tolist() for k, v in J[s].items()})

# ---------- which limb is each skin point on? ----------
limb = np.zeros(len(SP), int)                                                    # 0 trunk, 1/2 right/left arm, 3/4 right/left leg
gapx = np.interp(SP[:, 2], [800, 900, 1000, 1100, 1200, 1290], [195, 177, 157, 152, 160, 168])   # the clear space between arm and body, measured per height
for k, s in enumerate(('right', 'left')):
    q = J[s]; mine = SP[:, 0] * q['lat'][0] > 0; out = (SP - q['shoulder']) @ unit(q['lat'] * .9 - UP * .45) > 0
    limb[mine & out & (np.abs(SP[:, 0]) > gapx)] = 1 + k
    limb[mine & (limb == 0) & (SP[:, 2] < q['hip'][2] - 75)] = 3 + k
print('skin points per limb', np.bincount(limb))


def frame(v, s):
    """limb coordinates: seg, t (0..1 along the segment), u (+ thumb or outer side), f (+ palm or front)"""
    q = J[s]; out = {}
    for seg, a0, b0, side_, front in (('arm', q['shoulder'], q['elbow'], q['lat'], ANT), ('fore', q['elbow'], q['wrist'], q['radial'], None), ('thigh', q['hip'], q['knee'], q['lat'], ANT), ('leg', q['knee'], q['ankle'], q['lat'], ANT)):
        d = unit(b0 - a0); t = (v - a0) @ d / np.linalg.norm(b0 - a0); r = v - a0 - np.outer((v - a0) @ d, d)
        r = r / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-6); x = unit(side_ - d * (side_ @ d)); y = np.cross(d, x)
        if y @ (ANT if front is None else front) < 0: y = -y
        out[seg] = (t, r @ x, r @ y)
    return out


# ---------- zones ----------
DERM = ['', 'V1', 'V2', 'V3', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'] + [f'T{i}' for i in range(1, 13)] + ['L1', 'L2', 'L3', 'L4', 'L5', 'S1', 'S2', 'S3', 'S4-5']
NERV = ['', 'axillary nerve', 'radial nerve', 'musculocutaneous nerve', 'median nerve', 'ulnar nerve', 'medial cutaneous nerves of the arm and forearm', 'femoral nerve', 'lateral femoral cutaneous nerve',
        'obturator nerve', 'posterior femoral cutaneous nerve', 'common fibular nerve', 'superficial fibular nerve', 'deep fibular nerve', 'sural nerve', 'tibial nerve', 'medial plantar nerve', 'lateral plantar nerve', 'mandibular nerve']
di, ni_ = {n: i for i, n in enumerate(DERM)}, {n: i for i, n in enumerate(NERV)}
derm, nerv = np.zeros(len(SP), np.uint8), np.zeros(len(SP), np.uint8)
put = lambda A, mask, idx, name, tab: A.__setitem__(idx[mask], tab[name])
cz = lambda n: bone[n].mean(0)[2]
ORD = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split()
vz = {**{f'C{i}': cz(f'{ORD[i-1]} cervical vertebra') for i in range(3, 8)}, **{f'T{i}': cz(f'{ORD[i-1]} thoracic vertebra') for i in range(1, 13)}, **{f'L{i}': cz(f'{ORD[i-1]} lumbar vertebra') for i in range(1, 6)}}
hipb = np.r_[bone['right hip bone'], bone['left hip bone']]; crest = np.percentile(hipb[:, 2], 99); pubis = hipb[(np.abs(hipb[:, 0]) < 25) & (hipb[:, 1] < np.percentile(hipb[:, 1], 25))][:, 2].mean()
xiph = cz('xiphoid process'); clav = cz('right clavicle'); nip = cz('body of sternum') - 15; umb = vz['L4'] + 5; ing = (J['right']['hip'][2] + pubis) / 2 + 25
chin = bone['mandible'][:, 2].min(); brow = cz('frontal bone') - 25; mouth = bone['gingiva of lower jaw'][:, 2].max()

# trunk and head: each level is a band that slopes from the spine down to the front
T = np.where(limb == 0)[0]; v = SP[T]; mid = np.array([0, bone['fifth thoracic vertebra'].mean(0)[1] - 45]); ang = np.arctan2(np.abs(v[:, 0]), -(v[:, 1] - mid[1])) / np.pi       # 0 front, 1 back
front = {'C3': clav + 30, 'C4': clav - 10, 'T2': clav - 48, 'T4': nip, 'T3': (clav - 48 + nip) / 2, 'T6': xiph, 'T5': (nip + xiph) / 2, 'T10': umb, 'T12': ing + 8, 'L1': ing - 45}
for i in (7, 8, 9): front[f'T{i}'] = xiph + (umb - xiph) * (i - 6) / 4
front['T11'] = (umb + ing + 15) / 2
back = {'C3': vz['C4'], 'C4': vz['C7'], **{f'T{i}': vz[f'T{i}'] - 12 for i in range(2, 13)}, 'L1': vz['L1'] - 8, 'L2': vz['L3'] + 8, 'L3': vz['L4'] + 5}
lev = ['C3', 'C4'] + [f'T{i}' for i in range(2, 13)] + ['L1', 'L2', 'L3']
bands = np.stack([front.get(l, -1e4 if l in ('L2', 'L3') else 0) * (1 - np.clip(ang * 1.3 - .26, 0, 1)) + back[l] * np.clip(ang * 1.3 - .26, 0, 1) for l in lev], 1)
bands[:, lev.index('L2'):][ang < .55] = -1e4
near = np.abs(bands - v[:, 2:3]).argmin(1); derm[T] = [di[lev[k]] for k in near]
headz = v[:, 2] > chin + 2; ear = cz('right temporal bone'); year = bone['right temporal bone'].mean(0)[1]
isf = headz & (v[:, 1] < year - 4 + np.clip((v[:, 2] - ear) * .35, 0, 60))
put(derm, v[:, 2] > chin - 25, T, 'C3', di); put(derm, (v[:, 2] > chin - 5) & ~isf, T, 'C2', di)
put(derm, isf & (v[:, 2] > brow - 28), T, 'V1', di); put(derm, isf & (v[:, 2] <= brow - 28), T, 'V2', di); put(derm, isf & (v[:, 2] < mouth + 4), T, 'V3', di)
put(derm, isf & (v[:, 1] > year - 38) & (v[:, 2] < ear + 45), T, 'V3', di); put(derm, isf & (np.abs(v[:, 0]) < 14) & (v[:, 2] > mouth + 22) & (v[:, 2] <= brow - 10), T, 'V1', di)
nerv[T[derm[T] == di['V3']]] = ni_['mandibular nerve']
# buttock and saddle: rings around the anus, then the outer bands
sac = bone['sacrum']; tip = sac[sac[:, 2].argmin()]; anus = np.array([0, tip[1] - 14, tip[2] - 42])   # no separate coccyx in this source: placed below the sacral tip
BUT = np.where(((limb == 0) & (SP[:, 2] < vz['L5'] + 5) & (SP[:, 1] > J['right']['hip'][1] + 18)) | ((limb >= 3) & (SP[:, 2] > J['right']['hip'][2] - 130) & (SP[:, 1] > J['right']['hip'][1] + 10)))[0]
b = SP[BUT]; r = np.linalg.norm(b - anus, axis=1); w = np.abs(b[:, 0])
put(derm, np.ones(len(b), bool), BUT, 'S2', di); put(derm, w > 88, BUT, 'S1', di); put(derm, (w > 120) | (b[:, 2] > cz('sacrum') + 22), BUT, 'L5', di)
put(derm, r < 98, BUT, 'S3', di)
PER = np.where((np.linalg.norm(SP - anus, axis=1) < 52) & (limb != 1) & (limb != 2))[0]; derm[PER] = di['S4-5']
GEN = np.where((limb == 0) & (SP[:, 2] < pubis + 5) & (np.abs(SP[:, 0]) < 45) & (derm != di['S4-5']))[0]; derm[GEN] = np.where(SP[GEN, 2] < pubis - 25, di['S3'], di['L1'])

for k, s in enumerate(('right', 'left')):
    q = J[s]
    # ---- arm ----
    A = np.where(limb == 1 + k)[0]; v = SP[A]; F = frame(v, s); t, u, f = F['arm']; t2, u2, f2 = F['fore']
    put(derm, np.ones(len(A), bool), A, 'C5', di); put(derm, (t < .02) & (u > -.4), A, 'C4', di)
    put(derm, (u < -.15) & (t > .55), A, 'T1', di); put(derm, (u < -.15) & (t <= .55), A, 'T2', di); put(derm, (f < -.72) & (t > .35), A, 'C7', di)
    put(nerv, (u < -.3), A, 'medial cutaneous nerves of the arm and forearm', ni_); put(nerv, (u > .25) & (t > .05) & (t < .48), A, 'axillary nerve', ni_)
    put(nerv, ((u > .25) & (t >= .48)) | ((f < -.45) & (t > .3)), A, 'radial nerve', ni_)
    fo = t2 > 0
    put(derm, fo & (u2 > -.05), A, 'C6', di); put(derm, fo & (u2 > .1) & (t2 < .1) & (f2 > -.2), A, 'C5', di); put(derm, fo & (u2 <= -.05) & (t2 < .55), A, 'T1', di); put(derm, fo & (u2 <= -.05) & (t2 >= .55), A, 'C8', di)
    put(derm, fo & (f2 < -.6) & (np.abs(u2) < .75), A, 'C7', di)
    put(nerv, fo & (u2 >= 0), A, 'musculocutaneous nerve', ni_); put(nerv, fo & (u2 < 0), A, 'medial cutaneous nerves of the arm and forearm', ni_); put(nerv, fo & (f2 < -.62), A, 'radial nerve', ni_)
    # ---- hand: which digit is nearest, which side of it, palm or back ----
    H = (v - q['wrist']) @ q['hand'] > 6; h = v[H]; hi = A[H]
    D5 = ['thumb', 'index finger', 'middle finger', 'ring finger', 'little finger']; ray = []
    for d, m in zip(D5, ORD): ray.append(np.concatenate([bone[f'{s} {m} metacarpal bone']] + [bone[x] for x in bone if x.endswith(f'phalanx of {s} {d}')]))
    dist = np.stack([cKDTree(x).query(h)[0] for x in ray], 1); dg = dist.argmin(1)
    ringc = np.stack([(h - x.mean(0)) @ q['thumbward'] for x in ray], 1)[np.arange(len(h)), dg]
    n = SN[hi] / np.maximum(np.linalg.norm(SN[hi], axis=1, keepdims=True), 1e-6); th = np.zeros(len(h), bool); th[dg == 0] = True
    ptn = n @ q['palm']; palmar = ptn > 0
    # the thumb is turned about 90 degrees, so its pad faces the fingers, not the front
    thp = unit(q['palm'] * .5 - q['thumbward'] * .85); palmar[th] = (n[th] @ thp) > .05
    distal = np.zeros(len(h), bool)
    for j, d in enumerate(D5[1:], 1): distal |= (dg == j) & ((h - bone[f'middle phalanx of {s} {d}'].mean(0)) @ q['hand'] > -6)
    put(derm, dg <= 1, hi, 'C6', di); put(derm, dg == 2, hi, 'C7', di); put(derm, dg >= 3, hi, 'C8', di)
    uln = (dg == 4) | ((dg == 3) & (ringc < 0)); put(nerv, palmar & ~uln, hi, 'median nerve', ni_); put(nerv, ~palmar & ~uln, hi, 'radial nerve', ni_); put(nerv, uln, hi, 'ulnar nerve', ni_)
    put(nerv, ~palmar & ~uln & distal, hi, 'median nerve', ni_)
    # ---- leg ----
    A = np.where(limb == 3 + k)[0]; v = SP[A]; F = frame(v, s); t, u, f = F['thigh']; t2, u2, f2 = F['leg']; keep = derm[A] > 0; keep &= np.isin(A, np.r_[BUT, PER])
    sl = t + .10 * u                                                          # bands run down and inward
    a_ = ~keep; put(derm, a_ & (f > -.35), A, 'L3', di); put(derm, a_ & (f > -.35) & (sl < .52), A, 'L2', di); put(derm, a_ & (f > -.35) & (sl < .2), A, 'L1', di)
    put(derm, a_ & (f <= -.35), A, 'S2', di); put(derm, a_ & (f <= -.35) & (u > .35), A, 'S1', di); put(derm, a_ & (f > -.6) & (f <= -.1) & (u > .75), A, 'L5', di)
    put(nerv, f > -.1, A, 'femoral nerve', ni_); put(nerv, (u > .55) & (f > -.6), A, 'lateral femoral cutaneous nerve', ni_); put(nerv, (u < -.55) & (t > .3) & (t < .85), A, 'obturator nerve', ni_); put(nerv, (f < -.5) & (t > .12), A, 'posterior femoral cutaneous nerve', ni_); nerv[A[t < .1]] = 0
    lw = t2 > .0; put(derm, lw, A, 'L5', di); put(derm, lw & (t2 < .06) & (f2 > -.3), A, 'L3', di); put(derm, lw & (u2 < .05) & (f2 > -.55) & (t2 > .06), A, 'L4', di); put(derm, lw & (f2 < -.55), A, 'S2', di); put(derm, lw & (f2 < -.4) & (u2 > .05), A, 'S1', di)
    put(derm, (np.abs(t2) < .13) & (f2 < -.5), A, 'S2', di)
    put(nerv, lw, A, 'femoral nerve', ni_); put(nerv, lw & (u2 > 0) & (f2 > -.75), A, 'common fibular nerve', ni_); put(nerv, lw & (u2 > -.1) & (f2 > -.2) & (t2 > .55), A, 'superficial fibular nerve', ni_); put(nerv, lw & (f2 < -.5) & (t2 > .5) & (u2 > -.3), A, 'sural nerve', ni_); put(nerv, lw & (f2 < -.6) & (t2 < .5), A, 'posterior femoral cutaneous nerve', ni_)
    # ---- foot ----
    ft = (v[:, 2] < q['ankle'][2] - 4) | ((v - q['ankle']) @ q['foot'] > 45); g = v[ft]; gi = A[ft]
    T5 = ['big toe', 'second toe', 'third toe', 'fourth toe', 'little toe']; ray = [np.concatenate([bone[x] for x in bone if x.endswith(f'phalanx of {s} {d}')]) for d in T5]
    cal = bone[f'{s} calcaneus']; toe1, toe5 = ray[0].mean(0), ray[4].mean(0); across = toe5 - toe1; across -= q['foot'] * (across @ q['foot']); W = np.linalg.norm(across); across /= W
    x = (g - toe1) @ across / W; y = (g - cal.mean(0)) @ q['foot']; ly = (toe1 - cal.mean(0)) @ q['foot']; y = y / ly                                 # x: 0 big toe .. 1 little toe
    n = SN[gi] / np.maximum(np.linalg.norm(SN[gi], axis=1, keepdims=True), 1e-6); sole = n[:, 2] < -.35
    mid_ = (g - cal.mean(0)) @ across / W; med = (g - q['ankle']) @ across / W
    put(derm, np.ones(len(g), bool), gi, 'L5', di); put(derm, ~sole & (x > .88) , gi, 'S1', di); put(derm, ~sole & (y < .35) & (mid_ > 0), gi, 'S1', di); put(derm, ~sole & (y < .5) & (mid_ <= 0), gi, 'L4', di); put(derm, sole, gi, 'S1', di); put(derm, sole & (x < .22) & (y > .55), gi, 'L5', di)
    put(nerv, ~sole, gi, 'superficial fibular nerve', ni_); put(nerv, ~sole & (x > .9), gi, 'sural nerve', ni_); put(nerv, ~sole & (y < .35) & (med > .25), gi, 'sural nerve', ni_); put(nerv, ~sole & (y < .5) & (med < -.27), gi, 'femoral nerve', ni_)
    web = (ray[0].mean(0) + ray[1].mean(0)) / 2 - q['foot'] * 14 + UP * 12; put(nerv, ~sole & (np.linalg.norm(g - web, axis=1) < 17), gi, 'deep fibular nerve', ni_)
    put(nerv, sole & (x < .66), gi, 'medial plantar nerve', ni_); put(nerv, sole & (x >= .66), gi, 'lateral plantar nerve', ni_); put(nerv, (sole & (y < .28)) | (~sole & (y < -.12)), gi, 'tibial nerve', ni_)

# ---------- check against the ISNCSCI key sensory points ----------
tree = cKDTree(SP); bad = []
def ray(p, d, ok_):
    """skin point straight out from p along d"""
    d = unit(d); c = SP[ok_]; along = (c - p) @ d; off = np.linalg.norm(c - p - np.outer(along, d), axis=1)
    m = (along > 0) & (off < 14) & (along < 280)
    for w in (25, 45, 80):
        if not m.any(): m = (along > -8) & (off < w) & (along < 260)
    return c[m][(along[m] + off[m]).argmin()]
def key_points(s):
    q = J[s]; LAT = q['lat']; B = lambda n: bone[n.replace('@', s)]; surf = lambda p, d: ray(p, d, limb_ok)
    limb_ok = np.ones(len(SP), bool); kx = 1 if s == 'left' else 2                                    # ignore the other side
    limb_ok = SP[:, 0] * LAT[0] > -20; mcl = lambda z, w=75: surf(np.array([LAT[0] * w, -70, z]), ANT)
    occ = B('occipital bone'); w = np.abs(B('@ humerus')[:, 0])
    return {'C2': surf(np.array([LAT[0] * 25, occ[:, 1].max() - 20, np.percentile(occ[:, 2], 45)]), -ANT), 'C3': surf(np.array([LAT[0] * 62, B('@ clavicle').mean(0)[1], clav + 28]), unit(ANT * .7 + UP * .4)),
        'C4': surf(B('@ clavicle')[np.argmax(B('@ clavicle')[:, 0] * LAT[0])], UP), 'C5': surf(q['elbow'] + unit(q['radial']) * 22, unit(ANT + q['radial'] * .5)), 'C6': surf(B('proximal phalanx of @ thumb').mean(0), -unit(q['palm'] * .5 - q['thumbward'] * .85)),
        'C7': surf(B('proximal phalanx of @ middle finger').mean(0), -q['palm']), 'C8': surf(B('proximal phalanx of @ little finger').mean(0), -q['palm']), 'T1': surf(q['elbow'] - unit(q['radial']) * 25, unit(ANT * .5 - q['radial'])),
        'T4': mcl(nip), 'T6': mcl(xiph), 'T10': mcl(umb), 'T12': mcl(ing + 12), 'L2': surf(q['hip'] + q['thigh'] * 185, ANT), 'L3': surf(q['knee'] - LAT * 30 - q['thigh'] * 12, unit(ANT * .4 - LAT)), 'L4': surf(end(B('@ tibia'), 0), -LAT),
        'L5': surf(B('@ third metatarsal bone').mean(0) + q['foot'] * 28 if f'{s} third metatarsal bone' in bone else np.mean([B('proximal phalanx of @ second toe').mean(0), B('proximal phalanx of @ third toe').mean(0)], 0) - q['foot'] * 18, UP),
        'S1': surf(B('@ calcaneus').mean(0), LAT), 'S2': surf(q['knee'], -ANT), 'S3': surf(np.array([LAT[0] * 58, J[s]['hip'][1] + 40, anus[2] + 22]), unit(-ANT - UP * .3)), 'S4-5': SP[limb_ok][np.linalg.norm(SP[limb_ok] - anus - LAT * 12, axis=1).argmin()]}
kp = {}
for s in ('right', 'left'):
    for lv, p in key_points(s).items():
        got = DERM[derm[tree.query(p)[1]]]; kp[f'{lv} {s}'] = [round(float(x), 1) for x in p]
        if got != lv: bad.append((s, lv, got, np.round(p).tolist()))
print('ISNCSCI key points in their own zone:', len(kp) - len(bad), '/', len(kp), bad)

# ---------- rig ----------
SEG = {('right', 'arm'): 1, ('right', 'fore'): 2, ('right', 'hand'): 3, ('right', 'thigh'): 4, ('right', 'leg'): 5, ('right', 'foot'): 6}
SEG.update({('left', k[1]): v + 6 for k, v in list(SEG.items())})
def seg_of_bone(n):
    s = 'right' if 'right' in n else 'left' if 'left' in n else None
    if not s: return 0
    if 'humerus' in n: return SEG[s, 'arm']
    if re.search(r'radius|ulna', n): return SEG[s, 'fore']
    if re.search(r'metacarpal|finger|thumb|hamate|lunate|scaphoid|trape|triquetral|pisiform|capitate', n): return SEG[s, 'hand']
    if 'femur' in n: return SEG[s, 'thigh']
    if re.search(r'tibia|fibula', n): return SEG[s, 'leg']
    if re.search(r'toe|metatarsal|calcaneus|talus|cuboid|navicular|cuneiform bone', n): return SEG[s, 'foot']
    return 0
st = cKDTree(SP); trunkB = np.concatenate([v for n, v in bone.items() if seg_of_bone(n) == 0 and v[:, 2].mean() > pubis - 60 and 'patella' not in n])
def soft(v, allow=None, cord=False):
    """segment pair and blend for soft tissue"""
    lab = limb[st.query(v)[1]]; A, B_, W_ = np.zeros(len(v), np.uint8), np.zeros(len(v), np.uint8), np.zeros(len(v))
    tb = np.concatenate([x_[::3] for n, x_ in bone.items() if seg_of_bone(n) in (0, 4, 10)]); dt = cKDTree(tb).query(v)[0]
    for k, s in enumerate(('right', 'left')):          # deep structures of a hanging arm can sit nearer the flank's skin than their own
        ab = np.concatenate([x_ for n, x_ in bone.items() if seg_of_bone(n) in (1 + 6 * k, 2 + 6 * k, 3 + 6 * k)]); da = cKDTree(ab).query(v)[0]
        lab = np.where(cord & (da < 48) & (da < dt) & (v[:, 2] < J[s]['shoulder'][2] - 110), 1 + k, lab)
    for k, s in enumerate(('right', 'left')):
        q = J[s]; mine = v[:, 0] * q['lat'][0] > -5
        if allow is None or 'arm' in allow:
            hum = bone[f'{s} humerus']; out = unit(q['lat'] * .9 - UP * .45); x = (v - q['shoulder']) @ out
            dH = cKDTree(hum).query(v)[0]; dT = cKDTree(np.concatenate([bone[f'{s} scapula'], bone[f'{s} clavicle'], trunkB[::4]])).query(v)[0]
            zone = mine & ((lab == 1 + k) | ((dH < 85) & (v[:, 2] > q['elbow'][2] + 60) & (lab == 0)))
            plane = ss(-45, 45, x); plane = np.where((lab == 1 + k) & ((v - q['shoulder']) @ q['arm'] > 90), 1, plane)
            fit = ss(.3, .72, dT / (dT + dH + 1e-6)); al = ss(40, 8, np.minimum(dH, dT)); w = plane * (1 - al) + fit * al
            w = np.where((lab == 1 + k) & ((v - q['shoulder']) @ q['arm'] > 90), 1, w)
            A[zone], B_[zone], W_[zone] = 0, SEG[s, 'arm'], w[zone]
            arm = zone & (lab == 1 + k); e = (v - q['elbow']) @ unit(q['arm'] + q['fore']); i = arm & (e > -32); A[i], B_[i], W_[i] = SEG[s, 'arm'], SEG[s, 'fore'], ss(-32, 32, e)[i]
            e = (v - q['wrist']) @ unit(q['fore'] + q['hand']); i = arm & (e > -22) & ((v - q['elbow']) @ q['fore'] > 80); A[i], B_[i], W_[i] = SEG[s, 'fore'], SEG[s, 'hand'], ss(-22, 22, e)[i]
        if allow is None or 'leg' in allow:
            fem = bone[f'{s} femur']; x = q['hip'][2] - v[:, 2]; dF = cKDTree(fem).query(v)[0]; dP = cKDTree(np.r_[bone[f'{s} hip bone'], bone['sacrum']]).query(v)[0]
            zone = mine & (lab != 1) & (lab != 2) & (x > -95); plane = ss(-70, 85, x) * ss(4, 46, np.abs(v[:, 0])); plane = np.where((lab == 3 + k) & (x > 130), 1, plane)
            fit = ss(.3, .72, dP / (dP + dF + 1e-6)); al = ss(36, 6, np.minimum(dF, dP)); w = plane * (1 - al) + fit * al; w = np.where((lab == 3 + k) & (x > 130), 1, w)
            A[zone], B_[zone], W_[zone] = 0, SEG[s, 'thigh'], w[zone]
            leg = zone & (lab == 3 + k); e = (v - q['knee']) @ unit(q['thigh'] + q['leg']); i = leg & (e > -42); A[i], B_[i], W_[i] = SEG[s, 'thigh'], SEG[s, 'leg'], ss(-42, 42, e)[i]
            ftb = np.concatenate([x_ for n, x_ in bone.items() if seg_of_bone(n) == SEG[s, 'foot']]); lgb = np.r_[bone[f'{s} tibia'], bone[f'{s} fibula']]
            dA, dL = cKDTree(ftb).query(v)[0], cKDTree(lgb).query(v)[0]; i = leg & ((v - q['ankle']) @ q['leg'] > -70); A[i], B_[i], W_[i] = SEG[s, 'leg'], SEG[s, 'foot'], ss(.28, .72, dL / (dL + dA + 1e-6))[i]
    return A, B_, np.round(W_ * 255).astype(np.uint8)
g = json.loads((root / 'graph.json').read_text())['muscles']
ra, rb, rw = (np.zeros(NV, np.uint8) for _ in range(3))
for p in P['parts']:
    s0, n0 = p['v']; sl_ = slice(s0, s0 + n0)
    if p['k'] == 'bone':
        n = p['n'].lower(); q = seg_of_bone(n)
        if 'patella' in n: s = 'right' if 'right' in n else 'left'; ra[sl_], rb[sl_], rw[sl_] = SEG[s, 'thigh'], SEG[s, 'leg'], 128
        else:
            c = np.array(p['c'])
            if not q:                                  # sesamoids and other unnamed limb bones follow their nearest named neighbour
                near = min(((np.linalg.norm(v - c, axis=1).min(), seg_of_bone(n_)) for n_, v in bone.items() if n_ != n), key=lambda t: t[0])
                if near[1] and near[0] < 30 and re.search('sesamoid|finger|toe|digit|foot|hand', n): q = near[1]
                elif near[1] and near[0] < 30: print('fixed bone beside a limb:', n, near)
            ra[sl_] = rb[sl_] = q
        continue
    reg = g.get(p['m'], {}).get('region') if p['m'] else None
    if p['m'] == 'diaphragm' or (p['k'] == 'ctx' and p['c'][2] > J['right']['shoulder'][2] + 60): continue
    ra[sl_], rb[sl_], rw[sl_] = soft(pos[sl_], {'upper limb': ('arm',), 'lower limb': ('leg',)}.get(reg, None if reg is None else ('leg',) if p['m'] == 'psoas major' else ()), p['k'] in ('nerve', 'artery'))
# parts that hang on the trunk, or span it: nearest-bone blending would tear them
for p in P['parts']:
    nm = p['m'] or p.get('nv') or p.get('ar') or p['n']; sl_ = slice(p['v'][0], sum(p['v'])); v = pos[sl_]; k = 0 if v[:, 0].mean() < 0 else 1; q = J['right' if k == 0 else 'left']; one = p['side'] in ('right', 'left')
    if nm == 'serratus anterior' or re.search(r'intercostal|thoracoabdominal|vagus|long thoracic|thoracodorsal', nm): ra[sl_] = rb[sl_] = 0; rw[sl_] = 0
    elif nm in ('latissimus dorsi', 'teres major') and one:                    # only the end near the humerus follows it
        dH = cKDTree(bone[('right' if k == 0 else 'left') + ' humerus']).query(v)[0]; w = ss(130, 12, dH) * ss(-260, -60, v[:, 2] - q['shoulder'][2])
        ra[sl_], rb[sl_], rw[sl_] = 0, 1 + 6 * k, np.round(w * 255)
    elif nm in ('semimembranosus', 'semitendinosus', 'long head of biceps femoris', 'gracilis', 'adductor magnus', 'sciatic nerve') and one:   # a long, even blend from the sitting bone down
        x = q['hip'][2] - v[:, 2]; hi = x < 230; w = np.round(ss(20, 230, x) * 255); a_, b_, w_ = ra[sl_], rb[sl_], rw[sl_]; a_[hi], b_[hi], w_[hi] = 0, 4 + 6 * k, w[hi]
print('moving vertices', int((rb > 0).sum()), '/', NV)
sa, sb, sw = soft(SP)

q16 = np.clip(np.round((SP - lo) / sc * 65535), 0, 65535).astype('<u2')
if ((SP - lo) < 0).any() or ((SP - lo) > sc).any(): print('skin outside quantized box by mm', float(max((lo - SP).max(), (SP - lo - sc).max())))
raw = q16.tobytes() + np.clip(np.round(SN * 127), -127, 127).astype('i1').tobytes() + derm.tobytes() + nerv.tobytes() + sa.tobytes() + sb.tobytes() + sw.tobytes(); raw += b'\0' * (-len(raw) % 4)
(root / 'skin.bin').write_bytes(gzip.compress(raw + SF.astype('<u4').tobytes(), 9, mtime=0)); (root / 'rig.bin').write_bytes(gzip.compress(ra.tobytes() + rb.tobytes() + rw.tobytes(), 9, mtime=0))
(root / 'body_maps.json').write_text(json.dumps({'nv': len(SP), 'ni': SF.size, 'derm': DERM, 'nerve': NERV, 'joints': {s: {k: [round(float(x), 4) for x in v] for k, v in q.items()} for s, q in J.items()}, 'keypoints': kp}, separators=(',', ':')))
print({f: round((root / f).stat().st_size / 1e6, 2) for f in ('skin.bin', 'rig.bin', 'body_maps.json')}, 'MB; empty dermatome points', int((derm == 0).sum()))
np.savez('/tmp/skin_dbg.npz', SP=SP, SF=SF, derm=derm, nerv=nerv, limb=limb)

# ---------- stretch report: which parts tear when the arm goes out 85 degrees or the hip bends 75 ----------
def turn(piv, d, to, deg):
    k = unit(np.cross(d, to)); a = np.radians(deg); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); R = np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
    return lambda x: (x - piv) @ R.T + piv
q = J['right']; ql = J['left']
for nm, segs, f in (('abduct left', (7, 8, 9), turn(ql['shoulder'], ql['arm'], ql['lat'], 85)), ('abduct', (1, 2, 3), turn(q['shoulder'], q['arm'], q['lat'], 85)), ('hip flex', (4, 5, 6), turn(q['hip'], q['thigh'], ANT, 75))):
    w = rw / 255.; w = np.where(np.isin(ra, segs), 1., np.where(np.isin(rb, segs), w, 0.)); po = pos + (f(pos) - pos) * w[:, None]; out = []
    for p in P['parts']:
        i = IDX[p['i'][0]:p['i'][0] + p['i'][1]].reshape(-1, 3); e = np.r_[i[:, :2], i[:, 1:]]; L = np.linalg.norm(po[e[:, 0]] - po[e[:, 1]], axis=1) - np.linalg.norm(pos[e[:, 0]] - pos[e[:, 1]], axis=1)
        if (L > 35).sum(): out.append((int((L > 35).sum()), int(L.max()), p['k'], p['m'] or p.get('nv') or p.get('ar') or p['n']))
    print(nm, 'torn parts', sorted(out, reverse=True)[:16])

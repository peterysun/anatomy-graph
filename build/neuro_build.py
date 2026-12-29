# Neuro mode data: brain structures from the 3D source (BodyParts3D 4.0, CC BY 4.0), a sculpted spinal cord
# and cauda equina (the source has no cord), cord segment levels, and motor-pathway landmarks.
# Output: app/neuro.bin (gzip geometry, same quantisation as geom.bin) and app/neuro.json.
import json, gzip, re, numpy as np
import sculpt as S                     # reuses POS/NOR/IDX, landmark helpers and mesh builders
D, POS, NOR, IDX, X0, ANT, UP = S.D, S.POS, S.NOR, S.IDX, S.X0, S.ANT, S.UP
SY = D['sys']; BY = S.BY; RS = S.RS
LO, SC = np.array(D['lo']), D['sc']

ORBIT = re.compile(r'(ethmoidal|ciliary|frontal nerve|oculomotor|infratrochlear|lacrimal|nasociliary|ophthalmic|supra-orbital|supratrochlear|trochlear nerve)', re.I)
def cat(n):
    l = n.lower()
    if 'white matter' in l: return 'wm'
    if 'tentorium' in l: return 'dura'
    if re.search(r'gyrus|lobule|lobe|insula', l): return 'cortex'
    if re.search(r'ventricle|aqueduct|foramen|central canal|choroid', l): return 'csf'
    if re.search(r'midbrain|pons|medulla|peduncle|colliculus|interpeduncular', l): return 'stem'
    if 'cerebellum' in l: return 'cbl'
    if re.search(r'capsule|corpus callosum|commissure|fornix|stria|brachium|optic', l): return 'tract'
    return 'nucleus'

parts, P, N, I, vo = [], [], [], [], 0
def add(name, kind, V, Nm, F, side=''):
    global vo
    q = np.clip(np.round((V - LO) / SC * 65535), 0, 65535).astype(np.uint16); nn = np.clip(np.round(Nm * 127), -127, 127).astype(np.int8)
    i0 = sum(len(x) for x in I); P.append(q); N.append(nn); I.append(F.reshape(-1).astype(np.int64) + vo)
    parts.append({'n': name, 'k': kind, 'side': side, 'v': [vo, len(q)], 'i': [i0, F.size], 'c': [round(float(x), 1) for x in V.mean(0)]}); vo += len(q)

for p in D['parts']:
    if SY[p['s']] != 'nervous' or ORBIT.search(p['n']): continue
    v0, vc = p['v']; i0, ic = p['i']
    V, Nm, F = POS[v0:v0 + vc], NOR[v0:v0 + vc], IDX[i0:i0 + ic].reshape(-1, 3) - v0
    sd = 'right' if p['n'].lower().startswith('right') or ' right ' in p['n'].lower() else ('left' if p['n'].lower().startswith('left') or ' left ' in p['n'].lower() else '')
    add(p['n'], cat(p['n']), V, Nm, F, sd)

# ---------- spinal cord in the vertebral canal ----------
VERT = ['First cervical', 'Second cervical', 'Third cervical', 'Fourth cervical', 'Fifth cervical', 'Sixth cervical', 'Seventh cervical'] + \
       [f'{w} thoracic' for w in ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth']] + \
       [f'{w} lumbar' for w in ['First', 'Second', 'Third', 'Fourth', 'Fifth']]
canal = {}
for v in VERT:
    nm = v + ' vertebra'
    if nm not in BY: continue
    c = S.cloud(nm); cz = c[:, 2].mean(); sl = c[np.abs(c[:, 2] - cz) < 6]; sl = sl if len(sl) > 20 else c
    front, back = sl[:, 1].min(), sl[:, 1].max()
    canal[v] = np.array([X0, front + .5 * (back - front), cz])      # the canal sits about midway between body front and spine tip
med = S.cloud('Medulla oblongata'); top = med[np.argmin(med[:, 2])] + UP * 4
names = [v for v in VERT if v in canal]
ctrl = [top] + [canal[v] for v in names if VERT.index(v) <= VERT.index('First lumbar')] + [canal['Second lumbar'] * .5 + canal['First lumbar'] * .5]
ctrl = np.array(ctrl); ctrl[:, 0] = X0
path = S.resample(ctrl, 160)
# segment levels along the cord (cord segments sit higher than the vertebrae with the same name)
LEV = [f'C{i}' for i in range(1, 9)] + [f'T{i}' for i in range(1, 13)] + [f'L{i}' for i in range(1, 6)] + [f'S{i}' for i in range(1, 6)]
def zof(v): return canal[v][2]
anchors = [('C1', top[2] - 8), ('C8', zof('Seventh cervical') - 4), ('T6', zof('Fourth thoracic')), ('T12', zof('Ninth thoracic') - 6),
           ('L5', zof('Eleventh thoracic') - 4), ('S5', zof('First lumbar') - 6)]
ai = [LEV.index(a) for a, _ in anchors]; az = [z for _, z in anchors]
seg_z = np.interp(range(len(LEV)), ai, az)
def at_z(z):
    k = np.argmin(np.abs(path[:, 2] - z)); return path[k]
radius = []
for p_ in path:
    lv = np.interp(-p_[2], -seg_z, range(len(LEV)))                     # fractional segment index at this height
    r = np.interp(lv, [0, 4, 7, 9, 14, 22, 25, 27, 31], [6.8, 7.2, 7.8, 6.2, 5.0, 5.6, 6.6, 4.0, 1.5])
    radius.append(r)
V, Nm, F = S.tube_var(path, np.array(radius), sides=16)
add('Spinal cord (sculpted)', 'cord', V, Nm, F)
# cauda equina: lumbar and sacral roots running down to the sacrum
sac = S.vc('Sacrum')
for k, dx in enumerate([-7, -3, 3, 7]):
    a = path[-6] + np.array([dx * .6, 0, 0]); b = np.array([X0 + dx, canal['Fifth lumbar'][1], canal['Fifth lumbar'][2] - 10]); c = np.array([X0 + dx * 1.6, sac[1] + 6, sac[2] + 10])
    pp = S.resample([a, b, c], 30); V, Nm, F = S.tube_var(pp, np.full(len(pp), 1.2), sides=8); add('Cauda equina (sculpted)', 'cord', V, Nm, F)

# ---------- landmarks for the motor pathway (per side, patient's right/left) ----------
def sidename(s): return 'right' if s == RS else 'left'
L = {'levels': LEV, 'seg': {}, 'tract': {}, 'root': {}}
for s in (RS, -RS):
    sd = sidename(s); Sd = sd.capitalize()
    pre = S.cloud(f'{Sd} precentral gyrus')
    L[f'leg_{sd}'] = S.ext(pre, s, up=1, med=.8).tolist()
    L[f'arm_{sd}'] = S.ext(pre, s, lat=.7, up=.55).tolist()
    L[f'face_{sd}'] = S.ext(pre, s, lat=1, down=.45).tolist()
    ic = S.cloud(f'{Sd} internal capsule'); icp = ic[ic[:, 1] > np.median(ic[:, 1])]
    L[f'capsule_{sd}'] = icp.mean(0).tolist()
    ped = S.side_pts(S.cloud('Peduncle of midbrain'), s, 0); L[f'midbrain_{sd}'] = (ped.mean(0) if len(ped) else S.vc('Midbrain')).tolist()
    pons = S.side_pts(S.cloud('Pons'), s, 0); L[f'pons_{sd}'] = (S.ext(pons, s, ant=.6) * .5 + pons.mean(0) * .5).tolist()
    mo = S.side_pts(med, s, 0); L[f'medulla_{sd}'] = (S.ext(mo, s, ant=1) * .5 + mo.mean(0) * .5).tolist()
    for j, lv in enumerate(LEV):
        c = at_z(seg_z[j]); tr = c + np.array([s * 3.5, 1.5, 0]); horn = c + np.array([s * 2.5, -2.5, 0])
        L['tract'][f'{lv}_{sd}'] = tr.round(1).tolist(); L['seg'][f'{lv}_{sd}'] = horn.round(1).tolist()
        L['root'][f'{lv}_{sd}'] = (c + np.array([s * 22, -6, -6])).round(1).tolist()
L['decussation'] = (med[np.argmin(med[:, 2])] + UP * 10 + ANT * 4).tolist()
L['cord_mid'] = [float(X0)]

# ---------- nerve -> spinal root levels or cranial nerve nucleus ----------
def rng(a, b): return LEV[LEV.index(a):LEV.index(b) + 1]
ROOTS = {
 'musculocutaneous nerve': rng('C5', 'C7'), 'axillary nerve': rng('C5', 'C6'), 'radial nerve': rng('C5', 'T1'), 'median nerve': rng('C6', 'T1'),
 'anterior interosseous nerve': rng('C7', 'C8'), 'ulnar nerve': rng('C8', 'T1'), 'suprascapular nerve': rng('C5', 'C6'), 'subscapular nerve': rng('C5', 'C6'),
 'thoracodorsal nerve': rng('C6', 'C8'), 'long thoracic nerve': rng('C5', 'C7'), 'dorsal scapular nerve': ['C5'], 'lateral pectoral nerve': rng('C5', 'C7'),
 'medial pectoral nerve': rng('C8', 'T1'), 'nerve to subclavius': rng('C5', 'C6'), 'spinal accessory nerve': rng('C1', 'C5'), 'phrenic nerve': rng('C3', 'C5'),
 'intercostal nerves': rng('T1', 'T6'), 'thoracoabdominal nerves': rng('T7', 'T11'), 'subcostal nerve': ['T12'], 'femoral nerve': rng('L2', 'L4'),
 'obturator nerve': rng('L2', 'L4'), 'sciatic nerve': rng('L4', 'S3'), 'tibial nerve': rng('L4', 'S3'), 'common fibular nerve': rng('L4', 'S2'),
 'deep fibular nerve': rng('L4', 'S1'), 'superficial fibular nerve': rng('L5', 'S1'), 'superior gluteal nerve': rng('L4', 'S1'), 'inferior gluteal nerve': rng('L5', 'S2'),
 'nerve to piriformis': rng('S1', 'S2'), 'nerve to obturator internus': rng('L5', 'S2'), 'nerve to quadratus femoris': rng('L4', 'S1'),
 'medial plantar nerve': rng('S1', 'S3'), 'lateral plantar nerve': rng('S1', 'S3'), 'pudendal nerve': rng('S2', 'S4'), 'nerve to levator ani': rng('S3', 'S4'),
 'ventral rami of S4–S5': rng('S4', 'S5'), 'ventral rami of cervical nerves': rng('C2', 'C7'), 'ventral rami of lumbar nerves': rng('L1', 'L4'),
 'dorsal rami of spinal nerves': rng('C1', 'S3'), 'ansa cervicalis': rng('C1', 'C3'), 'suboccipital nerve': ['C1'],
}
CN = {'oculomotor nerve': ['III', 'midbrain'], 'trochlear nerve': ['IV', 'midbrain'], 'abducens nerve': ['VI', 'pons'], 'facial nerve': ['VII', 'pons'],
      'mandibular nerve': ['V', 'pons'], 'glossopharyngeal nerve': ['IX', 'medulla'], 'vagus nerve': ['X', 'medulla'], 'hypoglossal nerve': ['XII', 'medulla']}
L['roots'] = ROOTS; L['cn'] = CN

Pc = np.concatenate(P); Nc = np.concatenate(N); Ic = np.concatenate(I).astype(np.uint32)
blob = Pc.astype('<u2').tobytes() + Nc.astype(np.int8).tobytes() + Ic.astype('<u4').tobytes()
open('/home/claude/studyapp/app/neuro.bin', 'wb').write(gzip.compress(blob, 9))
json.dump({'nv': len(Pc), 'ni': len(Ic), 'parts': parts, 'L': L}, open('/home/claude/studyapp/app/neuro.json', 'w'))
from collections import Counter
print('verts', len(Pc), 'parts', len(parts), Counter(p['k'] for p in parts))

# Bake per-vertex appearance data so the app gets "studio" shading at zero per-frame cost:
#   ao      u8   ambient occlusion (0 = open, 255 = fully occluded), proximity estimate along the normal
#   fib     i8x3 muscle fibre direction (per-part principal axis), 0 for non-muscle
#   tissue  u8   1 muscle, 2 bone, 3 nerve, 4 cartilage/disc, 5 tooth, 6 context muscle
#   (7 = artery)
# Written to app/look.bin (gzip). The app falls back to plain shading if the file is missing.
import json, gzip, numpy as np
from scipy.spatial import cKDTree

APP = '/home/claude/studyapp/app/'
P = json.load(open(APP + 'parts.json'))
NV, NI = P['nv'], P['ni']
buf = gzip.decompress(open(APP + 'geom.bin', 'rb').read())
pos = np.frombuffer(buf, '<u2', NV * 3).reshape(-1, 3).astype(np.float32) / 65535 * P['sc'] + np.array(P['lo'], np.float32)
nor = np.frombuffer(buf, 'i1', NV * 3, NV * 6).reshape(-1, 3).astype(np.float32) / 127
nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-6)

tissue = np.zeros(NV, np.uint8)
fib = np.zeros((NV, 3), np.int8)
for p in P['parts']:
    a, c = p['v']; s = slice(a, a + c); n = p['n'].lower()
    if p['k'] == 'bone':
        tissue[s] = 5 if 'tooth' in n else 4 if ('cartilage' in n or 'disk' in n or 'disc' in n or 'meniscus' in n) else 2
    elif p['k'] == 'nerve':
        tissue[s] = 3
    elif p['k'] == 'artery':
        tissue[s] = 7
    else:
        tissue[s] = 1 if p['k'] == 'muscle' else 6
        X = pos[s] - pos[s].mean(0)
        if len(X) > 3:
            ax = np.linalg.svd(X[:: max(1, len(X) // 4000)], full_matrices=False)[2][0]   # major axis ~ fibre direction
            fib[s] = np.round(ax * 127).astype(np.int8)

# --- proximity AO: probe points along the normal; occluded if other surfaces are near the probe ---
rng = np.random.default_rng(1)
def sub(mask, k=260000):
    i = np.where(mask)[0]
    return pos[rng.choice(i, min(k, len(i)), replace=False)]
T_bone = cKDTree(sub(np.isin(tissue, (2, 4, 5))))
T_soft = cKDTree(sub(tissue != 3))
ao = np.zeros(NV, np.float32)
D = (4., 10., 22., 40.)                                  # mm along the normal
for grp, tree in (((2, 4, 5), T_bone), ((1, 3, 6), T_soft)):
    idx = np.where(np.isin(tissue, grp))[0]
    for d in D:
        q = pos[idx] + nor[idx] * d
        cnt = tree.query_ball_point(q, r=d * 0.75, return_length=True, workers=-1)
        ao[idx] += np.minimum(1, cnt / (6 + d * 1.5)) / len(D)
ao = np.clip(ao, 0, 1) ** 0.8
out = (np.round(ao * 255).astype(np.uint8).tobytes() + fib.tobytes() + tissue.tobytes())
open(APP + 'look.bin', 'wb').write(gzip.compress(out, 9))
print('look.bin MB', round(len(gzip.compress(out, 9)) / 1e6, 2), 'mean ao', round(float(ao.mean()), 3))

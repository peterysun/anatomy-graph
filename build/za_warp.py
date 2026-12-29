# Register Z-Anatomy geometry onto our BodyParts3D skeleton.
#  1) global similarity (za_match: Umeyama on axial bone centroids)
#  2) per-bone rigid ICP: Z bone -> our bone (fixes pose/length differences, e.g. legs ~4 cm)
#  3) displacement field: every matched bone contributes control points (src -> dst);
#     any Z vertex moves by the inverse-distance-weighted displacement of its k nearest controls.
#     Muscles therefore ride on the bones they attach to.
import pickle, re, numpy as np
from scipy.spatial import cKDTree
import za_match as ZM

B, ZB = ZM.B, ZM.ZB
ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth']
REG = {'C': 'cervical', 'T': 'thoracic', 'L': 'lumbar'}
pairs = list(ZM.pairs)
for n in ZB:                                   # vertebrae: 'Vertebra T5' -> 'fifth thoracic vertebra'
    m = re.match(r'^Vertebra ([CTL])(\d+)$', n)
    if m:
        k = (f"{ORD[int(m.group(2))-1]} {REG[m.group(1)]} vertebra", '')
        if k in ZM.ours: pairs.append((n, k))
for zn, k in (('Atlas (C1)', ('atlas', '')), ('Axis (C2)', ('axis', ''))):
    if zn in ZB and k in ZM.ours: pairs.append((zn, k))

ax = [p for p in pairs if p[1][1] == '' or 'rib' in p[1][0]]
s, R, t = ZM.umeyama(np.array([ZB[a].mean(0) for a, b in ax]), np.array([ZM.ours[b].mean(0) for a, b in ax]))
G = lambda X: s * X @ R.T + t                 # Z space -> our space (global)


def icp(src, dst, it=25):
    """rigid ICP src->dst; returns (Rb, tb) with x' = Rb x + tb"""
    tree = cKDTree(dst); Rb, tb = np.eye(3), np.zeros(3); X = src.copy()
    for _ in range(it):
        d, j = tree.query(X)
        keep = d < np.percentile(d, 90)        # trim worst 10 % (different mesh extents)
        P, Q = X[keep], dst[j[keep]]
        mp, mq = P.mean(0), Q.mean(0)
        U, _, Vt = np.linalg.svd((Q - mq).T @ (P - mp))
        D = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))]); Ri = U @ D @ Vt
        ti = mq - Ri @ mp
        X = X @ Ri.T + ti; Rb, tb = Ri @ Rb, Ri @ tb + ti
    return Rb, tb, float(np.median(cKDTree(dst).query(X)[0]))


ctrl_src, ctrl_dst, report = [], [], []
rng = np.random.default_rng(0)
for zn, k in pairs:
    src = G(ZB[zn]); dst = ZM.ours[k]
    Rb, tb, err = icp(src, dst)
    if err > 8:                                 # bad fit: skip this bone rather than trust it
        report.append((zn, round(err, 1), 'skipped')); continue
    sel = rng.choice(len(src), min(len(src), 150), replace=False)
    ctrl_src.append(src[sel]); ctrl_dst.append(src[sel] @ Rb.T + tb)
    report.append((zn, round(err, 1), 'ok'))
CS, CD = np.concatenate(ctrl_src), np.concatenate(ctrl_dst)
TREE = cKDTree(CS)


def warp(Vz, k=12):
    """Z-space vertices -> our space"""
    X = G(Vz)
    d, j = TREE.query(X, k)
    w = 1 / np.maximum(d, 1.0) ** 2; w /= w.sum(1, keepdims=True)
    disp = ((CD - CS)[j] * w[..., None]).sum(1)
    return X + disp


if __name__ == '__main__':
    ok = [r for r in report if r[2] == 'ok']
    print('bones used', len(ok), 'skipped', [r for r in report if r[2] != 'ok'])
    print('median ICP residual mm', np.median([r[1] for r in ok]))

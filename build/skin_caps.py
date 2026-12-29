"""Close the small openings in the skin surface (armpit, groin) so the body is whole when only skin is shown. Adds triangles between existing points; safe to run twice."""
import gzip, json
from collections import defaultdict
from pathlib import Path
import numpy as np
R = Path(__file__).resolve().parents[1]; B = json.loads((R / 'body_maps.json').read_text()); P = json.loads((R / 'parts.json').read_text()); b = gzip.decompress((R / 'skin.bin').read_bytes()); n = B['nv']; o = (n * 14 + 3) // 4 * 4
I = np.frombuffer(b, '<u4', B['ni'], o).reshape(-1, 3); X = np.frombuffer(b, '<u2', n * 3).reshape(-1, 3) / 65535 * P['sc'] + np.array(P['lo'])
E = np.r_[I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]; S = {tuple(e) for e in E.tolist()}; nxt = defaultdict(list)
for a, c in S:
    if (c, a) not in S: nxt[c].append(a)                                                # walk the open edges backwards, so caps face outward
loops, add = [], []
while nxt:
    s = next(iter(nxt)); L = [s]; c = s
    while nxt.get(c):
        t = nxt[c].pop();
        if not nxt[c]: del nxt[c]
        if t == s: break
        if t in L: L = L[:L.index(t) + 1]; c = t; continue
        L.append(t); c = t
    else: nxt.pop(s, None); continue
    if len(L) > 2: loops.append(L)
for L in loops:
    q = X[L]; size = np.linalg.norm(np.ptp(q, 0)); print(len(L), 'edges, centre', q.mean(0).round(), 'size', round(size))
    if size > 130 or q[:, 2].mean() > 1400: continue
    L = list(L)
    while len(L) > 3:                                                                  # cut the ear with the shortest closing edge
        q = X[L]; d = np.linalg.norm(np.roll(q, -1, 0) - np.roll(q, 1, 0), axis=1); k = int(d.argmin()); add.append([L[k - 1], L[k], L[(k + 1) % len(L)]]); L.pop(k)
    add.append(L)
print('caps', len(add))
if add:
    I2 = np.r_[I, np.array(add, '<u4')].astype('<u4'); (R / 'skin.bin').write_bytes(gzip.compress(b[:o] + I2.tobytes() + b[o + B['ni'] * 4:], 9, mtime=0)); B['ni'] = int(I2.size); (R / 'body_maps.json').write_text(json.dumps(B, separators=(',', ':')))

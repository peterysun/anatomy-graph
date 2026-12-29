"""Origins and insertions painted on bone. A patch of bone counts only if the muscle's mesh touches it AND the written fact names that bone
or one of its landmarks, so a muscle that merely lies on a bone leaves no mark. Output: attach.bin, attach.json"""
import gzip, json, re
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
R = Path(__file__).resolve().parents[1]; P = json.loads((R / 'parts.json').read_text()); G = json.loads((R / 'graph.json').read_text())['muscles']; g = gzip.decompress((R / 'geom.bin').read_bytes()); n = P['nv']
X = np.frombuffer(g, '<u2', n * 3).reshape(-1, 3) / 65535 * P['sc'] + np.array(P['lo'])
MARK = {'scapula': 'scapula|coracoid|acromion|glenoid|supraspinous|infraspinous|subscapular fossa|spine of the scap', 'humerus': 'humer|epicondyl|deltoid tuberosity|greater tubercle|lesser tubercle|intertubercular|bicipital groove|supracondylar ridge', 'clavicle': 'clavic', 'radius': r'\bradi(?:us|al tuberosity|al styloid)|styloid process of the radius|bicipital tuberosity', 'ulna': r'\bulna\b|olecranon|coronoid process of the ulna|ulnar tuberosity',
 'hip bone': r'ili(?:ac|um)|ischi|pubi|gluteal line|acetabul|hip bone|pelvis|obturator (?:membrane|foramen)|pecten', 'femur': r'femur|trochanter|linea aspera|condyle of the femur|femoral condyle|adductor tubercle|gluteal tuberosity|intertrochanteric|popliteal surface|quadrate tubercle|pectineal line', 'tibia': r'tibia|pes anserinus|soleal line|gerdy', 'fibula': 'fibula', 'patella': 'patell', 'calcaneus': 'calcane', 'sacrum': 'sacr', 'coccyx': 'coccy',
 'mandible': 'mandib|coronoid process of the mandible|mental spine|mylohyoid line|digastric fossa', 'hyoid bone': 'hyoid', 'sternum': 'stern|manubri|xiphoid', 'occipital bone': 'occipit|nuchal', 'temporal bone': 'mastoid|temporal bone|styloid process of the temporal|petrous|zygomatic process of the temporal|temporal fossa', 'zygomatic bone': 'zygoma', 'maxilla': 'maxill', 'pisiform': 'pisiform', 'hamate': 'hamate|hamulus', 'trapezium': 'trapezium', 'scaphoid': 'scaphoid', 'capitate': 'capitate',
 'talus': r'talus', 'cuboid bone': 'cuboid', 'navicular bone': 'navicular', 'cuneiform': 'cuneiform', 'parietal bone': 'parietal|temporal fossa', 'frontal bone': 'frontal', 'sphenoid': 'sphenoid|pterygoid', 'nasal bone': 'nasal', 'metacarpal': 'metacarpal', 'metatarsal': 'metatarsal', 'phalanx': 'phalan|phalanx|extensor expansion|dorsal digital expansion|base of the (?:thumb|big toe)', 'rib': r'\brib|costal', 'vertebra': r'vertebra|transverse process|spinous process|atlas|axis|\b[CTL]\d+|ligamentum nuchae|nuchal ligament|thoracolumbar|supraspinous lig'}
def bone_key(s):
    s = s.lower()
    if 'disk' in s: return None
    if s in ('atlas', 'axis') or 'vertebra' in s: return 'vertebra'
    if any(w in s for w in ('manubrium', 'xiphoid', 'body of sternum')): return 'sternum'
    if 'costal cartilage' in s or re.search(r'\brib\b', s): return 'rib'
    for k in MARK:
        if k in s: return k
bones = [(k, bone_key(p['n']), p) for k, p in enumerate(P['parts']) if p['k'] == 'bone' and bone_key(p['n'])]; bi = np.concatenate([np.arange(p['v'][0], sum(p['v'])) for _, _, p in bones]); bk = np.concatenate([np.full(p['v'][1], j) for j, (_, _, p) in enumerate(bones)]); T = cKDTree(X[bi])
NUM = dict(first=1, second=2, third=3, fourth=4, fifth=5, sixth=6, seventh=7, eighth=8, ninth=9, tenth=10, eleventh=11, twelfth=12)
out, buf, tot = {}, [], 0; miss = {'origin': [], 'insertion': []}
for m, r in G.items():
    ks = [p for p in P['parts'] if p.get('m') == m and p['k'] == 'muscle'] or [p for p in P['parts'] if p.get('m') == m]
    if not ks: continue
    sel = {'origin': [], 'insertion': []}
    for p in ks:
        v = X[p['v'][0]:sum(p['v'])]; tm = cKDTree(v); c = v - v.mean(0); ax = np.linalg.svd(c[:: max(1, len(c) // 1500)], full_matrices=False)[2][0]
        near = np.unique(np.concatenate([np.array(q, int) for q in T.query_ball_point(v[::2], 9.)] or [np.array([], int)]).astype(int))
        if not len(near): continue
        d = tm.query(X[bi[near]])[0]
        for f in sel:
            t = r['facts'].get(f, '').lower(); keys = {k for k, rx in MARK.items() if re.search(rx, t, re.I)}
            ok = np.array([bones[j][1] in keys for j in bk[near]]); 
            if not ok.any(): continue
            for lim in (5., 6.5, 9.):                                              # meshes stop short of the bone by different amounts
                h = near[ok & (d < lim)]
                if len(h) >= 10: break
            sel[f].append((h, v, ax))
    rec = {}
    both = {x[1] for f in ('origin', 'insertion') for x in ()}
    O, I = ({k for k, rx in MARK.items() if re.search(rx, r['facts'].get(f, '').lower(), re.I)} for f in ('origin', 'insertion'))
    ends = {}
    for f in sel:
        ids = []
        for h, v, ax in sel[f]:
            shared = np.array([bones[j][1] in (O & I) for j in bk[h]], bool) if len(h) else np.zeros(0, bool)
            if shared.any():                                                             # the same bone at both ends: split along the muscle
                t = (X[bi[h]] - v.mean(0)) @ ax; a, b = ((v - v.mean(0)) @ ax).min(), ((v - v.mean(0)) @ ax).max(); u = (t - a) / (b - a); up = ax[2] > 0
                prox = u > .5 if up else u < .5; keep = ~shared | (prox if f == 'origin' else ~prox); h = h[keep]
            ids.append(bi[h])
        ids = np.unique(np.concatenate(ids)) if ids else np.array([], int)
        if len(ids) >= 6: rec[f[0]] = [tot, len(ids)]; buf.append(ids.astype('<u4')); tot += len(ids)
        else: miss[f].append(m)
    if rec: out[m] = rec
(R / 'attach.bin').write_bytes(gzip.compress(np.concatenate(buf).tobytes(), 9, mtime=0)); json.dump(out, open(R / 'attach.json', 'w'), separators=(',', ':'))
print('muscles with marks', len(out), 'both ends', sum(len(v) == 2 for v in out.values()), 'of', len(G), '| no origin', len(miss['origin']), 'no insertion', len(miss['insertion']), 'points', tot, (R / 'attach.bin').stat().st_size)
for m in ('brachialis', 'long head of biceps brachii', 'gluteus medius', 'soleus', 'supraspinatus', 'sartorius'): 
    q = np.concatenate(buf); print(m, {k: (n_, sorted({bones[j][2]['n'] for j in bk[np.searchsorted(bi, q[a:a + n_]) if np.all(np.diff(bi) > 0) else [np.where(bi == z)[0][0] for z in q[a:a + n_]]]})[:4], X[q[a:a + n_]].mean(0).round().tolist()) for k, (a, n_) in out.get(m, {}).items()})
print('missing', miss['origin'][:25], miss['insertion'][:25])

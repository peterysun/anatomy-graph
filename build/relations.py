"""What lies next to what: measured on the model, not copied from a book. For every structure, its neighbours within 5 mm, sorted by the way
its surface faces at the contact (front, behind, medial, lateral, above, below), and the vertebral levels each trunk organ spans.
Output: relations.json"""
import gzip, json, re
from collections import defaultdict
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
R = Path(__file__).resolve().parents[1]; P = json.loads((R / 'parts.json').read_text()); L = json.loads((R / 'life.json').read_text())
g = gzip.decompress((R / 'geom.bin').read_bytes()); n = P['nv']; pos = np.frombuffer(g, '<u2', n * 3).reshape(-1, 3) / 65535 * P['sc'] + np.array(P['lo']); nor = np.frombuffer(g, 'i1', n * 3, n * 6).reshape(-1, 3) / 127
b = gzip.decompress((R / 'life.bin').read_bytes()); m = L['nv']; lp = np.frombuffer(b, '<u2', m * 3).reshape(-1, 3) / 65535 * L['sc'] + np.array(L['lo']); ln = np.frombuffer(b, 'i1', m * 3, m * 6).reshape(-1, 3) / 127; pid = np.frombuffer(b, '<u2', m, m * 12)
def org(p):
    s = p['n'].lower()
    if p['s'] == 'heart': return 'heart'
    for a, o in [(r'biliary|hepatic duct|cystic duct|duct of caudate', 'bile ducts'), ('liver', 'liver'), ('pancrea', 'pancreas'), ('jejunum', 'jejunum'), ('ileum', 'ileum'), ('thymus', 'thymus'), (r'bronchial tree', None), (r'segmental|lobar|lingular', None), (r'ligament|membrane|conus|arytenoid', None)]:
        if re.search(a, s): return o
    s = re.sub(r'^trunk of |^set of ', '', s); return s
def measure(FEM, pos, lp):
    names, X, N, lab, side = [], [], [], [], []; idx = {}
    def add(name, sd, x, nn):
        if not name or not len(x): return
        key = (name, sd)
        if key not in idx: idx[key] = len(names); names.append(key)
        X.append(x); N.append(nn); lab.append(np.full(len(x), idx[key]))
    for p in P['parts']:
        a, c = p['v']
        if FEM and re.search(r'hip bone|^sacrum|coccyx|bulbospongiosus|ischiocavernosus', p['n'].lower()): continue
        if p['k'] in ('artery', 'ctx') or 'tooth' in p['n'].lower() or 'gingiva' in p['n'].lower(): continue
        nm = (p.get('m') or p.get('nv') or re.sub(r'^(left|right) | of (left|right) ', lambda q: ' of ' if ' of ' in q.group() else '', p['n'].lower())); add(nm, p.get('side') or ('left' if re.search(r'\bleft\b', p['n'].lower()) else 'right' if re.search(r'\bright\b', p['n'].lower()) else ''), pos[a:a + c], nor[a:a + c])
    for k, p in enumerate(L['parts']):
        if p.get('sex') == ('m' if FEM else 'f'): continue
        v = pid == k; o = p['key'] if p.get('key') else org(p); s = p['n'].lower(); sd = 'left' if re.search(r'\bleft\b', s) and p['s'] != 'heart' else 'right' if re.search(r'\bright\b', s) and p['s'] != 'heart' else ''
        if o in ('liver', 'bile ducts', 'thymus'): sd = ''
        if o: add(re.sub(r'^(left|right) | of (left|right) ', lambda q: ' of ' if ' of ' in q.group() else '', o), sd, lp[v], ln[v])
    X = np.concatenate(X); N = np.concatenate(N); lab = np.concatenate(lab); T = cKDTree(X); print(len(names), 'structures')
    fam = lambda a, b: a in b or b in a
    out = {}; rng = np.random.default_rng(1); mid = np.median(X[:, 0])
    for i, (nm, sd) in enumerate(names):
        if sd == 'left' and (nm, 'right') in idx: continue
        v = np.where(lab == i)[0]; v = rng.choice(v, min(700, len(v)), False); hit = defaultdict(lambda: [0, np.zeros(3)])
        for a, near in zip(v, T.query_ball_point(X[v], 5.)):
            near = np.array(near); near = near[lab[near] != i]
            if not len(near): continue
            for o in np.unique(lab[near]):
                q = near[lab[near] == o]; d = (X[q] - X[a]).mean(0); f = N[a] * .6 + d / max(np.linalg.norm(d), 1e-6) * .4; hit[o][0] += 1; hit[o][1] += f
        D = defaultdict(list)
        for o, (c, f) in sorted(hit.items(), key=lambda t: -t[1][0]):
            on, os_ = names[o]
            if c < max(3, .012 * len(v)) or (fam(on, nm)): continue
            f = f / c; ax = int(np.argmax(np.abs(f) * [1, 1.05, .9]))
            if np.abs(f[ax]) < .22: w = 'around'
            elif ax == 1: w = 'front' if f[1] < 0 else 'behind'
            elif ax == 2: w = 'above' if f[2] > 0 else 'below'
            elif sd: w = 'medial' if (f[0] > 0) == (sd == 'right') else 'lateral'
            else: w = 'left' if f[0] > 0 else 'right'
            full = (os_ + ' ' + on) if os_ and not sd else on
            if len(D[w]) < 5 and full not in D[w]: D[w].append(full)
        if D: out[nm] = dict(D)
    # vertebral level of trunk organs
    vert = [];
    ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth']
    for p in P['parts']:
        s = p['n'].lower(); q = re.match(r'(\w+) (cervical|thoracic|lumbar) vertebra$', s)
        if p['k'] == 'bone' and q and q[1] in ORD: a, c = p['v']; z = pos[a:a + c]; body = z[z[:, 1] < np.median(z[:, 1])]; vert.append((dict(cervical='C', thoracic='T', lumbar='L')[q[2]] + str(ORD.index(q[1]) + 1), float(body[:, 2].min()), float(body[:, 2].max())))
        if s in ('sacrum',) or 'sacral' in s and 'vertebra' in s: a, c = p['v']; vert.append(('S', float(pos[a:a + c, 2].min()), float(pos[a:a + c, 2].max())))
    vert.sort(key=lambda t: -t[2]); lev = {}
    def at(z): return min(vert, key=lambda t: 0 if t[1] <= z <= t[2] else min(abs(z - t[1]), abs(z - t[2])))[0]
    for i, (nm, sd) in enumerate(names):
        v = X[lab == i]; z = v[:, 2]
        if len(v) and len(vert) and z.min() > vert[-1][1] - 60 and z.max() < vert[0][2] and np.abs(v[:, 0] - mid).mean() < 130: lev.setdefault(nm, {})[sd or 'mid'] = [at(np.quantile(z, .985)), at(np.quantile(z, .015))]
    return out, lev, vert
out, lev, vert = measure(False, pos, lp)
# the female body: the same atlas moved by the same field the app uses, with her own pelvis and organs in place
sj = json.loads((R / 'shape.json').read_text()); q = np.frombuffer(gzip.decompress((R / 'shape.bin').read_bytes()), '<i2', int(np.prod(sj['n'])) * 3, sj['modes'].index('female') * 2 * int(np.prod(sj['n'])) * 6).reshape(sj['n'][2], sj['n'][1], sj['n'][0], 3) / 10
from scipy.interpolate import RegularGridInterpolator as RG
ax = [np.array(sj['lo'])[i] + (np.arange(sj['n'][i]) + .5) / sj['n'][i] * sj['sz'][i] for i in range(3)]; F = RG((ax[2], ax[1], ax[0]), q, bounds_error=False, fill_value=None); warp = lambda x: x + F(x[:, ::-1])
own = np.isin(pid, [k for k, p in enumerate(L['parts']) if p.get('sex') == 'f']); lf = np.where(own[:, None], lp, warp(lp)); of, lvf, _ = measure(True, warp(pos), lf)
hers = {p['key'] for p in L['parts'] if p.get('sex') == 'f'} & set(of)
# her muscles are refitted, not scanned, so next to her scanned organs only organs, vessels, bones and the pelvic floor are trusted
organ = {re.sub(r'^(left|right) | of (left|right) ', lambda q: ' of ' if ' of ' in q.group() else '', (org(p) or '')) for p in L['parts'] if p['s'] in ('organ', 'heart')} | hers; safe = lambda x: re.sub('^(left|right) ', '', x) in organ or re.search(r'coccygeus|puborectalis|hip bone|sacrum|coccyx|uterine|iliac', x)
male = re.compile('testi|penis|prostat|seminal|deferent|epididym|spongios|cavernos')
for k in list(of):
    for d in list(of[k]):
        of[k][d] = [x for x in of[k][d] if not male.search(x) and (k not in hers or safe(x))]
        if not of[k][d]: del of[k][d]
json.dump({'near': {**out, **{k: of[k] for k in hers - set(out)}}, 'nearF': {k: v for k, v in of.items() if k in hers or any(any(h in x for h in hers) for d in v.values() for x in d)}, 'level': {**lev, **{k: lvf[k] for k in hers - set(lev) if k in lvf}}, 'levelF': {k: v for k, v in lvf.items() if k in hers or k in ('kidney', 'liver', 'pancreas', 'stomach', 'spleen', 'heart', 'rectum')}, 'vert': vert}, open(R / 'relations.json', 'w'), separators=(',', ':')); print('relations', len(out), 'levels', len(lev), (R / 'relations.json').stat().st_size, [v[0] for v in vert])
for k in ('uterus', 'ovary', 'vagina', 'urinary bladder'): print('F', k, of.get(k), lvf.get(k))
for k in ('pancreas', 'kidney', 'stomach', 'spleen', 'heart', 'median nerve', 'piriformis', 'brachial artery', 'esophagus', 'popliteal artery'): print(k, out.get(k), lev.get(k))

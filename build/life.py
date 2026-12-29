"""Inside the body: heart, vessels, airways and organs from BodyParts3D (CC BY 4.0), with a computed blood-flow tree.
Every artery vertex knows its distance from the heart and its place in one tree (enter/leave numbers), so 'everything downstream of
this point' is a range test the graphics card can do. Every tissue vertex is tied to the nearest vertex of the arteries that supply
that tissue by name. Output: life.bin, life.json. Usage: life.py [atlas body.json] [decoded.npz]"""
import gzip, json, re, sys
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
root = Path(__file__).resolve().parents[1]
D = json.loads(Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/codexpkg/study_app_prebuild/atlas/app/body.json').read_text())
Z = np.load(sys.argv[2] if len(sys.argv) > 2 else '/home/claude/studyapp/build/decoded.npz')
ALL = D['parts']; X = Z['pos'].astype(float); X = X / 65535 * D['sc'] + np.array(D['lo']) if Z['pos'].dtype == np.uint16 else X; Nn = Z['nor']; IX = Z['idx']
SYS = {3: 'artery', 4: 'vein', 5: 'lungart', 7: 'heart', 8: 'airway', 9: 'organ'}
skip = re.compile(r'thyrohyoid$|crico-arytenoid$|arytenoid$|cricothyroid$|vocalis$|^Cavity of|Mesentery|Mesoappendix|mesocolon', re.I)
use = [(i, p) for i, p in enumerate(ALL) if p['s'] in SYS and not (p['s'] == 8 and re.search(r'(thyrohyoid|crico-arytenoid|oblique arytenoid|transverse arytenoid|cricothyroid|thyro-arytenoid|vocalis)$', p['n'], re.I)) and not re.search(r'^Cavity of|Mesentery|Mesoappendix|mesocolon', p['n'])]
artId = {i: k for k, i in enumerate([i for i, p in enumerate(ALL) if p['s'] == 3])}; par = D['par']; NAME = D['art']
# ---- gather vertices ----
off, V, NO, I, PID, SY, parts = 0, [], [], [], [], [], []
span = {}
for i, p in use:
    a, n = p['v']; t0, tn = p['i']; f = IX[t0:t0 + tn] - (a if IX[t0:t0 + tn].min() >= a else 0)
    span[i] = (off, n); V.append(X[a:a + n]); NO.append(Nn[a:a + n]); I.append(f + off); PID.append(np.full(n, len(parts))); SY.append(np.full(n, p['s'])); c = X[a:a + n].mean(0)
    parts.append({'n': p['n'], 's': SYS[p['s']], 'c': np.round(c, 1).tolist(), 'r': round(float(np.linalg.norm(X[a:a + n] - c, axis=1).max()), 1), 'i': [int(sum(map(len, I[:-1]))), int(tn)]}); off += n
V = np.concatenate(V); NO = np.concatenate(NO); I = np.concatenate(I); PID = np.concatenate(PID); SY = np.concatenate(SY); N = len(V); print('vertices', N, 'triangles', len(I) // 3, 'parts', len(parts))
# ---- lungs (Visible Human Male) and the female organs (Visible Human Female), both HuBMAP CCF, CC BY 4.0 ----
import pickle, trimesh, fast_simplification
SRC = Path(sys.argv[3] if len(sys.argv) > 3 else '/home/claude/src3d'); own_shape = []
def put(name, s, v, f, sex=None, keep=None, noshape=False, key=None):
    global V, NO, I, PID, SY, N
    m = trimesh.Trimesh(v, f, process=True); m.merge_vertices(merge_tex=True, merge_norm=True)
    if keep and len(m.faces) > keep: vv, ff = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32), target_reduction=1 - keep / len(m.faces)); m = trimesh.Trimesh(vv, ff, process=False)
    vv, ff, nn = np.array(m.vertices), np.array(m.faces), np.array(m.vertex_normals); c = vv.mean(0); k = len(parts); base = len(V)
    parts.append({'n': name, 's': s, 'c': np.round(c, 1).tolist(), 'r': round(float(np.linalg.norm(vv - c, axis=1).max()), 1), 'i': [len(I), int(ff.size)], **({'sex': sex} if sex else {}), **({'key': key} if key else {})})
    V = np.r_[V, vv]; NO = np.r_[NO, (nn * 127).astype(NO.dtype) if NO.dtype == np.int8 else nn]; I = np.r_[I, ff.ravel() + base]; PID = np.r_[PID, np.full(len(vv), k)]; SY = np.r_[SY, np.full(len(vv), 99)]
    if noshape: own_shape.append(k)
def group(D, rx, neg=None):
    m = [x for x in D if re.search(rx, x[0]) and not (neg and re.search(neg, x[0]))]; o, vs, fs = 0, [], []
    for x in m: vs.append(x[2]); fs.append(x[3] + o); o += len(x[2])
    return np.concatenate(vs), np.concatenate(fs)
def dedouble(v, f): return v, f
ML = pickle.load(open(SRC / 'vhmlung.pkl', 'rb')); tree_ = {re.sub(' segmental bronchial tree| bronchial tree', '', p['n']).lower(): np.array(p['c']) for p in parts if 'bronchial tree' in p['n']}
seg = {re.sub('_', ' ', re.sub('VH_M_|_bronchopulmonary_segment', '', x[0])): x[2].mean(0) for x in ML if 'bronchopulmonary' in x[0]}
alias = {'left lingula superior': 'superior lingular', 'left lingula inferior': 'inferior lingular', 'left posetrior basal': 'left posterior basal', 'right lateral': 'lateral', 'right medial': 'medial'}; pr = [(c, tree_[alias.get(k, k)]) for k, c in seg.items() if alias.get(k, k) in tree_]
A0, B0 = np.array([p[0] for p in pr]), np.array([p[1] for p in pr]); H_, *_ = np.linalg.lstsq(np.c_[A0, np.ones(len(A0))], B0, rcond=None); res = np.linalg.norm(np.c_[A0, np.ones(len(A0))] @ H_ - B0, axis=1); print('lungs fitted on', len(pr), 'segments, error', res.mean().round(1), 'mm, scale', np.round(np.linalg.svd(H_[:3])[1], 2))
PJ = json.loads((root / 'parts.json').read_text()); gg = gzip.decompress((root / 'geom.bin').read_bytes()); gp = np.frombuffer(gg, '<u2', PJ['nv'] * 3).reshape(-1, 3) / 65535 * PJ['sc'] + np.array(PJ['lo'])
rib = np.concatenate([gp[p['v'][0]:sum(p['v'])] for p in PJ['parts'] if re.search(r'\brib\b|costal|sternum|manubrium|thoracic vertebra', p['n'].lower())]); dia = np.concatenate([gp[p['v'][0]:sum(p['v'])] for p in PJ['parts'] if (p.get('m') or '') == 'diaphragm' or 'diaphragm' in p['n'].lower()])
heart_v = V[SY == 7]
# the chest of this body: lungs fill the box between ribs, breastbone and diaphragm, then settle against the walls below
ribs_ = np.concatenate([gp[p['v'][0]:sum(p['v'])] for p in PJ['parts'] if re.search(r'(third|fourth|fifth|sixth|seventh|eighth) rib', p['n'].lower())]); r1 = np.concatenate([gp[p['v'][0]:sum(p['v'])] for p in PJ['parts'] if 'first rib' in p['n'].lower()])
allL = np.concatenate([x[2] for x in ML if 'bronchopulmonary' in x[0]]); a0, a1 = allL.min(0), allL.max(0); b0 = np.array([ribs_[:, 0].min() + 11, ribs_[:, 1].min() + 14, np.quantile(dia[:, 2], .62) - 26]); b1 = np.array([ribs_[:, 0].max() - 11, ribs_[:, 1].max() - 12, r1[:, 2].max() + 8])
sc_ = (b1 - b0) / (a1 - a0); H_ = np.zeros((4, 3)); H_[[0, 1, 2], [0, 1, 2]] = sc_; H_[3] = b0 - a0 * sc_; print('lungs scaled', sc_.round(2), 'to chest', b0.round(), b1.round(), 'diaphragm', np.quantile(dia[:, 2], [0, .5, 1]).round()); fit_ = np.linalg.norm(np.c_[A0, np.ones(len(A0))] @ H_ - B0, axis=1); print('segment centre vs its bronchial tree', fit_.mean().round(1), 'mm')
for side in ('left', 'right'):
    lob = [('upper lobe of left lung', r'left_(apical|posterior|anterior|lingula\w*)_bronchopulmonary'), ('lower lobe of left lung', r'left_(superior|\w+_basal)_bronchopulmonary')] if side == 'left' else [('upper lobe of right lung', r'right_(apical|posterior|anterior)_bronchopulmonary'), ('middle lobe of right lung', r'right_(lateral|medial)_bronchopulmonary'), ('lower lobe of right lung', r'right_(superior|\w+_basal)_bronchopulmonary')]
    for nm, rx in lob:
        v, f = group(ML, rx); v = np.c_[v, np.ones(len(v))] @ H_
        for _ in range(3):                                                             # keep the lung inside the ribs and off the diaphragm
            for w, gap in ((rib, 5.), (dia, 3.), (heart_v, 4.)):
                mid = np.array([np.sign(v[:, 0].mean()) * 62, -95, v[:, 2].mean()]); t_ = cKDTree(w); dd, j = t_.query(v, 6); q = w[j].mean(1)
                if w is dia: out_ = (q[:, 2] + gap) - v[:, 2]; hit = (np.linalg.norm(q[:, :2] - v[:, :2], axis=1) < 9) & (out_ > 0) & (out_ < 45); v[hit, 2] += out_[hit]
                else:
                    c0 = mid if w is rib else heart_v.mean(0); u = v - c0; u[:, 2] *= .25; u /= np.linalg.norm(u, axis=1, keepdims=True); depth = ((q - v) * u).sum(1); hit = (dd[:, 0] < 26) & ((depth < gap) if w is rib else (depth > -gap)); v[hit] += u[hit] * ((depth - gap)[hit] if w is rib else (depth + gap)[hit])[:, None].clip(-22, 22)
        w_ = trimesh.Trimesh(v, f, process=True); w_.merge_vertices(merge_tex=True, merge_norm=True); trimesh.smoothing.filter_taubin(w_, .6, .62, 26); v, f = np.array(w_.vertices), np.array(w_.faces)
        put(cap_ if False else nm[0].upper() + nm[1:], 'lung', v, f, keep=5200, key='lung')
FF = pickle.load(open(SRC / 'vhf.pkl', 'rb')); mv = np.array(json.loads((root / 'shape.json').read_text())['move']); FF = [(a_, b_, v + mv, f) for a_, b_, v, f in FF]
fem = [('Uterus', r'VH_F_(body_of_uterus|fundus_of_uterus|cornua|lower_uterine|posterior_wall_of_uterus|anterior_wall_of_uterus)', 'uterus', 5000), ('Cervix', r'cervical_os|cervix|cervicovaginal', 'cervix', 3000), ('Left ovary', r'VH_F_left_ovary', 'ovary', None), ('Right ovary', r'VH_F_right_ovary', 'ovary', None), ('Left uterine tube', r'(infundibulum|fibria|isthmus|ampulla)_of\w*tube_L|uterine_tube_infundibulum_L', 'uterine tube', 6000), ('Right uterine tube', r'(infundibulum|fibria|isthmus|ampulla)_of\w*tube_R|uterine_tube_infundibulum_R', 'uterine tube', 6000),
       ('Vagina', r'^VH_F_vagina$', 'vagina', 5000), ('Broad ligament', r'^VH_F_broad_ligament|mesosalpinx|mesovarium', 'broad ligament', 9000), ('Round ligaments of uterus', r'round_ligament_of_uterus', 'round ligament of uterus', None), ('Uterosacral ligaments', r'uterosacral', 'uterosacral ligament', None), ('Cardinal ligaments', r'cardinal_ligament', 'cardinal ligament', 4000), ('Suspensory ligaments of ovary', r'suspensory_ligament_of_ovary', 'suspensory ligament of ovary', None), ('Ovarian ligaments', r'ovarian_ligament', 'ovarian ligament', None),
       ('Urinary bladder, female', r'fundus_of_urinary_bladder|urinary_bladder_neck|trigone', 'urinary bladder', 9000), ('Left uterine artery', r'left_uterine_artery', 'uterine artery', None), ('Right uterine artery', r'right_uterine_artery', 'uterine artery', None), ('Left uterine vein', r'left_uterine_vein', 'uterine vein', None), ('Right uterine vein', r'right_uterine_vein', 'uterine vein', None),
       ('Milk lobes of left breast', r'mammary_lobes_L', 'breast', 16000), ('Milk lobes of right breast', r'mammary_lobes_R', 'breast', 16000), ('Milk ducts of left breast', r'lactiferous_(ducts|sinuses)_L', 'breast', 9000), ('Milk ducts of right breast', r'lactiferous_(ducts|sinuses)_R', 'breast', 9000),
       ('Left hip bone, female', r'(ilium|ischium|pubis)_compact_bone_L', 'hip bone', None), ('Right hip bone, female', r'(ilium|ischium|pubis)_compact_bone_R', 'hip bone', None), ('Sacrum, female', r'^VH_F_sacrum$', 'sacrum', None), ('Coccyx, female', r'^VH_F_coccyx$', 'coccyx', None)]
for nm, rx, key, keep in fem: v, f = group(FF, rx); put(nm, 'artery2' if 'artery' in nm else 'vein2' if 'vein' in nm else 'fbone' if key in ('hip bone', 'sacrum', 'coccyx') else 'organ', v, f, 'f', keep, True, key)
for p in parts:
    if 'sex' not in p and re.search(r'testi|epididym|prostate|seminal|deferent|penis|^Urethra$|^Urinary bladder$', p['n'], re.I): p['sex'] = 'm'
N = len(V); print('with lungs and female organs', N)
# ---- flow tree over artery vertices ----
A = np.where(SY == 3)[0]; m = -np.ones(N, int); m[A] = np.arange(len(A)); va = V[A]
T = I.reshape(-1, 3); T = T[(SY[T] == 3).all(1)]; E = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; E = m[E]; W = np.linalg.norm(va[E[:, 0]] - va[E[:, 1]], axis=1)
G = coo_matrix((np.maximum(W, 1e-3), (E[:, 0], E[:, 1])), shape=(len(A),) * 2).tocsr(); nc, comp = connected_components(G, False); print('separate vessel pieces', nc)
akey = np.array([artId[use[k][0]] for k in PID[A]])                                   # artery number of each vertex
idxOf = {k: np.where(akey == k)[0] for k in range(len(NAME))}
root_ = next(k for k, n in enumerate(NAME) if n == 'Ascending aorta')
add, notes = [], []
FIX = {'dorsal artery of penis': 'internal iliac artery', 'testicular artery': 'Abdominal aorta', 'inferior phrenic artery': 'Abdominal aorta', 'splenial artery': 'Postcommunicating part of {s} posterior cerebral artery', 'Left gastro-epiploic artery': 'Splenic artery', 'Right gastro-epiploic artery': 'Trunk of gastroduodenal artery',
       'posterior circumflex humeral artery': '{S} axillary artery', 'Paracentral branch of right': 'Right pericallosal artery', 'Paracentral branch of left': 'Left pericallosal artery', 'Circumflex branch of left coronary': 'Trunk of left coronary artery', 'Diagonal branch of anterior': 'Trunk of anterior interventricular branch of left coronary artery',
       'Trunk of anterior interventricular': 'Trunk of left coronary artery', 'First posterior ventricular branch of right': 'Trunk of right coronary artery', 'Posterior interventricular branch of right': 'Trunk of right coronary artery', 'Marginal branch of right coronary': 'Trunk of right coronary artery', 'septal branch of right posterior': 'Posterior interventricular branch of right coronary artery', 'Septal branch of anterior': 'Trunk of anterior interventricular branch of left coronary artery'}
up = [p if p is not None and p >= 0 else None for p in par]
for k, n in enumerate(NAME):
    for a_, b_ in FIX.items():
        if a_ in n:
            side = 'left' if 'left' in n.lower() else 'right'; t = b_.replace('{s}', side).replace('{S}', side.capitalize()); t = side.capitalize() + ' ' + t if t == 'internal iliac artery' else t
            up[k] = NAME.index(t); break
def nearest(P, Q): dd, j = cKDTree(va[Q]).query(va[P]); b = dd.argmin(); return P[b], Q[j[b]], dd[b]
for k in range(len(NAME)):                                                             # each artery: chain its own loose pieces, then hook it to its named parent only
    if not len(idxOf[k]): continue
    pieces = [np.where((akey == k) & (comp == c))[0] for c in np.unique(comp[idxOf[k]])]
    if k == root_: base = pieces.pop(int(np.argmin([va[p, 2].min() for p in pieces])))
    elif up[k] is None: base = pieces.pop(int(np.argmax([len(p) for p in pieces]))); notes.append('no parent: ' + NAME[k])
    else: e = [nearest(p, idxOf[up[k]]) for p in pieces]; b_ = int(np.argmin([x[2] for x in e])); add.append(e[b_]); base = pieces.pop(b_); e[b_][2] > 6 and notes.append(f'{NAME[k]} -> {NAME[up[k]]}: {e[b_][2]:.0f} mm')
    while pieces: e = [nearest(p, base) for p in pieces]; b_ = int(np.argmin([x[2] for x in e])); add.append(e[b_]); base = np.r_[base, pieces.pop(b_)]
def graph(ad):
    ad = np.array(ad); g = G.tocoo(); return coo_matrix((np.r_[g.data, ad[:, 2] * 3 + 1, ad[:, 2] * 3 + 1], (np.r_[g.row, ad[:, 0], ad[:, 1]].astype(int), np.r_[g.col, ad[:, 1], ad[:, 0]].astype(int))), shape=G.shape).tocsr()
asc = idxOf[root_]; seed = asc[va[asc, 2].argmin()]
d, pre = dijkstra(graph(add), False, seed, return_predecessors=True); lost = sorted({NAME[k] for k in akey[np.isinf(d)]}); print('wide hooks:', notes); print('unreached:', lost); assert not lost
order = np.argsort(d); size = np.ones(len(A), int)
for v in order[::-1]:
    if pre[v] >= 0: size[pre[v]] += size[v]
enter = np.zeros(len(A), int); nxt = np.zeros(len(A), int)
for v in order:                                                                       # parents come first, so each child gets the next free block
    if pre[v] >= 0: enter[v] = nxt[pre[v]]; nxt[pre[v]] += size[v]
    nxt[v] = enter[v] + 1
print('furthest vessel', round(d.max()), 'mm from the heart')
def downstream(name): k = NAME.index(name); v = idxOf[k][d[idxOf[k]].argmin()]; return v
# ---- which vessel feeds which tissue ----
low = np.array([n.lower() for n in NAME])
def feed_from(pts, rx, neg=None):
    ks = [k for k, n in enumerate(low) if re.search(rx, n) and not (neg and re.search(neg, n))]; assert ks, rx
    idx = np.concatenate([idxOf[k] for k in ks]); return enter[idx[cKDTree(va[idx]).query(pts)[1]]]
FEED = np.full(N, 0xffffffff, np.uint32); FEED[A] = enter
R = [('heart', r'.', r'coronary|conus artery|septal branch|interventricular'), ('organ', r'liver', r'hepatic|lobe branch'), ('organ', r'gallbladder|cystic duct|bili|hepatic duct', r'right hepatic|hepatic artery proper'), ('organ', r'stomach', r'gastric artery|gastro-epiploic'), ('organ', r'spleen', r'splenic'),
 ('organ', r'pancrea', r'pancrea|splenic'), ('organ', r'duodenum', r'pancreaticoduodenal|gastroduodenal'), ('organ', r'jejunum|ileum', r'ileal|trunk of superior mesenteric|^superior mesenteric'), ('organ', r'ileocecal|ascending colon', r'ileocolic|cecal|right colic'), ('organ', r'appendix', r'appendicular'), ('organ', r'transverse colon', r'middle colic'),
 ('organ', r'descending colon', r'left colic|sigmoid'), ('organ', r'rectum', r'superior rectal|sigmoid'), ('organ', r'left kidney', r'(?:segmental branch|division|segment) of left renal|^left renal'), ('organ', r'right kidney', r'(?:segmental branch|division|segment) of right renal|^right renal'), ('organ', r'left adrenal', r'left (?:middle|inferior) suprarenal'), ('organ', r'right adrenal', r'right (?:middle|inferior) suprarenal'), ('organ', r'left (?:testis|epididymis)', r'left testicular'), ('organ', r'right (?:testis|epididymis)', r'right testicular'),
 ('organ', r'bladder|prostate|seminal|ureter|urethra|deferent', r'internal iliac'), ('organ', r'esophagus', r'esophageal|oesophageal'), ('organ', r'thymus', r'internal thoracic')]
for k, p in enumerate(parts):
    for s, a, b in R:
        if p['s'] == s and re.search(a, p['n'].lower()): v = PID == k; FEED[v] = feed_from(V[v], b); p['fed'] = 1; break
# brain surface and skin
nj = json.loads((root / 'neuro.json').read_text()); nb = gzip.decompress((root / 'neuro.bin').read_bytes()); nv = nj['nv']; P = json.loads((root / 'parts.json').read_text())
npos = np.frombuffer(nb, '<u2', nv * 3).reshape(-1, 3) / 65535 * P['sc'] + np.array(P['lo']); nf = np.full(nv, 0xffffffff, np.uint32)
cere = r'cerebral artery|callosomarginal|pericallosal|sulcus|parietal artery|temporal artery|temporal branch|angular|frontobasal|occipital artery|prefrontal|precuneal|splenial'
for p in nj['parts']:
    a, n = p['v']; q = npos[a:a + n]; nm = p['n'].lower(); s = 'left' if 'left' in nm else 'right' if 'right' in nm else None
    if p['k'] == 'cortex' and s: nf[a:a + n] = feed_from(q, cere, 'anterior temporal artery$|' + ('right' if s == 'left' else 'left') + '|polar|communicating')
    elif 'cerebellum' in nm: nf[a:a + n] = feed_from(q, r'cerebellar')
    elif nm in ('pons', 'midbrain', 'medulla oblongata'): nf[a:a + n] = feed_from(q, r'basilar|pontine|vertebral|spinal artery' if nm != 'midbrain' else r'posterior cerebral|basilar')
bm = json.loads((root / 'body_maps.json').read_text()); sb = gzip.decompress((root / 'skin.bin').read_bytes()); sn = bm['nv']; spos = np.frombuffer(sb, '<u2', sn * 3).reshape(-1, 3) / 65535 * P['sc'] + np.array(P['lo'])
trunkOnly = r'coronary|interventricular|cerebr|cerebell|hepatic|gastric|splenic|mesenteric|colic|ileal|pancrea|renal|celiac|testicular|bronch|esoph|spinal|septal|conus|basilar|rectal|cecal|appendic|phrenic'
skin = feed_from(spos, r'.', trunkOnly)
# ---- pack ----
lo = V.min(0); sc = float((V.max(0) - lo).max()); q = np.round((V - lo) / sc * 65535).astype('<u2'); dist = np.zeros(N, '<u2'); dist[A] = np.minimum(d, 65535)
if NO.dtype != np.int8: NO = np.round(NO / np.maximum(np.linalg.norm(NO, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8)
flag = np.zeros(N, np.uint8); cor = re.compile(r'coronary|conus artery|interventricular|cardiac vein|marginal vein|coronary sinus|posterior vein of left ventricle|septal branch', re.I)
for k, p in enumerate(parts): flag[PID == k] = {'artery': 0, 'vein': 1, 'lungart': 2, 'heart': 3, 'airway': 4, 'organ': 5, 'lung': 4, 'fbone': 6, 'artery2': 1, 'vein2': 1}[p['s']] + (16 if p['s'] == 'heart' or cor.search(p['n']) else 0) + (32 if k in own_shape else 0)
for k, p in enumerate(parts):
    if p['s'] == 'artery': v = np.where(PID == k)[0]; w = v[d[m[v]].argmin()]; p['cut'] = [int(enter[m[w]]), int(enter[m[w]] + size[m[w]]), round(float(d[m[w]]))]; pa = par[artId[use[k][0]]]; p['up'] = NAME[pa] if pa is not None and pa >= 0 else None
last = np.zeros(N, '<u4'); last[A] = enter + size
body = b''.join([q.tobytes(), NO.tobytes(), flag.tobytes(), dist.tobytes(), PID.astype('<u2').tobytes()]); body += b'\0' * (-len(body) % 4); body += FEED.astype('<u4').tobytes() + last.tobytes() + I.astype('<u4').tobytes() + nf.astype('<u4').tobytes() + skin.astype('<u4').tobytes()
(root / 'life.bin').write_bytes(gzip.compress(body, 9, mtime=0)); hv = V[SY == 7]
json.dump({'nv': N, 'ni': len(I), 'lo': lo.tolist(), 'sc': sc, 'nneuro': nv, 'nskin': sn, 'heart': np.round(hv.mean(0), 1).tolist(), 'far': int(d.max()), 'parts': parts}, open(root / 'life.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('life.bin', (root / 'life.bin').stat().st_size)
# ---- checks: share of each tissue that sits downstream of a blocked vessel ----
def share(vessel, tissue, nf_=False):
    v = downstream(vessel); lo_, hi_ = enter[v], enter[v] + size[v]
    if nf_: f = np.concatenate([nf[p['v'][0]:sum(p['v'])] for p in nj['parts'] if re.search(tissue, p['n'].lower())])
    else: f = FEED[np.isin(PID, [k for k, p in enumerate(parts) if p['s'] != 'artery' and re.search(tissue, p['n'].lower())])]
    return round(float(((f >= lo_) & (f < hi_)).mean()) * 100)
for v, t, n in [('Trunk of left coronary artery', 'wall of ventricle', 0), ('Trunk of anterior interventricular branch of left coronary artery', 'wall of ventricle', 0), ('Trunk of right coronary artery', 'wall of right atrium', 0), ('Trunk of right coronary artery', 'wall of ventricle', 0), ('Splenic artery', 'spleen', 0), ('Trunk of superior mesenteric artery', 'jejunum|ileum', 0), ('Trunk of superior mesenteric artery', 'descending colon', 0), ('Inferior mesenteric artery', 'descending colon|rectum', 0), ('Trunk of left renal artery', 'left kidney', 0), ('Trunk of left renal artery', 'right kidney', 0), ('Left subclavian artery', 'left kidney', 0), ('Celiac trunk', 'liver|spleen|stomach', 0),
                ('Sphenoid part of left middle cerebral artery', 'left precentral gyrus', 1), ('Sphenoid part of left middle cerebral artery', 'right precentral', 1), ('Left anterior cerebral artery', 'left precentral gyrus', 1), ('Precommunicating part of left posterior cerebral artery', 'left occipital', 1), ('Basilar artery', '^pons', 1), ('Left common carotid artery', 'left inferior frontal gyrus', 1)]:
    try: print(f'  block {v}: {share(v, t, n)}% of {t}')
    except Exception as e: print('  ', v, 'missing', e)

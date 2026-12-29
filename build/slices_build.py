# Build the cross-section data for the Slices tab from the Segmented Inner Organs of the Visible Human Male
# (VOXEL-MAN, Höhne et al., CC BY 4.0; based on the NLM Visible Human Project).
#   ct.bin.gz     u8  CT of the frozen body, 2 mm voxels, (Z,Y,X) = head->feet, posterior->anterior, patient right->left
#   lab.bin.gz    u8  label ids (names in slices.json)
#   photo_##.webp     cryosection photo, axial slices packed into mosaics (decoded into a volume in the browser)
#   slices.json       sizes, names, label->3D part mapping, affine voxel->atlas mm (fitted on shared bones)
import numpy as np, json, gzip, re, cv2, os
R = '/home/claude/real/'; OUT = '/home/claude/studyapp/app/'
L = np.load(R + 'L.npy')[:759]; C = np.load(R + 'C.npy')[:759]; CT = np.load(R + 'ct.npy')[:759]
# same repairs finish.py applies: bridge the saw cut (248-252) and one misplaced slice (694)
for z in range(248, 253):
    w = (z - 247) / 6; src = 247 if w < .5 else 253
    L[z] = L[src]; CT[z] = np.round(CT[247] * (1 - w) + CT[253] * w).astype('u1'); C[z] = np.round(C[247] * (1 - w) + C[253] * w).astype('u1')
L[694] = L[693]; CT[694] = CT[693]; C[694] = C[693]
body = json.load(open(R + 'app/body.json')); nm = {p['i']: p['n'] for p in body['parts']}
f = 2
Ld = L[::f, ::f, ::f]; CTd = CT[::f, ::f, ::f]
# photo: average 2x2x2 blocks for a cleaner downsample
Z, Y, X = (s // f for s in L.shape)
Cd = C[:Z * f, :Y * f, :X * f].reshape(Z, f, Y, f, X, f, 3).mean((1, 3, 5)).astype('u1')
Ld = Ld[:Z, :Y, :X]; CTd = CTd[:Z, :Y, :X]
print('volume', Ld.shape)
open(OUT + 'ct.bin', 'wb').write(gzip.compress(np.ascontiguousarray(CTd).tobytes(), 9))
open(OUT + 'lab.bin', 'wb').write(gzip.compress(np.ascontiguousarray(Ld).tobytes(), 9))
per, nx = 64, 8
for old in [q for q in os.listdir(OUT) if re.match(r'photo_\d+\.webp', q)]: os.remove(OUT + old)
nimg = 0
for k in range(0, Z, per):
    A = np.zeros((Y * (per // nx), X * nx, 3), 'u1')
    for j in range(per):
        if k + j < Z: r, c = divmod(j, nx); A[r * Y:(r + 1) * Y, c * X:(c + 1) * X] = Cd[k + j]
    cv2.imwrite(OUT + f'photo_{nimg:02d}.webp', A[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 82]); nimg += 1

# ---- affine voxel(z,y,x) -> atlas mm, from bones present in both bodies ----
P = json.load(open(OUT + 'parts.json'))['parts']
ours = {p['n'].lower(): np.array(p['c']) for p in P if p['k'] == 'bone'}
ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth']
REG = {'cervical': 'cervical', 'thoracic': 'thoracic', 'lumbar': 'lumbar'}
def our_name(n):
    m = re.match(r'(cervical|thoracic|lumbar) vertebra [CTL](\d+)$', n)
    if m: return f'{ORD[int(m.group(2)) - 1]} {m.group(1)} vertebra'
    m = re.match(r'(left|right) rib (\d+)$', n)
    if m: return f'{m.group(1)} {ORD[int(m.group(2)) - 1]} rib'
    if n in ('left hip bone', 'right hip bone', 'sacrum', 'coccyx', 'left clavicle', 'right clavicle', 'left scapula', 'right scapula'): return n
    return None
src, dst, used = [], [], []
for i, n in nm.items():
    o = our_name(n)
    if not o or o not in ours: continue
    zz, yy, xx = np.nonzero(Ld == i)
    if len(zz) < 30: continue
    src.append([zz.mean() * f, yy.mean() * f, xx.mean() * f, 1]); dst.append(ours[o]); used.append(n)
S_, D_ = np.array(src), np.array(dst)
A, *_ = np.linalg.lstsq(S_, D_, rcond=None)          # 4x3: [z y x 1] @ A = mm
res = np.linalg.norm(S_ @ A - D_, axis=1)
print('affine from', len(used), 'bones; residual median mm', round(float(np.median(res)), 1), 'max', round(float(res.max()), 1))

# ---- label -> 3D part (muscle key, bone part name or artery key) ----
G = json.load(open(OUT + 'graph.json'))
MUS = {'psoas': 'psoas major', 'rectus abdominis': 'rectus abdominis', 'external oblique': 'external oblique', 'internal oblique': 'internal oblique',
       'transversus abdominis': 'transversus abdominis', 'iliacus': 'iliacus', 'obturator internus': 'obturator internus'}
ART = {'abdominal aorta': 'abdominal aorta', 'arch of aorta': 'arch of aorta', 'descending aorta': 'thoracic aorta'}
link = {}
for i, n in nm.items():
    side = 'left' if n.startswith('left ') else 'right' if n.startswith('right ') else ''
    b = re.sub(r'^(left|right) ', '', n)
    if b in MUS and MUS[b] in G['muscles']: link[i] = {'m': MUS[b], 'side': side}
    elif n in ('diaphragm', 'ischiocavernosus') and n in G['muscles']: link[i] = {'m': n, 'side': ''}
    elif our_name(n) and our_name(n) in ours: link[i] = {'bone': our_name(n)}
    elif n in ART: link[i] = {'ar': ART[n]}
# mystery-slice pool: named, reasonably large structures only
GEN = re.compile(r'skin|fat|other |muscles of the|trunk and limb|white matter|medulla|unclass|vein$|veins|sheath|cartilage|disc ')
cnt = np.bincount(Ld.ravel(), minlength=256)
pool = [i for i, n in nm.items() if cnt[i] > 400 and not GEN.search(n)]
json.dump({'size': [X, Y, Z], 'mm': f, 'names': {str(i): n for i, n in nm.items()}, 'link': {str(k): v for k, v in link.items()},
           'pool': pool, 'affine': A.round(4).tolist(), 'photo': {'n': nimg, 'per': per, 'nx': nx},
           'credit': 'Segmented Inner Organs of the Visible Human Male (VOXEL-MAN, Höhne, Pflesser, Pommert, Riemer, Schiemann, Schubert, Schumacher, Tiede), CC BY 4.0, doi:10.5281/zenodo.15882018; Visible Human Project, U.S. National Library of Medicine.'},
          open(OUT + 'slices.json', 'w'))
sz = sum(os.path.getsize(OUT + q) for q in os.listdir(OUT) if q.startswith('photo_')) + os.path.getsize(OUT + 'ct.bin') + os.path.getsize(OUT + 'lab.bin')
print('links', len(link), 'pool', len(pool), 'total MB', round(sz / 1e6, 1))

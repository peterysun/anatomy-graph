"""Flat tendon sheets. The source meshes of the oblique, transversus and latissimus include their aponeuroses, which the app
drew as red muscle: the abdomen looked like one big muscle and rectus abdominis could not be seen or tapped.
Adds one byte per vertex to look.bin: 0 muscle, ~128 tendon sheet (pale), >178 sheet lying on top of rectus (left open so
rectus shows; drawn again when that muscle is selected). Borders follow the rectus mesh; the two slanted muscle edges are
textbook approximations. Re-runnable: replaces its own layer."""
import gzip, json
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
root = Path(__file__).resolve().parents[1]
P = json.loads((root / 'parts.json').read_text()); NV = P['nv']
pos = np.frombuffer(gzip.decompress((root / 'geom.bin').read_bytes()), '<u2', NV * 3).reshape(-1, 3) / 65535 * P['sc'] + np.array(P['lo'])
look = gzip.decompress((root / 'look.bin').read_bytes())[:NV * 5]
S = np.zeros(NV)
part = lambda m, s: next(slice(p['v'][0], sum(p['v'])) for p in P['parts'] if p['m'] == m and p['side'] == s)
bone = lambda n: next(pos[p['v'][0]:sum(p['v'])] for p in P['parts'] if p['n'].lower() == n)
for s in ('right', 'left'):
    sg = -1 if s == 'right' else 1
    R = part('rectus abdominis', s); r = pos[R]; rx = r[:, 0] * sg
    zb = np.arange(r[:, 2].min(), r[:, 2].max() + 8, 8.)
    edge = np.array([np.percentile(rx[abs(r[:, 2] - z) < 14], 97) if (abs(r[:, 2] - z) < 14).any() else np.nan for z in zb]); edge = gaussian_filter1d(np.where(np.isnan(edge), np.nanmean(edge), edge), 2.5)
    hip = bone(f'{s} hip bone'); crest = hip[hip[:, 2] > hip[:, 2].max() - 60]; asis = hip[(hip[:, 1] - hip[:, 2] * .3).argmin()]; T = cKDTree(r[:, [0, 2]])
    navel = r[:, 2].min() + .42 * np.ptp(r[:, 2])
    for m in ('external oblique', 'internal oblique', 'transversus abdominis'):
        sl = part(m, s); v = pos[sl]; t = v[:, 0] * sg - np.interp(v[:, 2], zb, edge)
        low = np.clip((navel - v[:, 2]) / (navel - asis[2]), 0, 1)                     # the red part stops further out below the navel
        wide = {'external oblique': 22 + 46 * low, 'internal oblique': 14 + 6 * low, 'transversus abdominis': 20 + 8 * low}[m]
        a = np.where(t < 4, .5 + np.clip((4 - t) / 12, 0, 1) * .45, np.where(t < wide, .5, np.clip(.5 - (t - wide) / 14 * .5, 0, .5)))
        d, j = T.query(v[:, [0, 2]], k=6); front = v[:, 1] < np.median(r[j, 1], 1) + 2     # only what lies in front of rectus is opened
        a = np.where((t < 4) & ~front, .5, a); a[(v[:, 1] > -95)] = np.minimum(a[v[:, 1] > -95], 0)
        S[sl] = a
    # pale bands across rectus where its surface dips
    f = r[:, 1]; mid = (rx > 20) & (rx < 60)
    prof = np.array([np.percentile(f[mid & (abs(r[:, 2] - z) < 7)], 8) if (mid & (abs(r[:, 2] - z) < 7)).sum() > 3 else np.nan for z in zb]); ok = ~np.isnan(prof); prof = np.interp(zb, zb[ok], prof[ok])
    dip = prof - gaussian_filter1d(prof, 6); pk = [i for i in range(2, len(zb) - 2) if dip[i] == dip[i - 2:i + 3].max() and dip[i] > .15 and zb[i] > navel - 25 and zb[i] < zb[-1] - 95]
    lv = []
    for i in sorted(pk, key=lambda i: -dip[i]):
        if all(abs(zb[i] - z) > 45 for z in lv): lv.append(zb[i])
    lv = sorted(lv[:3])
    if len(lv) == 2: lv.append(1100.)                                                 # the usual third band; its groove is too shallow for the test above
    print(s, 'rectus bands at z', [round(z) for z in lv], 'navel guess', round(navel), 'asis', np.round(asis))
    b = np.zeros(len(r))
    for z in lv: b = np.maximum(b, .5 * np.exp(-((r[:, 2] - z - 4 * np.sin(rx / 9)) / 6.5) ** 2))
    S[R] = b
    # latissimus: below a line from the lower thoracic spine out to the crest it is thoracolumbar fascia
    sl = part('latissimus dorsi', s); v = pos[sl]; line = 1112 - 1.45 * v[:, 0] * sg
    S[sl] = np.clip((line - v[:, 2]) / 22 + .25, 0, .6)       # .6: also lifted a few mm in the shader so deeper muscle does not poke through
out = look + np.round(S * 255).astype(np.uint8).tobytes()
(root / 'look.bin').write_bytes(gzip.compress(out, 9, mtime=0)); print('look.bin', (root / 'look.bin').stat().st_size, 'tendon', int((S > .3).sum()), 'open', int((S > .7).sum()))

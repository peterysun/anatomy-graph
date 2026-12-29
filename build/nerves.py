# Schematic 3D nerves, drawn by us (no outside nerve models).
# Each nerve is a smooth tube through landmarks measured on this body's own bones
# (axis and radius of each long bone, epicondyles, fibular neck, malleoli, sciatic notch...).
# Courses follow standard textbook descriptions (e.g. Gray's 1918: radial nerve in the spiral groove,
# ulnar nerve behind the medial epicondyle, common fibular nerve around the fibular neck).
# These are SCHEMATIC paths, not traced from a real specimen, and are labelled that way in the app.
import json, re, numpy as np

D = json.load(open('/home/claude/codexpkg/study_app_prebuild/atlas/app/body.json'))
Z = np.load('/home/claude/studyapp/build/decoded.npz')
LO, SC = np.array(D['lo']), D['sc']
POS = Z['pos'].astype(np.float64) / 65535 * SC + LO      # world coordinates, mm
BY = {p['n']: p for p in D['parts']}
ANT = np.array([0, -1.0, 0])                              # the body faces -y
UPv = np.array([0, 0, 1.0])
def cloud(name):
    p = BY[name]; v0, vc = p['v']; return POS[v0:v0 + vc]
X0 = np.mean([np.mean(cloud(n), 0)[0] for n in BY if 'vertebra' in n.lower() and 'disk' not in n.lower()])   # midline

class Bone:
    """Principal axis of a bone, oriented top (t=0) to bottom (t=1), with a local frame."""
    def __init__(self, name):
        c = cloud(name); self.c = c.mean(0)
        u, s, vt = np.linalg.svd(c - self.c, full_matrices=False); ax = vt[0]
        if ax[2] > 0: ax = -ax                               # point downward
        pr = (c - self.c) @ ax; self.a, self.b = self.c + ax * pr.min(), self.c + ax * pr.max(); self.ax = ax
        mid = (pr > np.percentile(pr, 30)) & (pr < np.percentile(pr, 70))
        d = c[mid] - self.c; d -= np.outer(d @ ax, ax); self.r = float(np.median(np.linalg.norm(d, axis=1)))
        lat = np.array([np.sign(self.c[0] - X0) or 1.0, 0, 0])   # away from the midline
        self.dir = {}
        for k, v in (('lat', lat), ('ant', ANT)):
            v = v - (v @ ax) * ax; self.dir[k] = v / np.linalg.norm(v)
        self.dir['med'] = -self.dir['lat']; self.dir['post'] = -self.dir['ant']
    def at(self, t, **off):
        p = self.a + (self.b - self.a) * t
        for k, w in off.items(): p = p + self.dir[k] * w * self.r
        return p

def vert(name, lat=0, ant=0, dz=0):
    c = np.mean(cloud(name), 0); s = np.sign(SIDE) ; return c + np.array([s * lat, -ant, dz])

def build(side):
    """side = -1 or +1 (sign of x for that limb). Returns {nerve name: [paths]}."""
    global SIDE; SIDE = side
    S = 'Right' if np.sign(np.mean(cloud('Right humerus'), 0)[0] - X0) == side else 'Left'
    H, R, U, Cl, Sc = (Bone(f'{S} {b}') for b in ('humerus', 'radius', 'ulna', 'clavicle', 'scapula'))
    Fe, Ti, Fi = Bone(f'{S} femur'), Bone(f'{S} tibia'), Bone(f'{S} fibula')
    hip = cloud(f'{S} hip bone')
    wrist = np.mean([np.mean(cloud(f'{S} {b}'), 0) for b in ('lunate', 'capitate', 'scaphoid')], 0)
    pisi = np.mean(cloud(f'{S} pisiform'), 0); hama = np.mean(cloud(f'{S} hamate'), 0)
    mc3 = [n for n in BY if re.search(f'third metacarpal', n, re.I) and S.lower() in n.lower()]
    palm = np.mean(cloud(mc3[0]), 0) if mc3 else wrist + (wrist - R.at(.8))
    def fwd(p, mm): return p + ANT * mm
    def lat(p, mm): return p + np.array([side * mm, 0, 0])
    # --- spinal roots and brachial plexus ---
    c5, t1 = np.mean(cloud('Fifth cervical vertebra'), 0), np.mean(cloud('First thoracic vertebra'), 0)
    root = lambda v: np.array([X0 + side * 28, v[1] - 6, v[2]])
    clav_mid = Cl.at(.5, post=1.8); axilla = H.at(.1, med=2.2, ant=.4)
    plexus = [root(c5), root((c5 + t1) / 2) + np.array([side * 18, 0, -10]), clav_mid, axilla]
    N = {'brachial plexus': [plexus]}
    N['musculocutaneous nerve'] = [[axilla, H.at(.25, med=1.4, ant=1.2), H.at(.55, ant=1.8), H.at(.9, ant=1.6, lat=.8), R.at(.12, ant=1.2, lat=1.2)]]
    N['median nerve'] = [[axilla, H.at(.45, med=1.8, ant=.6), H.at(.98, ant=1.4, med=.4), (R.at(.25) + U.at(.25)) / 2 + ANT * 12,
                          (R.at(.6) + U.at(.6)) / 2 + ANT * 10, fwd(wrist, 10), fwd(palm, 8)]]
    N['anterior interosseous nerve'] = [[(R.at(.25) + U.at(.25)) / 2 + ANT * 10, (R.at(.55) + U.at(.55)) / 2 + ANT * 4, (R.at(.92) + U.at(.92)) / 2 + ANT * 4]]
    N['ulnar nerve'] = [[axilla, H.at(.45, med=2.0, post=.4), H.at(.96, med=1.2, post=1.1), U.at(.15, med=1.3, ant=.6), U.at(.6, ant=1.3, med=.8),
                         fwd(pisi, 6) + np.array([side * -4, 0, 0]), fwd(hama, 6)]]
    N['radial nerve'] = [[axilla, H.at(.2, med=1.2, post=1.4), H.at(.42, post=1.5), H.at(.62, lat=1.4, post=.6), H.at(.92, lat=1.3, ant=1.0),
                          R.at(.1, ant=1.0, lat=.9)],
                         [R.at(.1, ant=1.0, lat=.9), R.at(.5, lat=1.4, ant=.4), R.at(.92, lat=1.2), lat(fwd(wrist, -8), 14)],          # superficial branch
                         [R.at(.1, ant=1.0, lat=.9), R.at(.22, post=1.4), (R.at(.5) + U.at(.5)) / 2 + ANT * -12, fwd(wrist, -14)]]   # posterior interosseous
    N['axillary nerve'] = [[axilla, H.at(.14, post=1.5, med=.6), H.at(.17, lat=1.6, post=.4), H.at(.18, lat=1.4, ant=1.2)]]
    # --- lower limb ---
    hy = hip[:, 1]; hz = hip[:, 2]; hx = hip[:, 0]
    asis = hip[np.argmax(-hy * 1.0 + hz * .5 + side * (hx - X0) * .3)]
    pubis = hip[np.argmin(np.abs(hx - X0) + (hy - hy.min()) * .2 + (hz - hz.min()) * .05)]
    isch = hip[np.argmin(hz + (hy.max() - hy) * .3)]
    post = hip[hy > np.percentile(hy, 75)]; notch = post[np.argmin(np.abs(post[:, 2] - (isch[2] + (asis[2] - isch[2]) * .55)) + side * (post[:, 0] - X0) * .2)]
    obt = (pubis * .45 + isch * .55) + np.array([side * 8, 0, 18])
    l3, s1 = np.mean(cloud('Third lumbar vertebra'), 0), np.mean(cloud('Sacrum'), 0)
    ing = asis * .5 + pubis * .5 + ANT * 6
    N['femoral nerve'] = [[np.array([X0 + side * 35, l3[1] - 10, l3[2]]), np.array([X0 + side * 55, l3[1] - 25, (l3[2] + ing[2]) / 2]), ing, Fe.at(.14, ant=1.8, med=.8), Fe.at(.3, ant=1.6, med=.6)],
                          [Fe.at(.14, ant=1.8, med=.8), Fe.at(.6, med=1.8, ant=.6), Fe.at(.97, med=1.6), Ti.at(.5, med=1.4, ant=.2), Ti.at(.97, med=1.3, ant=.6)]]   # saphenous branch
    N['obturator nerve'] = [[np.array([X0 + side * 28, l3[1] + 4, l3[2] - 10]), np.array([X0 + side * 50, s1[1] - 10, (l3[2] + obt[2]) / 2]), obt, Fe.at(.2, med=2.6, ant=.2), Fe.at(.45, med=2.4)]]
    sciatic_top = np.array([X0 + side * 30, s1[1] - 10, s1[2] - 10])
    pop = Fe.at(.86, post=1.6)
    N['sciatic nerve'] = [[sciatic_top, notch + np.array([0, 4, -10]), (Fe.at(.02, post=1.6) + isch) / 2 + np.array([0, 10, 0]), Fe.at(.4, post=1.9), pop]]
    N['tibial nerve'] = [[pop, Fe.at(1.0, post=1.3), Ti.at(.2, post=1.8), Ti.at(.6, post=1.6), Ti.at(.97, post=1.0, med=1.2)]]
    N['common fibular nerve'] = [[pop, Fe.at(.98, post=1.2, lat=1.2), Fi.at(.06, post=1.2, lat=.6), Fi.at(.12, lat=1.6, ant=.4)]]
    N['deep fibular nerve'] = [[Fi.at(.12, lat=1.6, ant=.4), (Ti.at(.3) + Fi.at(.3)) / 2 + ANT * 14, (Ti.at(.7) + Fi.at(.7)) / 2 + ANT * 16, (Ti.at(.98) + Fi.at(.98)) / 2 + ANT * 22]]
    N['superficial fibular nerve'] = [[Fi.at(.12, lat=1.6, ant=.4), Fi.at(.45, lat=1.8, ant=.4), Fi.at(.75, lat=1.2, ant=1.4), Fi.at(.98, ant=2.6, med=1.0)]]
    # ---------------- more nerves: shoulder girdle, neck, thorax, head, gluteal region, sole ----------------
    import sculpt as SCU
    sc_ = cloud(f'{S} scapula'); sc_top = SCU.ext(sc_, side, up=1, med=.35); sc_inf = sc_[np.argmin(sc_[:, 2])]
    sc_lat = SCU.ext(sc_, side, lat=1, down=.3); sc_med_up = SCU.ext(sc_, side, med=1, up=.6); sc_med_lo = SCU.ext(sc_, side, med=1, down=.6)
    spine_s = SCU.ext(sc_, side, post=1, up=.3)
    c4 = np.mean(cloud('Fourth cervical vertebra'), 0); c6 = np.mean(cloud('Sixth cervical vertebra'), 0); c3 = np.mean(cloud('Third cervical vertebra'), 0)
    N['thoracodorsal nerve'] = [[axilla + np.array([0, 10, -5]), (sc_lat + axilla) / 2 + ANT * -6, sc_lat * .5 + sc_inf * .5 + np.array([side * 12, -8, 0]), sc_inf + np.array([side * 20, -12, -20])]]
    ribs = {k: cloud(f'{S} {k} rib') for k in ('second', 'fourth', 'sixth', 'eighth')}
    midax = lambda r: SCU.ext(r, side, lat=1)
    N['long thoracic nerve'] = [[root(c6) + np.array([side * 6, 8, 0]), plexus[1] + np.array([side * 4, 14, -20]), midax(ribs['second']) + np.array([side * 6, 6, 0]), midax(ribs['fourth']) + np.array([side * 6, 6, 0]), midax(ribs['sixth']) + np.array([side * 5, 6, 0]), midax(ribs['eighth']) + np.array([side * 5, 4, 0])]]
    N['suprascapular nerve'] = [[plexus[1], sc_top + UPv * 4, spine_s + UPv * 22 + ANT * 6, SCU.ext(sc_, side, lat=.8, post=.4, up=.2) + ANT * 4, spine_s - UPv * 28 + ANT * 4]]
    N['subscapular nerve'] = [[axilla + np.array([0, 8, 0]), (sc_lat * .3 + sc_med_up * .7) + ANT * 14, (sc_lat * .5 + sc_inf * .5) + ANT * 14]]
    N['dorsal scapular nerve'] = [[root(c4 * .3 + c6 * .7), sc_med_up + np.array([side * -6, -10, 20]), sc_med_up + ANT * 8 + np.array([side * -8, 0, 0]), sc_med_lo + ANT * 8 + np.array([side * -8, 0, 0])]]
    clav_ant = Cl.at(.45, ant=2.0, down=.4) if False else Cl.at(.45, ant=2.0)
    N['lateral pectoral nerve'] = [[plexus[2], clav_ant - UPv * 14, clav_ant - UPv * 40 + ANT * 4]]
    N['medial pectoral nerve'] = [[axilla, axilla * .6 + clav_ant * .4 + ANT * 14 - UPv * 20, clav_ant - UPv * 60 + np.array([side * 20, -6, 0])]]
    tb = cloud(f'{S} temporal bone'); jug = SCU.ext(tb, side, down=1, med=.6, post=.2) + np.array([side * -4, 0, -6])
    N['spinal accessory nerve'] = [[jug, jug + np.array([side * 10, -4, -40]), np.array([X0 + side * 55, c4[1] + 10, c4[2]]), np.array([X0 + side * 70, c6[1] + 30, c6[2] - 15]), spine_s + UPv * 40 + ANT * -6]]
    N['phrenic nerve'] = [[root(c4), np.array([X0 + side * 38, c6[1] - 22, c6[2]]), np.array([X0 + side * 42, c6[1] - 30, t1[2] - 10]),
                           np.array([X0 + side * 55, c6[1] - 45, t1[2] - 120]), np.array([X0 + side * 60, c6[1] - 40, t1[2] - 230])]]
    eso = cloud('Esophagus'); ez = eso[:, 2]
    eso_at = lambda z: eso[np.abs(ez - z) < 8].mean(0) if (np.abs(ez - z) < 8).any() else eso.mean(0)
    N['vagus nerve'] = [[jug + np.array([side * 4, 4, 0]), np.array([X0 + side * 30, c3[1] - 16, c3[2]]), np.array([X0 + side * 28, c6[1] - 22, c6[2]]),
                         np.array([X0 + side * 24, t1[1] - 18, t1[2] - 30]), eso_at(t1[2] - 110) + np.array([side * 10, 0, 0]), eso_at(t1[2] - 200) + np.array([side * 6, side * 4, 0]), eso_at(t1[2] - 270)]]
    def rib_path(name):
        r = cloud(name); c = np.array([X0, r[:, 1].mean(), r[:, 2].mean()]); ang = np.arctan2(r[:, 1] - c[1], side * (r[:, 0] - c[0]))
        pts = []
        for a in np.linspace(ang.min() + .1, ang.max() - .1, 16):
            m = np.abs(ang - a) < .12
            if m.sum() > 3:
                q = r[m]; low = q[np.argmin(q[:, 2])]; inw = c - low; inw[2] = 0; inw /= np.linalg.norm(inw) + 1e-9; pts.append(low + inw * 4 - UPv * 2)
        return pts
    ints = [rib_path(f'{S} {k} rib') for k in ('third', 'fourth', 'fifth', 'sixth')]
    N['intercostal nerves'] = [p for p in ints if len(p) > 3]
    lows = [rib_path(f'{S} {k} rib') for k in ('seventh', 'eighth', 'ninth', 'tenth', 'eleventh')]
    N['thoracoabdominal nerves'] = [p for p in lows if len(p) > 3]
    N['subcostal nerve'] = [p for p in [rib_path(f'{S} twelfth rib')] if len(p) > 3]
    # head: facial nerve branches and mandibular nerve
    mand = cloud('Mandible'); mS = SCU.side_pts(mand, side, 25); angle = SCU.ext(mS, side, down=.7, post=.8, lat=.4); condyle = SCU.ext(mS, side, up=1, post=.7)
    smf = SCU.ext(tb, side, down=1, post=.4, med=.1) + np.array([side * 4, 0, 0]); parotid = condyle + np.array([side * 14, 6, -20])
    eye = np.mean(cloud(f'{S} sclera'), 0); zyg = cloud(f'{S} zygomatic bone'); lipS = SCU.side_pts(cloud('Lip'), side, 0); corner = SCU.ext(lipS, side, lat=1)
    sk = lambda p, d=5: SCU.wrap(np.asarray(p, float), d)[0]
    N['facial nerve'] = [[smf, parotid, sk(eye + UPv * 28 + np.array([side * 38, 0, 0]))],
                         [parotid, sk(SCU.ext(zyg, side, lat=1, down=.3) + ANT * 6)],
                         [parotid, sk(corner + np.array([side * 18, 0, 6]))],
                         [parotid, sk(angle + ANT * 30 + UPv * 2), sk(np.array([corner[0], corner[1], angle[2] + 6]))],
                         [parotid, sk(angle + UPv * -12), sk(angle - UPv * 45 + ANT * 6)]]
    sph = SCU.side_pts(cloud('Sphenoid bone'), side, 8); ovale = SCU.ext(sph, side, down=.6, post=.6) + UPv * 8
    mfor = (condyle * .5 + angle * .5) + np.array([side * -8, 0, 0]); mental = np.array([X0 + side * 24, corner[1] + 6, angle[2] + 14])
    N['mandibular nerve'] = [[ovale, ovale - UPv * 14, mfor, angle + ANT * 20 + np.array([side * -4, 0, 12]), mental],
                             [ovale - UPv * 10, condyle + ANT * 8 + np.array([side * 4, 0, -6]), sk(angle + ANT * 14 + UPv * 30, 8)]]
    occ = cloud('Occipital bone'); hgc = SCU.ext(occ, side, down=1, ant=.6, lat=.2)
    hy_ = np.mean(cloud('Hyoid bone'), 0)
    N['hypoglossal nerve'] = [[hgc, hgc + np.array([side * 12, -6, -30]), np.array([X0 + side * 32, hy_[1] - 4, hy_[2] + 14]), np.array([X0 + side * 18, hy_[1] - 24, hy_[2] + 22])]]
    # gluteal region and perineum
    hipb = cloud(f'{S} hip bone'); ispine = SCU.ext(hipb[hipb[:, 1] > np.percentile(hipb[:, 1], 70)], side, med=1, down=.4)
    gmed = np.mean(cloud(f'{S} gluteus medius'), 0) if f'{S} gluteus medius' in BY else notch + np.array([side * 40, 20, 30])
    N['superior gluteal nerve'] = [[notch + UPv * 12, notch + UPv * 20 + np.array([side * 30, 6, 0]), gmed + np.array([0, -10, -10]), Fe.at(.0, lat=2.0, ant=1.2) + UPv * 30]]
    gmax = np.mean(cloud(f'{S} gluteus maximus'), 0) if f'{S} gluteus maximus' in BY else notch + np.array([side * 40, 50, -20])
    N['inferior gluteal nerve'] = [[notch - UPv * 6, notch - UPv * 10 + np.array([side * 25, 16, 0]), gmax + np.array([0, -14, 0])]]
    eas = np.mean(cloud('External anal sphincter'), 0) if 'External anal sphincter' in BY else isch
    N['pudendal nerve'] = [[notch - UPv * 8 + np.array([side * -6, 0, 0]), ispine + np.array([0, 6, 0]), (ispine * .4 + isch * .6) + np.array([side * -12, 0, 6]), np.array([X0 + side * 22, eas[1], eas[2] + 6]), np.array([X0 + side * 10, eas[1] - 40, eas[2] + 10])]]
    # sole
    mall = Ti.at(.97, post=1.0, med=1.2); calc = cloud(f'{S} calcaneus'); sole = SCU.ext(calc, side, down=1, ant=.6)
    mts = [cloud(f'{S} {k} metatarsal bone') for k in ('first', 'third', 'fifth')]; heads = [SCU.ext(m, side, ant=1, down=.6) - UPv * 6 for m in mts]
    N['medial plantar nerve'] = [[mall, sole + np.array([side * -14, -8, 4]), heads[0] + np.array([side * 6, 0, 0])]]
    N['lateral plantar nerve'] = [[mall, sole + np.array([side * 4, -4, 2]), (heads[1] + heads[2]) / 2 + ANT * 20, heads[2]]]
    # ---------------- small nerves so every nerve in the deck is drawn ----------------
    pons = np.mean(cloud('Pons'), 0) if 'Pons' in BY else np.array([X0, c3[1] - 20, c3[2] + 90])
    lr = np.mean(cloud(f'{S} lateral rectus'), 0) if f'{S} lateral rectus' in BY else eye + np.array([side * 15, 10, 0])
    N['abducens nerve'] = [[pons + np.array([side * 4, -14, -6]), pons + np.array([side * 10, -30, 6]), (pons * .3 + lr * .7) + np.array([0, 0, -4]), lr + np.array([side * -2, 8, 0])]]
    c1 = np.array([X0, c3[1], c3[2] + 40]); c2 = np.array([X0, c3[1], c3[2] + 20])
    ij = lambda z: np.array([X0 + side * 34, c4[1] - 18, z])
    N['ansa cervicalis'] = [[root(c2) + np.array([side * 4, -6, 0]), ij(c3[2] + 10), ij(hy_[2] - 40), np.array([X0 + side * 22, hy_[1] - 4, hy_[2] - 55]), ij(hy_[2] - 40) + np.array([side * 6, 4, 0]), root(c3)]]
    N['ventral rami of cervical nerves'] = [[root(np.mean(cloud(f'{k} cervical vertebra'), 0)) , root(np.mean(cloud(f'{k} cervical vertebra'), 0)) + np.array([side * 22, -10, -8])] for k in ('Third', 'Fourth', 'Fifth', 'Sixth')]
    atlas_z = c3[2] + 38
    N['suboccipital nerve'] = [[np.array([X0 + side * 8, c3[1] + 12, atlas_z]), np.array([X0 + side * 24, c3[1] + 34, atlas_z + 4]), np.array([X0 + side * 30, c3[1] + 46, atlas_z + 10])]]
    gl_end = np.array([X0 + side * 14, hy_[1] - 10, hy_[2] + 30])
    N['glossopharyngeal nerve'] = [[jug + np.array([side * 2, -4, 0]), jug + np.array([side * 8, -12, -30]), np.array([X0 + side * 28, hy_[1] + 4, hy_[2] + 24]), gl_end]]
    sub_ = Cl.at(.5) - UPv * 12 + ANT * 4
    N['nerve to subclavius'] = [[plexus[1] + np.array([0, -2, 0]), plexus[1] * .5 + sub_ * .5 + ANT * 6, sub_]]
    dr = []
    for k in ('Second thoracic', 'Sixth thoracic', 'Tenth thoracic', 'Second lumbar', 'Fourth lumbar'):
        v = np.mean(cloud(f'{k} vertebra'), 0); dr.append([np.array([X0 + side * 14, v[1] + 10, v[2]]), np.array([X0 + side * 30, v[1] + 38, v[2] - 6]), np.array([X0 + side * 40, v[1] + 52, v[2] - 14])])
    N['dorsal rami of spinal nerves'] = dr
    N['ventral rami of lumbar nerves'] = [[np.array([X0 + side * 18, v[1] - 4, v[2]]), np.array([X0 + side * 40, v[1] - 14, v[2] - 14])] for v in [np.mean(cloud(f'{k} lumbar vertebra'), 0) for k in ('First', 'Second', 'Third', 'Fourth')]]
    sac = np.mean(cloud('Sacrum'), 0)
    N['nerve to piriformis'] = [[sciatic_top + UPv * 6, sciatic_top + np.array([side * 18, 14, 4])]]
    N['nerve to obturator internus'] = [[notch - UPv * 12, ispine + np.array([side * 6, 8, -4]), obt + np.array([side * -6, 10, 0])]]
    N['nerve to quadratus femoris'] = [[notch - UPv * 14 + np.array([0, -4, 0]), (Fe.at(.02, post=1.6) + isch) / 2 + np.array([side * -6, 4, 10]), isch + np.array([side * 18, 4, 14])]]
    N['ventral rami of S4–S5'] = [[np.array([X0 + side * 10, sac[1] - 8, sac[2] - 40]), np.array([X0 + side * 26, sac[1] - 2, sac[2] - 60])]]
    N['nerve to levator ani'] = [[np.array([X0 + side * 12, sac[1] - 10, sac[2] - 44]), np.array([X0 + side * 22, sac[1] - 30, sac[2] - 75]), np.array([X0 + side * 26, sac[1] - 50, sac[2] - 95])]]
    return N

def spline(pts, step=4.0):
    """Centripetal-ish Catmull-Rom through the landmarks, resampled every `step` mm."""
    P = [np.asarray(p, float) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1:i + 3]; n = max(2, int(np.linalg.norm(p2 - p1) / step))
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2]); return np.array(out)

def tube(path, r, sides=10):
    """Tube mesh along a path with parallel-transport frames. Returns (verts, normals, tris)."""
    T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    n = np.cross(T[0], [0, 0, 1.0]); n = n if np.linalg.norm(n) > .1 else np.cross(T[0], [1.0, 0, 0]); n /= np.linalg.norm(n)
    V, Nm = [], []
    for i in range(len(path)):
        n = n - (n @ T[i]) * T[i]; n /= np.linalg.norm(n); b = np.cross(T[i], n)
        rr = r * (0.55 + 0.45 * min(1, i / 3, (len(path) - 1 - i) / 3))   # taper the ends
        for k in range(sides):
            a = 2 * np.pi * k / sides; d = np.cos(a) * n + np.sin(a) * b
            V.append(path[i] + rr * d); Nm.append(d)
    F = []
    for i in range(len(path) - 1):
        for k in range(sides):
            a, b2 = i * sides + k, i * sides + (k + 1) % sides; c, d = a + sides, b2 + sides
            F += [a, c, b2, b2, c, d]
    return np.array(V), np.array(Nm), np.array(F)

def all_nerves():
    parts = []
    for side in (-1, 1):
        for name, paths in build(side).items():
            r = 3.6 if name in ('brachial plexus', 'sciatic nerve') else (2.2 if ('interosseous' in name or name in ('intercostal nerves','thoracoabdominal nerves','subcostal nerve','facial nerve','mandibular nerve','hypoglossal nerve','medial pectoral nerve','lateral pectoral nerve','dorsal scapular nerve','subscapular nerve')) else 2.9)
            for j, pts in enumerate(paths):
                pth = spline(pts); keep = np.r_[True, np.linalg.norm(np.diff(pth, axis=0), axis=1) > 0.05]; pth = pth[keep]
                if len(pth) < 3 or not np.isfinite(pth).all(): continue
                V, Nm, F = tube(pth, r)
                if not np.isfinite(V).all(): continue
                parts.append((name, 'right' if np.sign(side) == np.sign(np.mean(cloud('Right humerus'), 0)[0] - X0) else 'left', j, V, Nm, F))
    return parts

if __name__ == '__main__':
    ps = all_nerves(); print(len(ps), 'tubes', sum(len(p[3]) for p in ps), 'verts')

# Z-Anatomy (CC-BY-SA 4.0, Lluís Vinent / Gauthier Kervyn, built on BodyParts3D) -> app parts.
# Replaces our hand-sculpted muscles and schematic nerve tubes with real meshes, warped onto our skeleton.
import pickle, re, numpy as np, fast_simplification as FS
import za_warp as ZW

# graph muscle (sculpted in sculpt.py) -> Z-Anatomy object names (merged into one part per side)
MUS = {
    'latissimus dorsi': ['Latissimus dorsi muscle'],
    'extensor digitorum brevis': ['Extensor digitorum brevis', 'Extensor hallucis brevis'],
    'set of dorsal interossei of foot': ['Dorsal interossei muscles of foot'],
    'rectus abdominis': ['Rectus abdominis muscle'],
    'pyramidalis': ['Pyramidalis muscle'],
    'internal oblique': ['Internal abdominal oblique muscle'],
    'transversus abdominis': ['Transversus abdominis muscle'],
    'quadratus lumborum': ['Quadratus lumborum muscle'],
    'multifidus': ['Multifidus colli muscle', 'Multifidus thoracis muscle', 'Multifidus lumborum muscle'],
    'masseter': ['Superficial part of masseter', 'Deep part of masseter'],
    'temporalis': ['Temporalis muscle'],
    'lateral pterygoid': ['Superior head of lateral pterygoid muscle', 'Inferior head of lateral pterygoid muscle'],
    'medial pterygoid': ['Medial pterygoid muscle'],
    'frontal belly of occipitofrontalis': ['Frontalis muscle'],
    'occipital belly of occipitofrontalis': ['Occipitalis muscle'],
    'orbicularis oculi': ['Orbital part of orbicularis oculi', 'Palpebral part of orbicularis oculi'],
    'corrugator supercilii': ['Corrugator supercilii'],
    'procerus': ['Procerus muscle'],
    'nasalis': ['Nasalis muscle'],
    'orbicularis oris': ['Orbicularis oris muscle'],
    'buccinator': ['Bucinator'],
    'zygomaticus major': ['Zygomaticus major muscle'],
    'zygomaticus minor': ['Zygomaticus minor muscle'],
    'levator labii superioris': ['Levator labii superioris'],
    'levator labii superioris alaeque nasi': ['Levator nasolabialis'],
    'levator anguli oris': ['Levator anguli oris'],
    'risorius': ['Risorius muscle'],
    'depressor anguli oris': ['Depressor anguli oris'],
    'depressor labii inferioris': ['Depressor labii inferioris'],
    'mentalis': ['Mentalis muscle'],
}
# Z nerve names that don't contain the graph name verbatim
NALIAS = {'accessory nerve (xi)': 'spinal accessory nerve', 'subclavian nerve': 'nerve to subclavius',
          'posterior interosseous nerve of forearm': 'radial nerve', 'deep branch of radial nerve': 'radial nerve',
          'superficial branch of radial nerve': 'radial nerve', 'anterior division of mandibular nerve': 'mandibular nerve',
          'posterior division of mandibular nerve': 'mandibular nerve', 'nerve to mylohyoid muscle': 'mandibular nerve',
          'inferior alveolar nerve': 'mandibular nerve', 'lingual nerve': 'mandibular nerve', 'buccal nerve': 'mandibular nerve',
          'superior subscapular nerve': 'subscapular nerve', 'inferior subscapular nerve': 'subscapular nerve',
          'medial sural cutaneous nerve': 'tibial nerve', 'sural nerve': 'tibial nerve',
          'sural communicating branch of common fibular nerve': 'common fibular nerve',
          'saphenous nerve': 'femoral nerve', 'infrapatellar branch of saphenous nerve': 'femoral nerve',
          'medial crural cutaneous branches of saphenous nerve': 'femoral nerve'}


def side_of(n):
    return {'r': 'right', 'l': 'left'}.get(n.rsplit('.', 1)[-1], '') if re.search(r'\.(l|r)$', n) else ''


def base(n):
    return re.sub(r'\.(l|r)$', '', n)


def decimate(V, F, target):
    if len(F) <= target: return V, F
    try:
        V2, F2 = FS.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - target / len(F))
        return V2, F2
    except Exception:
        return V, F


def vnormals(V, F):
    N = np.zeros_like(V)
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(N, F[:, k], fn)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


def merge(items):
    Vs, Fs, o = [], [], 0
    for V, F in items:
        Vs.append(V); Fs.append(F + o); o += len(V)
    return np.concatenate(Vs), np.concatenate(Fs)


def budget(nt, lo=600, hi=9000, frac=0.2):
    return int(max(lo, min(hi, nt * frac)))


def muscles():
    """yield (graph muscle, side, V ours, N, F)"""
    Z = pickle.load(open('/home/claude/za_muscle.pkl', 'rb'))
    by = {}
    for n, V, F in Z: by.setdefault((base(n), side_of(n)), []).append((V, F))
    for m, zs in MUS.items():
        for sd in ('right', 'left'):
            items = [it for z in zs for it in by.get((z, sd), [])]
            if not items: continue
            V, F = merge(items)
            V, F = decimate(V, F, budget(len(F)))
            V = ZW.warp(V); yield m, sd, V, vnormals(V, F), F


def nerves(graph_nerves):
    """yield (graph nerve, side, display name, V, N, F)"""
    Z = pickle.load(open('/home/claude/za_nerve.pkl', 'rb'))
    gn = sorted(graph_nerves, key=len, reverse=True)
    for n, V, F in Z:
        b = base(n)
        if '.j' in n or b.startswith('(') or 'nucleus' in b.lower() or len(F) == 0: continue
        key = re.sub(r'\s*\([ivx]+\)$', '', b.lower())
        g = NALIAS.get(b.lower()) or (key if key in graph_nerves else None)
        if not g:
            g = next((x for x in gn if x in key), None)
        if not g: continue
        V2, F2 = decimate(V, F, budget(len(F), lo=300, hi=6000, frac=0.25))
        V2 = ZW.warp(V2); yield g, side_of(n), b, V2, vnormals(V2, F2), F2


if __name__ == '__main__':
    import json
    G = json.load(open('/home/claude/studyapp/app/graph.json'))
    tm = sum(len(F) for *_, F in muscles()); print('muscle tris', tm)
    got = {}
    tn = 0
    for g, sd, b, V, N, F in nerves(set(G['nerves'])):
        got.setdefault(g, []).append(b); tn += len(F)
    print('nerve tris', tn, 'graph nerves with real mesh', len(got), '/', len(G['nerves']))
    print('missing', sorted(set(G['nerves']) - set(got)))


# ---------------- arteries (for "block an artery") ----------------
ASYN = {'aortic arch': 'arch of aorta', 'coeliac trunk': 'celiac artery', 'brachiocephalic trunk': 'brachiocephalic trunk',
        'deep brachial artery': 'profunda brachii artery', 'perforating femoral arteries': 'perforating arteries',
        'infra-orbital artery': 'infraorbital artery', 'supra-orbital artery': 'supraorbital artery',
        'thoraco-acromial artery': 'thoracoacromial artery', 'superficial palmar arch': 'superficial palmar arch',
        'right subclavian artery': 'subclavian artery', 'left subclavian artery': 'subclavian artery',
        'right common carotid artery': 'common carotid artery', 'left common carotid artery': 'common carotid artery',
        'medial circumflex femoral artery': 'medial circumflex femoral artery', 'lumbar arteries': 'lumbar arteries',
        'posterior intercostal arteries': 'posterior intercostal arteries', 'iliacus branch of iliolumbar artery': 'iliac branch of iliolumbar artery'}


def arteries(wanted):
    """yield (artery key, side, display name, V, N, F) for Z-Anatomy arteries whose name is in `wanted`"""
    Z = pickle.load(open('/home/claude/za_art.pkl', 'rb'))
    for n, V, F in Z:
        b = base(n)
        if b.startswith('(') or '.j' in n or len(F) == 0: continue
        key = ASYN.get(b.lower(), b.lower())
        if key not in wanted: continue
        V2, F2 = decimate(V, F, budget(len(F), lo=200, hi=4000, frac=0.25))
        V2 = ZW.warp(V2); yield key, side_of(n), b, V2, vnormals(V2, F2), F2

"""Two data repairs, both re-runnable from files in this repo.

1. Fact agreement. build/audit.py compared strings too literally: "Deep fibular (peroneal) nerve" did not match
   "deep fibular nerve", and "deltoid tuberosity of the humerus" did not match "Deltoid tuberosity of humerus".
   This re-compares the source text already saved in HANDOFF/review/conflicts.csv. A fact becomes quiz-eligible
   only when BOTH Wikipedia and Wikidata contain it. Nothing is promoted on one source.
2. Root levels per muscle. The engine gave every muscle all the roots of its nerve, so an L4 root lesion weakened
   gastrocnemius and a C7 lesion weakened biceps. ROOTS is a standard segmental table, cross-checked where
   Wikipedia states levels. HANDOFF/review/roots.csv lists every row for a human reviewer.
"""
import csv, json, re, sys
from pathlib import Path
root = Path(__file__).resolve().parents[1]
g = json.loads((root / 'graph.json').read_text())
path = root / 'HANDOFF/review/conflicts.csv'
rows = list(csv.DictReader(path.open(encoding='utf-8-sig')))
STOP = set('of the at on and to by a an in from with its via joint joints muscle muscles bone bones part parts body surface border'.split()) - {'surface', 'border', 'body'}


def words(s):
    s = s.lower().replace('peroneal', 'fibular').replace('peroneus', 'fibularis')
    out = set()
    for w in re.findall(r'[a-z0-9]+', s):
        if w in STOP: continue
        for a, b in (('adduct', 'adduct'), ('abduct', 'abduct'), ('flex', 'flex'), ('exten', 'exten'), ('rotat', 'rotat'), ('dorsiflex', 'dorsiflex'),
                     ('depress', 'depress'), ('elevat', 'elevat'), ('stabili', 'stabili')):
            if w.startswith(a): w = b
        out.add(w[:-1] if len(w) > 4 and w.endswith('s') and not w.endswith('ss') else w)
    return out


def flat(s):
    s = s.lower().replace('peroneal', 'fibular').replace("'", '')
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s).strip() + ' '


def nerve_in(name, ext):
    stem = re.sub(r' nerves?$', '', name.lower())
    if stem == 'spinal accessory': return ' accessory nerve ' in flat(ext)
    if stem.startswith(('nerve to', 'ventral', 'dorsal rami')): return flat(name) in flat(ext)
    # with and without the bracketed synonym: "Deep fibular (peroneal) nerve", "Sciatic (tibial, L5, S1)"
    return any(f' {stem} ' in flat(v) for v in (ext, re.sub(r'\([^)]*\)', ' ', ext)))


def agrees(field, value, ext):
    if not value or not ext: return False
    parts = [p for p in value.split('; ') if p]
    if field == 'nerve': return all(nerve_in(p, ext) for p in parts)
    have = words(ext)
    return all(words(p) and words(p) <= have for p in parts)


keep, restored = [], []
for r in rows:
    m, f = r['muscle'], r['field']
    if r['status'] == 'needs review' and f in g['muscles'][m]['status']:
        ok = [n for n in ('Wikipedia', 'Wikidata') if agrees(f, r['graph'], r[n])]
        if len(ok) == 2:
            g['muscles'][m]['status'][f] = 'verified'
            g['muscles'][m]['audit'][f].update(sources=ok, agree=2)
            restored.append((m, f, r['prior'], r['graph'], r['Wikipedia'], r['Wikidata'])); continue
        r['agreeing sources'] = '; '.join(sorted(set(ok) | set(filter(None, r['agreeing sources'].split('; '))), reverse=True))
        g['muscles'][m]['audit'][f].update(sources=[s for s in r['agreeing sources'].split('; ') if s])
        g['muscles'][m]['audit'][f]['agree'] = len(g['muscles'][m]['audit'][f]['sources'])
    keep.append(r)
if restored:                                      # a second run finds nothing left to restore and leaves the files alone
    with path.open('w', newline='') as fh:
        w = csv.DictWriter(fh, rows[0].keys()); w.writeheader(); w.writerows(keep)
    with (root / 'HANDOFF/review/restored.csv').open('w', newline='') as fh:
        w = csv.writer(fh); w.writerow(['muscle', 'field', 'before audit', 'graph', 'Wikipedia', 'Wikidata']); w.writerows(restored)
(root / 'graph.json').write_text(json.dumps(g, ensure_ascii=False, separators=(',', ':')))

# ---- 2. roots per muscle ----
T = [
 ('C5 C6', 'acromial part of deltoid|clavicular part of deltoid|spinal part of deltoid|supraspinatus|infraspinatus muscle|teres minor|teres major|subscapularis|subclavius|clavicular part of pectoralis major|long head of biceps brachii|short head of biceps brachii|brachialis|brachioradialis'),
 ('C4 C5', 'rhomboid major|rhomboid minor'), ('C3 C4 C5', 'levator scapulae|diaphragm'),
 ('C5 C6 C7', 'serratus anterior|coracobrachialis'), ('C6 C7 C8', 'latissimus dorsi|lateral head of triceps brachii|long head of triceps brachii|medial head of triceps brachii|anconeus'),
 ('C6 C7', 'extensor carpi radialis longus|humeral head of pronator teres|ulnar head of pronator teres|flexor carpi radialis'), ('C6', 'supinator'),
 ('C7 C8', 'extensor carpi radialis brevis|extensor digitorum|extensor digiti minimi|extensor carpi ulnaris|abductor pollicis longus|extensor pollicis brevis|extensor pollicis longus|extensor indicis|palmaris longus'),
 ('C7 C8 T1', 'sternocostal part of pectoralis major|abdominal part of pectoralis major|flexor digitorum superficialis|humeral head of flexor carpi ulnaris|ulnar head of flexor carpi ulnaris'),
 ('C8 T1', 'pectoralis minor|flexor digitorum profundus|flexor pollicis longus|pronator quadratus|abductor pollicis brevis|opponens pollicis|superficial head of flexor pollicis brevis|flexor pollicis brevis|abductor digiti minimi of hand|flexor digiti minimi brevis of hand|opponens digiti minimi of hand|oblique head of adductor pollicis|transverse head of adductor pollicis|set of dorsal interossei of hand|set of palmar interossei of hand|set of lumbricals of hand|palmaris brevis'),
 ('L1', 'psoas minor'), ('L2 L3', 'iliacus|sartorius|pectineus|gracilis'),
 ('L2 L3 L4', 'rectus femoris|vastus lateralis|vastus medialis|vastus intermedius|articularis genus|adductor longus|adductor brevis|adductor magnus|adductor minimus'),
 ('L3 L4', 'obturator externus'), ('L4 L5', 'tibialis anterior|tibialis posterior'),
 ('L4 L5 S1', 'gluteus medius|gluteus minimus|tensor fasciae latae|gemellus inferior|quadratus femoris|popliteus'),
 ('L5 S1', 'extensor hallucis longus|extensor digitorum longus|extensor hallucis brevis|extensor digitorum brevis|fibularis tertius|fibularis longus|fibularis brevis'),
 ('L5 S1 S2', 'gluteus maximus|obturator internus|gemellus superior|piriformis|semitendinosus|semimembranosus|long head of biceps femoris|short head of biceps femoris|flexor digitorum longus|flexor hallucis longus'),
 ('S1 S2', 'lateral head of gastrocnemius|medial head of gastrocnemius|soleus|plantaris'),
 ('T1 T2 T3 T4 T5 T6 T7 T8 T9 T10 T11', 'external intercostal muscle|internal intercostal muscle|innermost intercostal muscle'),
 ('T9 T10 T11 T12', 'serratus posterior inferior'), ('T7 T8 T9 T10 T11 T12', 'external oblique|rectus abdominis'),
 ('T7 T8 T9 T10 T11 T12 L1', 'internal oblique|transversus abdominis'), ('T12 L1 L2 L3 L4', 'quadratus lumborum'),
 ('C1 C2', 'rectus capitis anterior|rectus capitis lateralis'), ('C1 C2 C3', 'longus capitis'), ('C2 C3 C4 C5 C6', 'superior oblique part of longus colli|inferior oblique part of longus colli|vertical intermediate part of longus colli'),
 ('C4 C5 C6', 'scalenus anterior'), ('C3 C4 C5 C6 C7 C8', 'scalenus medius'), ('C6 C7 C8', 'scalenus posterior'),
]
ROOTS = {}
for k, v in T:
    for m in v.split('|'):
        assert m in g['muscles'], m
        ROOTS[m] = k.split()
n = json.loads((root / 'neuro.json').read_text())
n['L']['mroots'] = ROOTS
(root / 'neuro.json').write_text(json.dumps(n, ensure_ascii=False, separators=(',', ':')))

wiki = root / 'build/roots_wiki.json'
out = []
if wiki.exists():
    W = json.loads(wiki.read_text())
    listed = {}                                   # level -> text naming its muscles
    for t, l in (('Cervical spinal nerve 6', 'C6'), ('Cervical spinal nerve 8', 'C8'), ('Sacral spinal nerve 1', 'S1'), ('Sacral spinal nerve 2', 'S2')): listed[l] = W[t]['text']
    lum = re.split(r'===\w+ lumbar nerve===', W['Lumbar nerves']['text'])
    for i, l in ((4, 'L4'), (5, 'L5')): listed[l] = lum[i]
    head = lambda m: re.sub(r'^(.*(head|part) of |set of )', '', m).replace(' muscle', '').replace(' of hand', '').replace(' of foot', '')
    for m, rs in sorted(ROOTS.items()):
        h = head(m).lower()
        h = {'dorsal interossei': 'dorsal interossei', 'flexor accessorius': 'quadratus plantae', 'gemellus inferior': 'inferior gemellus', 'gemellus superior': 'superior gemellus'}.get(h, h)
        yes = [l for l, t in listed.items() if h in t.lower()]
        c8 = next((re.findall(r'\|([CT]\d)\]\]|(?<![|\w])(C8)', ln) for ln in listed['C8'].splitlines() if ln.startswith('*') and h in ln.lower()), [])
        c8 = sorted({a or b for a, b in c8})
        differs = [l for l in yes if l not in rs] + ([l for l in c8 if l not in rs] if c8 else [])
        out.append([m, ' '.join(rs), ' '.join(sorted(set(yes) | set(c8))), 'not listed' if not yes and not c8 else 'differs: ' + ' '.join(sorted(set(differs))) if differs else 'consistent', '', ''])
    with (root / 'HANDOFF/review/roots.csv').open('w', newline='') as fh:
        w = csv.writer(fh); w.writerow(['muscle', 'roots used by the engine', 'levels Wikipedia lists', 'comparison', 'reviewer', 'notes']); w.writerows(out)
from collections import Counter
q = [s for r in g['muscles'].values() for s in r['status'].values()]
print('restored', len(restored), Counter(r[1] for r in restored)); print('quiz-eligible facts', sum(s in ('verified', 'MATCH') for s in q))
print('muscles with own roots', len(ROOTS), Counter(o[3].split(':')[0] for o in out)); print([o[:4] for o in out if o[3].startswith('differs')])
print([r[:2] + r[3:] for r in restored if r[2] != 'verified'][:60])


# ---- 3. muscles whose heads differ ----
# Wikidata and the Wikipedia infobox describe the whole muscle, so both heads of biceps femoris had carried both nerves,
# and a common fibular injury wrongly weakened the long head. The Wikipedia article text gives each head its own nerve.
# One source only, so these facts drive the simulation but stay out of quizzes until reviewed.
W = 'Wikipedia article text, per head'
HEADS = {
 'long head of biceps femoris': dict(nerve=['tibial nerve'], origin='ischial tuberosity; sacrotuberous ligament', action='extension of the hip joint; flexion of the knee joint'),
 'short head of biceps femoris': dict(nerve=['common fibular nerve'], origin='linea aspera; lateral intermuscular septum', action='flexion of the knee joint'),
 'adductor magnus': dict(nerve=['obturator nerve', 'tibial nerve'], action='adduction of the hip joint; extension of the hip joint (hamstring part)'),
}
g = json.loads((root / 'graph.json').read_text())
for m, fx in HEADS.items():
    M = g['muscles'][m]
    for f, v in fx.items():
        if f == 'nerve': M['nerve'] = v
        else: M['facts'][f] = v
        M['status'][f] = 'needs review'
        if f in M.get('audit', {}): M['audit'][f].update(sources=[W], agree=1)
for n in g['nerves']:                                # keep the nerve -> muscle lists in step
    if isinstance(g['nerves'][n], list):
        g['nerves'][n] = sorted({x for x in g['nerves'][n] if x not in HEADS or n in HEADS[x]['nerve']} | {x for x in HEADS if n in HEADS[x]['nerve']})
(root / 'graph.json').write_text(json.dumps(g, ensure_ascii=False, separators=(',', ':')))
rows = list(csv.DictReader(path.open(encoding='utf-8-sig')))
have = {(r['muscle'], r['field']) for r in rows}
for m, fx in HEADS.items():                          # put them in front of the reviewer with the rest
    for f, v in fx.items():
        if (m, f) not in have:
            rows.append({**{k: '' for k in rows[0]}, 'muscle': m, 'field': f, 'graph': '; '.join(v) if f == 'nerve' else v, 'status': 'needs review', 'prior': 'verified for the whole muscle', 'agreeing sources': W, 'Wikipedia': 'differs per head; see article'})
with path.open('w', newline='') as fh:
    w = csv.DictWriter(fh, rows[0].keys()); w.writeheader(); w.writerows(rows)
print('per-head repairs:', ', '.join(HEADS))

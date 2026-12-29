"""Apply core_facts.py, then check facts term by term against two texts: Gray's Anatomy (1918) and the Wikipedia muscle tables.
Usage: fact_check.py grays.txt wiki_facts.json
A fact passes only when EVERY anatomical term in it (bone, landmark, direction, movement) is found in one source's text for that
muscle. That catches wrong bones, sides and movements; it cannot catch every wrong meaning, so a person still has to review.
Fields already 'verified' (two records agree) or 'MATCH' for muscles outside core_facts are left alone."""
import csv, gzip, json, re, sys
from collections import Counter
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from core_facts import C
root = Path(__file__).resolve().parents[1]
g = json.loads((root / 'graph.json').read_text()); M = g['muscles']
raw = Path(sys.argv[1]).read_text(errors='ignore')
T = re.sub(r'-\s+', '', raw); T = re.sub(r'\s+', ' ', T.lower().replace('æ', 'ae').replace('œ', 'oe').replace('ǣ', 'ae'))
wiki = {w['muscle']: {'origin': w['Origin'], 'insertion': w['Insertion'], 'nerve': w['Nerve'], 'action': w['Action']} for w in json.loads(Path(sys.argv[2]).read_text())}
cpath = root / 'HANDOFF/review/conflicts.csv'; rows = list(csv.DictReader(cpath.open(encoding='utf-8-sig')))
for r in rows:
    if r['Wikipedia'] and r['field'] in ('origin', 'insertion', 'nerve', 'action') and 'per head' not in r['Wikipedia']:
        w = wiki.setdefault(r['muscle'], {}); w[r['field']] = ((w.get(r['field']) or '') + ' ' + r['Wikipedia']).strip()
# term -> pattern that means the same thing in either text
PLACE = {
 'supraspinous fossa': r'supraspin(?:ous|atous|ata) fossa|fossa supraspinata', 'infraspinous fossa': r'infraspin(?:ous|atous|ata) fossa', 'subscapular fossa': r'subscapular fossa', 'spine of the scapula': r'spine of the scapula|scapular spine|spine of scapula',
 'supraglenoid': r'supraglenoid|upper margin of the glenoid|supra-?glenoidal', 'infraglenoid': r'infraglenoid|infra-?glenoidal', 'coracoid': r'coracoid', 'acromion': r'acromion', 'clavicle': r'clavic', 'scapula': r'scapul|glenoid|acromion|coracoid',
 'greater tubercle': r'great(?:er)? (?:tubercle|tuberosity)', 'lesser tubercle': r'less(?:er)? (?:tubercle|tuberosity)', 'intertubercular': r'intertubercular|bicipital (?:groove|ridge)|crest of the (?:greater|lesser) tubercle', 'deltoid tuberosity': r'deltoid (?:tuberosity|tubercle|prominence)',
 'humerus': r'humer|epicondyle', 'medial epicondyle': r'medial epicondyle|common flexor', 'lateral epicondyle': r'lateral epicondyle|common extensor', 'supracondylar': r'supracondyl|epicondylic ridge|linea aspera', 'coronoid': r'coronoid', 'olecranon': r'olecranon', 'ulna': r'ulna|olecranon', 'radius': r'\bradi(?:us|al tub)', 'radial tuberosity': r'radial tuberosity|tuberosity of the radius',
 'bicipital aponeurosis': r'bicipital aponeurosis|lacertus fibrosus', 'interosseous membrane': r'interosseous membrane', 'supinator crest': r'supinator (?:crest|fossa)|ridge on the ulna|ridge .{0,40}radial notch', 'pisiform': r'pisiform', 'hamate': r'hamate|hamulus|unciform', 'flexor retinaculum': r'flexor retinaculum|transverse carpal ligament|laciniate', 'trapezium': r'trapezium|greater multangular', 'trapezoid': r'trapezoid|lesser multangular', 'capitate': r'capitate',
 'metacarpal': r'metacarp', 'metatarsal': r'metatars', 'proximal phalan': r'(?:proximal|first) phalan|base of the first phalanx', 'middle phalan': r'(?:middle|second) phalan', 'distal phalan': r'(?:distal|last|terminal|third|ungual) phalan', 'extensor expansion': r'extensor expansion|dorsal digital expansion|extensor hood|aponeuros|extensor digitorum communis|dorsal expansion',
 'thumb': r'thumb|poll(?:ex|icis)', 'little finger': r'little finger|fifth|quinti', 'big toe': r'great toe|big toe|halluc|hallux', 'little toe': r'little toe|fifth toe|quinti|fifth digit',
 'sternum': r'stern(?:um|al)|manubrium', 'manubrium': r'manubrium', 'xiphoid': r'xiphoid|ensiform', 'costal cartilage': r'costal cartilage|cartilages of', 'rib': r'\bribs?\b', 'spinous process': r'spinous process|spines of', 'transverse process': r'transverse process', 'nuchal ligament': r'nuchal ligament|ligament(?:um|a) nuchae', 'nuchal line': r'nuchal line', 'occipital protuberance': r'occipital protuberance', 'vertebra': r'vertebra',
 'iliac fossa': r'iliac fossa', 'anterior superior iliac spine': r'anterior superior iliac spine', 'ilium': r'\bili(?:um|ac)', 'sacrum': r'sacr', 'coccyx': r'coccy', 'sacrotuberous': r'sacrotuber', 'ischial tuberosity': r'ischial tuberosity|tuberosity of the ischium|ischial tuber', 'ischium': r'ischi', 'pubis': r'pub(?:is|ic)|pectin', 'pectineal line': r'pectineal line|linea pectinea|pecten|lesser trochanter to the linea aspera',
 'lesser trochanter': r'lesser trochanter', 'greater trochanter': r'great(?:er)? trochanter', 'intertrochanteric line': r'intertrochanteric line', 'gluteal tuberosity': r'gl(?:ut|ut)(?:ae|e)al tuberosity', 'linea aspera': r'linea aspera', 'adductor tubercle': r'adductor tubercle', 'iliotibial': r'ilio-?tibial', 'patella': r'patella', 'femur': r'femur|femor|thigh', 'gluteal line': r'gluteal lines?',
 'tibial tuberosity': r'tibial tuberosity|tuberosity of the tibia', 'tibia': r'tibia', 'soleal line': r'soleal line|popliteal line|oblique line', 'fibula': r'fibula', 'lateral condyle': r'lateral (?:femoral |tibial )?(?:condyle|epicondyle)', 'medial condyle': r'medial (?:femoral |tibial )?(?:condyle|epicondyle)', 'calcaneus': r'calcane|achilles|heel', 'navicular': r'navicular', 'cuboid': r'cuboid', 'medial cuneiform': r'(?:medial|first|internal) cuneiform|cuneiform', 'lateral cuneiform': r'(?:lateral|third|external) cuneiform', 'plantar aponeurosis': r'plantar aponeurosis',
 'mastoid': r'mastoid', 'styloid process': r'styloid process', 'hyoid': r'hyoid', 'thyroid cartilage': r'thyre?oid cartilage', 'pharyngeal raphe': r'raph[eé]', 'pterygomandibular raphe': r'pterygomandibular', 'hamulus': r'hamul|pterygoid', 'mandible': r'mandib|jaw', 'temporal bone': r'temporal|petrous', 'sphenoid': r'sphenoid|optic foramen', 'auditory tube': r'auditory tube', 'palat': r'palat', 'tarsal plate': r'tars(?:us|al)|aponeurosis', 'central tendon': r'central tendon'}
PLACE.update({'zygomatic arch': r'zygomatic arch|zygoma', 'zygomatic bone': r'zygomatic bone|malar', 'maxilla': r'maxill', 'frontal bone': r'frontal bone|superciliary arch', 'nasal bone': r'nasal bone', 'upper lip': r'upper lip|orbicularis oris', 'lower lip': r'lower lip|orbicularis oris', 'angle of the mouth': r'angle of the mouth|modiolus', 'eyebrow': r'eyebrow|brow', 'chin': r'\bchin\b', 'epicranial aponeurosis': r'galea|epicranial aponeurosis', 'orbit': r'orbit', 'sclera': r'scler|bulb', 'tendinous ring': r'fibrous ring|tendinous ring|zinn|annul',
 'cricoid': r'cricoid', 'arytenoid': r'arytae?noid', 'epiglottis': r'epiglott', 'atlas': r'\batlas', 'perineal body': r'central (?:tendinous )?point|perineal body|central tendon', 'tongue': r'tongue', 'thoracolumbar fascia': r'lumbodorsal fascia|thoracolumbar fascia|lumbar fascia', 'inguinal ligament': r'inguinal ligament', 'lateral pterygoid plate': r'lateral pterygoid plate', 'profundus': r'profund', 'digitorum longus': r'digitorum longus|long flexor', 'uvula': r'uvul', 'stapes': r'stapes', 'malleus': r'malle', 'vocal ligament': r'vocal ligament|vocal fold', 'iliac crest': r'iliac crest|crest of the ili|iliac spine', 'pterygoid plate': r'pterygoid plate'})
SAY = {k: v for k, v in PLACE.items()}
SAY.update({'soleal line': r'soleal line', 'upper lip': r'upper lip', 'lower lip': r'lower lip', 'sclera': r'sclera', 'tendinous ring': r'tendinous ring', 'zygomatic arch': r'zygomatic arch', 'iliac crest': r'iliac crest', 'digitorum longus': r'digitorum longus', 'eyebrow': r'eyebrow', 'perineal body': r'perineal body', 'central tendon': r'central tendon', 'spinous process': r'spinous process', 'trapezoid': r'trapezoid\b', 'proximal phalan': r'proximal phalan', 'extensor expansion': r'extensor expansion', 'supracondylar': r'supracondylar', 'nuchal line': r'nuchal line', 'vertebra': r'vertebra', 'medial cuneiform': r'medial cuneiform', 'femur': r'femur', 'ilium': r'\bilium', 'scapula': r'scapula', 'humerus': r'humerus', 'big toe': r'big toe', 'pubis': r'pubi[sc]', 'pharyngeal raphe': r'pharyngeal raphe', 'tarsal plate': r'tarsal plate', 'hamulus': r'pterygoid hamulus', 'lateral condyle': r'lateral condyle', 'medial condyle': r'medial condyle', 'sacrum': r'sacrum', 'pectineal line': r'pectineal line', 'calcaneus': r'calcaneus', 'metacarpal': r'metacarpal', 'little finger': r'little finger', 'ischium': r'ischium', 'temporal bone': r'temporal bone', 'interosseous membrane': r'interosseous membrane', 'flexor retinaculum': r'flexor retinaculum', 'radius': r'\bradius', 'sternum': r'sternum', 'ulna': r'\bulna'})
MOVE = {'dorsiflex': r'dorsi-?flex|flex(?:es|ors?|ion)?[^.]{0,60}(?:foot|ankle|leg)|dorsal flex', 'plantar flex': r'plantar[- ]?flex|exten(?:d|sor|sion)[^.]{0,80}(?:foot|ankle)|raises? the heel|point', 'flex': r'(?<!dorsi)(?<!dorsi-)(?<!plantar )(?<!plantar-)(?<!plantar)flex|bend|draws? the (?:thigh|arm|humerus)', 'exten': r'exten', 'abduct': r'abduct|(?:raise|draw)[^.]{0,60}(?:from the (?:side|median)|laterally)|at right angles', 'adduct': r'adduct|draws?[^.]{0,60}(?:toward|side|medial)',
 'lateral rotat': r'(?:lateral|external|outward)(?:ly)? rotat|rotat[^.]{0,60}(?:lateral|outward|external)', 'medial rotat': r'(?:medial|internal|inward)(?:ly)? rotat|rotat[^.]{0,60}(?:medial|inward|internal)', 'upward rotat': r'(?:upward|superior)(?:ly)? rotat|rotat[^.]{0,120}(?:upward|glenoid|raise|arm|scapula)', 'downward rotat': r'downward(?:ly)? rotat|rotat[^.]{0,120}(?:downward|depress|glenoid|inferior angle)|depress[^.]{0,60}(?:shoulder|glenoid)', 'pronat': r'pronat', 'supinat': r'supinat', 'invers': r'inver|medialward|turn(?:s|ing)? the sole', 'evers': r'ever(?:t|sion)|lateralward',
 'elevat': r'elevat|rais|lift|levator|draws?[^.]{0,30}upward', 'depress': r'depress|draws?[^.]{0,60}down', 'retract': r'retract|draws?[^.]{0,60}(?:back|toward the (?:vertebr|spin|median))|adduct', 'protract': r'protract|draws?[^.]{0,60}forward|push|carr(?:y|ies)[^.]{0,40}forward', 'opposition': r'oppos', 'inspiration': r'inspir', 'constrict': r'constrict|contract', 'thumb': PLACE['thumb'], 'big toe': PLACE['big toe'], 'little finger': PLACE['little finger'], 'little toe': PLACE['little toe'], 'arch': r'arch'}
MSAY = {'dorsiflex': r'dorsiflex', 'plantar flex': r'plantar flex', 'flex': r'(?<!dorsi)(?<!plantar )flex', 'exten': r'extens|extend', 'abduct': r'abduct', 'adduct': r'adduct', 'lateral rotat': r'lateral rotation', 'medial rotat': r'medial rotation', 'upward rotat': r'upward rotation', 'downward rotat': r'downward rotation', 'pronat': r'^pronat|; pronat', 'supinat': r'supination of', 'invers': r'inversion', 'evers': r'eversion', 'elevat': r'elevat', 'depress': r'depress', 'retract': r'retract|draws back', 'protract': r'protract', 'opposition': r'opposition', 'inspiration': r'inspiration', 'constrict': r'constrict', 'thumb': r'thumb', 'big toe': r'big toe', 'little finger': r'little finger', 'little toe': r'little toe', 'arch': r'\barch\b'}
# the joint or part that moves has to be named too
JOINT = {'shoulder': r'shoulder|\barm\b|humer', 'elbow': r'elbow|forearm', 'wrist': r'wrist|\bhand\b|carp', 'finger': r'finger|phalan|digit', 'hip': r'\bhip|thigh|femur', 'knee': r'knee|\bleg\b', 'ankle': r'ankle|foot|\bleg\b', 'toe': r'\btoe|phalan', 'scapula': r'scapul|shoulder', 'neck': r'neck|head|cervical|vertebral column', 'hyoid': r'hyoid', 'mandible': r'mandib|jaw', 'eyelid': r'eyelid|palpebra', 'eyebrow': r'eyebrow|brow', 'lip': r'\blips?\b', 'mouth': r'mouth', 'rib': r'\bribs?\b', 'tongue': r'tongue', 'palate': r'palat', 'forearm': r'forearm|radius|hand', 'pharyn': r'pharyn'}
JSAY = {k: (r'\bhip' if k == 'hip' else r'\btoes?\b' if k == 'toe' else r'\blips?\b' if k == 'lip' else r'\bribs?\b' if k == 'rib' else r'\b' + k) for k in JOINT}
MOVE.update({'clos': r'clos|shut|sphincter', 'compress': r'compress|contract|diminish', 'protru': r'protru|forward', 'wrinkl': r'wrinkl|furrow|fold', 'laterally': r'lateral|outward|retract|back'}); MSAY.update({'clos': r'\bcloses', 'compress': r'\bcompresses', 'protru': r'protrud', 'wrinkl': r'wrinkl', 'laterally': r'draws[^;]*laterally'})
MOVE.update(JOINT); MSAY.update(JSAY)
def terms(field, s): return {k for k, v in (MSAY if field == 'action' else SAY).items() if re.search(v, s.lower())}
def supports(field, k, txt): return bool(re.search((MOVE if field == 'action' else PLACE)[k], txt))
# ---- Gray's section for each muscle ----
from gray_check_names import GN
def sections(m):
    names = GN.get(m) or [re.sub(r'^set of ', '', re.sub(r'^(?:.*(?:head|part|belly) of) ', '', m)).replace(' of hand', '').replace(' of foot', '')]
    heads = []
    for n in names:                                    # Gray opens each muscle with "The Name (synonyms) is/arises ..."
        for h in re.finditer(r'(?:the )' + re.escape(n) + r'(?: muscle)?(?: \([^)]{0,160}\))? ?(?:\(|,|is |are |arises|has |consists|passes|lies|which)', T): heads.append(h.start())
    if not heads: return '', ''
    best = max(heads, key=lambda h: sum(bool(re.search(v, T[h:h + 2200])) for v in PLACE.values()) + 6 * ('arises' in T[h:h + 1400] or 'arise' in T[h:h + 1400] or 'origin' in T[h:h + 1400]) + 6 * ('insert' in T[h:h + 2200]))
    key = names[0]; acts = [k.start() for k in re.finditer(r'actions?\.? ?[—-]', T) if 0 < k.start() - best < 45000 and key in T[k.start():k.start() + 3800]]
    a = T[acts[0]:acts[0] + 3800] if acts else ''
    if a: a = ' '.join(s for i, s in enumerate(re.split(r'(?<=\.) ', a)) if key in s or (i and key in re.split(r'(?<=\.) ', a)[i - 1])) or a[:1500]
    return T[best:best + 2600], a
def part_of(field, desc, act):
    """Only the sentences that talk about this field: attachments before 'inserted' are origins, after it insertions."""
    if field == 'action': return act
    end = re.search(r'relations\.? ?[—-]|variations\.? ?[—-]|nerves?\.? ?[—-]', desc[300:]); d = desc[:300 + end.start()] if end else desc[:1500]
    k = re.search(r'insert(?:ed|ion)', d)
    if not k: return d
    return d[:k.start()] if field == 'origin' else d[max(0, k.start() - 60):k.start() + 520]
def main():
    ev = json.loads(gzip.decompress((root / 'evidence.bin').read_bytes())); done = Counter(); left = []; new_rows = {}
    for m, (nv, a, o, i) in C.items():
        r = M[m]; old = list(r['nerve'])
        if nv:
            r['nerve'] = nv; r['unverified'].pop('nerve', None)
            if nv != old: r['status']['nerve'] = 'needs review'; r['audit']['nerve'] = {'sources': [], 'agree': 0, 'prior': 'needs review'}
        r['facts'] = {'action': a, 'origin': o, 'insertion': i}; r['core'] = 1
        for f in r['facts']: r['status'][f] = 'needs review'; r['audit'][f] = {'sources': [], 'agree': 0, 'prior': 'needs review'}; ev.pop(m + '|' + f, None)
    for m, r in M.items():
        desc = act = None
        for f in ('nerve', 'action', 'origin', 'insertion'):
            if r['status'].get(f) != 'needs review' or not (r['nerve'] if f == 'nerve' else r['facts'].get(f)): continue
            if desc is None: desc, act = sections(m)
            w = re.sub(r'\s+', ' ', (wiki.get(m, {}).get(f) or '')).lower(); hit, short = [], None
            if f == 'nerve':
                def nm(t, n): n = n.replace(' nerves', '').replace(' nerve', ''); return n in t or n.replace('fibular', 'peroneal') in t or (n == 'ventral rami of lumbar' and re.search(r'lumbar|l1|l2', t)) or (n == 'anterior interosseous' and 'anterior interosse' in t) or (n == 'spinal accessory' and 'accessory' in t)
                if w and all(nm(w, n) for n in r['nerve']): hit.append('Wikipedia')
            else:
                need = terms(f, r['facts'][f])
                if len(need) >= 1:
                    gt = part_of(f, desc, act)
                    if w and all(supports(f, k, w) for k in need): hit.append('Wikipedia')
                    if gt and all(supports(f, k, gt) for k in need): hit.append('Gray')
                    short = sorted(k for k in need if not supports(f, k, w + ' ' + gt))
            if hit:
                e = r['audit'].setdefault(f, {}); e.update(sources=['Wikipedia'] if 'Wikipedia' in hit else [], agree=int('Wikipedia' in hit), prior=e.get('prior', 'needs review'), text=hit)
                key = m + '|' + f; ev[key] = ('Gray 1918: ' + part_of(f, desc, act)[:1600] if 'Gray' in hit else 'Wikipedia: ' + wiki[m][f]); e['gray'] = key; r['status'][f] = 'MATCH'; done[f] += 1
            else: left.append((m, f, '; '.join(r['nerve']) if f == 'nerve' else r['facts'][f], ', '.join(short or []) or 'no text to compare'))
    # keep nerve lists and the review sheet in step
    for n in g['nerves']: g['nerves'][n] = sorted({x for x in g['nerves'][n] if n in M[x]['nerve']} | {x for x in M if n in M[x]['nerve']})
    need = {(m, f): (v, why) for m, f, v, why in left}; out = []
    for r in rows:
        k = (r['muscle'], r['field'])
        if k in need: v, why = need.pop(k); r['graph'] = v; r['status'] = 'needs review'; r['Gray check'] = 'not found: ' + why; out.append(r)
        elif r['field'] in ('nerve', 'action', 'origin', 'insertion') and M[r['muscle']]['status'].get(r['field']) != 'needs review':
            if r['status'] == 'MATCH' or r['muscle'] in C: pass
            else: continue
            if M[r['muscle']]['status'].get(r['field']) == 'verified': continue
            r['graph'] = '; '.join(M[r['muscle']]['nerve']) if r['field'] == 'nerve' else M[r['muscle']]['facts'].get(r['field'], ''); r['status'] = 'MATCH'; out.append(r)
        else: out.append(r)
    for (m, f), (v, why) in need.items(): out.append({**{k: '' for k in rows[0]}, 'muscle': m, 'field': f, 'graph': v, 'status': 'needs review', 'prior': 'rewritten', 'Wikipedia': (wiki.get(m, {}).get(f) or ''), 'Gray check': 'not found: ' + why})
    with cpath.open('w', newline='') as fh: w = csv.DictWriter(fh, rows[0].keys()); w.writeheader(); w.writerows(out)
    (root / 'graph.json').write_text(json.dumps(g, ensure_ascii=False, separators=(',', ':'))); (root / 'evidence.bin').write_bytes(gzip.compress(json.dumps(ev, ensure_ascii=False).encode(), mtime=0))
    print('newly checked', dict(done)); print('still open', len(left)); [print(' ', *x, sep=' | ') for x in left]
    for f in ('nerve', 'action', 'origin', 'insertion'): print(f, Counter(r['status'].get(f, 'missing') if (r['nerve'] if f == 'nerve' else r['facts'].get(f)) else 'missing' for r in M.values()))
def trial():
    """How often does a WRONG fact slip through? Give each muscle another muscle's fact from the same region."""
    import random; random.seed(4); tot = Counter(); bad = Counter(); ex = []
    for m, r in M.items():
        desc, act = sections(m); others = [x for x in M if M[x]['region'] == r['region'] and x != m]
        for f in ('action', 'origin', 'insertion'):
            mine = terms(f, r['facts'][f]); w = (wiki.get(m, {}).get(f) or '').lower(); gt = part_of(f, desc, act)
            for x in random.sample(others, 25):
                need = terms(f, M[x]['facts'][f])
                if not need or need <= mine: continue                # same or weaker claim: not a wrong fact
                tot[f] += 1
                if (w and all(supports(f, k, w) for k in need)) or (gt and all(supports(f, k, gt) for k in need)): bad[f] += 1; ex.append((m, f, M[x]['facts'][f]))
    print('wrong facts let through:', {f: f'{bad[f]}/{tot[f]} = {bad[f]/tot[f]:.0%}' for f in tot}); [print('  ', *e, sep=' | ') for e in random.sample(ex, 12)]
if __name__ == '__main__': trial() if len(sys.argv) > 3 else main()

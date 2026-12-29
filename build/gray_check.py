# Auto-check AI-written muscle facts against Gray's Anatomy 1918 (public domain, OCR text).
# For each muscle: find Gray's description, the next "Nerves. —" paragraph and the next "Actions. —"
# paragraph, then test whether our nerve / bones / movement words appear there.
# Verdicts are deliberately conservative: anything not clearly matched goes to human review.
import re, json, sys
from pathlib import Path
if len(sys.argv)!=3: raise SystemExit('Usage: gray_check.py OCR.txt output.json')
from ai_facts import F, F2, GRAY_SYN
ALL = {**F, **F2}

raw = open(sys.argv[1], encoding='utf-8', errors='ignore').read()
T = re.sub(r'\s+', ' ', raw.lower().replace('æ', 'ae').replace('ǣ', 'ae'))
T = T.replace('suppued', 'supplied').replace('supphed', 'supplied').replace('supplled', 'supplied').replace('suppHed'.lower(), 'supplied')
a = T.find('nerves. — the frontalis') - 20000   # start of Myology body text (after the contents pages)
b = T.find('the blood vascular system', a)         # start of Angiology
MY = T[a:b] if a > 0 and b > a else T
print('myology chars', len(MY), file=sys.stderr)

# Gray's 1918 (BNA) names for modern names
GN = {
 'internal oblique':['obliquus internus abdominis'],'lateral pterygoid':['pterygoideus externus'],'medial pterygoid':['pterygoideus internus'],
 'frontal belly of occipitofrontalis':['frontalis'],'occipital belly of occipitofrontalis':['occipitalis'],'corrugator supercilii':['corrugator'],
 'zygomaticus major':['zygomaticus'],'zygomaticus minor':['zygomatic head','quadratus labii superioris'],'levator labii superioris':['infraorbital head','quadratus labii superioris'],
 'levator labii superioris alaeque nasi':['angular head','quadratus labii superioris'],'levator anguli oris':['caninus'],'depressor anguli oris':['triangularis'],
 'depressor labii inferioris':['quadratus labii inferioris'],'auricular muscles':['auricularis'],'palatoglossus':['glossopalatinus'],
 'set of dorsal interossei of foot':['interossei dorsales','dorsal interossei'],'bulbospongiosus':['bulbocavernosus'],'superficial transverse perineal':['transversus perinaei superficialis'],
 'deep transverse perineal':['transversus perinaei profundus'],'external urethral sphincter':['sphincter urethrae membranaceae'],
 'straight part of cricothyroid':['cricothyreoideus'],'oblique part of cricothyroid':['cricothyreoideus'],'posterior crico-arytenoid':['cricoarytaenoideus posterior'],
 'lateral crico-arytenoid':['cricoarytaenoideus lateralis'],'transverse arytenoid':['arytaenoideus'],'oblique arytenoid':['arytaenoideus'],
 'thyro-arytenoid':['thyreoarytaenoideus'],'vocalis':['vocalis'],'thyrohyoid':['thyreohyoideus'],
 'abdominal part of pectoralis major':['pectoralis major'],'extensor digiti minimi':['extensor digiti quinti proprius','extensor digiti quinti'],
 'extensor indicis':['extensor indicis proprius','extensor indicis'],'extensor digitorum':['extensor digitorum communis'],
 'flexor digiti minimi brevis of hand':['flexor digiti quinti brevis'],'humeral head of pronator teres':['pronator teres'],'ulnar head of pronator teres':['pronator teres'],
 'lateral head of triceps brachii':['triceps brachii'],'long head of triceps brachii':['triceps brachii'],'medial head of triceps brachii':['triceps brachii'],
 'oblique head of adductor pollicis':['adductor pollicis'],'transverse head of adductor pollicis':['adductor pollicis'],'set of lumbricals of hand':['lumbricales'],
 'superficial head of flexor pollicis brevis':['flexor pollicis brevis'],'anconeus':['anconaeus','anconeus'],
 'adductor minimus':['adductor magnus'],'extensor hallucis brevis':['extensor digitorum brevis'],'flexor accessorius':['quadratus plantae'],
 'first lumbrical of foot':['lumbricales'],'second lumbrical of foot':['lumbricales'],'third lumbrical of foot':['lumbricales'],'fourth lumbrical of foot':['lumbricales'],
 'first plantar interosseous of foot':['interossei plantares','plantar interossei','interossei'],'second plantar interosseous of foot':['interossei plantares','plantar interossei','interossei'],'third plantar interosseous of foot':['interossei plantares','plantar interossei','interossei'],
 'gemellus inferior':['gemellus inferior'],'gemellus superior':['gemellus superior'],'gluteus medius':['glutaeus medius','gluteus medius'],
 'oblique head of adductor hallucis':['adductor hallucis'],'transverse head of adductor hallucis':['adductor hallucis'],'opponens digiti minimi of foot':['flexor digiti quinti brevis'],
 'tensor fasciae latae':['tensor fasciae latae'],
 'cervical rotator':['rotatores'],'thoracic rotator':['rotatores'],'lumbar rotator':['rotatores'],'pubococcygeus':['levator ani'],'puborectalis':['levator ani'],'iliococcygeus':['levator ani'],
 'external anal sphincter':['sphincter ani externus'],'digastric':['digastricus'],'mylohyoid':['mylohyoideus'],'geniohyoid':['geniohyoideus'],
 'sternothyroid':['sternothyreoideus'],'inferior pharyngeal constrictor':['constrictor pharyngis inferior'],'middle pharyngeal constrictor':['constrictor pharyngis medius'],
 'palatopharyngeus':['pharyngopalatinus'],'salpingopharyngeus':['salpingopharyngeus'],'uvular muscle':['musculus uvulae'],'tensor veli palatini':['tensor veli palatini'],
 'inferior oblique':['obliquus inferior'],'superior oblique':['obliquus superior'],'inferior rectus':['rectus inferior'],'superior rectus':['rectus superior'],
 'lateral rectus':['rectus lateralis'],'medial rectus':['rectus medialis'],'external intercostal muscle':['intercostales externi'],'internal intercostal muscle':['intercostales interni'],
 'innermost intercostal muscle':['intercostales interni'],'external oblique':['obliquus externus abdominis'],'set of levatores costarum breves':['levatores costarum'],
 'set of levatores costarum longi':['levatores costarum'],'iliocostalis thoracis':['iliocostalis dorsi'],'longissimus thoracis':['longissimus dorsi'],
 'spinalis':['spinalis dorsi'],'spinalis thoracis':['spinalis dorsi'],'semispinalis thoracis':['semispinalis dorsi'],'interspinalis thoracis':['interspinales'],
 'set of interspinales cervicis':['interspinales'],'set of interspinales lumborum':['interspinales'],'set of anterior cervical intertransversarii':['intertransversarii'],
 'set of posterior cervical intertransversarii':['intertransversarii'],'lateral lumbar intertransversarius':['intertransversarii'],'medial lumbar intertransversarius':['intertransversarii'],
 'inferior oblique part of longus colli':['longus colli'],'superior oblique part of longus colli':['longus colli'],'vertical intermediate part of longus colli':['longus colli'],
}
BONES = ['humerus','ulna','radius','scapula','clavicle','sternum','rib','vertebra','sacrum','coccyx','ilium','iliac','ischi','pubi','pubic','femur','tibia','fibula','patella',
 'calcaneus','metacarpal','metatarsal','phalanx','phalanges','hamate','capitate','trapezium','scaphoid','mandible','hyoid','occipital','temporal','mastoid','sphenoid','thyroid','cricoid',
 'arytenoid','epiglottis','palat','atlas','axis','olecranon','coronoid','epicondyle','trochanter','tuberosity','linea aspera','obturator','transverse process','spinous process','tongue','sclera','orbit','tendinous ring']
MOVES = ['flex','extend','extension','abduct','adduct','rotat','pronat','supinat','elevat','depress','protru','retract','compress','constrict','tens','stabil','close','open']
GALIAS = {'olecranon':['olecranon'],'phalanx':['phalanx','phalanges'],'tendinous ring':['tendinous ring','tendon of zinn','annulus'],'trapezium':['trapezium','greater multangular'],
 'scaphoid':['scaphoid','navicular'],'tibia':['tibia'],'fibula':['fibula'],'sclera':['sclera','bulb'],'tens':['tens','tense'],'mandible':['mandible','jaw'],'calcaneus':['calcaneus','os calcis'],
 'thyroid':['thyroid','thyreoid'],'linea aspera':['linea aspera'],'epicondyle':['epicondyle','condyle'],'atlas':['atlas'],'axis':['axis','epistropheus']}
def has(txt, w): return any(x in txt for x in GALIAS.get(w, [w]))
def find_all(names):
    hits = []
    for n in names:
        for m in re.finditer(re.escape(n), MY): hits.append(m.start())
    return sorted(hits)

out = {}
for m, (region, nerves, branch, action, origin, insertion) in ALL.items():
    names = GN.get(m, [re.sub(r'^set of ', '', m)])
    hits = find_all(names); src = MY
    if not hits:                                   # eye, pharynx and larynx muscles are described outside Myology
        src = T; hits = sorted(h.start() for n in names for h in re.finditer(re.escape(n), T))
    rec = {'gray_name': names[0], 'found': bool(hits), 'chapter': 'myology' if src is MY else 'other chapter'}
    if not hits:
        rec.update(nerve='NOT FOUND', action='NOT FOUND', origin='NOT FOUND', insertion='NOT FOUND'); out[m] = rec; continue
    # the muscle's own section = the mention followed by the richest anatomical description
    best = max(hits[:40], key=lambda h: sum(has(src[h:h + 2500], x) for x in BONES))
    desc = src[best:best + 2500]
    key = names[0].split()[0] if len(names[0].split()) == 1 else names[0]
    def para(tag):
        cands = []
        for h in hits[:40]:
            ks = [x for x in (src.find(tag + '. —', h), src.find(tag + '.—', h)) if x > 0]
            if ks and 0 < min(ks) - h < 30000: cands.append(min(ks))
        cands = sorted(set(cands))
        named = [k for k in cands if key in src[k:k + 1500]]          # paragraph that names this muscle
        after = [k for k in cands if k > best]
        k = (named or after or cands or [None])[0]
        return src[k:k + 1500] if k is not None else ''
    np_, ap = para('nerves'), para('actions')
    syn = [s for n in nerves for s in GRAY_SYN.get(n, [n.replace(' nerve', '')])]
    rec['nerve'] = 'MATCH' if np_ and any(s in np_ for s in syn) else ('NO MATCH' if np_ else 'NOT FOUND')
    rec['gray_nerve_text'] = np_[:300]
    for field, txt in (('origin', origin), ('insertion', insertion)):
        keys = [w for w in BONES if w in txt.lower()]
        got = [w for w in keys if has(desc, w)]
        rec[field] = 'MATCH' if keys and len(got) == len(keys) else ('PARTIAL' if got else ('NO KEY TERMS' if not keys else 'NO MATCH'))
    mv = [w for w in MOVES if w in action.lower()]
    got = [w for w in mv if has(ap + desc, w)]
    rec['action'] = 'MATCH' if mv and got else ('NO KEY TERMS' if not mv else 'NO MATCH')
    rec['passages']={'nerve':np_,'origin':desc,'insertion':desc,'action':ap+' '+desc}
    out[m] = rec
json.dump(out, open(sys.argv[2], 'w'), indent=1)
from collections import Counter
for f in ('nerve', 'origin', 'insertion', 'action'): print(f, dict(Counter(r[f] for r in out.values())))
print('not found:', [m for m, r in out.items() if not r['found']])

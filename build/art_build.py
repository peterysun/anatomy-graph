# Artery supply graph: muscle -> arteries (Wikipedia infobox + Wikidata P2286), artery -> parent (Wikidata P3261 + a few textbook trunk links).
import json,re,collections
G=json.load(open('/home/claude/studyapp/app/graph.json'));gm=set(G['muscles'])
SYN={'deep artery of thigh':'deep femoral artery','profunda femoris artery':'deep femoral artery','deep artery of arm':'profunda brachii artery','deep brachial artery':'profunda brachii artery',
     'anterior tibial artery':'anterior tibial artery','peroneal artery':'fibular artery','fibular artery':'fibular artery','arteria thoracica lateralis':'lateral thoracic artery',
     'thoracoacromial trunk':'thoracoacromial artery','celiac trunk':'celiac artery','ascending branch of the lateral circumflex femoral artery':'lateral circumflex femoral artery'}
syn=lambda a:SYN.get(a,a)
isart=lambda a:('arter' in a or 'trunk' in a or 'arch' in a) and not any(x in a for x in ('nerve','vein','disambiguation'))
w=json.load(open('/home/claude/audit/raw/wikidata_live.json'))['results']['bindings']
norm=lambda s:re.sub(r'\s+muscles?$','',s.lower().strip())
wd=collections.defaultdict(set)
for b in w:
    if not b['p']['value'].endswith('P2286'):continue
    for n in [norm(b['mLabel']['value'])]+[norm(x) for x in b.get('alt',{}).get('value','').split('|') if x]:
        if n in gm and isart(b['vLabel']['value'].lower()): wd[n].add(syn(b['vLabel']['value'].lower()));break
wk={m:set(syn(a) for a in v['arteries'] if isart(a)) for m,v in json.load(open('/home/claude/audit/raw/wiki_artery.json')).items()}
sup,src={},{}
for m in gm:
    a,b=wd.get(m,set()),wk.get(m,set())
    if a|b: sup[m]=sorted(a|b); src[m]='Wikidata + Wikipedia agree' if a&b else ('Wikidata' if a and not b else 'Wikipedia' if b and not a else 'Wikidata + Wikipedia (partly differ)')
tree={syn(a):syn(p) for a,p in json.load(open('/home/claude/audit/raw/wd_artery_tree.json'))}
TRUNK={'right subclavian artery':'brachiocephalic trunk','left subclavian artery':'arch of aorta','subclavian artery':'arch of aorta','axillary artery':'subclavian artery','brachial artery':'axillary artery',
 'radial artery':'brachial artery','ulnar artery':'brachial artery','profunda brachii artery':'brachial artery','external iliac artery':'common iliac artery','femoral artery':'external iliac artery',
 'deep femoral artery':'femoral artery','popliteal artery':'femoral artery','anterior tibial artery':'popliteal artery','posterior tibial artery':'popliteal artery','fibular artery':'posterior tibial artery',
 'dorsalis pedis artery':'anterior tibial artery','medial plantar artery':'posterior tibial artery','lateral plantar artery':'posterior tibial artery','common carotid artery':'arch of aorta',
 'external carotid artery':'common carotid artery','internal carotid artery':'common carotid artery','facial artery':'external carotid artery','maxillary artery':'external carotid artery',
 'superficial temporal artery':'external carotid artery','occipital artery':'external carotid artery','lingual artery':'external carotid artery','superior thyroid artery':'external carotid artery',
 'thyrocervical trunk':'subclavian artery','suprascapular artery':'thyrocervical trunk','transverse cervical artery':'thyrocervical trunk','vertebral artery':'subclavian artery',
 'internal thoracic artery':'subclavian artery','thoracoacromial artery':'axillary artery','lateral thoracic artery':'axillary artery','subscapular artery':'axillary artery',
 'thoracodorsal artery':'subscapular artery','circumflex scapular artery':'subscapular artery','posterior circumflex humeral artery':'axillary artery','anterior circumflex humeral artery':'axillary artery',
 'superior gluteal artery':'internal iliac artery','inferior gluteal artery':'internal iliac artery','obturator artery':'internal iliac artery','internal pudendal artery':'internal iliac artery',
 'internal iliac artery':'common iliac artery','common iliac artery':'abdominal aorta','lateral circumflex femoral artery':'deep femoral artery','medial circumflex femoral artery':'deep femoral artery','medial femoral circumflex artery':'deep femoral artery','posterior interosseous artery':'common interosseous artery','anterior interosseous artery':'common interosseous artery','common interosseous artery':'ulnar artery','recurrent interosseous artery':'posterior interosseous artery','intercostal arteries':'thoracic aorta','lateral sacral artery':'internal iliac artery','musculophrenic artery':'internal thoracic artery','inferior phrenic arteries':'abdominal aorta','palmar metacarpal artery':'deep palmar arch','deep palmar arch':'radial artery','superficial palmar arch':'ulnar artery',
 'perforating arteries':'deep femoral artery','superior epigastric artery':'internal thoracic artery','inferior epigastric artery':'external iliac artery','lumbar arteries':'abdominal aorta',
 'posterior intercostal arteries':'thoracic aorta','abdominal aorta':'thoracic aorta','thoracic aorta':'arch of aorta','descending aorta':'arch of aorta'}
for a,p in TRUNK.items(): tree.setdefault(a,p)
A={'supply':sup,'src':src,'parent':tree}
json.dump(A,open('/home/claude/studyapp/app/arteries.json','w'))
arts=set(a for s in sup.values() for a in s)
print('muscles',len(sup),'/',len(gm),' arteries',len(arts),' with parent',sum(a in tree for a in arts))
print('no parent:',sorted(a for a in arts if a not in tree)[:40])
print(collections.Counter(src.values()))

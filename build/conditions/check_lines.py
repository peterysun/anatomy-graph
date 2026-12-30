import re,json
A=json.load(open('/tmp/src/all.json'));X=json.load(open('/tmp/src/txt.json'))
SY={'yellow':'jaundice|icter','swollen':'swell|edema|enlarg','swell':'edema|enlarg|disten','swells':'edema|enlarg|inflam','stool':'stool|diarrh|melena|bowel movement','stools':'stool|diarrh|melena','urine':'urin|hematuria','short':'dyspnea|shortness|short','breath':'dyspnea|breath|inspir|respir','sight':'visi|visual','lung':'pulmon|lung','lungs':'pulmon|lung','belly':'abdom','kidney':'renal|kidney|nephr','liver':'hepat|liver','heart':'cardi|heart|ventric','skin':'cutan|skin|derm','numb':'numb|sensory|sensation|paresthes|anesthe','weak':'weak|pares|paraly','bone':'bone|osse|skelet','clot':'thromb|embol|clot','pus':'purul|pus','lump':'mass|nodul|lump','pressure':'pressure|hypertens|hypotens','fever':'fever|febrile','vomiting':'vomit|emesis','swallowing':'dysphag|swallow','droopy':'ptosis','pupil':'pupil|miosis|mydria','voice':'hoarse|voice|dysphon','walk':'gait|ambul|walk','brain':'brain|cereb|crani','fluid':'fluid|effusion|edema','tired':'fatig','tiredness':'fatig','scar':'fibro|scar','scars':'fibro|scar|adhes','narrow':'steno|narrow','blocks':'obstruct|occlu|block','blocked':'obstruct|occlu|block','squeezed':'compress','presses':'compress|imping','germs':'bacter|pathogen|organism','child':'child|pediat|infant','baby':'infant|neonat|newborn','groin':'groin|inguin','rash':'rash|erythem','eyes':'eye|ocul|orbit','stiff':'stiff|rigid'}
STOP=set('which their there these those than that this with from into when over more most often usually also after before other without about have each time both only them they then years weeks days hours first later under still makes make gives give goes come comes cannot does like same side sides grows starts starting called means mean look looks think points suggests suggest person people older young small large much well very down back away onto keep kept some many slowly suddenly sudden emergency hard'.split())
sc=[];n=0
for d in A:
    T=' '.join(' '.join(X[i]) for _,i in d['s']);t=T.lower()
    for part,ls in(('H',d['how']),('F',d['find']),('A',[d['apart']])):
        for l in ls:
            n+=1;ws=[w for w in re.findall(r"[a-z][a-z'-]{3,}",l.lower().replace('’',"'")) if w not in STOP]
            miss=[w for w in ws if not re.search(SY.get(w,re.escape(w[:max(4,min(6,len(w)-2))])),t)]
            nums=[x for x in re.findall(r'\d+(?:\.\d+)?',l) if not re.search(r'(?<![\d.])'+re.escape(x)+r'(?![\d])',T)]
            sc.append((len(miss)/max(1,len(ws)),nums,d['n'],part,l,miss))
bad=[x for x in sc if x[1] or x[0]>=.34]
print(n,'lines',len(bad),'to read')
for r,nu,a,p,l,m in bad:print(f'{a[:26]}|{p}|{l}| miss {",".join(m)} {nu or ""}')

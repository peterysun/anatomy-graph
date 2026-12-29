# Build the app's geometry + knowledge graph from verified data only.
import json,csv,re,gzip,base64,sys,numpy as np
sys.path.insert(0,'/home/claude/studyapp/build')
from ai_facts import F as AIF, F2 as AIF2, LARYNX
ORBIT={'superior branch of oculomotor nerve':'oculomotor nerve','inferior branch of oculomotor nerve':'oculomotor nerve','trochlear nerve':'trochlear nerve'}
APP='/home/claude/codexpkg/study_app_prebuild/atlas/app/'
D=json.load(open(APP+'body.json')); Z=np.load('decoded.npz')
pos,nor,idx=Z['pos'],Z['nor'],Z['idx']
norm=lambda n:re.sub(r'\b(right|left)\s+','',n.lower()).strip()
side=lambda n:'right' if ' right ' in f' {n.lower()} ' else ('left' if ' left ' in f' {n.lower()} ' else '')
OUT='/mnt/user-data/outputs/'
launch={r['muscle']:r for r in csv.DictReader(open(OUT+'launch_set.csv'))}
nerve={r['muscle']:r for r in csv.DictReader(open(OUT+'nerve_triangulated.csv'))}
fields={}
for r in csv.DictReader(open(OUT+'fields_triangulated.csv')): fields[(r['muscle'],r['field'])]=r
v2={r['muscle']:r for r in csv.DictReader(open(OUT+'muscle_facts_v2.csv'))}
SY=D['sys']
sel=[]  # (part index, kind, key)
for i,p in enumerate(D['parts']):
    s=SY[p['s']]
    if s=='bone': sel.append((i,'bone',None))
    elif s=='muscle' and (norm(p['n']) in launch or norm(p['n']) in AIF): sel.append((i,'muscle',norm(p['n'])))
    elif s=='muscle': sel.append((i,'ctx',None))   # context muscle: shown, not quizzed (facts unverified)
    elif s=='nervous' and norm(p['n']) in ORBIT: sel.append((i,'nerve',ORBIT[norm(p['n'])]))   # orbit nerves present in the source
    elif s=='airway' and norm(p['n']) in LARYNX: sel.append((i,'muscle',norm(p['n'])))   # larynx muscles filed under airway
P=[];I=[];N=[];parts=[];vo=0
for i,kind,key in sel:
    p=D['parts'][i]; v0,vc=p['v']; i0,ic=p['i']
    P.append(pos[v0:v0+vc]); N.append(nor[v0:v0+vc])
    I.append(idx[i0:i0+ic]-v0+vo)
    parts.append({'n':p['n'],'k':kind,'m':(key if kind!='nerve' else None),'nv':(key if kind=='nerve' else None),'side':side(p['n']),'v':[vo,vc],'i':[sum(len(x) for x in I[:-1]),ic],'c':p['c'],'r':p['r']})
    vo+=vc
# ---- sculpted muscles the source lacks (see sculpt.py) ----
import sculpt as SCU
lo_=np.array(D['lo']); sc_=D['sc']
import za_parts as ZP
ZMESH=set(ZP.MUS)   # these get a real Z-Anatomy mesh instead of the sculpt
def addpart(V,Nm,Fc,meta):
    global vo
    q=np.clip(np.round((V-lo_)/sc_*65535),0,65535).astype(np.uint16); nn=np.clip(np.round(Nm*127),-127,127).astype(np.int8)
    i0=sum(len(x) for x in I)
    P.append(q);N.append(nn);I.append(Fc.reshape(-1).astype(np.int64)+vo)
    meta.update({'v':[vo,len(q)],'i':[i0,Fc.size],'c':[round(float(x),1) for x in V.mean(0)],'r':float(np.linalg.norm(V-V.mean(0),axis=1).max())})
    parts.append(meta); vo+=len(q)
for name,sd,V,Nm,Fc in ZP.muscles():
    addpart(V,Nm,Fc,{'n':f"{sd.capitalize()} {name}",'k':'muscle','m':name,'za':1,'side':sd})
for name,sd,V,Nm,Fc in SCU.all_muscles():
    if name in ZMESH: continue
    q=np.clip(np.round((V-lo_)/sc_*65535),0,65535).astype(np.uint16); nn=np.clip(np.round(Nm*127),-127,127).astype(np.int8)
    i0=sum(len(x) for x in I)
    P.append(q);N.append(nn);I.append(Fc.reshape(-1)+vo)
    parts.append({'n':(f"{sd.capitalize()} {name}" if sd else name.capitalize())+" (sculpted)",'k':'muscle','m':name,'sc':1,'side':sd,
                  'v':[vo,len(q)],'i':[i0,Fc.size],'c':[round(float(x),1) for x in V.mean(0)],'r':float(np.linalg.norm(V-V.mean(0),axis=1).max())})
    vo+=len(q)
# ---- schematic nerves drawn from this body's own bone landmarks (see nerves.py) ----
import nerves as NRV
lo_=np.array(D['lo']); sc_=D['sc']
GN=set(json.load(open('../app/graph.json'))['nerves'])
ZN=set()
for g,sd,b,V,Nm,Fc in ZP.nerves(GN):
    ZN.add(g); addpart(V,Nm,Fc,{'n':(f"{sd.capitalize()} " if sd else '')+b[0].lower()+b[1:],'k':'nerve','m':None,'nv':g,'za':1,'side':sd})
# ---- arteries: every artery named in the supply graph and its ancestors (Z-Anatomy meshes) ----
AJ=json.load(open('../app/arteries.json'));want=set()
for s_ in AJ['supply'].values():
    for a in s_:
        x=a
        while x and x not in want: want.add(x); x=AJ['parent'].get(x)
GOT=set()
for key,sd,b,V,Nm,Fc in ZP.arteries(want):
    GOT.add(key); addpart(V,Nm,Fc,{'n':(f"{sd.capitalize()} " if sd else '')+b[0].lower()+b[1:],'k':'artery','m':None,'ar':key,'za':1,'side':sd})
print('arteries drawn',len(GOT),'of',len(want))
for name,sd,j,V,Nm,Fc in NRV.all_nerves():
    if name in ZN: continue
    q=np.clip(np.round((V-lo_)/sc_*65535),0,65535).astype(np.uint16); nn=np.clip(np.round(Nm*127),-127,127).astype(np.int8)
    i0=sum(len(x) for x in I)
    P.append(q);N.append(nn);I.append(Fc.reshape(-1)+vo)
    parts.append({'n':f"{sd.capitalize()} {name} (schematic)" if j==0 else f"{sd.capitalize()} {name}, branch {j} (schematic)",'k':'nerve','m':None,'nv':name,'side':sd,
                  'v':[vo,len(q)],'i':[i0,Fc.size],'c':[round(float(x),1) for x in V.mean(0)],'r':float(np.linalg.norm(V-V.mean(0),axis=1).max())})
    vo+=len(q)
P=np.concatenate(P);N=np.concatenate(N);I=np.concatenate(I).astype(np.uint32)
print('verts',len(P),'tris',len(I)//3,'parts',len(parts))
blob=P.astype('<u2').tobytes()+N.astype(np.int8).tobytes()+I.astype('<u4').tobytes()
gz=gzip.compress(blob,9); print('gz MB',len(gz)/1e6)
open('../app/geom.bin','wb').write(gz)
# ---- knowledge graph (only CONFIRMED facts are quiz-eligible) ----
def clean(s): return s.strip().rstrip('.')
G={'muscles':{},'nerves':{}}
for m,r in launch.items():
    nv=nerve[m]['agreed nerve'].strip()
    nvname=nv if nv.endswith('nerve') else nv+' nerve'
    rec={'name':m,'region':'upper limb' if r['upper limb']=='yes' else 'lower limb','nerve':nvname,'facts':{},'unverified':{}}
    for f in ['origin','insertion','action']:
        fr=fields.get((m,f))
        if fr and fr['verdict'].startswith('CONFIRMED'):
            rec['facts'][f]=clean(fr['Wikidata (CC0)'])
    a=v2.get(m,{}).get('artery','').strip()
    if a: rec['unverified']['blood supply']=a
    G['muscles'][m]=rec
    G['nerves'].setdefault(nvname,[]).append(m)
json.dump({'lo':D['lo'],'sc':D['sc'],'nv':len(P),'ni':len(I),'parts':parts},open('../app/parts.json','w'))
pass
from collections import Counter

print('facts',Counter(f for m in G['muscles'].values() for f in m['facts']))

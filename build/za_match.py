# Match Z-Anatomy bones to our BodyParts3D bones by name; fit a global similarity (Umeyama) on centroids.
import pickle,re,numpy as np
B,ZB=pickle.load(open('/home/claude/bones_pair.pkl','rb'))
def zkey(n):
    # 'Humerus.r' -> ('humerus','right'); skip landmark/origin pieces
    m=re.match(r'^([^().]+)\.(l|r)$',n)
    if m: return m.group(1).strip().lower(),{'l':'left','r':'right'}[m.group(2)]
    if '.' not in n and '(' not in n: return n.strip().lower(),''
    return None
ours={}
for n,V in B.items():
    s='right' if n.startswith('right ') else 'left' if n.startswith('left ') else ''
    base=re.sub(r'^(right|left) ','',n)
    ours[(base,s)]=V
pairs=[]
for n,V in ZB.items():
    k=zkey(n)
    if not k: continue
    base,s=k
    cands=[base, re.sub(r'^vertebra (\w+)$',lambda m:m.group(1).lower()+' vertebra',base)]
    for c in cands:
        if (c,s) in ours: pairs.append((n,(c,s))); break
def umeyama(X,Y):
    mx,my=X.mean(0),Y.mean(0); Xc,Yc=X-mx,Y-my
    U,S,Vt=np.linalg.svd(Yc.T@Xc/len(X)); d=np.sign(np.linalg.det(U@Vt)); D=np.diag([1,1,d])
    R=U@D@Vt; s=np.trace(np.diag(S)@D)/Xc.var(0).sum(); t=my-s*R@mx; return s,R,t
if __name__=='__main__':
    print(len(pairs)); print(pairs[:30])
    axial=[p for p in pairs if p[1][1]=='' or 'rib' in p[1][0]]
    X=np.array([ZB[a].mean(0) for a,b in axial]); Y=np.array([ours[b].mean(0) for a,b in axial])
    s,R,t=umeyama(X,Y); print('scale',s); print(np.round(R,3)); print(t)
    for a,b in pairs:
        e=np.linalg.norm(s*R@ZB[a].mean(0)+t-ours[b].mean(0))
        if e>25: print('off',a,b,round(e))
    pickle.dump((s,R,t,pairs),open('/home/claude/za_global.pkl','wb'))

"""Sharp single bones with their markings, for the bone-marking pages. Output: bones.bin, bones.json
Bones and the place of most markings: Z-Anatomy (CC BY-SA 4.0). Ethmoid: BodyParts3D (CC BY 4.0). Markings Z-Anatomy does not name are found from the shape here (see OWN).
Inputs not in this repo: /tmp/bm/bm.pkl (marking points per bone, from the Z-Anatomy skeleton file) and the file itself."""
import sys,json,gzip,re,pickle,numpy as np,trimesh
from pathlib import Path
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra,connected_components
H=Path(__file__).resolve().parent;R=H.parent;sys.path.insert(0,str(H))
import fbxread as FX, za_match as ZM
SRC="/home/claude/lluisv/z-anatomy/Z-Anatomy PC/Assets/Models/1.0 Models/SkeletalSystem100.fbx"
OUT,ZV=pickle.load(open('/tmp/bm/bm.pkl','rb'))
P=json.loads((R/'parts.json').read_text());g=gzip.decompress((R/'geom.bin').read_bytes());n=P['nv'];X=np.frombuffer(g,'<u2',n*3).reshape(-1,3)/65535*P['sc']+np.array(P['lo']);o=n*9;o+=(4-o%4)%4
IDX=None
for off in (n*9,n*9+1,n*9+2,n*9+3,n*11,n*11+2):
    if (len(g)-off)//4>=P['ni'] and off%4==0:
        q=np.frombuffer(g,'<u4',P['ni'],off)
        if q.max()<n: IDX=q;break
part={p['n'].lower():p for p in P['parts'] if p['k']=='bone'};V=lambda nm:X[part[nm]['v'][0]:sum(part[nm]['v'])]
# our bone name -> Z-Anatomy meshes
B={'Frontal bone':['Frontal bone'],'Occipital bone':['Occipital bone'],'Temporal bone':['Temporal bone.r'],'Sphenoid bone':['Sphenoid bone'],'Ethmoid bone':[],'Skull base':['Occipital bone','Temporal bone.r','Temporal bone.l','Sphenoid bone'],'Maxilla':['Maxilla.r'],'Mandible':['Mandible'],'Axis (C2)':['Axis (C2)'],
 'Cervical vertebra':['Vertebra C4'],'Thoracic vertebra':['Vertebra T8'],'Lumbar vertebra':['Vertebra L3'],'Sacrum':['Sacrum'],'Rib':['Sixth rib.r'],'Sternum':['Manubrium of sternum','Body of sternum','Xiphoid process'],'Clavicle':['Clavicle.r'],'Scapula':['Scapula.r'],'Humerus':['Humerus.r'],'Radius':['Radius.r'],'Ulna':['Ulna.r'],
 'Hip bone':['Hip bone.r'],'Femur':['Femur.r'],'Tibia':['Tibia.r'],'Fibula':['Fibula.r'],'Calcaneus':['Calcaneus.r']}
APP={'Vertebra C4':'fourth cervical vertebra','Vertebra T8':'eighth thoracic vertebra','Vertebra L3':'third lumbar vertebra','Axis (C2)':'axis','Manubrium of sternum':'manubrium'}
app=lambda z:APP.get(z) or ({'r':'right ','l':'left '}.get(z[-1],'') if z[-2]=='.' else '')+re.sub(r'\.[rl]$','',z).lower()
want={z for v in B.values() for z in v};MESH={nm:(np.array(v),np.array(t)) for nm,v,t in FX.meshes(SRC) if nm in want}
ax=[z for z in want if z[-2]!='.'];s0,R0,t0=ZM.umeyama(np.array([ZV[z].mean(0) for z in ax]),np.array([V(app(z)).mean(0) for z in ax]))
def fit(z):
    d=V(app(z));A=s0*ZV[z]@R0.T+t0;off=d.mean(0)-A.mean(0);A=A+off;tr=cKDTree(d);cur=A;Rr,t,s=np.eye(3),np.zeros(3),1.
    for _ in range(60):
        e,j=tr.query(cur);k=e<=np.percentile(e,90);s,Rr,t=ZM.umeyama(A[k],d[j[k]]);cur=s*A@Rr.T+t
    return lambda p:s*((s0*np.asarray(p)@R0.T+t0)+off)@Rr.T+t
F={z:fit(z) for z in want if 'Temporal' not in z};F['Temporal bone.r']=F['Temporal bone.l']=F['Occipital bone']   # ours is a different shape: place it beside its neighbour
def refine(v,f,goal=7000,torn=False):
    m=trimesh.Trimesh(v,f,process=True,merge_norm=True,merge_tex=True);m.merge_vertices(digits_vertex=3);m.update_faces(m.nondegenerate_faces());m.update_faces(m.unique_faces());m.remove_unreferenced_vertices()
    base=cKDTree(m.vertices);span=float(np.median(m.edges_unique_length))
    while len(m.vertices)*4<goal*2.6:
        try:a,b=trimesh.remesh.subdivide_loop(m.vertices,m.faces,1)
        except Exception as e:a,b=trimesh.remesh.subdivide(m.vertices,m.faces);print('   plain split',e)
        old=len(m.vertices);far=base.query(a)[0]>2.5*span;h=np.where(far[:old])[0];a[h]=m.vertices[h];far[h]=False   # smoothing throws a corner away where the surface is torn: put it back
        if far.any():
            e=np.concatenate([b[:,[0,1]],b[:,[1,2]],b[:,[2,0]]]);e=np.r_[e,e[:,::-1]]
            for x in np.where(far)[0]:
                q=e[e[:,0]==x,1];q=q[(q<old)];a[x]=a[q].mean(0) if len(q) else base.data[0]
        m=trimesh.Trimesh(a,b,process=True)
    if torn:                                  # drop the slivers left across a torn surface
        t=m.triangles;L_=np.linalg.norm(t-np.roll(t,1,1),axis=2);m.update_faces(~((L_.max(1)>7*np.median(L_))&(L_.max(1)>9*np.minimum(L_.min(1),2*m.area_faces/L_.max(1)))));m.remove_unreferenced_vertices()
    m.fix_normals(multibody=True);keep=None
    if goal>1:                                # small even triangles, so a marking's edge is clean; shading still comes from the smooth surface
        a,b,ix=trimesh.remesh.subdivide_to_size(m.vertices,m.faces,4.5,max_iter=12,return_index=True)
        fo=np.zeros(len(a),int);fo[b.ravel()]=np.repeat(ix,3);bc=np.clip(trimesh.triangles.points_to_barycentric(m.triangles[fo],a),0,1);nn=(m.vertex_normals[m.faces[fo]]*bc[...,None]).sum(1);nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
        q,first,inv=np.unique(np.round(a,3),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();b=inv[b];b=b[(b[:,0]!=b[:,1])&(b[:,1]!=b[:,2])&(b[:,0]!=b[:,2])];m=trimesh.Trimesh(a[first],b,process=False);keep=nn[first]
    else:keep=np.array(m.vertex_normals)
    f=m.faces;c=m.triangles_center;q=((c-c.min(0))/np.ptp(m.vertices,0).max()*63).astype(int);key=np.zeros(len(f),int)   # neighbours next to each other, so the file packs small
    for i in range(6):
        for j in range(3):key|=((q[:,j]>>i)&1)<<(3*i+j)
    f=f[np.argsort(key,kind='stable')];u,first=np.unique(f.ravel(),return_index=True);od=u[np.argsort(first)];new=np.empty(len(m.vertices),int);new[od]=np.arange(len(od));return trimesh.Trimesh(m.vertices[od],new[f],vertex_normals=keep[od],process=False)
BONE={}
for name,zs in B.items():
    if name=='Skull base':ms=[refine(F['Occipital bone'](MESH[z][0]),MESH[z][1],1) for z in zs]
    elif zs:ms=[refine(F[z](MESH[z][0]),MESH[z][1],7000 if len(zs)==1 else 3000,name in('Occipital bone','Thoracic vertebra')) for z in zs]
    else:p=part['ethmoid'];ms=[refine(X[p['v'][0]:sum(p['v'])],IDX[p['i'][0]:sum(p['i'])].reshape(-1,3)-p['v'][0])]
    m=ms[0] if len(ms)==1 else trimesh.Trimesh(np.concatenate([x.vertices for x in ms]),np.concatenate([x.faces+sum(len(y.vertices) for y in ms[:i]) for i,x in enumerate(ms)]),vertex_normals=np.concatenate([x.vertex_normals for x in ms]),process=False)
    BONE[name]=m
PT={}
for b,nm,p,d in OUT:
    if b in want:
        k=next(k for k,v in B.items() if b in v);PT[(k,nm.strip('()'))]=(F[b](p),d*s0)
exec((H/'marks_list.py').read_text())
gr={}
def graph(b):
    if b not in gr:
        m=BONE[b];e=m.edges_unique;l=m.edges_unique_length;N=len(m.vertices);gr[b]=coo_matrix((np.r_[l,l],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(N,N)).tocsr()
    return gr[b]
def near(b,p):return int(cKDTree(BONE[b].vertices).query(p)[0:2][1])
def geo(b,src):
    g=graph(b);d=dijkstra(g,indices=src,min_only=True) if len(np.atleast_1d(src))>1 else dijkstra(g,indices=int(np.atleast_1d(src)[0]));return d
def path(b,ps):
    g=graph(b);out=[]
    for a,c in zip(ps,ps[1:]):
        i,j=near(b,a),near(b,c);d,pr=dijkstra(g,indices=i,return_predecessors=True);k=j
        while k!=i and k>=0:out.append(k);k=pr[k]
        out.append(i)
    return np.unique(out)
def ease(b,w,k):                              # even out ragged edges
    g=graph(b).copy();g.data[:]=1;n=np.asarray(g.sum(1)).ravel()
    for _ in range(k):w=.5*w+.5*(g@w)/np.maximum(n,1)
    return w
DIR=[(y*np.pi/12,p) for y in range(-12,12) for p in (-1.35,-.9,-.45,.1,.45,.9,1.35)]
def look(b,w,hole):
    m=BONE[b];v,nn=m.vertices,m.vertex_normals;s=np.where(w>.3)[0];best=None
    for y,p in DIR:
        cp=np.cos(p);d=np.array([cp*np.sin(y),-cp*np.cos(y),np.sin(p)]);r=np.array([np.cos(y),np.sin(y),0]);u=np.cross(d,r);cell=2.2 if np.ptp(v,0).max()>120 else 1.6
        a=np.floor(np.c_[v@r,v@u]/cell).astype(int);z=v@d;front={}
        key=a[:,0]*100003+a[:,1];od=np.argsort(z);top=dict(zip(key[od].tolist(),z[od].tolist()))
        vis=np.array([z[i]>top[int(key[i])]-3.0 for i in s]);face=np.clip(nn[s]@d,0,1);q=(w[s]*vis*(face if not hole else .35+.65*face)).sum()/w[s].sum()-.20*abs(p)-.012*abs(y)*(abs(p)<1.2)-.05*(abs(np.sin(2*y))>.1)
        if best is None or q>best[0]:best=(q,y,p)
    return best
rows,pos,nor,idx,ids,wts,bones=[],[],[],[],[],[],{};nv=ni=nm_=0
for b,m in BONE.items():
    v=m.vertices;bones[b]={'v':[nv,len(v)],'i':[ni,m.faces.size],'c':np.round((v.min(0)+v.max(0))/2,1).tolist(),'r':round(float(np.linalg.norm(np.ptp(v,0))/2),1),'p':[p['n'] for p in P['parts'] if p['n'].lower() in ([app(z) for z in B[b]] or ['ethmoid'])]}
    pos.append(v);nor.append(m.vertex_normals);idx.append(m.faces);
    for name,spec in MARKS[b].items():
        w=np.clip(spec['f'](b),0,1);w=ease(b,w,spec.get('ease',4));s=np.where(w>.04)[0]
        if len(s)<4:print('EMPTY',b,name,len(s));continue
        q=look(b,w,spec.get('hole'));vw=spec.get('view') or q[1:]
        rows.append({'n':name,'b':b,'at':[nm_,len(s)],'c':np.round((v[s]*w[s,None]).sum(0)/w[s].sum(),1).tolist(),'r':round(float(np.linalg.norm(v[s]-v[s].mean(0),axis=1).max()),1),'y':round(float(vw[0]),2),'p':round(float(vw[1]),2)})
        ids.append(s);wts.append(np.round(w[s]*255));nm_+=len(s)
        if q[0]<.25 and not spec.get('view'):print('hard to see',b,name,round(q[0],2))
    nv+=len(v);ni+=m.faces.size
pos=np.concatenate(pos);lo=pos.min(0);sc=float(np.ptp(pos,0).max());q=np.round((pos-lo)/sc*65535).astype('<u2');nr=np.round(np.concatenate(nor)*127).astype('i1');ii=np.concatenate(idx).astype('<u2');assert max(len(m.vertices) for m in BONE.values())<65536
d16=lambda a:np.diff(a.astype(int),axis=0,prepend=0).astype('<i8').astype('<u2').T.tobytes()   # each number is stored as the step from the one before
blob=d16(q)+nr.T.tobytes();blob+=b'\0'*(len(blob)%2)+d16(ii)+np.concatenate(ids).astype('<u2').tobytes()+np.concatenate(wts).astype('u1').tobytes()
(R/'bones.bin').write_bytes(gzip.compress(blob,9,mtime=0));(R/'bones.json').write_text(json.dumps({'lo':np.round(lo,3).tolist(),'sc':round(sc,4),'nv':nv,'ni':ni,'nm':nm_,'bones':bones,'marks':rows},separators=(',',':')))
print(len(BONE),'bones',nv,'points',ni//3,'triangles',len(rows),'markings',(R/'bones.bin').stat().st_size,'bytes')

# What each marking covers on its bone. Distances in mm. Right side; x is negative to the right, y is negative to the front, z is up.
Z=lambda b,k:PT[(b,k)][0]
soft=lambda d,r:np.clip((r-d)/(r*.22)+.0,0,1)
def spot(k,r,nl=None):                       # a patch along the surface around a named point
    def f(b):
        i=near(b,Z(b,k) if isinstance(k,str) else k(b));w=soft(geo(b,i),r)
        if nl is not None:
            m=BONE[b];nn=m.vertex_normals;d=geo(b,i);a=nn[d<max(4,r*.3)].mean(0);a/=np.linalg.norm(a);w=w*np.clip((nn@a-nl)/.15,0,1)
        return w
    return {'f':f}
def rim(k,r,view=None):                      # a hole: colour the edge all round it
    def f(b):
        p=Z(b,k) if isinstance(k,str) else k(b);return soft(np.linalg.norm(BONE[b].vertices-p,axis=1),r+(PT[(b,k)][1] if isinstance(k,str) else 0))
    return {'f':f,'hole':True,'view':view}
def line(ks,r):
    return {'f':lambda b:soft(geo(b,path(b,[Z(b,k) if isinstance(k,str) else k(b) for k in ks])),r)}
def ball(k,r0,over=1.12):                    # a round head: fit a ball to it
    def f(b):
        v=BONE[b].vertices;p=Z(b,k);s=v[np.linalg.norm(v-p,axis=1)<r0]
        A=np.c_[2*s,np.ones(len(s))];c=np.linalg.lstsq(A,(s**2).sum(1),rcond=None)[0];R_=np.sqrt(c[3]+c[:3]@c[:3]);d=np.abs(np.linalg.norm(v-c[:3],axis=1)-R_);w=np.clip((over*1.6-d)/1.,0,1)*(np.linalg.norm(v-p,axis=1)<R_*1.75);return w
    return {'f':f}
def zone(fn,view=None,hole=False):return {'f':fn,'view':view,'hole':hole}
def ext(ax,sign):return lambda b:BONE[b].vertices[np.argmax(BONE[b].vertices[:,ax]*sign)]
def pick(cond,score):                        # the point that scores highest among those that pass
    def f(b):
        v=BONE[b].vertices;u=(v-v.min(0))/np.ptp(v,0);c=cond(u,v);return v[np.where(c)[0][np.argmax(score(v)[c])]]
    return f
UP=(0.,1.4);BELOW=(0.,-1.4);LAT=(-1.57,.05);MED=(1.57,.1);FRONT=(0.,.1);BACK=(3.14,.1)
def front(d,a,b_):                           # the surface point facing direction d nearest to the picture position a (right), b (up)
    d=np.array(d,float);d/=np.linalg.norm(d)
    def f(b):
        v=BONE[b].vertices
        if abs(d[2])>.9:q=np.c_[v[:,0],v[:,1]]
        elif abs(d[0])>.9:q=np.c_[v[:,1],v[:,2]]
        else:q=np.c_[v[:,0],v[:,2]]
        e=np.linalg.norm(q-[a,b_],axis=1);c=np.where(e<max(2.2,e.min()+.01))[0];return v[c[np.argmax(v[c]@d)]]
    return f
def ring(k,axis,far,r,view=None,deep=9):     # the edge of a hole: nearest bone in every direction round its middle
    ax_=np.array(axis,float);ax_/=np.linalg.norm(ax_);e1=np.cross(ax_,[0,0,1.] if abs(ax_[2])<.9 else [1.,0,0]);e1/=np.linalg.norm(e1);e2=np.cross(ax_,e1)
    def f(b):
        v=BONE[b].vertices;p=np.array(k if not isinstance(k,str) else Z(b,k),float)
        for _ in range(6):
            q=v-p;h=q@ax_;x,y=q@e1,q@e2;rr=np.hypot(x,y);t=((np.arctan2(y,x)+np.pi)/(2*np.pi)*40).astype(int)%40;ok_=(np.abs(h)<deep)&(rr<far);got=[]
            for j in range(40):
                c=np.where(ok_&(t==j))[0]
                if len(c):got.append(c[np.argmin(rr[c])])
            p=p+.7*((v[got].mean(0)-p)-((v[got].mean(0)-p)@ax_)*ax_)
        return soft(geo(b,np.unique(got)),r)
    return {'f':f,'hole':True,'view':view}
def band(k,axis,half,far,view=None):         # all the way round a bone
    def f(b):
        v=BONE[b].vertices;p=np.array(Z(b,k) if isinstance(k,str) else k(b));a=np.array(axis(b) if callable(axis) else axis,float);a/=np.linalg.norm(a);return np.clip((half-np.abs((v-p)@a))/1.5+.5,0,1)*(np.linalg.norm(v-p,axis=1)<far)
    return {'f':f,'view':view}
def middle(k,r0):                            # centre and radius of a round head
    def f(b):
        v=BONE[b].vertices;p=Z(b,k);s=v[np.linalg.norm(v-p,axis=1)<r0];c=np.linalg.lstsq(np.c_[2*s,np.ones(len(s))],(s**2).sum(1),rcond=None)[0];return c[:3],float(np.sqrt(c[3]+c[:3]@c[:3])),p
    return f
def head(k,r0,cut,tol=3.,view=None):
    def f(b):
        c,R_,p=middle(k,r0)(b);v=BONE[b].vertices;u=(p-c)/np.linalg.norm(p-c);h=(v-c)@u/R_;return np.clip((tol-np.abs(np.linalg.norm(v-c,axis=1)-R_))+.5,0,1)*np.clip((h-cut)/.08+.5,0,1)
    return {'f':f,'view':view}
def ridge(ax_,sign,lo_,hi_,r,view=None):     # a long edge: the furthest point at each height
    def f(b):
        v=BONE[b].vertices;u=(v[:,2]-v[:,2].min())/np.ptp(v[:,2]);got=[]
        for t in np.linspace(lo_,hi_,40):
            c=np.where(np.abs(u-t)<.012)[0]
            if len(c):got.append(c[np.argmax(v[c,ax_]*sign)])
        return soft(geo(b,path(b,[v[i] for i in got[::4]])),r)
    return {'f':f,'view':view}
off=lambda k,*d:(lambda b:Z(b,k)+np.array(d))
well=lambda x,y,r,top:(lambda b:soft(np.hypot(BONE[b].vertices[:,0]-x,BONE[b].vertices[:,1]-y),r)*(BONE[b].vertices[:,2]<top))
UPARM=np.array([.76,.30,.57])
def arm(b):                                  # the ball of the shoulder faces in, back and up
    v=BONE[b].vertices;t=v[:,2]>v[:,2].max()-45;q=v[t][np.argmax(v[t]@UPARM)];s=v[np.linalg.norm(v-q,axis=1)<17];c=np.linalg.lstsq(np.c_[2*s,np.ones(len(s))],(s**2).sum(1),rcond=None)[0];R_=float(np.sqrt(c[3]+c[:3]@c[:3]));return c[:3],R_,(v-c[:3])@UPARM/R_,np.linalg.norm(v-c[:3],axis=1)
box=lambda cond:(lambda b:cond(BONE[b].vertices,BONE[b].vertex_normals).astype(float))
MARKS={
'Frontal bone':{'Supraorbital foramen':spot('Supra-orbital notch',5),'Supraorbital margin':line(['Zygomatic process of frontal bone','Frontal part of orbital margin','Supra-orbital notch'],3.5)},
'Occipital bone':{'Foramen magnum':ring('Foramen magnum',(0,0,1),30,4,BELOW),'Occipital condyle':dict(spot('Occipital condyle',10),view=(0.,-1.2)),'External occipital protuberance':spot('External occipital protuberance',9),'Hypoglossal canal':rim('Hypoglossal canal',4.5)},
'Temporal bone':{'Mastoid process':dict(spot('Mastoid process',15),view=(-1.4,-.25)),'Styloid process of the temporal bone':dict(spot('Styloid process of temporal bone',16),view=LAT),'External acoustic meatus':dict(rim(front((-1,0,0),-84,1503),7.5),view=(-1.5,-.05)),'Mandibular fossa':dict(spot(front((0,0,-1),-50,-99),8),view=(0.,-1.3)),'Zygomatic process':zone(box(lambda v,n:(v[:,1]<-107)&(v[:,2]<1510)&(v[:,0]<-54)),LAT),'Internal acoustic meatus':ring((-31,-78,1506),(1,0,0),7,3,(1.3,.1),8),'Carotid canal':ring((-32,-82,1496),(0,0,1),7,2.2,BELOW,7)},
'Sphenoid bone':{'Sella turcica':zone(lambda b:soft(geo(b,near(b,Z(b,'Hypophysial fossa'))),10),(0.,1.2)),'Optic canal':rim('Optic canal',3),'Greater wing':spot('Temporal surface of greater wing',20,.0),'Lesser wing':dict(spot('Lesser wing',15),view=(0.,1.2)),'Foramen ovale':dict(rim('Foramen ovale',2.6),view=(0.,1.35)),'Foramen rotundum':rim('Foramen rotundum',2.6),'Foramen spinosum':dict(rim('Foramen spinosum',2.2),view=(0.,1.35))},
'Ethmoid bone':{'Crista galli':zone(box(lambda v,n:(np.abs(v[:,0]+.7)<2.6)&(v[:,2]>1525)&(v[:,1]>-158)),(-.35,.4)),'Cribriform plate':zone(box(lambda v,n:(np.abs(v[:,0]+.7)>1.6)&(np.abs(v[:,0]+.7)<6)&(v[:,2]>1516)&(v[:,2]<1527)&(n[:,2]>.35)&(v[:,1]<-126)&(v[:,1]>-157)),UP),'Perpendicular plate':zone(box(lambda v,n:(np.abs(v[:,0]+.7)<2.2)&(v[:,2]<1517)),(0.,-.35)),'Middle nasal concha':zone(box(lambda v,n:(np.abs(v[:,0]+.7)>2.4)&(np.abs(v[:,0]+.7)<11)&(v[:,2]<1506)),(0.,-.35))},
'Skull base':{'Jugular foramen':zone(well(-34,-75.5,7.5,1501),(0.,-1.45),True),'Foramen lacerum':zone(well(-13,-95.5,5.5,1512),(0.,-1.45),True)},
'Maxilla':{'Infraorbital foramen':dict(spot(front((0,-1,0),-28,1492),4.5),view=(-.2,-.1)),'Palatine process':zone(box(lambda v,n:(v[:,0]>-15)&(v[:,2]<1490)&(v[:,1]>-171)&(n[:,2]<-.35)&(v[:,1]<-140)),BELOW)},
'Mandible':{'Mental foramen':dict(rim('Mental foramen',3.6),view=(-.8,.05)),'Mental protuberance':dict(spot(front((0,-1,0),-.6,1430),11),view=FRONT),'Mandibular condyle':zone(box(lambda v,n:(v[:,2]>1493)&(v[:,1]>-104)&(v[:,0]<0)),(-1.1,.25)),'Coronoid process of the mandible':zone(box(lambda v,n:(v[:,2]>1480)&(v[:,1]<-122)&(v[:,0]<0)),(-1.3,.15)),'Ramus of the mandible':zone(box(lambda v,n:(v[:,2]>1450)&(v[:,2]<1485)&(v[:,1]>-132)&(v[:,0]<0)),(-1.4,.05))},
'Axis (C2)':{'Dens':dict(spot('Apex of dens axis',14),view=FRONT)},
'Cervical vertebra':{'Transverse foramen':ring('Foramen transversarium',(0,0,1),7,2.4,UP,6)},
'Thoracic vertebra':{'Superior costal facet':spot('Superior costal facet',5.5),'Transverse costal facet':spot('Transverse costal facet',5.5)},
'Lumbar vertebra':{'Vertebral body':zone(lambda b:np.clip((Z(b,'Pedicle of vertebral arch')[1]-5-BONE[b].vertices[:,1])/2,0,1),(-.6,.35)),'Vertebral foramen':ring('Vertebral foramen',(0,0,1),18,4,UP,8),'Pedicle':dict(spot('Pedicle of vertebral arch',7),view=(1.57,.1)),'Lamina':dict(spot('Lamina of vertebral arch',9),view=(3.0,.2)),'Transverse process':dict(spot('Transverse process',18),view=(-2.8,.3)),'Spinous process':dict(spot('Spinous process',21),view=(-1.9,.15)),'Superior articular process':spot('Superior articular process of vertebra',10),'Inferior articular process':spot('Inferior articular facet of vertebra',11)},
'Sacrum':{'Sacral promontory':dict(spot('Promontory',14),view=(0.,.35)),'Sacral foramina':ring('Anterior sacral foramina',(0,-1,.4),11,3,FRONT,10)},
'Rib':{'Head of the rib':spot('Head of rib',12),'Tubercle of the rib':spot('Tubercle of rib',7),'Costal groove':spot('Costal groove',26,.2)},
'Sternum':{'Jugular notch':dict(spot(pick(lambda u,v:(np.abs(v[:,0]-v[:,0].mean())<2)&(u[:,2]>.75),lambda v:v[:,2]),12),view=(0.,.25)),'Sternal angle':dict(spot('Sternal angle',15,.1),view=FRONT)},
'Clavicle':{'Sternal end':dict(spot('Sternal end',22),view=(0.,.8)),'Acromial end':dict(spot('Acromial end',26),view=(0.,.8))},
'Scapula':{'Spine of the scapula':dict(line(['Spine of scapula','Deltoid tubercle'],9),view=BACK),'Acromion':dict(spot('Acromion',21),view=(-2.6,.45)),'Coracoid process':dict(spot('Coracoid process',22),view=(-.5,.1)),'Glenoid cavity':spot('Glenoid fossa',20,.5),'Supraspinous fossa':dict(spot('Supraspinous fossa',42,.15),view=(3.14,.7)),'Infraspinous fossa':dict(spot('Infraspinous fossa',62,.35),view=BACK),'Subscapular fossa':dict(spot('Subscapular fossa',66,.35),view=(.4,.05)),'Medial border':ridge(0,1,.06,.92,6,(2.9,.1)),'Lateral border':ridge(0,-1,.05,.6,6,(-2.6,.05)),'Inferior angle':dict(spot('Inferior angle of scapula',17),view=BACK),'Superior angle':dict(spot('Superior angle of scapula',14),view=BACK),'Scapular notch':dict(rim('Scapular notch',6),view=(.1,.2))},
'Humerus':{'Head of the humerus':zone(lambda b:(lambda c,R_,h,d:np.clip(4.5-np.abs(d-R_),0,1)*np.clip((h-.02)/.08+.5,0,1))(*arm(b)),(1.2,.3)),'Greater tubercle':spot('Greater tubercle',16),'Lesser tubercle':spot('Lesser tubercle',10),'Anatomical neck':zone(lambda b:(lambda c,R_,h,d:np.clip((3.4-np.abs(h+.12)*R_)/1.5+.5,0,1)*(d<R_*1.45))(*arm(b)),(.9,.1)),'Surgical neck':band('Surgical neck of humerus',(0,0,1),7,60,FRONT),'Intertubercular groove':dict(line(['Intertubercular sulcus',off('Intertubercular sulcus',2,2,-30)],5),view=(-.35,.1)),'Deltoid tuberosity':spot('Deltoid tuberosity',20),'Radial groove':dict(spot('Radial groove',22),view=(-2.6,.05)),'Capitulum':dict(ball('Capitulum of humerus',9),view=(-.15,-.1)),'Trochlea':dict(spot('Trochlea of humerus',15),view=(.1,-.15)),'Coronoid fossa':dict(spot('Coronoid fossa',8),view=FRONT),'Olecranon fossa':dict(spot('Olecranon fossa',11),view=BACK),'Medial epicondyle':dict(spot('Medial epicondyle of humerus',13),view=(.5,.05)),'Lateral epicondyle':dict(spot('Lateral epicondyle of humerus',10),view=(-.9,.05))},
'Radius':{'Head of the radius':dict(zone(box(lambda v,n:v[:,2]>v[:,2].max()-10)),view=(0.,.25)),'Neck of the radius':band(lambda b:BONE[b].vertices[np.argmax(BONE[b].vertices[:,2])]-[0,0,18],(0,0,1),5.5,25,(0.,.1)),'Radial tuberosity':spot('Radial tuberosity',11),'Styloid process of the radius':dict(spot('Radial styloid process',12),view=(-.5,.0)),'Ulnar notch':spot('Ulnar notch',7)},
'Ulna':{'Olecranon':dict(spot('Olecranon',19),view=(-2.2,.1)),'Coronoid process of the ulna':dict(spot('Coronoid process of ulna',11),view=(-.6,.15)),'Trochlear notch':spot('Trochlear notch',14),'Radial notch':spot('Radial notch',7),'Head of the ulna':spot('Head of ulna',12),'Styloid process of the ulna':dict(spot('Ulnar styloid process',6),view=(2.6,.0))},
'Hip bone':{'Acetabulum':dict(spot('Acetabulum',38,-.75),view=(-.95,-.1)),'Obturator foramen':ring('Obturator foramen',(-.75,-.65,-.1),30,7,(-.75,-.1),22),'Iliac crest':dict(line(['Anterior superior iliac spine','Iliac tubercle','Iliac crest','Posterior superior iliac spine'],9),view=(1.4,.3)),'Anterior superior iliac spine':dict(spot('Anterior superior iliac spine',13),view=(-.6,.1)),'Anterior inferior iliac spine':dict(spot('Anterior inferior iliac spine',12),view=(-.5,.1)),'Posterior superior iliac spine':dict(spot('Posterior superior iliac spine',13),view=(-2.5,.1)),'Greater sciatic notch':dict(spot('Greater sciatic notch',22),view=(-2.0,.0)),'Lesser sciatic notch':dict(spot('Lesser sciatic notch',11),view=(-2.2,.0)),'Ischial spine':dict(spot('Ischial spine',11),view=(1.9,.05)),'Ischial tuberosity':dict(spot('Ischial tuberosity',23),view=(-2.6,-.15)),'Pubic symphysis surface':dict(spot('Symphysial surface of pubis',19,.4),view=(1.3,.0)),'Pubic tubercle':spot('Pubic tubercle',9),'Auricular surface':dict(spot('Auricular surface of ilium',27,.35),view=(1.57,.05)),'Iliac fossa':dict(spot('Iliac fossa',45,.55),view=(.8,.3))},
'Femur':{'Head of the femur':head('Head of femur',28,-.45,3.5,(.6,.2)),'Fovea capitis':spot('Fovea for ligament of head of femur',6),'Neck of the femur':band('Neck of femur',lambda b:middle('Head of femur',28)(b)[0]-Z(b,'Neck of femur')*np.array([1,1,1]) if False else np.array([.72,0,.69]),9,40,(.0,.15)),'Greater trochanter':dict(spot('Greater trochanter',28),view=(-1.0,.15)),'Lesser trochanter':dict(spot('Lesser trochanter',13),view=(2.6,.0)),'Intertrochanteric line':dict(line([off('Intertrochanteric line',-14,0,16),'Intertrochanteric line',off('Intertrochanteric line',11,0,-22)],5),view=(-.1,.05)),'Intertrochanteric crest':dict(line([off('Intertrochanteric crest',-9,0,17),'Intertrochanteric crest',off('Intertrochanteric crest',8,0,-14)],5),view=BACK),'Gluteal tuberosity':dict(spot('Gluteal tuberosity',20),view=(-2.7,.05)),'Linea aspera':ridge(1,1,.36,.72,5.5,(3.0,.05)),'Medial condyle of the femur':dict(spot('Medial condyle of femur',27),view=(2.9,-.45)),'Lateral condyle of the femur':dict(spot('Lateral condyle of femur',27),view=(-2.9,-.45)),'Medial epicondyle of the femur':dict(spot('Medial epicondyle of femur',12),view=(1.3,.05)),'Lateral epicondyle of the femur':dict(spot('Lateral epicondyle of femur',12),view=(-1.3,.05)),'Adductor tubercle':dict(spot('Adductor tubercle',8),view=(1.6,.3)),'Patellar surface':dict(spot('Patellar surface of femur',23),view=(0.,-.1)),'Intercondylar fossa':dict(spot('Intercondylar fossa',14),view=(3.14,-.35))},
'Tibia':{'Medial condyle of the tibia':dict(spot('Medial condyle of tibia',24),view=(.6,.25)),'Lateral condyle of the tibia':dict(spot('Lateral condyle of tibia',24),view=(-.9,.25)),'Tibial tuberosity':dict(spot('Tibial tuberosity',15),view=(-.2,.1)),'Anterior border of the tibia':ridge(1,-1,.3,.85,5,(-.3,.05)),'Intercondylar eminence':dict(spot('Intercondylar eminence',11),view=(-.2,.7)),'Medial malleolus':dict(spot('Medial malleolus',18),view=(.3,.05))},
'Fibula':{'Head of the fibula':dict(spot('Head of fibula',17),view=(-.6,.2)),'Lateral malleolus':dict(spot('Lateral malleolus',24),view=(-.4,.05))},
'Calcaneus':{'Calcaneal tuberosity':dict(spot('Calcaneal tuberosity',19),view=(-2.4,.1)),'Sustentaculum tali':dict(spot('Sustentaculum tali',11),view=(1.0,.25))}}

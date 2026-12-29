'use strict';
/* Ray: a straight line through every mesh on the processor. Needle: use it to list what a needle would pass, how deep, and what it nearly hits. */
const Ray=(()=>{
  const conj=(p,flag)=>p;let sets=null;
  function build(deep=true){const o=[];
    if(P.pos&&P.idx)o.push({id:'body',pos:P.pos,idx:P.idx,lo:P.lo,sc:P.sc,parts:P.parts.map((p,k)=>({n:p.m||p.nv||p.ar||p.n,k,kind:p.k,side:p.side,c:p.c,r:p.r,i:p.i,v:p.v}))});
    const D=Life.data;if(D)o.push({id:'life',pos:D.g.pos,idx:D.g.idx,lo:D.lo,sc:D.sc,parts:D.parts.map(p=>({n:p.n,k:p.k,kind:p.s,c:p.c,r:p.r,i:p.i,v:[p.v0,p.v1-p.v0],sex:p.sex,fixed:!!p.sex&&p.sex==='f'}))});
    const S=Skin.mesh&&Skin.mesh();if(S)o.push({id:'skin',pos:S.pos,idx:S.idx,lo:P.lo,sc:P.sc,at:S.at,parts:[{n:'skin',k:0,kind:'skin',c:[0,-90,800],r:1100,i:[0,S.idx.length],v:[0,S.pos.length/3]}]});return o}
  const female=()=>Body.female;
  const hiddenBySex=p=>p.sex&&p.sex!==(female()?'f':'m');
  /** All crossings along o + t*d (d unit), nearest first: [{t, part, set}] */
  function cast(o,d,{far=600,want=null,setsOnly=null}={}){
    const out=[],sh=Shape.on,m=sh?95:0;for(const S of build()){if(setsOnly&&!setsOnly.includes(S.id))continue;
      for(const p of S.parts){if(want&&!want(p,S))continue;if(hiddenBySex(p)||(S.id==='body'&&Needle.armOff&&Needle.inArm(p)))continue;if(S.id==='body'&&female()&&/hip bone|^sacrum|coccyx/i.test(p.n))continue;const cx=p.c[0]-o[0],cy=p.c[1]-o[1],cz=p.c[2]-o[2],tc=cx*d[0]+cy*d[1]+cz*d[2],rr=p.r*1.35+m;if(tc<-rr||tc>far+rr||cx*cx+cy*cy+cz*cz-tc*tc>rr*rr)continue;
        const k=S.sc/65535,X=S.pos,I=S.idx,ox=(o[0]-S.lo[0])/k,oy=(o[1]-S.lo[1])/k,oz=(o[2]-S.lo[2])/k,lim=(9+m)/k;
        for(let i=p.i[0],e=i+p.i[1];i<e;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;let ax=X[a]-ox,ay=X[a+1]-oy,az=X[a+2]-oz;const q=ax*d[0]+ay*d[1]+az*d[2],w=ax*ax+ay*ay+az*az-q*q;if(w>lim*lim*(S.id==='skin'?9:6))continue;
          let bx=X[b]-ox,by=X[b+1]-oy,bz=X[b+2]-oz,gx=X[c]-ox,gy=X[c+1]-oy,gz=X[c+2]-oz;
          if((sh&&!p.fixed)||S.at){const f=S.at||((v)=>Shape.at([X[v*3]*k+S.lo[0],X[v*3+1]*k+S.lo[1],X[v*3+2]*k+S.lo[2]])),A=f(I[i]),B=f(I[i+1]),C=f(I[i+2]);ax=(A[0]-o[0])/k;ay=(A[1]-o[1])/k;az=(A[2]-o[2])/k;bx=(B[0]-o[0])/k;by=(B[1]-o[1])/k;bz=(B[2]-o[2])/k;gx=(C[0]-o[0])/k;gy=(C[1]-o[1])/k;gz=(C[2]-o[2])/k}
          const e1x=bx-ax,e1y=by-ay,e1z=bz-az,e2x=gx-ax,e2y=gy-ay,e2z=gz-az,px=d[1]*e2z-d[2]*e2y,py=d[2]*e2x-d[0]*e2z,pz=d[0]*e2y-d[1]*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-6)continue;
          const u=-(ax*px+ay*py+az*pz)/det;if(u<0||u>1)continue;const qx=-(ay*e1z-az*e1y),qy=-(az*e1x-ax*e1z),qz=-(ax*e1y-ay*e1x),v=(d[0]*qx+d[1]*qy+d[2]*qz)/det;if(v<0||u+v>1)continue;
          const t=(e2x*qx+e2y*qy+e2z*qz)/det*k;if(t>0&&t<far)out.push({t,p,S:S.id})}}}
    return out.sort((a,b)=>a.t-b.t)}
  /** Screen point -> world ray */
  function screen(x,y){matrices();const W=cv.clientWidth,H=cv.clientHeight,nx=x/W*2-1,ny=1-y/H*2,m=VP,a=[m[0]-nx*m[3],m[4]-nx*m[7],m[8]-nx*m[11]],b=[m[1]-ny*m[3],m[5]-ny*m[7],m[9]-ny*m[11]];let d=norm(cross(a,b));if(dot(d,sub(cam.t,eye))<0)d=d.map(v=>-v);return[eye.slice(),d]}
  function at(x,y){const[o,d]=screen(x,y),h=cast(o,d,{far:6000,setsOnly:['life','body'],want:(p,S)=>S.id==='life'?Life.on:p.kind!=='ctx'});const f=h.find(z=>z.S==='life')||h[0];return f?o.map((v,i)=>v+d[i]*f.t):null}
  /** Closest distance from structures of some kinds to the needle's track. */
  function close(o,d,len,rad){const best=new Map(),sh=Shape.on;for(const S of build()){if(S.id==='skin')continue;for(const p of S.parts){if(hiddenBySex(p)||!DANGER(p,S))continue;const c=sh&&!p.fixed?Shape.at(p.c):p.c,cx=c[0]-o[0],cy=c[1]-o[1],cz=c[2]-o[2],tc=Math.max(0,Math.min(len,cx*d[0]+cy*d[1]+cz*d[2])),dd=Math.hypot(cx-d[0]*tc,cy-d[1]*tc,cz-d[2]*tc);if(dd>p.r*1.2+rad)continue;
      const k=S.sc/65535,X=S.pos;let bd=1e9,bt=0;for(let i=p.v[0]*3,e=(p.v[0]+p.v[1])*3;i<e;i+=3){let x=X[i]*k+S.lo[0],y=X[i+1]*k+S.lo[1],z=X[i+2]*k+S.lo[2];if(sh&&!p.fixed){const q=Shape.at([x,y,z]);x=q[0];y=q[1];z=q[2]}x-=o[0];y-=o[1];z-=o[2];const t=Math.max(0,Math.min(len,x*d[0]+y*d[1]+z*d[2])),h=Math.hypot(x-d[0]*t,y-d[1]*t,z-d[2]*t);if(h<bd){bd=h;bt=t}}
      if(bd<rad){const n=label(p,S.id),o_=best.get(n);if(!o_||o_[0]>bd)best.set(n,[bd,bt,p.kind])}}}return[...best].map(([n,x])=>({n,d:x[0],t:x[1],kind:x[2]})).sort((a,b)=>a.d-b.d)}
  const DANGER=(p,S)=>S.id==='body'?p.kind==='nerve':['artery','vein','lung','artery2','vein2','lungart'].includes(p.kind)||/colon|ileum|jejunum|duodenum|bladder|kidney|liver|spleen|heart|ventricle|atrium|trachea|esophagus/i.test(p.n);
  const label=(p,id)=>{const s=p.side&&['nerve','artery','muscle'].includes(p.kind)?p.side+' ':'';return id==='life'?(p.kind==='heart'?'Heart':p.kind==='lung'?p.n:Life.nice(p.n)):cap(s+p.n)};
  return{cast,screen,at,close,label}
})();

const Needle=(()=>{
  let o=null,d=null,o0=null,d0=null,len=60,tilt=0,swing=0,name='',goal='',ready=false,drill=null;
  const C=n=>{const p=P.parts.find(p=>p.n.toLowerCase()===n);return Shape.at(p.c)},V=n=>{const p=P.parts.find(p=>p.n.toLowerCase()===n),r=[[1e9,1e9,1e9],[-1e9,-1e9,-1e9]];for(let i=p.v[0];i<p.v[0]+p.v[1];i++){const q=Shape.at([0,1,2].map(j=>P.pos[i*3+j]/65535*P.sc+P.lo[j]));for(let j=0;j<3;j++){r[0][j]=Math.min(r[0][j],q[j]);r[1][j]=Math.max(r[1][j],q[j])}}return r};
  /** Middle of a vessel or nerve where it crosses a height. */
  const cross_=(rx,z,own)=>{const S=own==='nerve'?null:Life.data,a=[0,0,0];let n=0;const put=q=>{if(Math.abs(q[2]-z)<7){for(let j=0;j<3;j++)a[j]+=q[j];n++}};
    if(S)for(const p of S.parts)if(rx.test(p.n))for(let i=p.v0;i<p.v1;i++)put(Shape.at([0,1,2].map(j=>S.lo[j]+S.g.pos[i*3+j]/65535*S.sc)));if(!S)for(const p of P.parts)if(p.k==='nerve'&&rx.test((p.side||'')+' '+p.nv))for(let i=p.v[0];i<p.v[0]+p.v[1];i++)put(Shape.at([0,1,2].map(j=>P.pos[i*3+j]/65535*P.sc+P.lo[j])));return n?a.map(v=>v/n):null};
  /** Box of a part's outline at one height. */
  const cut_=(n,z)=>{const p=P.parts.find(p=>p.n.toLowerCase()===n),r=[[1e9,1e9,1e9],[-1e9,-1e9,-1e9]];for(let i=p.v[0];i<p.v[0]+p.v[1];i++){const q=Shape.at([0,1,2].map(j=>P.pos[i*3+j]/65535*P.sc+P.lo[j]));if(Math.abs(q[2]-z)<7)for(let j=0;j<3;j++){r[0][j]=Math.min(r[0][j],q[j]);r[1][j]=Math.max(r[1][j],q[j])}}return r};
  let armOff=false;const inArm=p=>{if(!['muscle','nerve','artery','bone'].includes(p.kind||p.k))return false;const q=p.c;return q[0]<-150&&q[2]<1330&&!/rib|serratus|latissimus|intercostal|costal|scapula|teres|oblique|glute|tensor|iliacus|hip bone|vastus|femur|sartorius/i.test(p.n)};
  // Each site is worked out from landmarks on whichever body is showing, never typed in as a coordinate.
  const SITES=[
    {id:'lp',n:'Lumbar puncture, L3 to L4',goal:'the fluid around the cauda equina, just past the bones',set(){            // feel for the gap between the spinous processes, as a clinician does
      const D3=V('intervertebral disk of third lumbar vertebra'),x=(D3[0][0]+D3[1][0])/2,y=D3[1][1]+8,z0=(D3[0][2]+D3[1][2])/2;let best=[-1e9];
      for(let dz=-16;dz<=14;dz+=3)for(let k=-.15;k<=.75;k+=.06)for(const dx of[0,-2,2]){const d=norm([0,-1,k]),to=[x+dx,y,z0+dz],h=Ray.cast(to.map((v,i)=>v-d[i]*110),d,{far:110,setsOnly:['body'],want:p=>p.kind==='bone'&&/lumbar vertebra|sacrum/i.test(p.n)}).filter(q=>q.t<109);const s=(h.length?h[0].t-140:0)-Math.abs(dz)*.4-Math.abs(k-.2)*9-Math.abs(dx);if(s>best[0])best=[s,to,d]}
      return{to:best[1],d:best[2]}}},
    {id:'ijv',n:'Internal jugular line, right',goal:'right internal jugular vein',hit:/right internal jugular vein/i,over:5,set(){const z=V('sixth cervical vertebra')[0][2];return{to:cross_(/^Right internal jugular vein/,z),d:[.12,.9,-.42]}}},
    {id:'fem',n:'Femoral vein line, right',goal:'right femoral vein',hit:/right femoral vein/i,ok:/iliac vein|deep femoral vein/i,over:5,set(){const z=V('right femur')[1][2]-44,q=cross_(/^Right femoral vein/,z)||cross_(/^Right femoral vein/,z+14);return{to:q,d:[0,.86,.5]}}},
    {id:'chest',n:'Chest drain, fifth space, right',goal:'the pleural space, just short of the lung',arm:true,set(){const a=V('right fifth rib'),b=V('right sixth rib'),y=(a[0][1]+a[1][1])/2+6;let x=0,za=[],zb=[];for(const[n,l]of[['right fifth rib',za],['right sixth rib',zb]]){const p=P.parts.find(p=>p.n.toLowerCase()===n);for(let i=p.v[0];i<p.v[0]+p.v[1];i++){const q=Shape.at([0,1,2].map(j=>P.pos[i*3+j]/65535*P.sc+P.lo[j]));if(Math.abs(q[1]-y)<6){l.push(q[2]);x=Math.min(x,q[0])}}}return{to:[x+8,y,(Math.min(...za)+Math.max(...zb))/2-1],d:[1,0,.05]}}},
    {id:'crico',n:'Emergency airway, neck',goal:'the airway through the cricothyroid membrane',hit:/cricothyroid ligament|conus/i,depth:22,set(){const p=Life.part('Median cricothyroid ligament');return{to:Shape.at(p.c),d:[0,1,-.1]}}},
    {id:'peri',n:'Around the heart, below the xiphoid',goal:'the space around the heart',hit:/heart/i,depth:90,set(){const x=V('xiphoid process'),h=Shape.at(Life.data.heart);const e=[x[0][0]*.4+x[1][0]*.6+9,x[0][1]-4,x[0][2]-10];const to=[h[0]-6,h[1]-22,h[2]-26];return{to,d:norm(sub(to,e))}}},
    {id:'delt',n:'Injection, deltoid',goal:'acromial part of deltoid',hit:/deltoid/i,over:-6,set(){const s=V('right humerus'),z=s[1][2]-50,q=cut_('right humerus',z);let b=[0];for(let y=q[0][1]-14;y<=q[1][1]+14;y+=4){const h=Ray.cast([-330,y,z],[1,0,0],{far:300,setsOnly:['body'],want:p=>/deltoid/i.test(p.n)&&p.side==='right'}),w=h.length>1?h[h.length-1].t-h[0].t:0;if(w>b[0])b=[w,y,h[h.length-1].t]}return{to:[-330+(b[2]||0),b[1]??q[0][1],z],d:[1,0,0]}}},
    {id:'vg',n:'Injection, hip (ventrogluteal)',goal:'gluteus medius',hit:/gluteus medius/i,over:-7,arm:true,set(){const h=V(Body.female?'right femur':'right hip bone'),z=V('right femur')[1][2]+62,b=V('right hip bone'),y=b[0][1]*.55+b[1][1]*.45;const r=Ray.cast([-330,y,z],[1,0,0],{far:330,setsOnly:['body','life'],want:p=>/hip bone/i.test(p.n)&&!(Body.female&&!p.sex)})[0];return{to:[r?-330+r.t:b[0][0],y,z],d:[1,0,0]}}},
    {id:'med',n:'Carpal tunnel injection',goal:'beside the median nerve',depth:14,set(){const p=C('right lunate'),q=cross_(/^right median nerve/,p[2]+4,'nerve')||p;return{to:[q[0]+6,q[1],q[2]],d:[0,.9,-.44]}}}];
  async function open(){
    if(view!=='needle')return;panel.innerHTML='<h2>Needle path</h2><p class="note">Loading the whole body…</p>';
    await Promise.all([Life.load(),Skin.load(),Inside.info()]);if(view!=='needle')return;ready=true;Life.on=true;Life.cuts=[];Life.sel=-1;Life.brainOn(false);Life.only=p=>true;Skin.plain(true);recolor();
    if(pend){const f=pend;pend=null;f();return}if(!o)frameRegion('all');draw()}
  let pend=null;
  const run=f=>{if(view!=='needle'){pend=f;setView('needle')}else if(!ready)pend=f;else f()};
  /** Bring a needle to a point from the direction the person is looking, or from the nearest skin. */
  function toward(p,n){run(()=>{const c=bodyCentre(),v=norm([(p[0]-c[0])*.6,p[1]-c[1]+(p[1]<c[1]?-40:20),0]);aimAt(p,v.map(x=>-x),n,0)})}
  function aimAt(to,dir,n,extra=0){const D=norm(dir),back=to.map((v,i)=>v-D[i]*420),h=Ray.cast(back,D,{far:420,setsOnly:['skin']}).filter(x=>x.t<419);const s=h.length?h[h.length-1].t:360;let e=s;for(let i=h.length-1;i>0;i--)if(h[i].t-h[i-1].t<4)e=h[i-1].t;else break; /* the last skin before the target */
    let t0=h.length?h[h.length-1].t:360;if(armOff){const m=Ray.cast(back,D,{far:420,setsOnly:['body'],want:p=>['muscle','bone'].includes(p.kind)})[0];if(m&&m.t-t0>16)t0=m.t-13}o=o0=back.map((v,i)=>v+D[i]*t0);d=d0=D;len=Math.hypot(...sub(to,o))+extra;tilt=swing=0;goal=n;look_();draw()}
  function look_(){const y=Math.atan2(-d[0],d[1]);anim0Yaw(y+.62);cam.pitch=Math.max(-.5,Math.min(.75,.16-d[2]*.6));flyTo(o.map((v,i)=>v+d[i]*len*.5),Math.max(62,len*1.05))}
  function pickSite(s){run(()=>{armOff=!!s.arm;Skin.plain(false);Skin.plain(true);recolor();const g=s.set();if(!g.to)return;name=s.n;drill=null;if(s.hit)g.d=clean(s,g);aimAt(g.to,g.d,s.goal,s.over||0)})}
  /** If the standard line would spear a vessel or nerve, lean it a little until it does not. */
  function clean(s,g){const d0=norm(g.d),u=norm(cross(d0,[0,0,1])),v=cross(u,d0);const bad=D=>{const o=g.to.map((x,i)=>x-D[i]*160),h=Ray.cast(o,D,{far:158,setsOnly:['body','life'],want:p=>(RISK[p.kind]||0)&&!s.hit.test(p.n)&&!s.ok?.test(p.n)&&!(p.kind==='artery'&&p.side)});return new Set(h.map(x=>x.p.n)).size};let best=[bad(d0),0,d0];if(!best[0])return d0;
    for(const a of[.12,.24,.36])for(let k=0;k<6;k++){const t=k*Math.PI/3,D=norm(d0.map((x,i)=>x+a*(Math.cos(t)*u[i]+Math.sin(t)*v[i]))),b=bad(D);if(b<best[0]){best=[b,a,D];if(!b)return D}}return best[2]}
  /** The same site with nothing filled in: choose the spot, the angle and the depth, then find out. */
  function challenge(s){run(()=>{armOff=!!s.arm;Skin.plain(false);Skin.plain(true);recolor();const g=s.set();if(!g.to)return;name=s.n;goal=s.goal;drill={s,to:g.to,done:false};o=null;clearPath();const c=bodyCentre();anim0Yaw(Math.atan2(-g.d[0],g.d[1]));cam.pitch=.05;flyTo(g.to,150);draw()})}
  function tap(x,y){if(!ready)return;const[a,b]=Ray.screen(x,y),h=Ray.cast(a,b,{far:6000,setsOnly:['skin']})[0];if(!h)return;if(!drill){name='';goal=''}else if(drill.done)return;o=o0=a.map((v,i)=>v+b[i]*h.t);d=d0=norm(b);len=drill?20:60;tilt=swing=0;draw()}
  function turn(){const u=Math.abs(d0[2])>.95?[1,0,0]:[0,0,1],s=norm(cross(d0,u)),v=cross(s,d0),a=swing*Math.PI/180,b=tilt*Math.PI/180;d=norm(d0.map((x,i)=>x+Math.tan(a)*s[i]+Math.tan(b)*v[i]))}
  /** Turn raw surface crossings into layers with a start and an end. */
  function layers(){const h=Ray.cast(o.map((v,i)=>v-d[i]*.5),d,{far:260}),open_=new Map(),L=[];
    for(const x of h){if(x.S==='skin'||x.p.kind==='ctx')continue;if(x.S==='body'&&x.p.kind==='artery')continue;if(/tooth|gingiva/i.test(x.p.n))continue;const n=x.p.kind==='heart'?'Heart':Ray.label(x.p,x.S),t=Math.max(0,x.t-.5),q=open_.get(n);if(q){q.b=t;q.n2++;if(t-q.last>70)q.gap=1;q.last=t}else{const r={n,a:t,b:t,n2:1,last:t,kind:x.p.kind,S:x.S,p:x.p};open_.set(n,r);L.push(r)}}
    return L.filter(l=>l.n2>1||l.kind!=='muscle').sort((a,b)=>a.a-b.a)}
  const RISK={artery:1,vein:1,lungart:1,lung:1,heart:1,nerve:1,artery2:1,vein2:1};
  const DOT={muscle:'#c0483c',bone:'#c9b98f',nerve:'#e0ad20',artery:'#d0252f',vein:'#3e5ca8',lung:'#de8a90',heart:'#a92f2c',organ:'#c98462',airway:'#8fa8a4',fbone:'#c9b98f'};
  function measure(){const L=layers(),inn=L.filter(l=>l.a<len),near=Ray.close(o,d,len,6).filter(x=>!inn.some(l=>l.n===x.n)).slice(0,5);return{L,inn,near}}
  function paintNeedle(){const e=o.map((v,i)=>v+d[i]*len),b=o.map((v,i)=>v-d[i]*46),h=o.map((v,i)=>v-d[i]*78);buildPath([{pts:[b,o,e],col:[235,242,246,255],r:.75},{pts:[h,b.map((v,i)=>v+d[i]*2)],col:[18,150,170,255],r:3.4}],[{p:e,r:1.5,col:[255,240,160,255]},{p:o,r:1.6,col:[18,150,170,255]}]);dirty=true}
  function draw(){
    const site=SITES.find(s=>s.n===name);if(drill&&!drill.done)return drawDrill(site);
    if(!o){Skin.plain(true);panel.innerHTML='<h2>Needle path</h2><p class="note">Tap the skin. A needle goes in where you touch, straight along your view, and every layer it passes is listed with its depth.</p><h3>Try a real site</h3><div class="names one">'+SITES.map((s,i)=>`<button data-site="${i}">${s.n}</button>`).join('')+'</div><h3>Place it yourself</h3><p class="note">Choose the spot, the angle and the depth. The body is opened only after you commit.</p><button class="btn primary" id="ndDrill">Give me a site</button>'+(S.needle?`<p class="note">${S.needle.ok} of ${S.needle.n} clean so far.</p>`:'')+warn();wireSites();return}
    turn();paintNeedle();const{L,inn,near}=measure(),risk=inn.filter(l=>RISK[l.kind]&&!(site?.hit?.test(l.n))),got=site?.hit&&inn.find(l=>site.hit.test(l.n)),first=L.length?L.filter(l=>l.kind==='muscle'||l.kind==='bone')[0]:null;
    const row=l=>`<div class="lay${l.a<len?'':' beyond'}"><i style="background:${DOT[l.kind]||'#999'}"></i><b>${esc(l.n)}</b><span>${l.b-l.a>.8?Math.round(l.a)+' to '+Math.round(l.b):Math.round(l.a)} mm</span></div>`;
    panel.innerHTML=`<h2>${esc(name||(goal?'Needle to '+goal.charAt(0).toLowerCase()+goal.slice(1):'Needle path'))}</h2>`+(site?`<p class="note">Aim: ${esc(site.goal)}.</p>`:'')+
      `<label class="rng">Depth<input type="range" id="ndL" min="2" max="200" value="${Math.round(len)}"><output>${Math.round(len)} mm</output></label><label class="rng">Up, down<input type="range" id="ndT" min="-40" max="40" value="${tilt}"><output>${tilt}°</output></label><label class="rng">Side<input type="range" id="ndS" min="-40" max="40" value="${swing}"><output>${swing}°</output></label>`+
      `<div id="ndOut">${out()}</div><div class="row" style="margin-top:14px"><button class="btn small" id="ndSkin">${Skin.isPlain()?'See inside':'Show skin'}</button><button class="btn small" id="ndLook">Side view</button><button class="btn small" id="ndNew">Another site</button></div>`+warn();
    function out(){const M=measure();const f=M.L[0],risk=M.inn.filter(l=>RISK[l.kind]&&!(site?.hit?.test(l.n))&&!(site?.ok?.test(l.n))),got=site?.hit&&M.inn.find(l=>site.hit.test(l.n));
      return(drill?.done?`<p class="big" style="color:var(--${drill.good?'good':'bad'})">${drill.good?'Clean. You reached it and missed everything that matters.':got?'You reached it, but went through something you should not.':'Missed. The target was not on your line.'}</p><div class="row"><button class="btn primary" id="ndAgain">Another</button><button class="btn" id="ndShow">Show the usual path</button></div>`:'')+(got?`<div class="ref ok_"><b>Reached at ${Math.round(got.a)} mm:</b> ${esc(got.n)}</div>`:site?.hit?`<div class="ref"><b>Not there yet.</b> Go deeper or change the angle.</div>`:'')+(risk.length?`<div class="ref bad_"><b>Goes through:</b> ${esc(risk.map(l=>l.n).join(', '))}</div>`:'')+(M.near.length?`<div class="ref"><b>Close to the track:</b> ${M.near.map(x=>esc(x.n)+' ('+Math.max(1,Math.round(x.d))+' mm away)').join(', ')}</div>`:'')+
        `<h3>Layers, from the skin in</h3>`+(f&&f.a>2?`<div class="lay"><i style="background:#e8c9a8"></i><b>Skin and fat</b><span>0 to ${Math.round(f.a)} mm</span></div>`:'')+M.L.slice(0,22).map(row).join('')}
    const upd=()=>{len=+$('ndL').value;tilt=+$('ndT').value;swing=+$('ndS').value;panel.querySelectorAll('.rng').forEach((l,i)=>l.querySelector('output').textContent=[len+' mm',tilt+'°',swing+'°'][i]);turn();paintNeedle();clearTimeout(upd.t);upd.t=setTimeout(()=>{if($('ndOut'))$('ndOut').innerHTML=out()},60)};
    for(const k of['ndL','ndT','ndS'])$(k).oninput=upd;$('ndNew').onclick=()=>{drill=null;armOff=false;recolor();o=null;name=goal='';Skin.plain(true);clearPath();frameRegion('all');draw()};if($('ndAgain')){$('ndAgain').onclick=pickDrill;$('ndShow').onclick=()=>pickSite(site)}$('ndLook').onclick=()=>anim0Yaw(cam.yaw+Math.PI/2);$('ndSkin').onclick=()=>{Skin.plain(!Skin.isPlain());draw()}}
  const pickDrill=()=>challenge(SITES.filter(s=>s.hit&&s.n!==name)[Math.random()*(SITES.filter(s=>s.hit).length-1)|0]);
  function drawDrill(site){if(o){turn();paintNeedle()}
    panel.innerHTML=`<h2>${esc(site.n)}</h2><p class="big">Reach the ${esc(site.goal.replace(/^the /,''))}.</p><p class="note">${o?'Tap again to move the needle. Turn the body to change the line it takes.':'Turn the body, then tap the skin where you would go in. The needle follows your line of sight.'}</p>`+(o?`<label class="rng">Depth<input type="range" id="ndL" min="2" max="120" value="${Math.round(len)}"><output>${Math.round(len)} mm</output></label><label class="rng">Up, down<input type="range" id="ndT" min="-60" max="60" value="${tilt}"><output>${tilt}°</output></label><label class="rng">Side<input type="range" id="ndS" min="-60" max="60" value="${swing}"><output>${swing}°</output></label>`:'')+`<div class="row" style="margin-top:14px"><button class="btn primary" id="ndGo" ${o?'':'disabled'}>Commit</button><button class="btn" id="ndQuit">Stop</button></div>`+warn();
    if(o)for(const k of['ndL','ndT','ndS'])$(k).oninput=()=>{len=+$('ndL').value;tilt=+$('ndT').value;swing=+$('ndS').value;panel.querySelectorAll('.rng').forEach((l,i)=>l.querySelector('output').textContent=[len+' mm',tilt+'°',swing+'°'][i]);turn();paintNeedle()};
    $('ndQuit').onclick=()=>{drill=null;o=null;name=goal='';armOff=false;recolor();clearPath();draw()};
    $('ndGo').onclick=()=>{const M=measure(),got=M.inn.find(l=>site.hit.test(l.n)),bad=M.inn.filter(l=>RISK[l.kind]&&!site.hit.test(l.n)&&!site.ok?.test(l.n));drill.done=true;drill.good=!!got&&!bad.length;S.needle=S.needle||{n:0,ok:0};S.needle.n++;if(drill.good)S.needle.ok++;save();Skin.plain(false);draw()}}
  const warn=()=>'<p class="note">Distances are measured on one 3D body, with small vessels and nerves drawn from an atlas. Use this to learn anatomy, not to guide a procedure.</p>';
  function wireSites(){if($('ndDrill'))$('ndDrill').onclick=pickDrill;panel.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>pickSite(SITES[+b.dataset.site]))}
  const clearPath=()=>{if(pathVAO){gl.deleteVertexArray(pathVAO.vao);pathVAO=null}dirty=true};
  return{challenge,inArm,get armOff(){return armOff},open,tap,toward,SITES,pickSite,measure,leave(){drill=null;armOff=false;o=null;name=goal='';ready=false;Skin.plain(false)},get state(){return{o,d,len,name}}}
})();

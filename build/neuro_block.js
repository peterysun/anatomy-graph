/* ===================== NEURO MODE =====================
   Brain from the 3D source + a sculpted spinal cord, loaded only when Neuro opens.
   Lesion simulator: follows the corticospinal (and corticobulbar) pathway from motor cortex to muscle and
   reports which muscles are weak on which side, as upper motor neuron (UMN) or lower motor neuron (LMN). */
let NJ=null,NEU=null,NV2=null,lesion=null,pathVAO=null,showCortex=true;
const UMNC=[170,110,230,255],LMNC=[226,90,79,255],PARTC=[236,150,80,255];
const NCOL={cortex:[214,182,176,255],nucleus:[150,180,220,255],tract:[240,236,226,255],stem:[200,170,150,255],cbl:[196,150,140,255],csf:[110,170,230,255],cord:[236,226,200,255],wm:[0,0,0,0],dura:[0,0,0,0]};
const LEVS=()=>NJ.L.levels,lidx=l=>LEVS().indexOf(l),contra=s=>s==='right'?'left':'right';
const UPPER_FACE=new Set(['frontal belly of occipitofrontalis','occipital belly of occipitofrontalis','corrugator supercilii','orbicularis oculi','auricular muscles']);
const mRoots=m=>[...new Set(M()[m].nerve.flatMap(n=>NJ.L.roots[n]||[]))].sort((a,b)=>lidx(a)-lidx(b));
const mCN=m=>M()[m].nerve.map(n=>NJ.L.cn[n]).filter(Boolean);
const hasCN=(m,x)=>mCN(m).some(c=>c[0]===x);
async function loadNeuroJSON(){if(!NJ){try{NJ=await fetch('neuro.json').then(r=>r.json())}catch(e){}}return NJ}
async function loadNeuro(){
  if(NEU)return NEU;await loadNeuroJSON();
  const r=await fetch('neuro.bin');let buf=await r.arrayBuffer();const u8=new Uint8Array(buf);
  if(u8[0]===0x1f&&u8[1]===0x8b)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const nv=NJ.nv,pos=new Uint16Array(buf,0,nv*3),nor=new Int8Array(buf,nv*6,nv*3),idx=new Uint32Array(buf.slice(nv*9));
  const ids=new Uint16Array(nv),base=P.parts.length+1;NJ.parts.forEach((p,k)=>ids.fill(base+k,p.v[0],p.v[0]+p.v[1]));
  const col=new Uint8Array(nv*4),vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const vb=(d,l,s,t,n,i)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);gl.enableVertexAttribArray(l);i?gl.vertexAttribIPointer(l,s,t,0,0):gl.vertexAttribPointer(l,s,t,n,0,0);return b};
  vb(pos,0,3,gl.UNSIGNED_SHORT,true);vb(nor,1,3,gl.BYTE,true);const cb=vb(col,2,4,gl.UNSIGNED_BYTE,true);vb(ids,3,1,gl.UNSIGNED_SHORT,false,true);
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindVertexArray(null);
  NEU={vao,cb,col,ni:idx.length};neuroColor();return NEU}
function neuroColor(hl=[]){if(!NEU)return;NJ.parts.forEach(p=>{let c=NCOL[p.k]||NCOL.nucleus;if(p.k==='cortex'&&!showCortex)c=[0,0,0,0];if(hl.some(h=>p.n.toLowerCase().includes(h)))c=LMNC.slice(0,3).concat(255);for(let i=p.v[0];i<p.v[0]+p.v[1];i++)NEU.col.set(c,i*4)});
  gl.bindBuffer(gl.ARRAY_BUFFER,NEU.cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,NEU.col);dirty=true}
function drawNeuro(mode){if(view!=='neuro'||!NEU)return;gl.uniform1f(U.ov,0);gl.bindVertexArray(NEU.vao);gl.drawElements(gl.TRIANGLES,NEU.ni,gl.UNSIGNED_INT,0)}
function drawPath(){if(view!=='neuro'||!pathVAO)return;gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1f(U.ov,.96);gl.bindVertexArray(pathVAO.vao);gl.drawElements(gl.TRIANGLES,pathVAO.n,gl.UNSIGNED_INT,0);gl.disable(gl.BLEND)}

/* ---- pathway tubes built on the fly ---- */
function crSpline(pts,step=3){const Q=[pts[0].map((v,i)=>2*v-pts[1][i]),...pts,pts[pts.length-1].map((v,i)=>2*v-pts[pts.length-2][i])],out=[];
  for(let i=1;i<Q.length-2;i++){const[p0,p1,p2,p3]=[Q[i-1],Q[i],Q[i+1],Q[i+2]],n=Math.max(2,Math.ceil(Math.hypot(...sub(p2,p1))/step));
    for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;out.push([0,1,2].map(j=>.5*(2*p1[j]+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3)))}}
  out.push(Q[Q.length-2]);return out}
function buildPath(paths,markers){
  const V=[],N=[],C=[],F=[];const push=(p,n,c)=>{V.push(p);N.push(n);C.push(c)};
  for(const{pts,col,r}of paths){const s=crSpline(pts);if(s.length<2)continue;const o=V.length,sides=8;
    let n0=norm(cross(sub(s[1],s[0]),[0,0,1]));if(!isFinite(n0[0])||Math.hypot(...n0)<.1)n0=[1,0,0];
    for(let i=0;i<s.length;i++){const T=norm(sub(s[Math.min(i+1,s.length-1)],s[Math.max(i-1,0)]));let nn=sub(n0,T.map(v=>v*dot(n0,T)));nn=norm(nn);n0=nn;const b=cross(T,nn);
      for(let k=0;k<sides;k++){const a=2*Math.PI*k/sides,d=[0,1,2].map(j=>Math.cos(a)*nn[j]+Math.sin(a)*b[j]);push(s[i].map((v,j)=>v+r*d[j]),d,col)}}
    for(let i=0;i<s.length-1;i++)for(let k=0;k<sides;k++){const a=o+i*sides+k,b2=o+i*sides+(k+1)%sides;F.push(a,a+sides,b2,b2,a+sides,b2+sides)}}
  for(const m of markers){const o=V.length,R=m.r||6;for(let i=0;i<=8;i++)for(let j=0;j<12;j++){const u=Math.PI*i/8,v=2*Math.PI*j/12,d=[Math.sin(u)*Math.cos(v),Math.sin(u)*Math.sin(v),Math.cos(u)];push(m.p.map((x,q)=>x+R*d[q]),d,m.col||LMNC)}
    for(let i=0;i<8;i++)for(let j=0;j<12;j++){const a=o+i*12+j,b=o+i*12+(j+1)%12;F.push(a,a+12,b,b,a+12,b+12)}}
  if(pathVAO){gl.deleteVertexArray(pathVAO.vao)}if(!V.length){pathVAO=null;dirty=true;return}
  const pos=new Uint16Array(V.length*3),nor=new Int8Array(V.length*3),col=new Uint8Array(V.length*4);
  V.forEach((p,i)=>{for(let j=0;j<3;j++){pos[i*3+j]=Math.max(0,Math.min(65535,Math.round((p[j]-P.lo[j])/P.sc*65535)));nor[i*3+j]=Math.round(N[i][j]*127)}col.set(C[i],i*4)});
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);const vb=(d,l,s,t,n,int)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);gl.enableVertexAttribArray(l);int?gl.vertexAttribIPointer(l,s,t,0,0):gl.vertexAttribPointer(l,s,t,n,0,0)};
  vb(pos,0,3,gl.UNSIGNED_SHORT,true);vb(nor,1,3,gl.BYTE,true);vb(col,2,4,gl.UNSIGNED_BYTE,true);vb(new Uint16Array(V.length),3,1,gl.UNSIGNED_SHORT,false,true);
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(F),gl.STATIC_DRAW);gl.bindVertexArray(null);
  pathVAO={vao,n:F.length};dirty=true}

/* ---- the lesion engine ---- */
const BRAIN=['cortex','capsule','midbrain','pons','medulla'];
function lesionLabel(c){const S_=cap(c.side||'');return({cortex:`${S_} motor cortex (${c.area} area)`,capsule:`${S_} internal capsule`,midbrain:`${S_} midbrain (cerebral peduncle)`,pons:`${S_} pons (base)`,
  medulla:`${S_} medulla (medial)`,hemi:`${S_} half of the spinal cord at ${c.level}`,complete:`Complete spinal cord lesion at ${c.level}`,root:`${S_} ${c.level} nerve root`})[c.type]}
function muscleStatus(c,m,bs){        // bs = body side of the part ('' = midline structure, treated as either side)
  const r=M()[m],roots=mRoots(m),side=c.side,cs=contra(side||'right'),on=x=>bs===''||bs===x;
  if(BRAIN.includes(c.type)){
    // corticospinal: contralateral UMN below the lesion (cortex: only the body part of that area)
    if(on(cs)&&roots.length&&!mCN(m).length){if(c.type!=='cortex'||(c.area==='arm'&&r.region==='upper limb')||(c.area==='leg'&&r.region==='lower limb'))return'umn'}
    // corticobulbar: contralateral lower face and tongue, above the nuclei
    const above=(c.type==='cortex'&&c.area==='face')||c.type==='capsule'||c.type==='midbrain';
    if(on(cs)&&above&&hasCN(m,'VII')&&!UPPER_FACE.has(m))return'umn';
    if(on(cs)&&(above||c.type==='pons')&&hasCN(m,'XII'))return'umn';
    // cranial nerve nuclei or fascicles at the level of the lesion: ipsilateral LMN
    if(on(side)&&c.type==='midbrain'&&hasCN(m,'III'))return'lmn';
    if(on(side)&&c.type==='pons'&&(hasCN(m,'VI')||hasCN(m,'VII')))return'lmn';
    if(on(side)&&c.type==='medulla'&&hasCN(m,'XII'))return'lmn';
    return null}
  if(c.type==='root'){if(!on(side)||!roots.includes(c.level))return null;return roots.length===1?'lmn':'part'}
  if(c.type==='hemi'||c.type==='complete'){if(c.type==='hemi'&&!on(side))return null;if(!roots.length)return null;
    if(roots.includes(c.level))return roots.length===1?'lmn':'part';if(lidx(roots[0])>lidx(c.level))return'umn';return null}
  return null}
function simulate(c){
  const hit=new Map();let n={umn:0,lmn:0,part:0};
  P.parts.forEach((p,k)=>{if(p.k!=='muscle'||!p.m)return;const st=muscleStatus(c,p.m,p.side);if(st){hit.set(k,st);n[st]++}});
  return{hit,n,findings:describe(c,hit)}}
function describe(c,hit){
  const by={};for(const[k,st]of hit){const p=P.parts[k],m=M()[p.m],sd=p.side||'midline';const reg=hasCN(p.m,'VII')?(UPPER_FACE.has(p.m)?'upper face':'lower face'):hasCN(p.m,'XII')?'tongue':hasCN(p.m,'III')?'eye (III)':hasCN(p.m,'VI')?'eye (VI)':m.region==='upper limb'?'arm':m.region==='lower limb'?'leg':'trunk';
    const key=st==='umn'?'umn':'lmn';((by[key]=by[key]||{})[sd]=by[key][sd]||new Set()).add(reg)}
  const out=[];const fmt=(sd,set)=>{const r=[...set];const parts=[];if(r.includes('arm'))parts.push(`${sd} arm`);if(r.includes('leg'))parts.push(`${sd} leg`);if(r.includes('trunk')&&!r.includes('arm')&&!r.includes('leg'))parts.push(`${sd} trunk muscles`);
    if(r.includes('lower face')&&!r.includes('upper face'))parts.push(`${sd} lower face (forehead spared)`);if(r.includes('lower face')&&r.includes('upper face'))parts.push(`whole ${sd} face, including the forehead`);
    if(r.includes('tongue'))parts.push(`tongue (${sd} half)`);if(r.includes('eye (III)'))parts.push(`${sd} eye down and out with ptosis (oculomotor)`);if(r.includes('eye (VI)'))parts.push(`${sd} eye cannot look outward (abducens)`);return parts};
  if(by.umn)for(const[sd,set]of Object.entries(by.umn)){const p=fmt(sd,set);if(p.length)out.push({kind:'umn',text:'UMN weakness of the '+p.join(', ')})}
  if(by.lmn)for(const[sd,set]of Object.entries(by.lmn)){const p=fmt(sd,set);if(p.length)out.push({kind:'lmn',text:'LMN weakness of the '+p.join(', ')})}
  if(c.type==='root'||((c.type==='hemi'||c.type==='complete')&&[...hit.values()].some(s=>s!=='umn'))){const ms=[...hit].filter(([k,s])=>s!=='umn').map(([k])=>P.parts[k].m);const top=[...new Set(ms)].slice(0,5);if(top.length)out.push({kind:'lmn',text:`At ${c.level}: ${top.join(', ')}${ms.length>5?'…':''}`})}
  if(c.type==='hemi')out.push({kind:'sens',text:`Brown-Séquard pattern: below the lesion, loss of vibration and position sense on the ${c.side} and of pain and temperature on the ${contra(c.side)}`});
  if(c.type==='complete')out.push({kind:'sens',text:`All sensation lost below ${c.level} on both sides; bladder and bowel affected`});
  if(c.type==='pons')out.push({kind:'sens',text:'Crossed signs: cranial nerve palsy on the side of the lesion, body weakness on the opposite side'});
  if(c.type==='medulla')out.push({kind:'sens',text:'Tongue deviates toward the lesion; body weakness on the opposite side (face spared)'});
  return out}
function lesionPath(c){
  const L=NJ.L,s=c.side||'right',cs=contra(s),pts=[],mk=[];const T=(lv,sd)=>L.tract[`${lv}_${sd}`],R=(lv,sd)=>L.root[`${lv}_${sd}`],H=(lv,sd)=>L.seg[`${lv}_${sd}`];
  const brain=(hemi,area,toLv,body)=>[L[`${area}_${hemi}`],L[`capsule_${hemi}`],L[`midbrain_${hemi}`],L[`pons_${hemi}`],L[`medulla_${hemi}`],L.decussation,T('C1',body),T(toLv,body),H(toLv,body),R(toLv,body)];
  if(BRAIN.includes(c.type)){const area=c.type==='cortex'?c.area:'arm',lv=area==='leg'?'L4':'C6';
    if(area==='face'){pts.push({pts:[L[`face_${s}`],L[`capsule_${s}`],L[`midbrain_${s}`],L[`pons_${s}`],L[`pons_${cs}`]],col:UMNC,r:1.6})}
    else pts.push({pts:brain(s,area,lv,cs),col:UMNC,r:1.6});
    mk.push({p:c.type==='cortex'?L[`${c.area}_${s}`]:L[`${c.type}_${s}`],r:5})}
  else if(c.type==='root'){pts.push({pts:[H(c.level,s),R(c.level,s)],col:LMNC,r:2});mk.push({p:R(c.level,s).map((v,i)=>v*.6+H(c.level,s)[i]*.4),r:4})}
  else{const sides=c.type==='complete'?['left','right']:[s];for(const sd of sides){pts.push({pts:brain(contra(sd),'leg','L4',sd),col:UMNC,r:1.5})}mk.push({p:T(c.level,s).map((v,i)=>i===0?(c.type==='complete'?v-(v-NJ.L.cord_mid[0]):v):v),r:c.type==='complete'?8:5})}
  return{pts,mk}}

/* ---- the Neuro panel ---- */
let NC={type:'capsule',side:'left',area:'arm',level:'T10'};
async function renderNeuro(){
  panel.innerHTML='<h2>Neuro</h2><p class="note">Loading the brain and spinal cord…</p>';
  try{await loadNeuro()}catch(e){panel.innerHTML='<h2>Neuro</h2><p>The brain could not be loaded.</p>';return}
  const types=[['cortex','Motor cortex'],['capsule','Internal capsule'],['midbrain','Midbrain'],['pons','Pons'],['medulla','Medulla'],['hemi','Half cord'],['complete','Complete cord'],['root','Nerve root']];
  const needLv=['hemi','complete','root'].includes(NC.type),lvls=NC.type==='root'?LEVS().filter(l=>Object.values(NJ.L.roots).some(r=>r.includes(l))):LEVS().filter(l=>!/^S/.test(l));
  if(needLv&&!lvls.includes(NC.level))NC.level=NC.type==='root'?'C5':'T10';
  let h=`<h2>Neuro</h2><p class="note">Place a lesion and follow the motor pathway from cortex to muscle. Purple = upper motor neuron weakness (spastic, brisk reflexes); red = lower motor neuron (flaccid, wasting); orange = partly weak.</p>
   <h3>Lesion site</h3>`+types.map(([k,l])=>`<span class="chip ${NC.type===k?'on':''}" data-lt="${k}">${l}</span>`).join('')+
   (NC.type!=='complete'?`<h3>Side</h3>`+['left','right'].map(s=>`<span class="chip ${NC.side===s?'on':''}" data-ls="${s}">${cap(s)}</span>`).join(''):'')+
   (NC.type==='cortex'?`<h3>Area of motor cortex</h3>`+['leg','arm','face'].map(a=>`<span class="chip ${NC.area===a?'on':''}" data-la="${a}">${cap(a)}</span>`).join(''):'')+
   (needLv?`<h3>Level</h3><select id="lv">${lvls.map(l=>`<option ${l===NC.level?'selected':''}>${l}</option>`).join('')}</select>`:'')+
   `<div class="row" style="margin-top:10px"><span class="chip ${showCortex?'on':''}" id="ctxg">Cortex</span><span class="chip ${showBones?'on':''}" id="bones">Bones</span></div>`;
  const c={...NC};if(c.type==='complete')delete c.side;const R=simulate(c);lesion={c,R};
  h+=`<h3>${esc(lesionLabel(c))}</h3>`+R.findings.map(f=>`<div class="fact"><b style="min-width:0;color:${f.kind==='umn'?'#c79cf0':f.kind==='lmn'?'var(--bad)':'var(--dim)'}">●</b> ${esc(f.text)}</div>`).join('')+
     `<p class="note">${R.n.umn} UMN, ${R.n.lmn} LMN, ${R.n.part} partly weak muscle parts. Root levels are textbook ranges for each nerve; real people vary. The spinal cord is sculpted here (the 3D source has none); the brain is from BodyParts3D.</p>`;
  panel.innerHTML=h;
  panel.querySelectorAll('[data-lt]').forEach(b=>b.onclick=()=>{NC.type=b.dataset.lt;renderNeuro();aimNeuro()});
  panel.querySelectorAll('[data-ls]').forEach(b=>b.onclick=()=>{NC.side=b.dataset.ls;renderNeuro()});
  panel.querySelectorAll('[data-la]').forEach(b=>b.onclick=()=>{NC.area=b.dataset.la;renderNeuro()});
  const lv=$('lv');if(lv)lv.onchange=()=>{NC.level=lv.value;renderNeuro();aimNeuro()};
  $('ctxg').onclick=()=>{showCortex=!showCortex;renderNeuro()};$('bones').onclick=()=>{showBones=!showBones;renderNeuro()};
  paint=(m,p)=>{const k=P.parts.indexOf(p),st=R.hit.get(k);return st==='umn'?UMNC:st==='lmn'?LMNC:st==='part'?PARTC:DIM};npaint=()=>NDIM;setXray([]);recolor();
  const hl={cortex:'precentral gyrus',capsule:'internal capsule',midbrain:'peduncle of midbrain',pons:'pons',medulla:'medulla'}[c.type];
  neuroColor(hl?[(c.type==='cortex'||c.type==='capsule'?c.side+' ':'')+hl]:[]);
  const lp=lesionPath(c);buildPath(lp.pts,lp.mk);
}
function aimNeuro(){if(!NJ)return;const L=NJ.L;const t=['hemi','complete','root'].includes(NC.type)?(L.tract[`${NC.level}_${NC.side||'left'}`]||L.decussation):L.pons_left;
  const r=['hemi','complete','root'].includes(NC.type)?420:520;anim={s:performance.now(),a:{t:cam.t.slice(),dist:cam.dist},b:{t:t.slice(),dist:r}};anim0Yaw(['hemi','complete','root'].includes(NC.type)?Math.PI*.75:Math.PI*.35)}

/* ---- localization quiz cards ---- */
function locConfigs(){const C=[];for(const s of['left','right']){for(const t of['capsule','midbrain','pons','medulla'])C.push({type:t,side:s});for(const a of['leg','arm','face'])C.push({type:'cortex',side:s,area:a});
  for(const l of['C5','C7','C8','L4','L5','S1'])C.push({type:'root',side:s,level:l});for(const l of['C6','T10'])C.push({type:'hemi',side:s,level:l})}for(const l of['C5','T6','L1'])C.push({type:'complete',level:l});return C}
const locKey=c=>[c.type,c.side||'',c.area||'',c.level||''].join('-');

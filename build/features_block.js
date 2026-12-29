/* ===================== ADDED FEATURES =====================
   1. Block an artery   2. Anatomical variants   3. Herniated disc   4. Anki export
   Everything is computed from the same graph the quiz uses, so a variant or a blocked artery
   changes the 3D colouring and the explanation together. */

/* ---------- 1. arteries: supply graph (Wikipedia infobox + Wikidata), tree (Wikidata P3261) ---------- */
let AJ=null,cutMode='nerve',cutA=null,showArt=false;
const ARTC=[188,52,58,255],ARTD=[96,52,52,255],ARTH=[255,92,92,255];
async function loadArteries(){if(!AJ){try{AJ=await fetch('arteries.json').then(r=>r.json())}catch(e){AJ={supply:{},parent:{},src:{}}}}return AJ}
const AKIDS=()=>{const k={};for(const[a,p]of Object.entries(AJ.parent))(k[p]=k[p]||[]).push(a);return k};
function downstream(a){const K=AKIDS(),out=new Set(),st=[a];while(st.length){const x=st.pop();if(out.has(x))continue;out.add(x);(K[x]||[]).forEach(y=>st.push(y))}return out}
function blockArtery(a){const ds=downstream(a),lost=[],part=[];
  for(const[m,arts]of Object.entries(AJ.supply)){if(!M()[m])continue;const n=arts.filter(x=>ds.has(x)).length;if(!n)continue;(n===arts.length?lost:part).push(m)}
  return{ds,lost:lost.sort(),part:part.sort()}}
const arteryList=()=>{const used=new Set();for(const s of Object.values(AJ.supply))for(const a of s){let x=a;while(x&&!used.has(x)){used.add(x);x=AJ.parent[x]}}
  return[...used].filter(a=>{const b=blockArtery(a);return b.lost.length+b.part.length>0&&(region==='all'||[...b.lost,...b.part].some(m=>M()[m].region===region))}).sort()};

/* ---------- 2. variants: each one has a sourced frequency and a concrete effect on a lesion ---------- */
const HAND_ULNAR=['set of dorsal interossei of hand','oblique head of adductor pollicis','transverse head of adductor pollicis','abductor digiti minimi of hand','flexor digiti minimi brevis of hand','opponens digiti minimi of hand','set of palmar interossei of hand','flexor pollicis brevis'];
const THENAR=['abductor pollicis brevis','opponens pollicis','superficial head of flexor pollicis brevis'];
const VARS=[
 {id:'mga',name:'Martin-Gruber anastomosis',what:'Median-nerve fibres cross to the ulnar nerve in the forearm and supply ulnar hand muscles.',freq:'≈19.5% of arms',src:'Meta-analysis of 10,562 limbs, Muscle & Nerve 2016',
  fx:{'ulnar nerve':{spare:HAND_ULNAR},'median nerve':{add:HAND_ULNAR},'anterior interosseous nerve':{add:HAND_ULNAR}},
  note:'A high ulnar injury may leave the first dorsal interosseous and adductor pollicis partly working; a median injury above the forearm can weaken them.'},
 {id:'rca',name:'Riche-Cannieu anastomosis',what:'Ulnar-nerve fibres reach the thenar muscles in the palm.',freq:'≈55.5% pooled; some dissection series find it in every hand',src:'Muscle & Nerve 2016 meta-analysis; Rev Bras Ortop 2019 (80 hands)',
  fx:{'median nerve':{spare:THENAR},'ulnar nerve':{add:THENAR}},note:'Explains a "complete" median nerve cut that still leaves some thumb opposition.'},
 {id:'adpn',name:'Accessory deep fibular nerve',what:'A branch of the superficial fibular nerve supplies part of extensor digitorum brevis.',freq:'≈18.8% pooled',src:'Cadaveric study and meta-analysis, Clin Neurol Neurosurg 2016',
  fx:{'deep fibular nerve':{spare:['extensor digitorum brevis']},'superficial fibular nerve':{add:['extensor digitorum brevis']}},note:'A deep fibular nerve lesion can spare extensor digitorum brevis.'},
 {id:'sciB',name:'Sciatic split around piriformis (type B)',what:'The common fibular division passes through piriformis; the tibial division passes below.',freq:'≈9.8% of limbs (typical pattern 85.2%)',src:'Meta-analysis of 7,068 limbs, J Orthop Res 2016',
  fx:{},note:'Piriformis compression can then affect only the common fibular division: foot drop without tibial signs.'},
 {id:'pre',name:'Prefixed brachial plexus (C4–C8)',what:'The plexus takes C4 and gives up T1, so every arm nerve root shifts up one level.',freq:'≈17.5–48% across studies',src:'Literature range cited in a 2025 Thieme review',fx:{},note:'Changes which root lesion causes which weakness (see Neuro → Nerve root).',excl:'post'},
 {id:'post',name:'Postfixed brachial plexus (C6–T2)',what:'The plexus shifts down one level.',freq:'≈2–7.5%',src:'Literature range cited in a 2025 Thieme review',fx:{},note:'Changes which root lesion causes which weakness (see Neuro → Nerve root).',excl:'pre'}];
const VON=id=>!!(S.vars&&S.vars[id]);
function toggleVar(id){S.vars=S.vars||{};const v=VARS.find(x=>x.id===id);S.vars[id]=!S.vars[id];if(S.vars[id]&&v.excl)S.vars[v.excl]=false;save()}
function variantFx(n){const fam=family(n),spare=new Set(),add=new Set(),notes=[];
  for(const v of VARS){if(!VON(v.id))continue;let used=false;
    for(const x of fam){const f=v.fx[x];if(!f)continue;(f.spare||[]).forEach(m=>{if(M()[m])spare.add(m)});(f.add||[]).forEach(m=>{if(M()[m])add.add(m)});used=true}
    if(v.id==='sciB'&&fam.some(x=>/sciatic|common fibular/.test(x)))used=true;if(used)notes.push(v)}
  return{spare,add,notes}}
const BP_NERVES=new Set(['axillary nerve','musculocutaneous nerve','radial nerve','median nerve','ulnar nerve','anterior interosseous nerve','suprascapular nerve','subscapular nerve','thoracodorsal nerve','long thoracic nerve','dorsal scapular nerve','lateral pectoral nerve','medial pectoral nerve','nerve to subclavius']);
function nerveRoots(n){const r=NJ.L.roots[n]||[];if(!BP_NERVES.has(n))return r;const sh=VON('pre')?-1:VON('post')?1:0;if(!sh)return r;
  return r.map(l=>LEVS()[Math.max(0,Math.min(LEVS().length-1,lidx(l)+sh))])}
const variantChips=filter=>VARS.filter(filter).map(v=>`<div class="fact" style="display:block"><span class="chip ${VON(v.id)?'on':''}" data-var="${v.id}">${esc(v.name)}</span> <span class="note">${esc(v.freq)}</span><div class="note">${esc(v.what)} <i>${esc(v.src)}</i></div></div>`).join('');

/* ---------- 3. herniated disc: maps onto the root / cord engine ---------- */
const DISCS=['C4/C5','C5/C6','C6/C7','C7/T1','L3/L4','L4/L5','L5/S1'];
const ROOTSIGN={C5:['biceps reflex reduced','numb over the lateral shoulder'],C6:['brachioradialis (and biceps) reflex reduced','numb lateral forearm, thumb and index finger'],
  C7:['triceps reflex reduced','numb middle finger'],C8:['no routine reflex','numb little finger and medial forearm'],L3:['patellar reflex may be reduced','numb anterior thigh to the knee'],
  L4:['patellar (knee) reflex reduced','numb medial leg to the medial ankle'],L5:['no reliable routine reflex','numb dorsum of the foot and big toe'],S1:['Achilles (ankle) reflex reduced','numb lateral foot and sole']};
const DTYPES=[['posterolateral','Posterolateral (most common)'],['foraminal','Foraminal / far lateral'],['central','Central']];
function discRoots(d,t){const[a,b]=d.split('/');const cerv=a[0]==='C';
  // cervical roots exit ABOVE their vertebra, so the disc below C5 meets C6; lumbar roots exit BELOW,
  // so a posterolateral L4/L5 disc meets the traversing L5 root and a far-lateral one the exiting L4 root.
  if(cerv)return[b==='T1'?'C8':'C'+b.slice(1)];return[t==='foraminal'?a:b]}
function discConfigs(c){const r=discRoots(c.level,c.dtype);const cerv=c.level[0]==='C';
  if(c.dtype==='central'){if(cerv)return[{type:'complete',level:r[0]}];
    const out=[];const i=lidx(r[0]);for(const s of['left','right'])for(let j=i;j<=lidx('S4');j++)out.push({type:'root',side:s,level:LEVS()[j]});return out}
  return[{type:'root',side:c.side,level:r[0]}]}
function simulateDisc(c){const cfgs=discConfigs(c),hit=new Map(),n={umn:0,lmn:0,part:0},rank={part:1,umn:2,lmn:3};
  for(const x of cfgs){const R=simulate(x);for(const[k,s]of R.hit){const o=hit.get(k);if(!o||rank[s]>rank[o])hit.set(k,s)}}
  for(const s of hit.values())n[s]++;
  const r=discRoots(c.level,c.dtype)[0],f=[];const cerv=c.level[0]==='C';
  if(c.dtype==='central'){f.push({kind:'umn',text:cerv?`Cord compression (myelopathy) at ${r}: LMN signs at the level, UMN signs below on both sides (spastic legs, brisk reflexes, Babinski)`:`Cauda equina: roots ${r} and below on BOTH sides`});
    if(!cerv)f.push({kind:'sens',text:'Saddle anaesthesia, urinary retention and bilateral leg weakness: a surgical emergency'})}
  else{f.push({kind:'lmn',text:`${cap(c.side)} ${r} radiculopathy: LMN weakness of the ${r} muscles`});const sg=ROOTSIGN[r];if(sg)f.push({kind:'sens',text:`${cap(sg[0])}; ${sg[1]}`});
    f.push({kind:'sens',text:cerv?`Cervical roots exit above their vertebra, so the ${c.level} disc compresses ${r}.`:c.dtype==='foraminal'?`A far-lateral disc compresses the exiting root (${r}).`:`A posterolateral disc compresses the traversing root (${r}), not the one exiting at this level.`})}
  return{hit,n,findings:f,cfgs}}
function discPart(d){const[a]=d.split('/');const ord=['first','second','third','fourth','fifth','sixth','seventh'];const reg={C:'cervical',T:'thoracic',L:'lumbar'}[a[0]];
  const nm=`intervertebral disk of ${ord[+a.slice(1)-1]} ${reg} vertebra`;return P.parts.findIndex(p=>p.n.toLowerCase()===nm)}
let HLB=new Set(),discNormal=false;

/* ---------- 4. Anki export: every card the quiz can ask, as a tab-separated file Anki imports ---------- */
function ankiRows(){const rows=[],q=s=>String(s).replace(/[\t\n]/g,' ');
  for(const c of CARDS){const m=c.m?M()[c.m]:null,tag=[S.track,(m?m.region:'neuro').replace(/[ ,]+/g,'_'),c.type].join(' ');
    if(c.type==='nerve')rows.push([`Which nerve supplies the <b>${c.m}</b>?`,m.nerve.join(', ')+(m.branch?`<br><small>${m.branch}</small>`:''),tag]);
    else if(c.type==='fact')rows.push([`What is the ${c.f} of the <b>${c.m}</b>?`,m.facts[c.f],tag]);
    else if(c.type==='lesion')rows.push([`The <b>${c.n}</b> is cut. Which muscles are weakened?`,musclesOf(c.n).join(', '),tag]);
    else if(c.type==='loc'&&NJ){const R=simulate(c.cfg);rows.push([`Where is the lesion?<br>${R.findings.map(f=>f.text).join('<br>')}`,lesionLabel(c.cfg),tag])}
    else if(c.type==='tap')rows.push([`Where is the <b>${c.m}</b>? (region, neighbours, nerve)`,`${m.region}; nerve: ${m.nerve.join(', ')||'—'}`+(m.facts.action?`; action: ${m.facts.action}`:''),tag])}
  return rows.map(r=>r.map(q).join('\t'))}
function ankiExport(){const body=['#separator:tab','#html:true','#tags column:3',...ankiRows()].join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/plain'}));a.download=`anatomy-graph-${S.track}.txt`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
function snapshotView(){draw(0);const a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='anatomy-graph-view.png';a.click()}

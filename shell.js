'use strict';
/* The frame around the body: four places, one search, layers, direction ring, settings.
   Study (view 'practice') is home. Body is what it looks like. Injuries is cut nerves, blocked arteries,
   brain damage and diseases. My notes is the student's own lectures. Each maps onto the existing views, so nothing underneath had to move. */
const Shell=(()=>{
  const I={link:'<circle cx="6" cy="6" r="2.500"/><circle cx="18" cy="9" r="2.500"/><circle cx="9" cy="18" r="2.500"/><path d="M8.400 6.600 15.600 8.400M6.700 8.400 8.400 15.600M16.300 10.900 10.700 16.200"/>',study:'<path d="M2.500 9 12 4.500 21.500 9 12 13.500z"/><path d="M6.500 11v5c0 1.500 2.500 3 5.500 3s5.500-1.500 5.500-3v-5M21.500 9v5.500"/>',cut:'<path d="M4 20l5-5M8 16 19 5a1.800 1.800 0 0 1 1 3L11 17z"/><path d="M13 20h7"/>',label:'<path d="M4 6h9l4 4-4 4H4zM8 10h.01M17 10l3 8"/>',ask:'<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.300-1 .800-1 1.700M12 16.500h.01"/>',clinic:'<path d="M20 4 13.5 10.5M17 3l4 4M15 6.500l2.500 2.500M14.500 8 6 16.500V18h1.500L16 9.500M6 18l-3 3M9.500 13l1.500 1.500"/>',body:'<circle cx="9" cy="5" r="2.3"/><path d="M9 8c-2.500 0-3.500 1.500-3.500 3.500V15H7v6h4v-6h1.500"/><circle cx="17" cy="7" r="1.900"/><path d="M17 9.500l-2.500 6.500H16v5h2v-5h1.500z"/>',scan:'<path d="M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16M4 12h16"/>',bone:'<path d="M8.500 6.500a2.300 2.300 0 1 0-3 3l9 9a2.300 2.300 0 1 0 3-3zM11 13l3-1.500"/>',explore:'<circle cx="12" cy="5" r="2.6"/><path d="M12 8v7M6.5 10.5 12 9l5.5 1.5M9 21.5l3-6.5 3 6.5"/>',injure:'<path d="M13 2.5 5.5 13H12l-1 8.5 7.5-10.5H12z"/>',practice:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',notes:'<path d="M6 3.5h8.5L19 8v12.5H6zM14 3.5V8.5h5M9 13h7M9 16.5h5"/>',
    bone:'<path d="M8.2 13.200 13.200 8.200a2.600 2.600 0 1 1 4.300-2.200 2.600 2.600 0 1 1-1.600 4.700l-5.200 5.200a2.600 2.600 0 1 1-4.600 1.500 2.600 2.600 0 1 1 2.100-4.200z"/>',cards:'<rect x="4" y="7" width="12" height="13" rx="2.5"/><path d="M8 4h9.5A2.5 2.5 0 0 1 20 6.5V16"/>',pin:'<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0c0 5 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.300"/>',patient:'<path d="M6 3v5a4 4 0 0 0 8 0V3M10 12v3.5a4.5 4.5 0 0 0 9 0V13"/><circle cx="19" cy="11" r="2"/>',signs:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M8 10.5h5M10.5 8v5"/>',slice:'<ellipse cx="12" cy="12" rx="9" ry="6"/><ellipse cx="12" cy="14" rx="2" ry="2"/><path d="M6.5 11c1.5-2 3-1.5 3.5 0M17.5 11c-1.5-2-3-1.5-3.5 0"/>',chart:'<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',plus:'<path d="M12 5v14M5 12h14"/>',case:'<path d="M9 4h6v3H9zM6 5.5H5V21h14V5.5h-1M9 12h6M9 16h4"/>'};
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+I[k].replace(/(\.\d)00\b/g,'$1')+'</svg>';
  const PLACES=[['practice','Study','study'],['explore','Body','explore'],['injure','Injuries','injure'],['notes','My notes','notes']];
  const HOME={explore:()=>setView('explore'),injure:()=>{cutMode='nerve';setView('cut')},practice:()=>setView('practice'),notes:()=>setView('deck')};
  let last={},key='';
  const cutTo=m=>{Vascular.reset();cutMode=m;showArt=m==='artery';setView('cut')};
  const SEG={
    explore:[['body','Body',()=>setView('explore')],['inside','Organs',()=>setView('inside')],['skin','Skin',()=>{if(view!=='explore')setView('explore');Skin.openMap()}],['move','Joints',()=>{Injury.choose(null);setView('move')}],['slices','Slices',()=>setView('slices')]],
    injure:[['nerve','Nerves',()=>cutTo('nerve')],['artery','Arteries',()=>cutTo('artery')],['neuro','Brain and cord',()=>setView('neuro')],['ill','Diseases',()=>Connect.conditions()]]};
  const ill=()=>view==='connect'&&Connect.ill;
  const place=()=>ill()||['cut','neuro','compare'].includes(view)?'injure':['explore','move','slices','inside','connect','needle','scan'].includes(view)?'explore':view==='deck'?'notes':'practice';
  const tab=()=>ill()?'ill':view==='connect'?'body':view==='explore'?(Skin.isMap()?'skin':'body'):view==='cut'?cutMode:view;
  function sync(){                                   // called whenever the panel changes; does work only when the place or tab did
    const p=place(),t=tab(),k=p+t+(panel.classList.contains('expanded')?1:0);drawLayers();if(k===key)return;key=k;last[p]=t;
    document.querySelectorAll('.place').forEach(b=>{const on=b.dataset.place===p;b.classList.toggle('on',on);on?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
    if(['practice','deck','progress'].includes(t)||(t==='localize'&&Exam.mode==='compare')||(t==='slices'&&slicePend==null&&sliceTarget==null)){frameRegion('all');anim0Yaw(0);cam.pitch=.12}
    $('side').dataset.view=view;const s=$('seg');s.className='';s.hidden=p==='notes'||t==='practice';const solo=['needle','scan'].includes(t); // a tool with a way back, not a tab
    if(SEG[p]&&!solo){s.innerHTML=SEG[p].map(([id,l])=>`<button data-seg="${id}"${['nerve','artery'].includes(id)?` data-cm="${id}"`:id==='body'?' data-v="explore"':['move','slices','neuro','inside'].includes(id)?` data-v="${id}"`:''} class="${id===t?'on':''}" aria-pressed="${id===t}">${l}</button>`).join('');s.querySelectorAll('button').forEach(b=>b.onclick=()=>SEG[p].find(x=>x[0]===b.dataset.seg)[2]())}
    else if(!s.hidden){s.className='back';s.innerHTML='<button id="toPractice"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m14.5 5-7 7 7 7"/></svg>'+(solo?'Body':'Study')+'</button>';$('toPractice').onclick=()=>setView(solo?'explore':'practice')}
  }
  /* ---- layers ---- */
  const LAYERS=[['muscles','Muscles','Mus','#c0483c',()=>showMus,v=>showMus=v],['bones','Bones','Bon','#d8cba9',()=>showBones,v=>showBones=v],['nerves','Nerves','Ner','#e6b93c',()=>showNerves,v=>showNerves=v],['arteries','Arteries','Art','#d0252f',()=>showArt,v=>showArt=v],['other','Tendons','Ten','#a99a8c',()=>showCtx,v=>showCtx=v]];
  let lk='';
  let openL=false;
  function drawLayers(){
    const L=$('layers'),on=(view==='explore'&&!Skin.isMap())||view==='cut'||view==='neuro';L.hidden=!on;
    const n=view==='explore'?hidden.size+(only?1:0):0;$('undo').hidden=!n;$('undo').textContent=only?'Show the whole body':'Show '+n+' hidden';
    if(!on)return;const set=LAYERS.filter(l=>view==='explore'||l[0]!=='other'),k=set.map(l=>l[0]+l[4]()).join()+openL;if(k===lk)return;lk=k;
    L.classList.toggle('open',openL);L.innerHTML='<button id="layersBtn" aria-expanded="'+openL+'" aria-label="Layers"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4 8.5 4.5L12 13 3.5 8.5zM3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5"/></svg></button>'+set.map(([id,l,s,c,get])=>`<button data-layer="${id}" class="${get()?'on':''}" aria-pressed="${!!get()}" aria-label="${l}" style="--dot:${c}"><i></i><span>${l}</span></button>`).join('');
    $('layersBtn').onclick=()=>{openL=!openL;drawLayers()};L.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>{const l=LAYERS.find(x=>x[0]===b.dataset.layer);l[5](!l[4]());recolor();drawLayers()})}
  /* ---- hide and isolate, in Explore ---- */
  let hidden=new Set(),only='';
  const mask=(k,p)=>view!=='explore'||Skin.isMap()?false:only?!(p.k==='bone'||p.m===only):hidden.has(p.m||p.nv||p.ar||p.n);
  const hide=n=>{hidden.add(n);sel=null;renderExplore()},isolate=n=>{only=only===n?'':n;renderExplore()};
  function showAll(){hidden=new Set();only='';if(view==='explore')renderExplore();else recolor()}
  /* ---- direction ring: where on the body you are looking from ---- */
  const DIRS=[['A','Front',0],['L','Left side',Math.PI/2],['P','Back',Math.PI],['R','Right side',-Math.PI/2]];let ry=null;
  function ring(){const y=cam.yaw;if(ry!==null&&Math.abs(y-ry)<.01)return;ry=y;const d=a=>Math.abs(((a-y+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI),at=DIRS.reduce((a,b)=>d(b[2])<d(a[2])?b:a);
    DIRS.forEach(([l,,a])=>{const g=$('dir'+l),t=a-y;g.setAttribute('transform',`translate(${50+40*Math.sin(t)} ${50+40*Math.cos(t)})`);g.classList.toggle('at',l===at[0])});$('dirName').textContent=at[1]}
  /* ---- search ---- */
  let all=null;
  function build(){
    const o=[],add=(n,kind,run,alt='',w=0)=>o.push({n,k:(' '+n+' '+alt).toLowerCase(),kind,run,w});
    const T=[['Flashcards','quiz cards study due',()=>setView('quiz')],['My class','course syllabus exam nursing anatomy physiology a&p bones quiz curriculum teacher list',()=>setView('class')],['Lab practical','pin test exam stations bellringer',()=>{setView('quiz');Practical.setup()}],['Bone markings','bone landmarks foramen process fossa trochanter tubercle osteology skeleton',()=>setView('marks')],['Quick cases','clinical vignette step 1 usmle question bank',()=>Quick.open()],['Examine a patient','case diagnose neuro exam reflex',()=>patient()],['Work back from signs','localize lesion where symptoms',()=>signs()],['Mystery slice','ct quiz cross section',()=>slice()],['Connections','nodes map graph web links related mind map',()=>Connect.open()],['Diseases and conditions','diseases disease pathology illness test',()=>Connect.conditions()],['Progress','heatmap heat map weak strong anki export stats',()=>setView('progress')],
      ['Skin map','dermatomes sensation numb cutaneous',()=>SEG.explore[1][2]()],['Movement','joint range motion flexion extension',()=>setView('move')],['Slices','ct cross section scan photo',()=>setView('slices')],['Cut a nerve','injury lesion palsy',()=>cutTo('nerve')],['Block an artery','blood ischemia',()=>cutTo('artery')],['Brain and cord','stroke neuro lesion herniated disc umn lmn',()=>setView('neuro')],['Needle path','injection procedure line lumbar puncture block chest drain central line',()=>setView('needle')],['Organs','heart lungs liver kidney inside viscera',()=>setView('inside')],['Open a scan','ct mri dicom nifti import patient radiology upload',()=>setView('scan')],['Change the body','female male woman sex fat muscle age build type',()=>Body.open()],['Import class notes','upload pdf slides powerpoint handwriting photo lecture',()=>importNotes()],['My notes','deck cards',()=>setView('deck')],['Dissect','peel layers remove scalpel cadaver',()=>Dissect.start()],['Names on the body','labels label',()=>{if(!Dissect.on)Dissect.toggle('names');if(view!=='explore')setView('explore')}],['Review the facts','approve correct teacher doctor check',()=>Review.open()],['Settings','dark light lights course reset about credits',()=>settings()]];
    for(const[n,a,r]of T)add(n,'Tool',r,a,3);
    for(const d of CONDITIONS)add(cap(d.n),'Condition',()=>Connect.open('disease',d.n),d.also,-.5); // a structure or tool with the same word comes first
    for(const[ws,kind,what]of Deck.SIGNS)add(cap(ws[0]),'Sign',()=>{if(kind==='nerve'){cutTo('nerve');selectNerve(what)}else{Object.assign(NC,{side:'right',...what});if(what.type==='disc')Object.assign(NC,{disc:what.disc,dtype:what.dtype});discNormal=false;setView('neuro')}},ws.join(' '),2);
    const al={};for(const[kind,target,...ws]of Deck.ALIAS)for(const n of target.split('*')[0].split('|'))al[n]=(al[n]||'')+' '+ws.join(' ');
    for(const m in M())add(cap(m),'Muscle',()=>{setView('explore');showMus=true;sel=m;renderExplore();focusMuscle(m)},al[m]);
    for(const n in G.nerves)add(cap(n),'Nerve',()=>{region='all';cutTo('nerve');selectNerve(n)},al[n],1);
    for(const a of arteryList())add(cap(a),'Artery',()=>{cutTo('artery');panel.querySelector('[data-ar="'+CSS.escape(a)+'"]')?.click()},al[a]);
    const seen=new Set();P.parts.forEach((p,k)=>{if(p.k!=='bone'||/tooth|gingiva/i.test(p.n))return;const n=cap(p.n.replace(/^(left|right) /i,'').replace(/ of (left|right) /,' of '));if(seen.has(n))return;seen.add(n);add(n,'Bone',()=>{setView('explore');showBones=true;HLB=new Set([k]);recolor();anim0Yaw(0);flyTo(p.c,p.r)})});
    const BM=[['bmhead','Skull'],['bmspine','Spine'],['bmarm','Arm'],['bmleg','Leg']];for(const[k,g]of BM)for(const x of Classes.sets()[k])add(x.n,'Bone marking',()=>{Marks.load().then(()=>Marks.go(Marks.get(x.n).b,x.n)).catch(()=>setView('marks'))},x.also.join(' ')+' '+g,.5);
    all=o;
  }
  function find(q){
    if(!all)build();const w=q.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(' ').filter(Boolean);if(!w.length)return[];
    return all.map(x=>{let s=x.w;for(const t of w){const i=x.k.indexOf(' '+t);if(i<0&&x.k.indexOf(t)<0)return null;s+=i===0?6:i>0?3:1}return[s-x.n.length/60,x]}).filter(Boolean).sort((a,b)=>b[0]-a[0]).slice(0,9).map(x=>x[1])}
  function search(){
    const q=$('findQ'),h=$('hits');let at=0,list=[];
    const close=()=>{h.hidden=true;q.setAttribute('aria-expanded','false')},go=i=>{const x=list[i];if(!x)return;q.value='';close();q.blur();x.run()};
    const show=()=>{const v=q.value.trim();const askRow=t=>({n:t,kind:'Ask',run:()=>Ask.ask(t)});if(!v){list=[...Ask.TRY.slice(0,4).map(askRow),...['Lab practical','Examine a patient','Needle path'].map(n=>(all||(build(),all)).find(x=>x.n===n)).filter(Boolean)]}else{list=find(v);if(Ask.looks(v)||!list.length)list=[askRow(v),...list.slice(0,6)]}at=0;h.hidden=false;q.setAttribute('aria-expanded','true');
      h.innerHTML=list.length?list.map((x,i)=>`<button role="option" data-i="${i}" class="${i?'':'at'}"><span>${esc(x.n)}</span><span>${x.kind}</span></button>`).join(''):'';h.querySelectorAll('button').forEach(b=>{b.onpointerdown=e=>e.preventDefault();b.onclick=()=>go(+b.dataset.i)})};
    q.onfocus=show;q.oninput=show;q.onblur=()=>setTimeout(close,120);
    q.onkeydown=e=>{if(e.key==='Escape'){q.value='';q.blur();return}if(e.key==='Enter'){e.preventDefault();go(at);return}const d={ArrowDown:1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();at=(at+d+list.length)%list.length;h.querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('at',i===at);if(i===at)b.scrollIntoView({block:'nearest'})})};
    document.addEventListener('keydown',e=>{if((e.key==='/'&&!e.target.matches('input,textarea,select'))||(e.key==='k'&&(e.metaKey||e.ctrlKey))){e.preventDefault();q.focus()}});
  }
  /* ---- practice: everything that tests you, in one place ---- */
  const patient=()=>{setView('localize');if(Exam.mode!=='patient')Exam.go('patient')},signs=()=>{setView('localize');if(Exam.mode!=='compare')Exam.go('compare')};
  async function slice(){setView('slices');for(let i=0;i<300&&!$('sqs');i++)await new Promise(r=>setTimeout(r,100));if(view==='slices')$('sqs')?.click()}
  async function importNotes(){setView('deck');await Deck.ready();Notes.open()}
  const COURSE={nursing:'Nursing / A&P',premed:'Pre-med',pa:'PA'};
  function practice(){
    setXray([]);const any=Object.keys(S.cards).length;npaint=()=>null;paint=any?m=>{const x=mastery(m);return x===null?null:heat(x)}:()=>null;recolor();
    const own=['mine','cases'].includes(S.track);if(own){S.track=S.course||'nursing';$('track').value=S.track;save();buildCards()}
    const keep=region;region='all';const due=dueCards().length;region=keep;const tot=Object.values(S.cards).reduce((a,r)=>a+r.seen,0),right=Object.values(S.cards).reduce((a,r)=>a+r.right,0),x=S.exam,l=(S.practical||[]).at(-1);
    const mine=Deck.list().length,mdue=Deck.list().filter(c=>!c.schedule||c.schedule.due<=today()).length;
    const big=(id,ic,t,d)=>`<button class="big-go" id="${id}"><span class="ic">${icon(ic)}</span><strong>${t}</strong><small>${d}</small></button>`,small=(id,ic,t,d='')=>`<button class="tile" id="${id}">${icon(ic)}<span>${t}${d?'<small>'+d+'</small>':''}</span></button>`;
    const[ct,cs]=Classes.tile();
    panel.innerHTML='<h2>What are you studying?</h2>'+(S.cls?'<button id="stClass" class="launch two"><span>'+esc(ct)+(cs?'<small>'+esc(cs)+'</small>':'')+'</span></button>':Daily.launch()+big('stClass','study',ct,cs))+
      (mine?big('stNotes','notes','My lectures',mine+' card'+(mine>1?'s':'')+', '+mdue+' due'):big('stNotes','notes','Turn my lecture into cards','Slides, a PDF, or a photo of your notes'))+
      big('stIll','patient','Study a disease',CONDITIONS.length+' conditions, each shown on the body')+
      (S.seen||any?'':'<button class="example" id="stDemo">New here? See what one cut nerve does</button>')+
      '<h3>Practice</h3><div class="tiles">'+(S.cls?small('startDay','practice','Today’s six'):'')+small('prCards','cards','Flashcards',due+' ready')+small('prLab','pin','Lab practical',l?l.got+' of '+l.max+' last time':'')+small('prMarks','bone','Bone markings')+small('prQuick','case','Patient cases',S.quick?.n?S.quick.right+' of '+S.quick.n:'')+small('prPatient','patient','Examine a patient',x?x.n+' solved':'')+small('prSigns','signs','Work back from signs')+small('prSlice','slice','Read a CT slice')+small('prIll','ask','Name the disease')+small('prProg','chart','My progress',tot?Math.round(100*right/tot)+'% correct':'')+'</div>'+
      (mine?'<div class="row"><button class="btn" id="prMine">Study my cards</button></div>':'')+
      (S.course==='pa'||S.track==='pa'?'<button class="example" id="prCases">Draft PA cases, for reviewers</button>':'');
    $('stClass').onclick=()=>setView('class');$('stNotes').onclick=()=>mine?setView('deck'):importNotes();$('stIll').onclick=()=>Connect.conditions();$('prIll').onclick=()=>Connect.test();if($('stDemo'))$('stDemo').onclick=()=>Intro.start(true);
    $('startDay').onclick=()=>setView('daily');$('prCards').onclick=()=>setView('quiz');if($('prMine'))$('prMine').onclick=()=>{S.track='mine';$('track').value='mine';setView('quiz')};
    $('prLab').onclick=()=>{setView('quiz');Practical.setup()};$('prMarks').onclick=()=>setView('marks');$('prPatient').onclick=patient;$('prQuick').onclick=()=>Quick.open();$('prSigns').onclick=signs;$('prSlice').onclick=slice;$('prProg').onclick=()=>setView('progress');if($('prCases'))$('prCases').onclick=()=>{S.track='cases';$('track').value='cases';setView('quiz')};
  }
  /* ---- lights ---- */
  const PAL={on:{DIM:[214,199,193],MUS:[186,68,57],BONE:[236,228,211],NERVE:[240,190,52],NDIM:[222,208,172],CTX:[205,196,188],SEL:[18,165,179],SIB:[126,184,186],BAD:[204,44,36],GOOD:[38,150,98],PARTC:[240,150,40],UMNC:[126,70,206],LMNC:[204,44,36],ARTD:[222,178,174],ARTH:[232,20,36],ARTC:[200,30,42]},
    dim:{DIM:[84,72,74],MUS:[176,74,62],BONE:[226,214,194],NERVE:[240,200,92],NDIM:[116,104,76],CTX:[92,82,80],SEL:[64,206,212],SIB:[104,158,162],BAD:[232,76,64],GOOD:[95,191,134],PARTC:[240,160,72],UMNC:[176,120,236],LMNC:[232,76,64],ARTD:[104,60,62],ARTH:[255,92,92],ARTC:[200,52,58]}};
  function lights(v){S.lights=v;save();document.documentElement.dataset.lights=v;const T={DIM,MUS,BONE,NERVE,NDIM,CTX,SEL,SIB,BAD,GOOD,PARTC,UMNC,LMNC,ARTD,ARTH,ARTC};for(const k in PAL[v])PAL[v][k].forEach((x,i)=>T[k][i]=x);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content',v==='dim'?'#0f252c':'#c9dadb');if(typeof P==='object'&&P&&colors)recolor()}
  function settings(){$('aitog').checked=S.ai!==false;$('lightsTog').checked=S.lights==='dim';$('askAI').checked=!!S.askAI;version();$('verMsg').textContent='';$('settings').showModal()}
  /* ---- everything offline ---- */
  async function saveAll(){const b=$('offAll'),n=$('offNote'),L=['neuro.bin','skin.bin','rig.bin','life.bin','shape.bin','attach.bin','bones.bin','ct.bin','lab.bin',...Array.from({length:6},(_,i)=>`photo_0${i}.webp`)];b.disabled=true;let k=0;try{for(const f of L){n.textContent=`Saving ${++k} of ${L.length}…`;const r=await fetch(f);if(!r.ok)throw 0;await r.arrayBuffer()}n.textContent=navigator.serviceWorker?.controller?'Saved. The whole app now works with no internet.':'Loaded. Add the app to your Home Screen and press this again to keep it.';b.textContent='Saved'}catch{n.textContent='Could not finish. Check the connection and try again.'}b.disabled=false}
  /* ---- phone sheet ---- */
  function sheet(){
    const g=$('grab'),s=$('side'),set=h=>{document.documentElement.style.setProperty('--sheet',h);const t=performance.now();(function f(){dirty=true;if(performance.now()-t<320)requestAnimationFrame(f)})()};let y0=0,h0=0,mv=false;
    g.onpointerdown=e=>{g.setPointerCapture(e.pointerId);y0=e.clientY;h0=s.offsetHeight;mv=false;s.classList.add('drag')};
    g.onpointermove=e=>{if(!s.classList.contains('drag'))return;if(Math.abs(e.clientY-y0)>4)mv=true;if(mv)set(Math.max(80,Math.min(innerHeight-150,h0+y0-e.clientY))+'px')};
    g.onpointerup=g.onpointercancel=()=>{s.classList.remove('drag');const f=s.offsetHeight/innerHeight;if(!mv)set(f>.6?'44vh':f<.25?'44vh':'76vh');else set(f<.26?'92px':f<.6?'44vh':'76vh')};
    g.onkeydown=e=>{if(e.key==='ArrowUp')set('76vh');if(e.key==='ArrowDown')set('92px')}}
  function init(){
    $('rail').innerHTML=PLACES.map(([k,l,ic])=>`<button class="place" data-place="${k}">${icon(ic)}<span>${l}</span></button>`).join('');
    // coming back to a place returns to the tab you left; pressing it again goes to its start
    document.querySelectorAll('.place').forEach(b=>b.onclick=()=>{const k=b.dataset.place,s=SEG[k]?.find(x=>x[0]===last[k]);if(k!==place()&&s)s[2]();else HOME[k]()});
    $('ring').querySelector('svg').innerHTML='<circle cx="50" cy="50" r="40"/><path d="M50 42a5 5 0 1 0 .01 0zM41 60a9 7 0 0 1 18 0z"/>'+DIRS.map(([l,n])=>`<g id="dir${l}" role="button" tabindex="0" aria-label="View: ${n}"><circle r="12"/><text>${l}</text></g>`).join('');
    DIRS.forEach(([l,,a])=>{const g=$('dir'+l),f=()=>{anim0Yaw(a);cam.pitch=.1};g.onclick=f;g.onkeydown=e=>{if(e.key==='Enter')f()}});
    $('undo').onclick=showAll;$('gear').onclick=settings;search();sheet();
    $('lightsTog').onchange=e=>lights(e.target.checked?'dim':'on');$('aitog').onchange=e=>{S.ai=e.target.checked;save();buildCards();if(view==='practice')practice();if(view==='daily')setView('practice')};$('snap').onclick=snapshotView;$('offAll').onclick=saveAll;$('verGo').onclick=checkUpdate;$('openReview').onclick=()=>{$('settings').close();Review.open()};$('openIntro').onclick=()=>{$('settings').close();setView('explore');Intro.start(true)};$('askAI').onchange=e=>{S.askAI=e.target.checked;save()};$('openGuide').onclick=()=>{$('settings').close();$('guide').showModal()};
    const rs=$('reset');rs.onclick=()=>{if(rs.dataset.arm){S.cards={};delete S.exam;delete S.practical;delete S.day;delete S.quick;save();delete rs.dataset.arm;rs.textContent='Progress erased';if(view==='practice')practice()}else{rs.dataset.arm=1;rs.textContent='Tap again to erase'}};
    new MutationObserver(sync).observe(panel,{childList:true,attributes:true,attributeFilter:['class']});lights(S.lights||'on');
  }
  const tool=(id,ic,t)=>`<button class="tl" id="${id}">${icon(ic)}<span>${esc(t)}</span></button>`;
  const tile=(id,ic,t)=>`<button class="tile" id="${id}">${icon(ic)}<span>${esc(t)}</span></button>`;
  return{tile,importNotes,tool,icon,init,sync,ring,practice,mask,hide,isolate,showAll,settings,find,lights,patient,signs,get only(){return only},get hidden(){return hidden}};
})();

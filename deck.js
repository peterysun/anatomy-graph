'use strict';
// Never insert imported markup into a DOM, even a detached document (images can fetch).
const Deck=(()=>{
  const key='anatomygraph_deck_v1', max=2000000;
  let cards=[], course='', index, pattern, page=0, filter='', query='', busy=false, last=-1;
  // Each token keeps its place in the original text, so a match can be blanked out or highlighted there.
  const SHORT={n:'nerve',nn:'nerve',a:'artery',aa:'artery',m:'muscle',mm:'muscle',l:'left',r:'right'};
  function tokens(raw){
    const out=[];
    for(const x of raw.matchAll(/(?:[ctls]\d{1,2}\/[ctls]?\d{1,2}(?![\p{L}\d]))|[\p{L}\p{N}]+/giu)){
      let t=x[0].toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
      const end=x.index+x[0].length,dot=raw[end]==='.';
      if(t==='s'&&/['’]/.test(raw[x.index-1]||''))continue;                 // Erb's -> erb
      if(SHORT[t]&&(dot||(t==='n'&&out.length)))t=SHORT[t];                 // "axillary n." and "axillary n"
      t=({peroneus:'fibularis',peroneal:'fibular',disks:'disc',disk:'disc',discs:'disc'})[t]||t;
      out.push({t,start:x.index,end:end+(dot&&SHORT[x[0].toLowerCase()]?1:0)});
    }
    return out;
  }
  const norm=s=>tokens(s).map(x=>x.t).join(' ');

  // How students write it. A trailing note marks a link that is broader than the words used.
  const ALIAS=[
    ['muscle','trapezius','traps'],['muscle','sternocleidomastoid','scm'],['muscle','deltoid','delts','delt'],['muscle','latissimus dorsi','lats','lat dorsi'],
    ['muscle','pectoralis major','pec major'],['muscle','pectoralis minor','pec minor'],['muscle','subscapularis','subscap'],['muscle','infraspinatus muscle','infraspinatus'],
    ['muscle','biceps brachii','biceps'],['muscle','triceps brachii','triceps'],['muscle','gastrocnemius','gastroc','gastrocs'],
    ['muscle','gluteus maximus','glut max','glute max'],['muscle','gluteus medius','glut med','glute med'],['muscle','gluteus minimus','glut min','glute min'],
    ['muscle','tibialis anterior','tib ant','anterior tibialis'],['muscle','tibialis posterior','tib post','posterior tibialis'],['muscle','tensor fasciae latae','tfl','tensor fascia lata'],
    ['muscle','flexor digitorum profundus','fdp'],['muscle','flexor digitorum superficialis','fds'],['muscle','flexor pollicis longus','fpl'],['muscle','flexor carpi radialis','fcr'],
    ['muscle','flexor carpi ulnaris','fcu'],['muscle','extensor carpi radialis longus','ecrl'],['muscle','extensor carpi radialis brevis','ecrb'],['muscle','extensor carpi ulnaris','ecu'],
    ['muscle','extensor digitorum','edc'],['muscle','extensor pollicis longus','epl'],['muscle','extensor pollicis brevis','epb'],['muscle','abductor pollicis longus','apl'],
    ['muscle','abductor pollicis brevis','apb'],['muscle','extensor hallucis longus','ehl'],['muscle','extensor digitorum longus','edl'],['muscle','flexor hallucis longus','fhl'],['muscle','flexor digitorum longus','fdl'],
    ['muscle','rectus femoris|vastus lateralis|vastus medialis|vastus intermedius','quadriceps femoris','quadriceps','quads'],
    ['muscle','semitendinosus|semimembranosus|long head of biceps femoris','hamstrings','hamstring'],
    ['muscle','supraspinatus|infraspinatus muscle|teres minor|subscapularis','rotator cuff','sits muscles'],
    ['muscle','rhomboid major|rhomboid minor','rhomboids'],
    ['nerve','musculocutaneous nerve','mcn'],['nerve','long thoracic nerve','ltn'],['nerve','anterior interosseous nerve','ain'],
    ['nerve','spinal accessory nerve','cn xi','cn 11','cranial nerve xi','accessory nerve'],['nerve','oculomotor nerve','cn iii','cn 3','cranial nerve iii'],['nerve','trochlear nerve','cn iv','cn 4','cranial nerve iv'],
    ['nerve','mandibular nerve','v3','cn v3'],['nerve','abducens nerve','cn vi','cn 6','cranial nerve vi','abducent nerve'],['nerve','facial nerve','cn vii','cn 7','cranial nerve vii'],
    ['nerve','glossopharyngeal nerve','cn ix','cn 9','cranial nerve ix'],['nerve','vagus nerve','cn x','cn 10','cranial nerve x','vagus'],['nerve','hypoglossal nerve','cn xii','cn 12','cranial nerve xii'],
    ['nerve','radial nerve*shown as the whole radial nerve','posterior interosseous nerve','pin'],['nerve','vagus nerve*shown as the whole vagus nerve','recurrent laryngeal nerve']];
  // A named sign or syndrome opens the matching injury. Each one names the page that describes it.
  const W='https://en.wikipedia.org/wiki/';
  const SIGNS=[
    [['wrist drop','saturday night palsy'],'nerve','radial nerve',W+'Wrist_drop'],
    [['winged scapula','scapular winging','winging of the scapula','scapula winging'],'nerve','long thoracic nerve',W+'Winged_scapula'],
    [['foot drop','footdrop'],'nerve','common fibular nerve',W+'Foot_drop','most common site; L5 root also possible'],
    [['claw hand','ulnar claw'],'nerve','ulnar nerve',W+'Ulnar_claw'],
    [['ape hand','ape thumb'],'nerve','median nerve',W+'Ape_hand_deformity'],
    [['carpal tunnel','cts'],'nerve','median nerve',W+'Carpal_tunnel_syndrome','shows a full median cut; carpal tunnel affects only the hand branches'],
    [['trendelenburg'],'nerve','superior gluteal nerve',W+'Trendelenburg_gait'],
    [['bell palsy','bells palsy'],'nerve','facial nerve',W+'Bell%27s_palsy'],
    [['erb palsy','erbs palsy','erb duchenne','waiter tip','waiters tip'],'lesion',{type:'root',level:'C5'},W+'Erb%27s_palsy','upper trunk is C5 and C6; C5 shown'],
    [['klumpke palsy','klumpkes palsy','klumpke paralysis','klumpke'],'lesion',{type:'root',level:'C8'},W+'Klumpke_paralysis','lower trunk is C8 and T1; C8 shown'],
    [['weber syndrome','webers syndrome'],'lesion',{type:'midbrain'},W+'Weber%27s_syndrome'],
    [['millard gubler'],'lesion',{type:'pons'},W+'Millard%E2%80%93Gubler_syndrome'],
    [['brown sequard'],'lesion',{type:'hemi',level:'T10'},W+'Brown-S%C3%A9quard_syndrome','T10 shown as an example level'],
    [['cauda equina syndrome'],'lesion',{type:'disc',disc:'L4/L5',dtype:'central'},W+'Cauda_equina_syndrome','central L4/L5 disc shown']];
  function dictionary(){
    index=new Map();
    function add(label,kind,name=label,extra={}){
      const token=norm(label);
      if(!token)return;
      if(!index.has(token))index.set(token,[]);
      const bucket=index.get(token);
      if(!bucket.some(l=>l.kind===kind&&l.name===name))bucket.push({kind,name,...extra});
    }
    function alias(){
      for(const [w,plane] of [['sagittal plane','sagittal'],['mid sagittal plane','sagittal'],['midsagittal plane','sagittal'],['frontal plane','coronal'],['coronal plane','coronal'],['transverse plane','axial'],['axial plane','axial'],['horizontal plane','axial']])add(w,'slice',plane+' plane',{plane});
      for(const [kind,target,...words] of ALIAS){
        const [names,note]=target.split('*');
        for(const name of names.split('|'))for(const w of words){
          const found=kind==='muscle'&&!M()[name]?(index.get(norm(name))||[]).filter(l=>l.kind==='muscle').map(l=>l.name):[name];   // "biceps" reaches both heads
          for(const x of found)add(w,kind,x,note?{defaults:[note],loose:true}:{});
        }
        if(kind==='muscle'&&names.includes('|'))continue;
      }
      for(const [words,kind,what,src,note] of SIGNS)for(const w of words){
        const token=norm(w);if(!index.has(token))index.set(token,[]);
        index.get(token).push({kind,name:kind==='nerve'?what:'',cfg:kind==='lesion'?what:undefined,via:w,src,defaults:note?[note]:undefined});
      }
    }
    for(const m in M()){
      add(m,'muscle');
      add(m.replace(/ muscle$/,''),'muscle',m);
      const group=m.split(/(?:head|part|belly) of /)[1];
      if(group&&!M()[group])add(group,'muscle',m);
    }
    for(const n in G.nerves){
      add(n,'nerve');
      if(n.endsWith(' nerve'))add('nerve '+n.slice(0,-6),'nerve',n);
    }
    const arteries=new Set([...Object.values(AJ.supply).flat(),...Object.keys(AJ.parent),...Object.values(AJ.parent)]);
    for(const a of arteries){
      add(a,'artery');
      if(a.endsWith(' artery'))add('artery '+a.slice(0,-7),'artery',a);
    }
    for(const [id,n] of Object.entries(SJ?.names||{})){
      if(!/^(left|right) /.test(n))add(n,'slice',n,{id:+id});
      add(n.replace(/^(left|right) /,''),'slice',n,{id:+id});
    }
    for(const p of NJ?.parts||[]){
      if(!/^(Left|Right) /.test(p.n))add(p.n,'brain');
      add(p.n.replace(/^(Left|Right) /,''),'brain',p.n);
    }
    alias();
    pattern=new RegExp('\\b(?:'+[...index.keys()].sort((a,b)=>b.length-a.length).join('|')+')\\b','g');
  }

  function lesionLink(text){
    if(!NJ)return;
    const t=norm(text),side=t.match(/\b(left|right)\b/)?.[1],area=t.match(/\b(arm|leg|face)\b/)?.[1];
    const level=t.match(/\b([ctls]\d{1,2})\b/)?.[1].toUpperCase();
    const disc=/\b(disc|herniat\w*|prolapse\w*|hnp|far lateral|posterolateral|foraminal)\b/.test(t)&&DISCS.find(d=>t.includes(d.toLowerCase()));   // "Erb's palsy C5/C6" names roots, not a disc
    let cfg;
    if(disc)cfg={type:'disc',disc,side,dtype:/central/.test(t)?'central':/foraminal|far lateral/.test(t)&&disc[0]==='L'?'foraminal':'posterolateral'};
    else if(/complete (?:spinal )?cord/.test(t)&&level)cfg={type:'complete',level};
    else if(/half (?:of the spinal )?cord|hemicord/.test(t)&&level)cfg={type:'hemi',level,side};
    else if(/nerve root|\broot\b|radiculopathy/.test(t)&&level&&Object.values(NJ.L.roots).some(a=>a.includes(level)))cfg={type:'root',level,side};
    else if(/motor cortex/.test(t))cfg={type:'cortex',side,area:area||'arm'};
    else {
      const site=t.match(/\b(internal capsule|midbrain|pons|medulla)\b/)?.[1];
      if(site&&!/renal medulla/.test(t))cfg={type:site==='internal capsule'?'capsule':site,side};
    }
    if(!cfg||cfg.level&&!LEVS().includes(cfg.level))return;
    const defaults=[];
    if(!cfg.side&&cfg.type!=='complete'&&cfg.dtype!=='central'){cfg.side='right';defaults.push('right side')}
    if(cfg.type==='cortex'&&!area)defaults.push('arm area');
    if(disc&&!/central|foraminal|far lateral|posterolateral/.test(t))defaults.push('posterolateral');
    return {kind:'lesion',name:lesionLabel(disc?{...cfg,level:disc}:cfg),cfg,defaults};
  }

  // Every structure or sign named in a text, with its place in the original wording.
  function scan(raw){
    const ts=tokens(raw),t=ts.map(x=>x.t).join(' '),at=[];let n=0;
    ts.forEach((x,i)=>{at[n]=i;n+=x.t.length+1});
    const hits=[];
    for(const m of t.matchAll(pattern)){
      const i=at[m.index];if(i===undefined)continue;
      let j=i,len=ts[i].t.length;while(len<m[0].length)len+=ts[++j].t.length+1;
      hits.push({word:m[0],start:ts[i].start,end:ts[j].end,side:t.slice(0,m.index).match(/\b(left|right) (?:muscle )?$/)?.[1],links:index.get(m[0])});
    }
    return {t,hits};
  }
  const PATH=/\b(pass(?:es|ing)?|runs?|running|cours(?:e|es|ing)|between|deep to|superficial to|lateral to|medial to|anterior to|posterior to|pierc\w*|travel\w*|near|beneath|under|behind|along|through|winds?|adjacent|relations?)\b/;
  const HURT=/\b(injur\w*|damage\w*|lesion\w*|cut|sever\w*|block\w*|herniat\w*|disc|palsy|entrap\w*|compress(?:ed|ion)|neuropathy|syndrome|fracture)\b/;
  function link(card){
    const {front,back,schedule,course,loc,origin,quote,entity_id}=card;
    // A blanked-out card is linked from the student's full line, not from the line with the answer missing.
    const text=origin==='rules'&&quote?quote:front+' '+back,{t,hits}=scan(text);
    const signs=hits.flatMap(h=>h.links.filter(l=>l.via)),plain=hits.map(h=>({...h,links:h.links.filter(l=>!l.via)}));
    const named=k=>[...new Set(plain.flatMap(h=>h.links.filter(l=>l.kind===k).map(l=>l.name)))];
    const ms=named('muscle'),ns=named('nerve'),as=named('artery');
    const listed=ns.length===1&&ms.length>0&&!HURT.test(t)&&!PATH.test(t)&&/[:=→–—]|->|\s-\s/.test(text);   // "Radial n: triceps, supinator"
    const intent=/\bslice|cross section|\bct\b|sagittal|axial|coronal/.test(t)?'slice':
      /where is the lesion|locali[sz]/.test(t)?'localization':
      HURT.test(t)||signs.length?'lesion':
      /blood supply|arterial|perfus/.test(t)?'blood supply':
      listed||/innerv|nerve (?:to|suppl)|supplied by|→|->/.test(text.toLowerCase())||/nerve suppl/.test(t)?'innervation':
      t.match(/\b(origin|insertion|action|root)\b/)?.[1]||'structure';
    const links=[];
    const push=l=>{if(!links.some(a=>a.kind===l.kind&&a.name===l.name&&a.side===l.side))links.push(l)};
    const lesion=lesionLink(/^where is the lesion/i.test(front)?back:text);
    if(lesion&&intent!=='slice')push(lesion);
    for(const h of plain)for(const l of h.links){
      if(h.side&&/^(left|right) /i.test(l.name)&&!l.name.toLowerCase().startsWith(h.side))continue;
      push({...l,side:h.side});
    }
    const side=t.match(/\b(left|right)\b/)?.[1];
    for(const l of signs){
      if(l.kind==='nerve'){if(!ns.length)push(l)}                                  // the nerve the student named wins over the usual one
      else if(!lesion){const cfg={...l.cfg};if(cfg.type!=='disc')cfg.side=side||'right';
        push({...l,name:lesionLabel(cfg.disc?{...cfg,level:cfg.disc}:cfg),cfg})}
    }
    const preferred=intent==='slice'?'slice':intent==='blood supply'?'artery':intent==='lesion'?(lesion||links.some(l=>l.kind==='lesion')?'lesion':'nerve'):listed?'nerve':'';
    if(preferred)links.sort((a,b)=>+(b.kind===preferred)-+(a.kind===preferred));
    let verdict='unchecked',reference='',source='';
    const positive=!/\b(no|not|never|except|without|incorrect|false|doesn t|doesn|or)\b/.test(t);
    const n=ns[0],near=r=>r.nerve.some(x=>family(n).includes(x)||family(x).includes(n));
    // "biceps" means both heads: a group disagrees only if none of its heads fits
    const groups=plain.map(h=>h.links.filter(l=>l.kind==='muscle').map(l=>l.name)).filter(g=>g.length);
    const signNerves=[...new Set(signs.filter(l=>l.kind==='nerve').map(l=>l.name))];
    if(ns.length===1&&signNerves.length===1&&intent==='lesion'){
      reference=signs[0].via+' → '+signNerves[0];source='<a href="'+signs[0].src+'" target="_blank" rel="noopener">Wikipedia</a>';
      if(positive)verdict=n===signNerves[0]?'agree':family(n).includes(signNerves[0])||family(signNerves[0]).includes(n)?'unchecked':'conflict';
    }else if(ns.length===1&&ms.length&&intent==='innervation'&&ms.some(m=>M()[m].nerve.length)){
      const shown=[...new Set(ms.map(m=>M()[m].nerve.join(', ')).filter(Boolean))];
      reference=ms.length===1||shown.length===1?shown.join('; '):ms.map(m=>m+': '+M()[m].nerve.join(', ')).join('; ');
      source='Nerve · '+badge(ms[0],'nerve');
      if(positive&&(back||listed||/→|->|innervated by|innervates|supplied by|supplies/i.test(text))){
        const wrong=groups.filter(g=>g.every(m=>ok(m,'nerve')&&M()[m].nerve.length&&!near(M()[m])));
        const right=groups.every(g=>g.some(m=>ok(m,'nerve')&&M()[m].nerve.includes(n)));
        const loose=plain.some(h=>h.links.some(l=>l.kind==='nerve'&&l.loose));
        verdict=wrong.length?'conflict':right&&!loose?'agree':'unchecked';
        if(wrong.length)reference=wrong.map(g=>g[0]+': '+M()[g[0]].nerve.join(', ')).join('; ');
      }
    }else if(ms.length===1){
      const m=ms[0],r=M()[m];
      if(intent==='blood supply'&&AJ.supply[m]){
        reference=AJ.supply[m].join(', ');source=esc(AJ.src[m]||'Arterial graph');
        if(positive&&as.length===1&&AJ.supply[m].includes(as[0]))verdict='agree';
      }else if(['action','origin','insertion'].includes(intent)&&r.facts[intent]){
        reference=r.facts[intent];source=cap(intent)+' · '+badge(m,intent);
        if(positive&&back&&ok(m,intent)&&reference.split(';').concat(reference).some(v=>norm(v)===norm(back)||(' '+norm(v)+' ').startsWith(' '+norm(back)+' of the ')&&norm(back).includes(' ')))verdict='agree';
      }
    }
    const grounded=entity_id&&quote&&NoteAI.candidates(quote).includes(entity_id)?entity_id:undefined;
    return {front,back,schedule,course,loc,origin,quote,entity_id:grounded,links,intent,verdict,reference,source};
  }
  function rows(raw,sep){
    if(!sep)return raw.split('\n').map(line=>[line]);
    const out=[];let row=[],v='',quoted=false;
    for(let i=0;i<raw.length;i++){
      const x=raw[i];
      if(x==='"'&&quoted&&raw[i+1]==='"'){v+='"';i++}
      else if(x==='"'&&(quoted||!v))quoted=!quoted;
      else if(!quoted&&(x===sep||x==='\n')){
        row.push(v);v='';
        if(x==='\n'){out.push(row);row=[]}
      }else v+=x;
    }
    if(quoted)throw Error('Unclosed quote in the imported file.');
    out.push([...row,v]);return out;
  }
  function parse(raw,format='auto'){
    if(raw.length>max)throw Error('Split your file into smaller batches (2 million characters maximum).');
    raw=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    if(/^\s*\{\s*"/.test(raw)){
      const data=JSON.parse(raw);
      if(data.version!==1||!Array.isArray(data.cards))throw Error('Expected a My deck backup.');
      return data.cards.map(({front,back,schedule,...meta})=>{
        if(typeof front!=='string'||typeof back!=='string'||!front.trim()||
          (schedule&&(![schedule.box,schedule.due,schedule.seen,schedule.right,schedule.wrong].every(n=>Number.isSafeInteger(n)&&n>=0)||schedule.box>5)))throw Error('Invalid card or schedule.');
        const extra={};for(const k of ['course','loc','origin','quote','entity_id'])if(typeof meta[k]==='string')extra[k]=meta[k].slice(0,2000);
        return link({front,back,schedule,...extra});
      });
    }
    const header=raw.match(/^#separator:\s*(\S+)/im)?.[1].toLowerCase();
    const html=/^#html:\s*true/im.test(raw);
    raw=raw.replace(/^#(?:separator|html|columns|tags|deck|notetype|guid)[^:\n]*:.*$/gim,'').trimEnd();
    const sep=({tab:'\t',comma:',',semicolon:';',pipe:'|',space:' ',colon:':'})[header]||
      (format==='notes'?'':raw.includes('\t')?'\t':format==='csv'||/^(?:front|question),/i.test(raw.trim())?',':'');
    function clean(s=''){
      if(html)s=s.replace(/<br\s*\/?>/gi,' ').replace(/<[^>]*>/g,'').replace(/&(amp|quot|nbsp|lt|gt|#39);/gi,(_,k)=>({amp:'&',quot:'"',nbsp:' ',lt:'<',gt:'>','#39':"'"})[k.toLowerCase()]);
      return s.trim();
    }
    const out=[];
    for(let [a,b] of rows(raw,sep)){
      if(!sep&&/^#\s|^#{2,6}\s/.test(a))continue;
      const front=clean(a).replace(/^[-*+] +/,'').replace(/\*\*/g,''),back=clean(b);
      if(!front||(!out.length&&/^(front|question)$/i.test(front)&&/^(back|answer)$/i.test(back)))continue;
      out.push(link({front,back}));
    }
    return out;
  }
  const backup=(list=cards)=>JSON.stringify({version:1,cards:list.map(({front,back,schedule,course,loc,origin,quote,entity_id})=>({front,back,schedule,course,loc,origin,quote,entity_id}))});
  function store(list){
    const json=backup(list);
    if(json.length>max)throw Error('Deck full. Export a backup before removing cards.');
    try{localStorage.setItem(key,json)}catch{throw Error('Could not save. Check browser storage and free space.')}
    cards=list;
  }
  function add(raw,format){
    return addCards(parse(raw,format));
  }
  function addCards(incoming){
    if(!incoming.length)throw Error('No cards found. Try one note per line.');
    const combined=new Map(cards.map(c=>[JSON.stringify([c.front,c.back]),c]));
    for(const c of incoming){
      const id=JSON.stringify([c.front,c.back]);
      if(!combined.has(id))combined.set(id,c);
    }
    const n=combined.size-cards.length;
    store([...combined.values()]);filter=query='';page=0;last=-1;
    frameRegion("all");anim0Yaw(0);
    render('Added '+n+' cards · '+(incoming.length-n)+' duplicates skipped');
  }
  const mine=()=>cards.filter(c=>!course||c.course===course);
  const lectures=()=>[...new Set(cards.map(c=>c.course).filter(Boolean))];
  function gaps(){
    const ms=new Set(),ns=new Set(),possible=new Set();
    for(const c of mine())for(const l of c.links){
      if(l.kind==='muscle')ms.add(l.name);
      if(l.kind==='nerve')ns.add(l.name);
    }
    for(const m of ms)for(const n of nervesOf(m))if(!ns.has(n))possible.add(m);
    for(const n of ns)for(const m of musclesOf(n))if(!ms.has(m))possible.add(m);
    return [...possible].filter(m=>nervesOf(m).length&&ok(m,'nerve'));
  }
  function entry(c,i,revealed=true){
    const l=c.links;
    let h='<article class="dc"><div class="note">'+esc(cap(c.intent))+' · '+(c.origin==='ai'?'AI-drafted from your notes':l.length?'Linked by rules':'Text only')+(c.loc&&revealed?' · '+esc(c.loc):'')+'</div><strong>'+esc(c.front)+'</strong>';
    if(revealed){
      if(c.back)h+='<div class="answer">'+esc(c.back)+'</div>';
      if(c.quote)h+='<div class="note">Your notes: “'+esc(c.quote)+'”</div>';
      if(c.reference)h+='<div class="ref"><b class="'+c.verdict+'">'+cap(c.verdict)+'</b> · '+c.source+'<br>Graph — '+esc(c.reference)+'</div>';
      else if(c.back)h+='<div class="note">Your answer · unchecked</div>';
      if(l.length){
        h+='<div class="row"><button class="btn small" data-show="'+i+'">Show me</button><select class="linkpick" aria-label="Structure to show">'+l.map((a,j)=>'<option value="'+j+'">'+esc(cap(a.kind)+' · '+a.name+(a.defaults?.length?' (assumed '+a.defaults.join(', ')+')':''))+'</option>').join('')+'</select></div>';
      }
    }
    return h+'</article>';
  }
  function wireShow(){
    panel.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>show(+b.dataset.show,+b.nextElementSibling.value));
  }
  async function show(i,j=0){
    const l=cards[i].links[j];if(!l)return;
    last=i;region='all';panel.scrollTop=0;
    if(l.kind==='muscle'){
      setView('explore');sel=l.name;renderExplore();focusMuscle(sel,l.side);
    }else if(l.kind==='nerve'){
      showNerves=true;cutMode='nerve';setView('cut');selectNerve(l.name);
    }else if(l.kind==='artery'){
      cutMode='artery';setView('cut');cutA=l.name;renderCut();
      const target=[...panel.querySelectorAll('[data-ar]')].find(b=>b.dataset.ar===cutA);
      if(target)target.click();
      else panel.insertAdjacentHTML('afterbegin','<p>No downstream muscle model for this artery.</p>');
    }else if(l.kind==='slice'){
      SL.quiz=null;SL.lab=true;SL.plane=l.plane||norm(cards[i].front).match(/sagittal|coronal/)?.[0]||'axial';
      sliceTarget=l.id;setView('slices');
    }else if(l.kind==='lesion'){
      Object.assign(NC,l.cfg);NC.side=NC.side||'right';discNormal=false;setView('neuro');
    }else{
      await loadNeuro();
      if(view!=='deck'&&view!=='quiz')return;
      setView('neuro');
      await renderNeuro();
      if(view!=='neuro')return;
      showCortex=true;neuroColor([l.name.toLowerCase()]);buildPath([],[]);
      paint=()=>DIM;recolor();
      panel.innerHTML='<h2>'+esc(l.name)+'</h2><p>Highlighted in red · structure only</p><button class="btn" id="returnDeck">Back to deck</button>';
      $('returnDeck').onclick=()=>setView('deck');
    }
  }
  const due=()=>mine().filter(c=>c.back||!c.quote).filter(c=>!c.schedule||c.schedule.due<=today());
  function study(){
    if(!index)return open(true);
    if(!cards.length)return setView('deck');
    const queue=due().sort((a,b)=>(a.schedule?.due??today())-(b.schedule?.due??today()));
    const c=queue.find(x=>cards.indexOf(x)!==last)||queue[0];
    const i=cards.indexOf(c);
    quiz=null;setXray([]);paint=()=>null;npaint=()=>null;recolor();panel.scrollTop=0;
    panel.innerHTML='<h2>My notes</h2><p class="note">'+queue.length+' due · Personal material, not verified quiz answers</p>'+
      (c?entry(c,i,false)+'<button class="btn primary" id="reveal">Reveal &amp; compare</button>':'<p>All caught up. Return when your next review is due.</p>')+
      ' <button class="btn" id="library">Library</button><div role="status" id="deckMsg"></div>';
    $('library').onclick=()=>setView('deck');
    if(!c)return;
    $('reveal').onclick=()=>{
      panel.querySelector('article').outerHTML=entry(c,i);
      $('reveal').outerHTML='<div class="row"><button class="btn" id="again">Again</button><button class="btn primary" id="remember">Remembered</button></div><p class="note">Rate your recall. Check discrepancies with your instructor.</p>';
      wireShow();
      function rate(good){
        const r={box:0,seen:0,right:0,wrong:0,...c.schedule};
        r.seen++;r[good?'right':'wrong']++;r.box=good?Math.min(5,r.box+1):0;r.due=today()+BOX[r.box];
        try{store(cards.map(x=>x===c?{...c,schedule:r}:x));last=i;study()}catch(e){$('deckMsg').textContent=e.message}
      }
      $('again').onclick=()=>rate(false);$('remember').onclick=()=>rate(true);
    };
  }
  function results(){
    const hits=cards.map((c,i)=>[c,i]).filter(([c])=>(!course||c.course===course)&&(!filter||(filter==='plain'?!c.links.length:c.verdict===filter))&&
      (c.front+' '+c.back+' '+c.links.map(l=>l.name).join(' ')).toLowerCase().includes(query.toLowerCase()));
    const start=page*10;
    $('entries').innerHTML=hits.slice(start,start+10).map(([c,i])=>entry(c,i)).join('')+
      '<div class="row"><button class="btn small" id="prevPage" '+(!page?'disabled':'')+'>Previous</button>'+hits.length+' results<button class="btn small" id="nextPage" '+(start+10>=hits.length?'disabled':'')+'>Next</button></div>';
    wireShow();
    for(const [id,d] of [['prevPage',-1],['nextPage',1]])$(id).onclick=()=>{page+=d;results();$('lookup').scrollIntoView()};
  }
  function render(message=''){
    const linked=mine().filter(c=>c.links.length).length,conflicts=mine().filter(c=>c.verdict==='conflict').length;
    const count=new Map();
    if(course&&!lectures().includes(course))course='';
    for(const c of mine())for(const m of new Set(c.links.flatMap(l=>l.kind==='muscle'?[l.name]:l.kind==='nerve'?musclesOf(l.name):l.kind==='artery'?[...blockArtery(l.name).lost,...blockArtery(l.name).part]:[])))count.set(m,(count.get(m)||0)+1);
    setXray([...count.keys()]);paint=m=>count.has(m)?count.get(m)>1?GOOD:SEL:DIM;npaint=()=>NDIM;recolor();
    const missing=gaps();
    panel.innerHTML='<h2>My notes</h2><div class="note">On this device only</div>'+
      (cards.length?(lectures().length?'<div class="row"><select id="lecture" style="flex:1" aria-label="Lecture"><option value="">All lectures</option>'+lectures().map(x=>'<option '+(x===course?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></div>':'')+
      '<div class="metrics"><b>'+mine().length+'<small>Cards</small></b><b>'+linked+'<small>Linked</small></b><b class="conflict">'+conflicts+'<small>Conflicts</small></b></div>'+
      '<div class="row"><button class="btn primary" data-study>Study '+due().length+' due</button><button class="btn" id="walk">Walk me through it</button><button class="btn small" id="backup">Save backup</button></div>'+
      '<p class="note">'+count.size+' muscles covered directly or through a nerve or artery. Teal has one card, green has more.</p>':'')+
      (cards.length?'<div class="row"><button class="btn" id="classNotes">Import class notes</button></div>':
        '<p>Turn a lecture into cards, each tied to its place on the body.</p><div class="eg"><small>A line in your notes</small><p>'+esc(Notes.EG[0])+'</p><small>Becomes a card</small><p><b>'+esc(Notes.EG[1])+'</b><br>'+esc(Notes.EG[2])+'</p></div><button class="launch" id="classNotes">Import class notes</button><button class="btn" id="sample">Try a sample lecture</button><p class="note">Use slides, PDFs, Word files, or photos of handwritten pages. You check every card before it is added, and the app flags anything that disagrees with its sources.</p>')+
      '<details><summary>Add Anki cards or restore a backup</summary>'+
      '<p class="note">Paste a note per line or a front and back separated by a tab. Import Anki text, CSV, Markdown, plain text or My deck JSON. Duplicate cards keep their current schedule.</p>'+
      '<textarea id="raw" rows="4" aria-label="Notes" placeholder="Try “right internal capsule lesion”"></textarea>'+
      '<div class="row"><select id="format" aria-label="Paste format"><option value="auto">Auto</option><option value="csv">CSV</option><option value="notes">Notes</option></select><button class="btn primary" id="addNotes">Add notes</button></div>'+
      '<input type="file" id="deckFile" aria-label="Import file" accept=".txt,.tsv,.csv,.md,.json"></details><div class="note" role="status" id="deckMsg">'+esc(message)+'</div>'+
      (missing.length?'<details><summary>'+missing.length+' gaps in nerve coverage</summary><p class="note">Related muscles or nerves absent from your cards. Generated answers use eligible graph facts.</p><p>'+esc(missing.slice(0,5).join(', '))+'</p><button class="btn small" id="addGap">Add '+Math.min(missing.length,10)+' gap cards</button></details>':'')+
      (cards.length?'<p class="note">Agree and conflict compare with listed graph facts only. A missing branch, variant or different wording can change the result.</p>'+
      '<div class="row"><input type="search" id="lookup" placeholder="Search cards" aria-label="Search cards"><select id="scope" aria-label="Filter cards"><option value="">All cards</option><option value="conflict">Conflicts</option><option value="agree">Agreements</option><option value="unchecked">Unchecked</option><option value="plain">Text only</option></select></div><div id="entries"></div>'+(course?'<button class="btn small" id="dropLecture">Remove this lecture</button> ':'')+'<button class="btn small" id="clearDeck">Clear deck</button>':'');
    panel.scrollTop=0;
    const warn=e=>{$('deckMsg').textContent=e.message};
    $('addNotes').onclick=()=>{try{add($('raw').value,$('format').value)}catch(e){warn(e)}};
    $('deckFile').onchange=async e=>{
      const f=e.target.files[0];if(!f)return;
      try{if(f.size>max*4)throw Error('File too large.');
        const data=await f.text();if(view==='deck')add(data,/\.csv$/i.test(f.name)?'csv':'auto');
      }catch(e){if(view==='deck')warn(e)}
    };
    $('classNotes').onclick=()=>Notes.open();if($('sample'))$('sample').onclick=Notes.sample;
    if(!cards.length)return;
    if($('lecture'))$('lecture').onchange=e=>{course=e.target.value;page=0;render()};
    $('walk').onclick=()=>Notes.walk(cards.map((c,i)=>i).filter(i=>(!course||cards[i].course===course)&&cards[i].links.length));
    panel.querySelector('[data-study]').onclick=()=>{S.track='mine';$('track').value='mine';save();setView('quiz')};
    $('backup').onclick=()=>{
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([backup()],{type:'application/json'}));
      a.download='my-deck.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    };
    $('lookup').value=query;$('scope').value=filter;
    $('lookup').oninput=e=>{query=e.target.value;page=0;results()};
    $('scope').onchange=e=>{filter=e.target.value;page=0;results()};
    if($('addGap'))$('addGap').onclick=()=>{try{add(missing.slice(0,10).map(m=>'Which nerve supplies the '+m+'?\t'+nervesOf(m).join(', ')).join('\n'))}catch(e){warn(e)}};
    if($('dropLecture'))$('dropLecture').onclick=e=>{
      if(!e.target.dataset.arm){e.target.dataset.arm=1;e.target.textContent='Tap again to remove '+mine().length+' cards';return}
      try{store(cards.filter(c=>c.course!==course));course='';page=0;render('Lecture removed')}catch(err){warn(err)}
    };
    $('clearDeck').onclick=e=>{
      if(!e.target.dataset.arm){e.target.dataset.arm=1;e.target.textContent='Tap again to erase cards and schedules';return}
      try{store([]);page=0;query=filter='';render()}catch(err){warn(err)}
    };
    results();
  }
  async function open(review=false){
    const target=view;
    if(!index){
      panel.innerHTML='<h2>My notes</h2><p>Preparing the anatomy index…</p>';
      try{
        if(!SJ)SJ=await fetch('slices.json').then(r=>r.json());
        dictionary();
        const old=localStorage.getItem(key);if(old)cards=parse(old);
      }catch(e){index=null;if(view===target)panel.textContent='Could not load deck. '+e.message;return}
    }
    if(view!==target)return;
    if(review)return study();
    render();
    if(cards.length){frameRegion('all');anim0Yaw(0)}
  }
  // the notes importer and the lecture walk use these
  async function ready(){if(!index){if(!SJ)SJ=await fetch('slices.json').then(r=>r.json());dictionary();const old=localStorage.getItem(key);if(old)cards=parse(old)}}
  function addLecture(list,name){course=name;addCards(list.map(link))}
  return {SIGNS,ALIAS,open,show,study,parse,backup,ready,scan,link,norm,addLecture,HURT,PATH,list:()=>cards,find:n=>{query=n;course='';filter='';page=0;setView('deck');open().then(()=>$('entries')?.scrollIntoView({block:'start'}))}};
})();

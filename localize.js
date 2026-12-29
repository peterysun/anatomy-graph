'use strict';
// All predictions come from the same forward engine as Neuro and Cut / block.
const Localize=(()=>{
  let cache,variantKey,entered=[];
  const sides=['left','right'];
  const sensory={'lateral shoulder':'lateral shoulder',thumb:'thumb','middle finger':'middle finger','little finger':'little finger','medial forearm':'medial forearm','medial ankle':'medial ankle','big toe':'big toe','dorsum of foot':'dorsum of the foot','lateral foot':'lateral foot',sole:'sole','anterior thigh':'anterior thigh'};
  const titles={'arm UMN':'Arm weakness · UMN','leg UMN':'Leg weakness · UMN','arm LMN':'Arm weakness · LMN','leg LMN':'Leg weakness · LMN',
    III:'CN III palsy',VI:'CN VI palsy',VII:'Whole face weak · LMN',XII:'Tongue weakness · LMN',lower:'Lower face weak · UMN',
    pain:'Pain and temperature loss below level',position:'Position sense loss below level',all:'All sensation lost below level'};
  const reflexes=['biceps','triceps','brachioradialis','patellar','Achilles'];
  for(const n of reflexes)titles[n+' reflex']=n[0].toUpperCase()+n.slice(1)+' reflex reduced';
  for(const k in sensory)titles[k]='Numbness · '+k;
  function configs(){
    const out=locConfigs().filter(c=>BRAIN.includes(c.type));
    for(const level of LEVS()){
      if(!level.startsWith('S')){
        out.push({type:'complete',level});
        for(const side of sides)out.push({type:'hemi',side,level});
      }
      if(Object.values(NJ.L.roots).some(a=>a.includes(level)))
        for(const side of sides)out.push({type:'root',level,side});
    }
    for(const side of sides)for(const nerve in G.nerves)out.push({type:'peripheral',nerve,side});
    for(const level of DISCS)for(const [dtype] of DTYPES){
      if(dtype==='foraminal'&&level.startsWith('C'))continue;
      for(const side of dtype==='central'?[undefined]:sides)out.push({type:'disc',side,level,dtype});
    }
    return out;
  }
  function peripheral(c){
    const v=variantFx(c.nerve),hit=new Map();
    for(const m of new Set([...musclesOf(c.nerve),...v.add])){
      for(const k of muscleParts[m]||[])if(P.parts[k].side===c.side)
        hit.set(k,v.spare.has(m)||v.add.has(m)?'part':'lmn');
    }
    return {hit};
  }
  function predict(c){
    const hit=(c.type==='peripheral'?peripheral(c):c.type==='disc'?simulateDisc(c):simulate(c)).hit;
    const signs=new Set();
    for(const [k,status] of hit){
      const p=P.parts[k],m=p.m,s=p.side+' ';
      if(!p.side)continue;
      signs.add(s+'muscle '+m);
      const region=M()[m].region;
      if(region==='upper limb'||region==='lower limb')signs.add(s+(region==='upper limb'?'arm ':'leg ')+(status==='umn'?'UMN':'LMN'));
      for(const cn of ['III','VI','VII','XII'])if(hasCN(m,cn)){
        if(status==='lmn')signs.add(s+cn);
        if(status==='umn'&&cn==='VII')signs.add(s+'lower');
      }
    }
    if(c.type==='hemi'){
      signs.add(c.side+' position');signs.add(contra(c.side)+' pain');
    }
    if(c.type==='complete')for(const s of sides)signs.add(s+' all');
    if(['complete','hemi'].includes(c.type))signs.add('level '+c.level);
    const level=c.type==='root'?c.level:c.type==='disc'&&c.dtype!=='central'?discRoots(c.level,c.dtype)[0]:null;
    if(ROOTSIGN[level]){
      const [ref,area]=ROOTSIGN[level];
      for(const n of reflexes)if(ref.includes(n))signs.add(c.side+' '+n+' reflex');
      for(const [name,term] of Object.entries(sensory))if(area.includes(term))signs.add(c.side+' '+name);
    }
    // a cut nerve also breaks the reflex arc that runs through it
    if(c.type==='peripheral')for(const [n,m] of [['biceps','long head of biceps brachii'],['triceps','long head of triceps brachii'],['brachioradialis','brachioradialis'],['patellar','rectus femoris'],['Achilles','soleus']])
      if(signs.has(c.side+' muscle '+m))signs.add(c.side+' '+n+' reflex');
    const name=c.type==='peripheral'?cap(c.side)+' '+c.nerve:lesionLabel(c);
    return {name,c,signs,hit};
  }
  function predictions(){
    const key=JSON.stringify(S.vars||{});
    if(!cache||key!==variantKey){cache=configs().map(predict);variantKey=key}
    return cache;
  }
  function rank(signs){
    return predictions().map(p=>{
      const matches=[],misses=[],unknown=[];
      for(const raw of signs){
        const absent=raw.startsWith('!'),sign=absent?raw.slice(1):raw;
        if(absent&&!p.signs.has(sign))unknown.push(raw);
        else if(!absent&&p.signs.has(sign))matches.push(raw);
        else misses.push(raw);
      }
      return {...p,matches,misses,unknown,score:matches.length*2-misses.length*2};
    }).sort((a,b)=>b.score-a.score||+(a.c.type==='disc')-+(b.c.type==='disc')||a.hit.size-b.hit.size).slice(0,5);
  }
  function suggest(signs,result){
    const c=result.c;
    if(!['root','peripheral','disc'].includes(c.type))return [];
    const original=S.vars;
    const error=p=>signs.filter(raw=>raw.startsWith('!')?p.signs.has(raw.slice(1)):!p.signs.has(raw)).length;
    const before=error(predict(c));
    if(!before)return [];
    try{
      return VARS.filter(v=>{
        if(original?.[v.id]||v.id==='sciB')return false;
        S.vars={...original,[v.id]:true};
        if(v.excl)S.vars[v.excl]=false;
        return error(predict(c))<before;
      });
    }finally{S.vars=original}
  }
  function label(raw){
    if(raw.startsWith('!'))return 'Absent · '+label(raw.slice(1));
    const [side,...rest]=raw.split(' '),term=rest.join(' ');
    return side==='level'?'Cord level '+term:cap(side)+' '+(titles[term]||term.replace('muscle ','weak '));
  }
  function paintResult(r){
    setXray([...new Set([...r.hit.keys()].map(i=>P.parts[i].m))]);
    paint=(m,p)=>({umn:UMNC,lmn:LMNC,part:PARTC})[r.hit.get(P.parts.indexOf(p))]||DIM;
    npaint=()=>NDIM;recolor();frameRegion('all');anim0Yaw(0);
  }
  function run(){
    if(!entered.some(s=>!s.startsWith('!'))){$('ranking').textContent='Add at least one present finding.';return}
    const results=rank(entered);
    if(!results[0].matches.length){$('ranking').textContent='No simulated match. Check the selected findings.';return}
    paintResult(results[0]);
    const list=xs=>xs.map(label).map(esc).join(' · ')||'None';
    $('ranking').innerHTML='<h3>Closest simulations</h3><p class="note">The first pattern is highlighted. Purple = UMN, red = LMN, orange = part. Ties favor root over disc, then fewer affected parts. This score is not a probability.</p>'+
    results.map((r,i)=>'<article class="dc"><strong>'+(i+1)+'. '+esc(r.name)+'</strong><div class="agree">Explains · '+list(r.matches)+'</div><div class="conflict">Missed or contradictory · '+list(r.misses)+'</div>'+
    (r.unknown.length?'<p class="note">Absence not contradicted · '+list(r.unknown)+'</p>':'')+
    '<p class="note">'+r.hit.size+' muscle parts involved · score '+r.score+'</p><div class="row"><button class="btn small" data-preview="'+i+'">Highlight</button><button class="btn small" data-rank="'+i+'">Open simulation</button></div></article>').join('');
    panel.querySelectorAll('[data-preview]').forEach(b=>b.onclick=()=>paintResult(results[+b.dataset.preview]));
    panel.querySelectorAll('[data-rank]').forEach(b=>b.onclick=()=>{
      const c=results[+b.dataset.rank].c;
      if(c.type==='peripheral'){cutMode='nerve';region='all';setView('cut');selectNerve(c.nerve);return}
      Object.assign(NC,c);NC.side=c.side||'right';if(c.type==='disc')NC.disc=c.level;discNormal=false;setView('neuro');
    });
    panel.querySelectorAll('[data-rank]').forEach(b=>{
      for(const v of suggest(entered,results[+b.dataset.rank])){
        const button=document.createElement('button');button.className='btn small';
        button.textContent='Fewer mismatches · try '+v.name;
        button.onclick=()=>{toggleVar(v.id);open();run()};
        b.parentElement.append(button);
      }
    });
    $('ranking').scrollIntoView({block:'start'});
  }
  function open(){
    if(Exam.mode==='patient')return Exam.open();
    if(!NJ){panel.textContent='Neuro data unavailable. Reconnect to load the anatomy model.';return}
    setXray([]);paint=()=>null;npaint=()=>null;recolor();
    const options=Object.entries(titles).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+
      '<optgroup label="Weak muscle">'+Object.keys(M()).sort().map(m=>'<option value="muscle '+esc(m)+'">'+esc(cap(m))+'</option>').join('')+'</optgroup>'+
      '<optgroup label="Known spinal level">'+LEVS().filter(l=>!l.startsWith('S')).map(l=>'<option value="level '+l+'">Cord level '+l+'</option>').join('')+'</optgroup>';
    panel.innerHTML='<h2>Work back from signs</h2><p>Which lesion could explain these findings?</p><p class="note">Structured practice only. The model has incomplete sensory, reflex and variant coverage. Use for study only.</p>'+
      '<div class="row"><select id="lSide" aria-label="Affected side"><option value="left">Left</option><option value="right">Right</option></select><select id="lPol" aria-label="Observed"><option value="">Present</option><option value="!">Absent</option></select></div>'+
      '<select id="lSign" style="width:100%;margin:8px 0" aria-label="Finding">'+options+'</select><div class="row"><button class="btn small" id="plusSign">+ Add finding</button><button class="btn small" id="sample">Try example</button></div><div id="signs"></div>'+
      '<div class="row"><button class="btn primary" id="rank">Compare lesions</button><button class="btn small" id="resetSigns">Clear</button></div><details><summary>Compare variants</summary>'+variantChips(v=>v.id!=='sciB')+'</details><div id="ranking"></div>'+
      '<p class="note">Each present match adds two points. A missing or contradictory finding subtracts two. Unreported findings are ignored. A single pattern may have several causes. The cut view illustrates both sides.</p>';
    function update(){
      $('ranking').innerHTML='';$('signs').innerHTML='<p>'+entered.map((s,i)=>'<button class="btn small" data-remove="'+i+'">'+esc(label(s))+' ×</button>').join(' ')+'</p>';
      panel.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{entered.splice(+b.dataset.remove,1);update()});
      paint=()=>null;setXray([]);recolor();
    }
    $('plusSign').onclick=()=>{
      const value=$('lSign').value,sign=value.startsWith('level ')?value:$('lSide').value+' '+value;
      entered=entered.filter(s=>s!==sign&&s!=='!'+sign);entered.push($('lPol').value+sign);update();
    };
    Exam.wireTabs();
    $('sample').onclick=()=>{entered=['left III','right arm UMN','right leg UMN'];update()};
    $('resetSigns').onclick=()=>{entered=[];update()};
    $('rank').onclick=run;
    panel.querySelectorAll('[data-var]').forEach(b=>b.onclick=()=>{toggleVar(b.dataset.var);open();if(entered.length)run()});
    update();
  }
  return {open,rank,configs,predict,suggest};
})();

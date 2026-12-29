'use strict';
/* Examine the patient: one hidden injury, real bedside tests, and feedback on the reasoning.
   Every possible injury gives one result for every test (same engine as Neuro, Cut and Skin). A test is worth
   what it can rule out: with n injuries left, its value is the entropy of how it would split them. */
const Exam=(()=>{
  const LEVELS={nerve:'Nerves',root:'Nerves and roots',all:'Anything'};
  const NERVES=['axillary nerve','radial nerve','musculocutaneous nerve','median nerve','anterior interosseous nerve','ulnar nerve','suprascapular nerve','long thoracic nerve','femoral nerve','obturator nerve','superior gluteal nerve','inferior gluteal nerve','sciatic nerve','common fibular nerve','superficial fibular nerve','deep fibular nerve','tibial nerve'];
  const EXTRA=[   // strength tests that are described, not animated
    ['push','Push against a wall','arm',['serratus anterior'],{none:'The shoulder blade lifts off the back (winging)',normal:'The shoulder blade stays flat'}],['er','Turn the arm outward','arm',['infraspinatus muscle','teres minor']],
    ['pro','Turn the palm down','arm',['humeral head of pronator teres','ulnar head of pronator teres','pronator quadratus']],['fe','Straighten the fingers','arm',['extensor digitorum']],['tip','Bend the thumb tip','arm',['flexor pollicis longus']],
    ['opp','Thumb to little finger','arm',['opponens pollicis']],['spread','Spread the fingers','arm',['set of dorsal interossei of hand']],
    ['hadd','Squeeze the knees together','leg',['adductor longus','adductor brevis','adductor magnus','gracilis']],['butt','Squeeze the buttock','leg',['gluteus maximus']],['toe','Lift the big toe','leg',['extensor hallucis longus']],['ev','Turn the sole outward','leg',['fibularis longus','fibularis brevis']],['curl','Curl the toes','leg',['flexor digitorum longus','flexor hallucis longus']],
    ['brow','Raise the eyebrows','face',['frontal belly of occipitofrontalis']],['smile','Smile','face',['zygomaticus major']],['eyein','Look inward and up','face',['medial rectus','superior rectus'],{none:'The eye stays down and out, and the lid droops'}],['eyeout','Look outward','face',['lateral rectus'],{none:'The eye cannot look outward'}],['tongue','Stick out the tongue','face',['genioglossus'],{none:'The tongue points to this side',weak:'The tongue points to this side'}]];
  const REFLEX=[['biceps','arm','long head of biceps brachii'],['triceps','arm','long head of triceps brachii'],['brachioradialis','arm','brachioradialis'],['patellar','leg','rectus femoris'],['Achilles','leg','soleus']];
  const SAY={none:'Cannot do it',weak:'Weak: gives way when you push back',normal:'Normal strength',reduced:'Reduced or absent',brisk:'Brisk',calm:'Normal',stiff:'Stiff, with a catch',loose:'Normal',up:'Big toe goes up (abnormal)',down:'Toes curl down (normal)',numb:'Can’t feel it',dull:'Feels less than normal',feels:'Feels it normally'};
  const other=s=>s==='right'?'left':'right',classOf=new Map();
  let ZZ=null,CELLS=null,ST=null,mode='compare',cs=null,lastTruth='',busy=false,part='move',side='right',sense='pin';

  /* ---------- injuries and their results ---------- */
  function build(level){                             // standard anatomy, whatever variants are switched on
    const keep=S.vars,out=[];S.vars={};
    try{
      const add=c=>{const p=Localize.predict(c),st=new Map();for(const[k,s]of p.hit){const q=P.parts[k];if(q.side)st.set(q.side+q.m,s);else for(const x of['left','right'])if(!st.has(x+q.m)&&(c.type==='complete'||c.side===x))st.set(x+q.m,s)}
        const r=Skin.ruleNow(c.type==='peripheral'?{nerve:c.nerve}:{cfg:c});out.push({c,name:p.name,st,signs:p.signs,skin:r&&r.f,key:JSON.stringify(c)})};
      for(const sd of['right','left']){
        for(const nerve of NERVES)add({type:'peripheral',nerve,side:sd});
        if(level!=='nerve')for(const l of['C5','C6','C7','C8','T1','L2','L3','L4','L5','S1'])add({type:'root',level:l,side:sd});
        if(level==='all'){add({type:'peripheral',nerve:'facial nerve',side:sd});for(const area of['arm','leg','face'])add({type:'cortex',area,side:sd});for(const type of['capsule','midbrain','pons'])add({type,side:sd});for(const l of['C5','C7','T4','T10','L1'])add({type:'hemi',level:l,side:sd})}
      }
      if(level==='all')for(const l of['C5','C7','T4','T10','L1'])add({type:'complete',level:l});
    }finally{S.vars=keep}
    return out;
  }
  const LIMB={};
  function limb(l){return LIMB[l]??=Object.keys(M()).filter(m=>M()[m].region===(l==='arm'?'upper limb':'lower limb')&&muscleParts[m])}
  // mild loss in a big group is called normal, as it usually is at the bedside
  function power(h,ms,s){let w=0,all=true;for(const m of ms){const x=h.st.get(s+m);if(x!=='lmn')all=false;w+=x==='lmn'?1:x==='umn'?.6:x==='part'?.5:0}return all?'none':w/ms.length>=.39?'weak':'normal'}
  function result(h,t){
    const s=t.side;
    if(t.kind==='move')return power(h,t.m,s);
    if(t.kind==='reflex'){if(h.signs.has(s+' '+t.id+' reflex'))return'reduced';const x=['root','peripheral'].includes(h.c.type)?null:h.st.get(s+t.m[0]);return x==='umn'?'brisk':x?'reduced':'calm'}
    if(t.kind==='tone'){const ms=limb(t.id);return ms.filter(m=>h.st.get(s+m)==='umn').length>=ms.length/2?'stiff':'loose'}
    if(t.kind==='plantar'){const ms=limb('leg');return ms.filter(m=>h.st.get(s+m)==='umn').length>=ms.length/2?'up':'down'}
    if(!h.skin||(h.c.type==='peripheral'&&h.c.side!==s))return'feels';
    const c=h.skin(t.derm,t.nerve,s==='right');if(!c)return'feels';
    if(h.c.type==='hemi')return(c[0]>200?'vib':'pin')===t.sense?'numb':'feels';return c[3]===120?'dull':'numb';
  }
  function tests(){
    const out=[];
    for(const s of['right','left']){
      for(const m of Move.LIST)out.push({kind:'move',id:m.id,side:s,where:['shoulder','elbow','wrist'].includes(m.joint)?'arm':'leg',name:cap(m.joint)+' '+m.name.toLowerCase(),m:m.prime,anim:true});
      for(const[id,name,where,m,say]of EXTRA)out.push({kind:'move',id,side:s,where,name,m,say});
      for(const[id,where,m]of REFLEX)out.push({kind:'reflex',id,side:s,where,name:cap(id)+' reflex',m:[m]});
      out.push({kind:'plantar',id:'plantar',side:s,where:'leg',name:'Stroke the sole'});
      for(const l of['arm','leg'])out.push({kind:'tone',id:l,side:s,where:l,name:'Bend the relaxed '+l});
      for(const c of CELLS)if(c.side===s)for(const q of['pin','vib'])out.push({...c,kind:'skin',sense:q,id:c.key+q,name:(q==='pin'?'Pinprick':'Vibration')+' on the '+c.place});
    }
    return out;
  }
  /* ---------- where on the body a skin point is, in plain words ---------- */
  function place(i,Z){
    const p=Skin.at(i),r=Z.D.right[i],J=Z.joints[r?'right':'left'],s0=Z.D.w[i]>127?Z.D.b[i]:Z.D.a[i],tr=/^T([3-9]|1[0-2])$/.test(Z.derm[Z.D.derm[i]]),sg=s0&&!tr?(s0-1)%6+1:0,d=(o,v)=>(p[0]-o[0])*v[0]+(p[1]-o[1])*v[1]+(p[2]-o[2])*v[2],n=Skin.normal(i);
    if(sg===3){const th=d(J.wrist,J.thumbward),dn=d(J.wrist,J.hand),pal=n[0]*J.palm[0]+n[1]*J.palm[1]+n[2]*J.palm[2]>0;return(pal?'palm':'back')+(dn>85?' side, '+(th>32?'thumb or index finger':th>-6?'middle finger':'ring or little finger'):' of the hand, '+(th>0?'thumb side':'little-finger side'))}
    if(sg===6){const x=(p[0]-J.ankle[0])*J.lat[0];if(n[2]<-.35)return p[1]-J.ankle[1]>-15?'sole, heel':'sole, '+(x>18?'little-toe side':'big-toe side');return p[1]-J.ankle[1]>20?'heel':(x>25?'outer':x<0?'inner':'top')+(x>25||x<0?' side of the foot':' of the foot')}
    if(sg===1||sg===2||sg===4||sg===5){const[o,v,nm]={1:[J.shoulder,J.arm,'upper arm'],2:[J.elbow,J.fore,'forearm'],4:[J.hip,J.thigh,'thigh'],5:[J.knee,J.leg,'lower leg']}[sg],t=d(o,v),e=[0,1,2].map(j=>p[j]-o[j]-v[j]*t),el=Math.hypot(...e)||1,u=e[0]*J.lat[0]/el,fr=e[1]<0;
      if(sg===1&&t<60&&u>.2)return'shoulder';return(u>.7?'outer ':u<-.7?'inner ':fr?'front of the ':'back of the ')+nm+(sg===4||sg===1?'':t>250&&sg===5?', near the ankle':'')}
    const z=p[2],b=n[1]>.15;if(z>1450)return b?'back of the head':z>1560?'forehead':'face';if(z>1370)return b?'back of the neck':'front of the neck';
    const K=l=>Z.keypoints[l+' '+(r?'right':'left')][2],near=[['at nipple height',K('T4')],['at the bottom of the breastbone',K('T6')],['at navel height',K('T10')],['midway between navel and groin',(K('T10')+K('T12'))/2],['midway between breastbone and navel',(K('T6')+K('T10'))/2],['near the collarbone',K('T4')+110]].sort((a,b)=>Math.abs(a[1]-z)-Math.abs(b[1]-z))[0];
    return z>K('T12')+45?(b?'back':z>K('T6')?'chest':'belly')+', '+near[0]:b?'buttock':'groin';
  }
  async function ready(){
    if(CELLS)return;const Z=await Skin.zones();const acc=new Map();
    for(let i=0;i<Z.nv;i++){if(!Z.D.derm[i])continue;const k=(Z.D.derm[i]*64+Z.D.nerve[i])*2+Z.D.right[i];let a=acc.get(k);if(!a)acc.set(k,a={n:0,c:[0,0,0],ix:[]});a.n++;a.ix.push(i);const p=Skin.at(i);for(let j=0;j<3;j++)a.c[j]+=p[j]}
    CELLS=[];for(const[k,a]of acc){if(a.n<110)continue;const c=a.c.map(v=>v/a.n);const lab=new Map();for(let q=0;q<a.ix.length;q+=Math.ceil(a.ix.length/60)){const l=place(a.ix[q],Z);lab.set(l,(lab.get(l)||0)+1)}const where_=[...lab].sort((x,y)=>y[1]-x[1])[0][0];   // name the patch after where most of it lies
      let best=0,bd=1e9;for(const i of a.ix){const q=Skin.at(i),e=Math.hypot(...sub(q,c));if(e<bd&&place(i,Z)===where_){bd=e;best=i}}CELLS.push({key:k+'|',i:best,derm:Z.derm[Z.D.derm[best]],nerve:Z.nerve[Z.D.nerve[best]],side:Z.D.right[best]?'right':'left',place:where_})}
    ST={};ZZ=Z;
  }
  function table(level){                             // injuries, tests and every result, computed once per level
    if(ST[level])return ST[level];
    const H=build(level),T=tests();for(const h of H)h.r=T.map(t=>result(h,t));
    for(const h of H)h.sig=h.r.join();                  // injuries that no test here can tell apart
    return ST[level]={H,T};
  }
  /* what the patient says; injuries that would bring in a different complaint are out from the start */
  function complaint(h){
    const got=[];for(const s of['right','left']){
      for(const l of['arm','leg']){const extra=l==='arm'?['serratus anterior']:[];if([...limb(l),...extra].some(m=>h.st.get(s+m)))got.push(s+' '+l)}
      if(h.st.get(s+'zygomaticus major'))got.push(s+' side of my face');}
    const eye=['right','left'].some(s=>['medial rectus','lateral rectus'].some(m=>h.st.get(s+m)==='lmn'));
    const w=got.length?(/face/.test(got[0])?'The ':'My ')+(got.length>1?got.slice(0,-1).join(', ')+' and ':'')+got.at(-1)+(got.length>1?' are':' is')+' weak':'';
    return(w+(eye?(w?', and I':'I')+' see double':''))+'.';
  }
  /* ---------- value of a test ---------- */
  function split(hs,ti){const n=new Map();for(const h of hs)n.set(h.r[ti],(n.get(h.r[ti])||0)+1);let e=0;for(const v of n.values())e-=v/hs.length*Math.log2(v/hs.length);return e}
  const kinds=hs=>new Set(hs.map(h=>h.sig)).size;
  const COST={move:0,reflex:0,tone:0,plantar:0,skin:.02};   // on a tie, prefer the test that needs no exact spot
  function best(hs,T,anim){let bi=-1,b=0;for(let i=0;i<T.length;i++){const e=split(hs,i)-COST[T[i].kind];if(e>b+1e-9){b=e;bi=i}}return bi<0?null:{i:bi,bits:split(hs,bi)}}
  function ideal(truth,hs,T){const path=[];while(kinds(hs)>1){const b=best(hs,T);if(!b)break;path.push(b.i);hs=hs.filter(h=>h.r[b.i]===truth.r[b.i])}return path}

  /* ---------- one patient ---------- */
  function start(level,key){
    const{H,T}=table(level),all=H.map(h=>({h,q:complaint(h)}));
    let pool=all.filter(x=>x.h.key!==lastTruth);if(key)pool=all.filter(x=>x.h.key===key);
    else{const ty=pickN([...new Set(pool.map(x=>x.h.c.type))],1)[0];if(level==='all')pool=pool.filter(x=>x.h.c.type===ty)}
    const x=pickN(pool,1)[0];lastTruth=x.h.key;const H0=all.filter(y=>y.q===x.q).map(y=>y.h);
    cs={level,truth:x.h,q:x.q,H0,left:H0,T,log:[],tries:0,done:false,hints:0,msg:''};side=x.h.c.side&&!/^(cortex|capsule|midbrain|pons)$/.test(x.h.c.type)?x.h.c.side:x.q.includes('right')?'right':'left';
    if(!x.q.includes('arm')&&x.q.includes('leg'))where='leg';else if(x.q.includes('arm'))where='arm';else where='face';
    part='move';Skin.exam([]);return cs;
  }
  let where='arm';
  function record(ti,i){
    const t=cs.T[ti],r=cs.truth.r[ti],before=cs.left.length,bits=split(cs.left,ti),again=cs.log.some(x=>x.ti===ti),b=best(cs.left,cs.T);
    cs.left=cs.left.filter(h=>h.r[ti]===r);cs.log.push({ti,r,before,after:cs.left.length,bits,again,vertex:i,was:b,nm:i==null?'':(t.sense==='pin'?'Pinprick':'Vibration')+' on the '+place(i,ZZ)});cs.msg='';
    if(t.kind==='skin')Skin.exam(cs.log.filter(x=>x.vertex!=null).map(x=>[x.vertex,x.r]));return r;
  }
  const say=(t,r)=>t.say?.[r]||SAY[r];
  function diagnose(key){
    const g=table(cs.level).H.find(h=>h.key===key);if(!g)return;cs.tries++;
    if(g.sig===cs.truth.sig){cs.done=true;const s=S.exam||(S.exam={n:0,first:0});s.n++;if(cs.tries===1)s.first++;save();cs.msg='';render();panel.scrollTop=0;return}
    const no=cs.log.filter(x=>g.r[x.ti]!==x.r);
    if(!cs.H0.includes(g))cs.msg='<b class="conflict">Not '+esc(g.name)+'.</b> That patient would say: “'+esc(complaint(g))+'”';
    else if(no.length)cs.msg='<b class="conflict">Not '+esc(g.name)+'.</b> It doesn’t fit what you found:'+no.slice(0,3).map(x=>{const t=cs.T[x.ti];return'<br>'+esc(cap(t.side)+' · '+(x.nm||t.name))+': expected “'+esc(say(t,g.r[x.ti]))+'”, you found “'+esc(say(t,x.r))+'”.'}).join('');
    else{const d=cs.T.findIndex((t,i)=>t.kind!=='skin'&&g.r[i]!==cs.truth.r[i]),k=d<0?cs.T.findIndex((t,i)=>g.r[i]!==cs.truth.r[i]):d;cs.msg='<b class="conflict">Not '+esc(g.name)+'.</b> It fits everything so far, so you need another test. Try '+esc(cs.T[k].side+' side · '+cs.T[k].name)+'.'}
    render();$('exMsg')?.scrollIntoView({block:'center'});
  }

  /* ---------- screen ---------- */
  const tabs=()=>'<div class="row" style="margin:6px 0">'+[['compare','Compare findings'],['patient','Examine a patient']].map(([k,l])=>`<span class="chip ${mode===k?'on':''}" data-lm="${k}">${l}</span>`).join('')+'</div>';
  function wireTabs(){panel.querySelectorAll('[data-lm]').forEach(b=>b.onclick=()=>{mode=b.dataset.lm;if(mode==='compare'){leave();Localize.open()}else open()})}
  async function open(){
    mode='patient';setXray([]);paint=()=>null;npaint=()=>null;recolor();
    panel.innerHTML='<h2>Examine a patient</h2>'+'<p class="note">Preparing the patient…</p>';wireTabs();
    try{await Promise.all([ready(),Move.load()])}catch(e){console.warn(e);if(view==='localize')panel.innerHTML='<h2>Examine a patient</h2>'+'<p>The patient could not be loaded. Reconnect and try again.</p>',wireTabs();return}
    if(view!=='localize'||mode!=='patient')return;if(cs)Skin.exam(cs.log.filter(x=>x.vertex!=null).map(x=>[x.vertex,x.r]));else Skin.exam([]);render();home();
  }
  const home=back=>{const c=bodyCentre();flyTo([0,c[1],850],480);anim0Yaw(back?Math.PI:0)};
  const opt=(H)=>{const g={};for(const h of H)(g[{peripheral:'Nerve',root:'Nerve root',hemi:'Spinal cord',complete:'Spinal cord'}[h.c.type]||'Brain']??=[]).push(h);
    return Object.entries(g).map(([k,v])=>'<optgroup label="'+k+'">'+[...v].sort((a,b)=>a.name.localeCompare(b.name)).map(h=>'<option value="'+esc(h.key)+'">'+esc(h.name)+'</option>').join('')+'</optgroup>').join('')};
  function render(){
    const s=S.exam,head='<h2>Examine a patient</h2>';
    if(!cs){panel.innerHTML=head+'<p>One injury is hidden. Examine the patient, then name it with as few tests as you can.</p><h3>What could be injured</h3><div class="row">'+Object.entries(LEVELS).map(([k,l])=>`<span class="chip ${(S.examLevel||'nerve')===k?'on':''}" data-xl="${k}">${l}</span>`).join('')+'</div><div class="row" style="margin-top:12px"><button class="btn primary" id="exGo">See a patient</button></div>'+(s?`<p class="note">${s.n} solved, ${s.first} on the first try.</p>`:'')+
        '<p class="note">For study only. Results come from the app’s model, which is simpler than real patients and hasn’t been reviewed by a clinician.</p>';wireTabs();
      panel.querySelectorAll('[data-xl]').forEach(b=>b.onclick=()=>{S.examLevel=b.dataset.xl;save();render()});$('exGo').onclick=()=>{start(S.examLevel||'nerve');render();home()};return}
    if(cs.done)return debrief(head);
    const P_=[['move','Strength'],['reflex','Reflexes and tone'],['skin','Skin']],faces=cs.level==='all',list=cs.T.map((t,i)=>[t,i]).filter(([t])=>t.side===side&&t.where===where&&(part==='move'?t.kind==='move':['reflex','plantar','tone'].includes(t.kind)));
    panel.innerHTML=head+'<p class="big" style="margin-top:8px">“'+esc(cs.q)+'”</p><div class="row">'+P_.map(([k,l])=>`<span class="chip ${part===k?'on':''}" data-xp="${k}">${l}</span>`).join('')+'</div>'+
      (part==='skin'?'<div class="row" style="margin-top:6px">'+[['pin','Pinprick'],['vib','Vibration']].map(([k,l])=>`<span class="chip ${sense===k?'on':''}" data-xs="${k}">${l}</span>`).join('')+'</div><p>Tap the body where you want to test. Blue = not felt, green = felt.</p><div class="row"><button class="btn small" id="exFront">Front</button><button class="btn small" id="exBack">Back</button></div>':
        '<div class="row" style="margin-top:6px">'+['right','left'].map(x=>`<span class="chip ${side===x?'on':''}" data-xd="${x}">${cap(x)}</span>`).join('')+'<span style="width:8px"></span>'+['arm','leg',...(faces?['face']:[])].map(x=>`<span class="chip ${where===x?'on':''}" data-xw="${x}">${cap(x)}</span>`).join('')+'</div><div style="margin-top:8px">'+(list.map(([t,i])=>{const d=cs.log.find(x=>x.ti===i);return`<button class="btn small" style="margin:0 6px 6px 0${d?';opacity:.55':''}" data-xt="${i}">${esc(t.name)}</button>`}).join('')||'<p class="note">Nothing to test here.</p>')+'</div>')+
      '<div id="exNow" role="status">'+(cs.log.length?(()=>{const x=cs.log.at(-1),t=cs.T[x.ti];return'<div class="ref"><b>'+esc(cap(t.side)+' · '+(x.nm||t.name))+'</b><br>'+esc(say(t,x.r))+'</div>'})():'')+'</div>'+
      '<h3>Your diagnosis</h3><select id="exDx" style="width:100%" aria-label="Diagnosis"><option value="">Choose…</option>'+opt(table(cs.level).H)+'</select><div class="row" style="margin-top:8px"><button class="btn primary" id="exSay">Submit</button><button class="btn small" id="exHint">Hint</button><button class="btn small" id="exQuit">Give up</button></div><div id="exMsg" class="note" role="status" style="margin-top:8px">'+cs.msg+'</div>'+
      (cs.log.length>1?'<h3>Findings</h3>'+cs.log.slice(0,-1).reverse().map(x=>{const t=cs.T[x.ti];return'<div class="fact"><b style="display:block">'+esc(cap(t.side)+' · '+(x.nm||t.name))+'</b>'+esc(say(t,x.r))+'</div>'}).join(''):'');
    wireTabs();
    const on=(a,f)=>panel.querySelectorAll('['+a+']').forEach(b=>b.onclick=()=>f(b.getAttribute(a)));
    on('data-xp',v=>{part=v;render();if(v==='skin')home()});on('data-xs',v=>{sense=v;render()});on('data-xd',v=>{side=v;render()});on('data-xw',v=>{where=v;render()});
    on('data-xt',v=>run(+v));if($('exFront')){$('exFront').onclick=()=>home();$('exBack').onclick=()=>home(true)}
    $('exSay').onclick=()=>{const v=$('exDx').value;if(v)diagnose(v);else $('exMsg').textContent='Choose a diagnosis first.'};
    $('exHint').onclick=()=>{const b=best(cs.left,cs.T);cs.hints++;cs.msg=b?'Most useful next test: '+esc(cs.T[b.i].side+' side · '+cs.T[b.i].name)+'.':'You have enough. Only one injury fits all your findings.';$('exMsg').innerHTML=cs.msg};
    $('exQuit').onclick=()=>{cs.done=cs.gave=true;render();panel.scrollTop=0};
  }
  async function run(ti){
    if(busy||!cs||cs.done)return;const t=cs.T[ti];busy=true;const mine=cs,r=cs.truth.r[ti];
    try{if(t.anim)await Move.act(t.id,t.side,r);else if(t.kind==='reflex')await Move.jerk(t.id,t.side,r)}finally{busy=false}
    if(cs!==mine||view!=='localize'||mode!=='patient')return;record(ti);render();
  }
  function tap(x,y){                                 // skin test anywhere on the body
    if(!cs||cs.done||busy)return;if(part!=='skin'){return}const i=Skin.vertexAt(x,y);if(i<0)return;const id=Skin.zoneOf(i);if(!id.derm)return;
    let ti=cs.T.findIndex(t=>t.kind==='skin'&&t.sense===sense&&t.derm===id.derm&&t.nerve===id.nerve&&t.side===id.side);
    if(ti<0){                                        // a sliver of skin too small for the shared list: add it to this patient's tests
      const t={kind:'skin',sense,id:'x'+i+sense,...id,name:'Skin'};ti=cs.T.length;cs.T.push(t);for(const h of table(cs.level).H)h.r.push(result(h,t))}
    record(ti,i);render();
  }
  function debrief(head){
    const t0=cs.truth,path=ideal(t0,cs.H0,cs.T),k=kinds(cs.left),same=[...new Set(cs.H0.filter(h=>h!==t0&&h.sig===t0.sig).map(h=>h.name))],n=cs.log.length,rest=cs.left.filter(h=>h.sig!==t0.sig),nx=k>1?best(cs.left,cs.T):null;
    const waste=cs.log.filter(x=>x.bits<1e-9).length;
    panel.innerHTML=head+'<p class="big" style="margin-top:8px">'+(cs.gave?'':cs.tries===1?'Correct. ':'Correct, on try '+cs.tries+'. ')+esc(t0.name)+'</p>'+
      '<div class="ref">'+(cs.gave?'':k>1?'<b>Right, but not proven.</b> Your findings also fit '+esc(rest.slice(0,3).map(h=>h.name).join(', '))+(rest.length>3?' and '+(rest.length-3)+' more':'')+'. Next you needed: '+esc(cs.T[nx.i].side+' side · '+cs.T[nx.i].name)+'.':'<b class="agree">Your findings left only this answer.</b>')+
      '<div>'+(n===1?'1 test':n+' tests')+' used. '+(k===1&&n&&n<path.length?'That beats the reliable route below, which takes '+path.length+'.':'The reliable route below takes '+path.length+'.')+(waste?' '+waste+' of yours could not have ruled anything out.':'')+'</div></div>'+
      (same.length?'<p class="note">These tests can’t separate it from '+esc(same.join(', '))+', so either answer counts.</p>':'')+
      (n?'<h3>What each test did</h3>'+cs.log.map(x=>{const t=cs.T[x.ti],good=x.was&&x.bits>=x.was.bits*.8;return'<div class="fact"><b style="display:block">'+esc(cap(t.side)+' · '+(x.nm||t.name))+'</b>'+esc(say(t,x.r))+'<div class="note">'+(x.bits<1e-9?(x.before>1?'Every injury left would give this result':'Already down to one'):x.before+' possible → '+x.after)+(good?' · strong choice':'')+'</div></div>'}).join(''):'')+
      '<h3>A reliable route</h3><p class="note">Picks the test that rules out the most each time, without knowing the answer.</p>'+path.map(i=>{const t=cs.T[i];return'<div class="fact"><b style="display:block">'+esc(cap(t.side)+' · '+t.name)+'</b>'+esc(say(t,t0.r[i]))+'</div>'}).join('')+
      '<div class="row" style="margin-top:12px"><button class="btn primary" id="exNext">Next patient</button><button class="btn" id="exSee">See the injury</button><button class="btn small" id="exLevel">Change level</button></div>'+(BRAIN.includes(t0.c.type)||/hemi|complete/.test(t0.c.type)?'<p class="note">Stiffness and brisk reflexes take days to weeks to appear. Straight after an injury the limb can be floppy.</p>':'');
    wireTabs();$('exNext').onclick=()=>{start(cs.level);render();home()};$('exLevel').onclick=()=>{cs=null;Skin.exam([]);render()};
    $('exSee').onclick=()=>{const c=t0.c;if(c.type==='peripheral'){cutMode='nerve';region='all';setView('cut');selectNerve(c.nerve);return}Object.assign(NC,c);NC.side=c.side||'right';setView('neuro')};
  }
  function leave(){Skin.off();Move.stop()}
  const go=k=>{mode=k;if(k==='compare'){leave();Localize.open()}else open()};
  return{go,open,tabs,wireTabs,tap,start,diagnose,record,render,table,ideal,best,split,complaint,ready,state:()=>cs,get mode(){return mode},on:()=>view==='localize'&&mode==='patient',set part_(v){part=v}};
})();

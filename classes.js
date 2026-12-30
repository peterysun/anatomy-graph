'use strict';
/* My class: pick a course or read a syllabus, tick what the next exam covers, and study exactly that on the body.
   It quizzes bones, muscles, brain, heart, organs and vessels, which the older muscle and nerve cards do not. */
const Classes=(()=>{
  const plain=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim();
  /* ---------- the things a class can ask for ---------- */
  let ALL=null;
  function sets(){
    if(ALL)return ALL;ALL={};
    for(const k in COURSE_SETS){const[kind,text]=COURSE_SETS[k];ALL[k]=text.split('\n').map(l=>{
      const more=l[0]==='+',[n,also]=l.slice(+more).split('|'),rest=l.slice(+more+n.length+also.length+2),f=rest.match(/(?:^|\|)([A-Z].*)$/),re=f?rest.slice(0,f.index):rest,q=re.match(/^(brain|heart|artery|vein|f):(.*)$/);
      return{id:k+':'+n,set:k,kind:q?.[1]==='brain'?'brain':kind,on:q&&q[1]!=='brain'?q[1]:'',n,also:also.split(';').map(x=>x.trim()).filter(Boolean),re:re?new RegExp(q?q[2]:re,'i'):null,fact:f?.[1]||'',more}})}
    return ALL}
  const BODY={back:/trapezius|latissimus|rhomboid|levator scap|iliocost|longissimus|spinalis|splenius|multifid|rotator|suboccip|rectus capitis post|obliquus|serratus post/i,thorax:/intercostal|diaphragm|transversus thoracis|levatores/i,abdomen:/rectus abd|oblique$|transversus abd|quadratus lumb|psoas|iliacus|pyramidalis/i,pelvis:/coccygeus|pubo|iliococ|perineal|sphincter|cavernosus|bulbo|obturator internus|piriformis/i,head:/./};
  /** Regional anatomy asks for every muscle there, with its nerve. */
  function region(r){
    return Object.keys(M()).filter(m=>{const g=M()[m].region,b=BODY[r];if(!b)return g===r;if(r==='head')return g==='head, neck and trunk'&&!Object.entries(BODY).some(([k,x])=>k!=='head'&&x.test(m));return b.test(m)&&(r!=='abdomen'||!/inferior|superior|capitis|oblique (part|head|aryt)/.test(m))})
      .map(m=>({id:'m:'+m,set:'@',kind:'muscle',n:cap(m),also:[],parts:[m],fact:'',nerve:ok(m,'nerve')?nervesOf(m):[],on:''}))}
  const MK=['bmhead','bmspine','bmarm','bmleg'],marks=()=>MK.flatMap(k=>sets()[k]),onBone=b=>marks().filter(x=>Marks.get(x.n)?.b===b);
  function itemsOf(u){return u[2].flatMap(s=>s[0]==='@'?region(s.slice(1)):s.startsWith('bone:')?onBone(s.slice(5)):s.startsWith('nerves:')?sets().nerves.filter(x=>(/femoral|obturator|sciatic|tibial|fibular/i.test(x.n))===(s==='nerves:leg')&&!/phrenic/i.test(x.n)):sets()[s])}
  const muscles=x=>x.parts||(x.parts=Object.keys(M()).filter(m=>x.re.test(m)));
  const action=x=>x.fact||(x.kind==='muscle'&&muscles(x).length===1&&ok(x.parts[0],'action')?cap(M()[x.parts[0]].facts.action):'');
  /* ---------- what the student chose ---------- */
  const me=()=>S.cls,course=()=>COURSES_[me()?.id],unit=id=>course().units.find(u=>u[0]===id),exam=()=>me()?.exams?.[me().at||0];
  const wanted=x=>{const p=me()?.pick?.[x.id];return p===undefined?!x.more:p};
  const study=u=>u.all?itemsOf(u):itemsOf(u).filter(wanted);
  const kinds=x=>[x.kind==='text'?'':'name',action(x)?'does':'',x.nerve?.length?'nerve':''].filter(Boolean);
  const rec=(x,q)=>S.know?.[x.id+'|'+q];
  const units=()=>(exam()?.units||[]).map(unit).filter(Boolean);
  const asks=us=>{const o=new Map();for(const u of us)for(const x of study(u))for(const q of kinds(x))o.set(x.id+'|'+q,{x,q,u});return[...o.values()]};
  const known=us=>{const a=asks(us);return[a.filter(c=>(rec(c.x,c.q)?.box||0)>=2).length,a.length]};
  const days=d=>d?Math.round((new Date(d+'T12:00')-new Date(new Date().toDateString()+' 12:00'))/864e5):null;
  const when=d=>{const n=days(d);return n===null?'':n<0?'past':n===0?'today':n===1?'tomorrow':'in '+n+' days'};
  /* ---------- screens ---------- */
  const show=h=>{panel.innerHTML=h;panel.scrollTop=0};
  function rest(){run=null;target=null;Marks.hide();Life.on=false;Life.sel=-1;Life.only=null;Life.brainOn(false);setXray([]);recolor();frameRegion('all');anim0Yaw(0)}
  const full=u=>u[2].length>0;
  function open(){rest();if(!course())return choose();home()}
  function choose(){
    show('<h2>What class is this for?</h2><p>Pick the closest one. You can change what is in it after.</p>'+Object.entries(COURSES_).map(([k,c])=>`<button class="big-go" data-c="${k}"><span class="ic">${Shell.icon(k==='gross'?'explore':'study')}</span><strong>${esc(c.name)}</strong><small>${esc(c.who)}</small></button>`).join('')+
      '<h3>Or use your syllabus</h3><p class="note">The app looks for your exams and what each one covers. The file stays on this device.</p><button class="btn" id="clSyl">Read my syllabus</button>');
    panel.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{start(b.dataset.c);home()});$('clSyl').onclick=()=>syllabus()}
  function start(id,exams){const u=COURSES_[id].units.filter(full);S.cls={id,at:0,pick:{},exams:exams||[{name:'Next exam',units:u.slice(0,2).map(x=>x[0]),date:''}]};save();buildCards()}
  function home(){
    const e=exam(),us=units(),[k,n]=known(us),yes=us.filter(full),no=us.filter(u=>!full(u));
    show(`<div class="kicker">${esc(course().name)}</div><h2 id="clName">${esc(e.name)}${e.date?` <span class="note">${when(e.date)}</span>`:''}</h2>`+
      (n?`<button class="launch" id="clGo">${k?'Keep studying':'Start studying'}</button><p class="note">You know ${k} of ${n}. Bones, muscles and organs are shown on the body.</p>`:'<p>Nothing on this exam is in the app yet. Pick other topics below, or bring in your slides.</p>')+
      yes.map(u=>{const[a,b]=known([u]);return`<button class="go2" data-u="${u[0]}"><strong>${esc(u[1])}</strong><em>${a} of ${b}</em><i style="--p:${b?Math.round(100*a/b):0}%"></i></button>`}).join('')+
      (no.length?`<div class="ref"><b>Not in this app</b><br>${esc(no.map(u=>u[1]).join(', '))}. Use your textbook for these, or turn your slides into cards.<div class="row"><button class="btn small" id="clSlides">Turn slides into cards</button></div></div>`:'')+
      `<div class="row" style="margin-top:14px"><button class="btn" id="clEdit">Change this exam</button><button class="btn" id="clList">Use my teacher’s list</button></div>`+
      (me().exams.length>1?'<h3>All exams</h3>'+me().exams.map((x,i)=>`<button class="example" data-x="${i}">${esc(x.name)}${x.date?', '+when(x.date):''}</button>`).join(''):'')+
      '<div class="row" style="margin-top:14px"><button class="btn small" id="clAdd">Add an exam</button><button class="btn small" id="clSyl">Read a syllabus</button><button class="btn small" id="clOther">Different class</button></div><p class="note">Course topics come from comparing public course outlines. Some short facts were written by AI and compared with StatPearls. No clinician has reviewed them. Your teacher’s list always wins.</p>');
    if($('clGo'))$('clGo').onclick=()=>quiz(us);panel.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>one(b.dataset.u));if($('clSlides'))$('clSlides').onclick=()=>Shell.importNotes();
    $('clEdit').onclick=()=>edit();$('clList').onclick=list;panel.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{me().at=+b.dataset.x;save();open()});
    $('clAdd').onclick=()=>{me().exams.push({name:'Exam '+(me().exams.length+1),units:[],date:''});me().at=me().exams.length-1;save();edit()};$('clSyl').onclick=()=>syllabus();$('clOther').onclick=()=>choose()}
  function edit(){
    const e=exam();
    show(`<h2>What is on it?</h2><label class="note">Name<input type="text" class="edit" id="clNm" maxlength="40" value="${esc(e.name)}"></label><label class="note">Date<input type="date" class="edit" id="clDt" value="${esc(e.date||'')}"></label><h3>Topics</h3>`+
      course().units.map(u=>`<label class="tick"><input type="checkbox" data-u="${u[0]}" ${e.units.includes(u[0])?'checked':''}><span>${esc(u[1])}${full(u)?'':'<small>Not in this app</small>'}</span></label>`).join('')+
      `<div class="row" style="margin-top:14px"><button class="btn primary" id="clOk">Save</button>${me().exams.length>1?'<button class="btn" id="clDel">Delete this exam</button>':''}</div>`);
    $('clOk').onclick=()=>{e.name=$('clNm').value.trim()||'Next exam';e.date=$('clDt').value;e.units=[...panel.querySelectorAll('[data-u]:checked')].map(x=>x.dataset.u);save();open()};
    if($('clDel'))$('clDel').onclick=()=>{me().exams.splice(me().at,1);me().at=0;save();open()}}
  function one(id){
    const u=unit(id),L=itemsOf(u),g=CONDITIONS.filter(d=>d.g===u[5]);
    show(`<div class="row"><button class="btn small" id="clBack">← ${esc(exam().name)}</button></div><h2 style="margin-top:14px">${esc(u[1])}</h2><button class="launch" id="clGo">Study this</button><div class="tiles">`+
      (u[6]?Shell.tile('clLook','explore',u[6][1]):'')+(g.length?Shell.tile('clIll','patient','Diseases'):'')+Shell.tile('clNote','notes','Add my slides')+
      `</div><div class="ref"><b>Your class may also cover</b><br>${esc(u[4])} ${full(u)?'These are not in the app.':''}</div><h3>What to study</h3><p class="note">Untick anything your teacher skips. The ones at the end are only asked in some classes.</p>`+
      L.map((x,i)=>`<label class="tick"><input type="checkbox" data-i="${i}" ${wanted(x)?'checked':''}><span>${esc(x.n)}</span></label>`).join(''));
    $('clBack').onclick=home;$('clGo').onclick=()=>quiz([u]);$('clNote').onclick=()=>Shell.importNotes();if($('clIll'))$('clIll').onclick=()=>Connect.conditions({title:u[5],list:g.map(d=>d.n)});
    if($('clLook'))$('clLook').onclick=()=>{const v=u[6][0];if(v==='artery'){cutMode='artery';showArt=true;setView('cut')}else{if(v==='cut')cutMode='nerve';setView(v)}};
    panel.querySelectorAll('[data-i]').forEach(b=>b.onchange=()=>{(me().pick??={})[L[+b.dataset.i].id]=b.checked;save()})}
  /* ---------- the teacher's own list ---------- */
  function find(text){                                 // names from a pasted list, longest first so "biceps femoris" is not also "biceps"
    let t=' '+plain(text)+' ';const hit=new Set(),names=[];
    for(const u of course().units)for(const x of itemsOf(u))for(const n of[x.n.replace(/\(.*\)/,''),...x.also])names.push([plain(n),x]);
    names.sort((a,b)=>b[0].length-a[0].length);const done=new Map();
    for(const[n,x]of names){if(done.has(n)){if(done.get(n))hit.add(x);continue}const re=new RegExp(' '+n+'(s|es)?(?= )','g'),yes=n.length>1&&re.test(t);done.set(n,yes);if(yes){hit.add(x);t=t.replace(re,' #')}}
    return hit}
  function list(){
    show('<h2>My teacher’s list</h2><p>Paste the list of structures you have to know. The app will quiz you on those and leave out the rest.</p><textarea id="clTxt" class="edit" rows="8" aria-label="List of structures" placeholder="deltoid, biceps brachii, trapezius…"></textarea><div class="row"><button class="btn primary" id="clOk">Find them</button><button class="btn" id="clBack">Back</button></div><div id="clMsg" role="status"></div>');
    $('clBack').onclick=home;$('clOk').onclick=()=>{
      const hit=find($('clTxt').value);if(!hit.size)return $('clMsg').innerHTML='<p>No names from this course were found. Check that you picked the right class.</p>';
      const us=course().units.filter(u=>itemsOf(u).some(x=>hit.has(x))),miss=$('clTxt').value.split(/[\n,;•]+/).map(x=>x.replace(/^[\s\d.)*-]+/,'').trim()).filter(x=>x.length>2&&x.length<60&&!find(x).size).slice(0,20);
      $('clMsg').innerHTML=`<p><b>${hit.size} found</b> in ${esc(us.map(u=>u[1]).join(', '))}.</p>${miss.length?`<div class="ref"><b>Not found</b><br>${esc(miss.join(', '))}</div>`:''}<button class="btn primary" id="clUse">Study only these ${hit.size}</button>`;
      $('clUse').onclick=()=>{const p=me().pick??={};for(const u of us)for(const x of itemsOf(u))p[x.id]=hit.has(x);exam().units=[...new Set([...exam().units,...us.map(u=>u[0])])];save();home()}}}
  /* ---------- reading a syllabus ---------- */
  const MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  function date(s,now=new Date()){
    let m=s.match(/\b(jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(20\d\d))?/i),a,b,y;if(m){a=MON.indexOf(m[1].slice(0,3).toLowerCase());b=+m[2];y=m[3]}
    else{m=s.match(/\b(\d{1,2})[/](\d{1,2})(?:[/](\d{2,4}))?\b/);if(!m||+m[1]>12||+m[2]>31)return'';a=m[1]-1;b=+m[2];y=m[3]}
    y=y?+(String(y).length===2?'20'+y:y):now.getFullYear();const iso=(y,a,b)=>y+'-'+String(a+1).padStart(2,'0')+'-'+String(b).padStart(2,'0');
    if(!m[3]&&new Date(iso(y,a,b)+'T12:00')<now-150*864e5)y++;return iso(y,a,b)}   // a January date read in December is next year
  const EXAM=/\b((?:unit|lecture|lab|block|module)?\s*(?:mid-?term|final|practical|exam(?:ination)?|test)s?)\b\s*(?:exam\b\s*)?(?:#|no\.?)?\s*(\d{1,2}|[ivx]{1,4}\b)?/i,NOISE=/polic|make-?up|percent|%|\bpoints?\b|missed|grading|grade|proctor|respondus|accommodat|honor|cheat|bring|no exam|will be (?:given|dropped)|worth|textbook|required|prerequisite/i;
  /** Topics since the last exam of the same sort belong to the next one, unless the exam line names its own. */
  function parse(text){
    const lines=text.split('\n').map(x=>x.trim().replace(/\b(unit|block|module)\s*#?\s*(\d{1,2}|[ivx]{1,4})\b\s*[:,-]?\s*(exam|test|practical)\b/i,'$1 $3 $2'))   // "Unit II Exam" reads as "Unit exam II"
      .filter(x=>x.length>2&&x.length<400&&!NOISE.test(x)),score={};
    for(const k in COURSES_)score[k]=COURSES_[k].units.filter(u=>u[2].length&&lines.some(l=>u[3].test(l))).length/COURSES_[k].units.filter(full).length;
    const said=text.slice(0,4000),id=/physiology\s*(ii|2)\b/i.test(said)&&!/physiology\s*(i|1)\b/i.test(said)?'ap2':/physiology\s*(i|1)\b/i.test(said)?'ap1':/gross anatomy|clinical anatomy/i.test(said)?'gross':Object.keys(score).sort((a,b)=>score[b]-score[a])[0];
    const us=COURSES_[id].units,since={lab:new Set(),lec:new Set()},out=[];let day='';
    for(const l of lines){const own=us.filter(u=>u[3].test(l)).map(u=>u[0]),m=l.match(EXAM),d=date(l);if(d)day=d;
      if(m&&(m[2]||/final|mid-?term|practical/i.test(m[1])||d)){
        const lab=/lab|practical/i.test(m[1]),k=lab?'lab':'lec',all=/final/i.test(m[1])&&!lab,name=cap((m[1].trim().toLowerCase()+(m[2]?' '+m[2].toUpperCase():'')).replace(/^lab practical/,'lab practical'));
        const u=all&&!own.length?us.filter(full).map(x=>x[0]):own.length?own:[...since[k]];let nm=name;if(!m[2]&&!all)for(let i=2;out.some(x=>x.name===nm);i++)nm=name+' '+i;   // unnumbered exams are counted
        if(u.length&&!out.some(x=>x.name===nm))out.push({name:nm,units:us.map(x=>x[0]).filter(x=>u.includes(x)),date:d||day});if(!all)since[k].clear();if(!own.length)continue;continue}
      for(const x of own){since.lab.add(x);since.lec.add(x)}}
    return{id,exams:out,topics:us.filter(u=>lines.some(l=>u[3].test(l))).map(u=>u[0])}}
  function syllabus(){
    show('<h2>Read my syllabus</h2><p>Choose the file, or paste the schedule part.</p><input type="file" id="clFile" accept=".pdf,.docx,.txt,.md" aria-label="Syllabus file" style="max-width:100%;margin:8px 0"><textarea id="clTxt" class="edit" rows="7" aria-label="Schedule text" placeholder="Week 5  Muscles of the head and trunk&#10;Oct 7  Lab Practical 2"></textarea><div class="row"><button class="btn primary" id="clOk">Find my exams</button><button class="btn" id="clBack">Back</button></div><p class="note" id="clMsg" role="status">Nothing is uploaded.</p>');
    $('clBack').onclick=open;$('clOk').onclick=async()=>{const say=t=>{if($('clMsg'))$('clMsg').textContent=t};
      try{const f=$('clFile').files[0];let t=$('clTxt').value;if(f)t=(await Notes.read(f,say)).map(p=>p.text||'').join('\n')+'\n'+t;if(view!=='class')return;if(t.trim().length<20)return say('Choose a file or paste your schedule.');found(parse(t))}catch(e){say(e.message)}}}
  function found(r){
    const c=COURSES_[r.id],nm=id=>c.units.find(u=>u[0]===id)[1];
    if(!r.exams.length&&!r.topics.length){$('clMsg').textContent='No anatomy topics were found. Try pasting only the weekly schedule.';return}
    const ex=r.exams.length?r.exams:[{name:'Next exam',units:r.topics,date:''}];
    show(`<div class="kicker">${esc(c.name)}</div><h2>${r.exams.length?r.exams.length+' exam'+(r.exams.length>1?'s':'')+' found':'Topics found, but no exams'}</h2><p>Check these against your syllabus. The app guesses from the order of the lines, and it can be wrong.</p>`+
      ex.map((e,i)=>`<label class="tick"><input type="checkbox" data-e="${i}" checked><span><b>${esc(e.name)}</b>${e.date?' '+esc(new Date(e.date+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})):''}<small>${esc(e.units.map(nm).join(', ')||'No topics found')}</small></span></label>`).join('')+'<div class="row" style="margin-top:14px"><button class="btn primary" id="clOk">Use these</button><button class="btn" id="clBack">Back</button></div>');
    $('clBack').onclick=()=>syllabus();$('clOk').onclick=()=>{const k=[...panel.querySelectorAll('[data-e]:checked')].map(b=>ex[+b.dataset.e]);if(!k.length)return;start(r.id,k);const i=k.findIndex(e=>e.date&&days(e.date)>=0);me().at=Math.max(0,i);save();open()}}
  /* ---------- the quiz ---------- */
  let run=null,target=null,other=null,busy=0;
  function quiz(us,back){const all=asks(us),box=c=>rec(c.x,c.q)?.box??-1,d=today(),due=shuffle(all.filter(c=>!rec(c.x,c.q)||rec(c.x,c.q).due<=d)).sort((a,b)=>box(a)-box(b)),q=[],used=new Set();
    for(const c of[...due,...shuffle(all)]){if(q.length>=10)break;if(!used.has(c.x.id)){used.add(c.x.id);q.push(c)}}run={us,back,q,i:0,right:0,miss:[]};ask()}
  const PROMPT={name:'What is this?',does:'Which one is it?',nerve:'Which nerve supplies it?'};
  function options(c){
    if(c.q==='nerve'){const r=c.x.nerve[0],near=shuffle([...new Set(Object.values(M()).filter(m=>m.region===M()[c.x.parts[0]].region).flatMap(m=>m.nerve))].filter(n=>!c.x.nerve.includes(n)));return shuffle([r,...near.slice(0,3)])}
    const good=x=>x.n!==c.x.n&&x.kind===c.x.kind&&x.set===c.x.set&&!(c.q==='does'&&(action(x)===action(c.x)||!action(x)))&&!clash(x,c.x),near=itemsOf(c.u).filter(good),b=c.x.kind==='mark'?Marks.get(c.x.n)?.b:0,same=b?[...shuffle(near.filter(x=>Marks.get(x.n)?.b===b)),...shuffle(near.filter(x=>Marks.get(x.n)?.b!==b))]:shuffle(near),far=shuffle(run.us.flatMap(itemsOf).filter(x=>x.n!==c.x.n&&x.kind===c.x.kind&&!clash(x,c.x)&&!same.some(y=>y.n===x.n)));
    return shuffle([...new Set([c.x.n,...same.map(x=>x.n),...far.map(x=>x.n)])].slice(0,4))}
  /** Two names for one region would make two right answers: atlas and cervical vertebrae, precentral gyrus and frontal lobe. */
  function clash(a,b){if(!a.re||!b.re||a.kind!==b.kind)return false;const p=places(a),q=new Set(places(b));return p.some(k=>q.has(k))}
  function places(x){if(x._p)return x._p;let r=[];if(x.kind==='mark')return Marks.get(x.n)?[x.n]:[];if(x.kind==='bone')P.parts.forEach((p,k)=>{if(p.k==='bone'&&x.re.test(p.n))r.push(k)});else if(x.kind==='muscle')r=muscles(x).flatMap(m=>muscleParts[m]||[]);else if(x.kind==='nerve')P.parts.forEach((p,k)=>{if(p.k==='nerve'&&x.re.test(p.nv))r.push(k)});
    else if(x.kind==='brain'){if(!NJ)return[];NJ.parts.forEach((p,k)=>{if(x.re.test(p.n))r.push(k)})}else if(x.kind==='organ'){if(!Life.data)return[];Life.data.parts.forEach(p=>{if(x.re.test(p.n)&&(x.on==='artery'?p.s==='artery':x.on==='vein'?p.s==='vein':x.on==='heart'?true:!['artery','vein'].includes(p.s)))r.push(p.k)})}
    return x._p=r}
  async function ask(){
    const c=run.q[run.i];if(!c)return done();const mine=++busy;target=other=null;
    const head=`<div class="row"><button class="btn small" id="clStop">Stop</button></div><div class="kicker" style="margin-top:14px">${esc(c.u[1])} · ${run.i+1} of ${run.q.length}</div>`;
    if(['brain','organ'].includes(c.x.kind)&&(!Life.data||(c.x.kind==='brain'&&!NEU)))show(head+'<p class="note">Loading the inside of the body (once)…</p>');
    try{await ready(c.x)}catch(e){console.error(e);if(mine===busy&&view==='class')show('<h2>Could not load this part</h2><p>Reconnect and try again.</p>');return}if(mine!==busy||view!=='class'||!run)return;const os=options(c);
    show(head+`<h2 id="clQ">${PROMPT[c.q]}</h2>${c.q==='does'?`<p class="big">${esc(action(c.x))}</p>`:c.q==='nerve'?`<p class="big">${esc(c.x.n)}</p>`:'<p class="note">The part in blue-green. Turn the body to see it better.</p>'}<div id="clOpts">${os.map(o=>`<button class="btn opt" data-o="${esc(o)}">${esc(cap(o))}</button>`).join('')}</div><div id="clFb" role="status"></div>`);
    $('clStop').onclick=()=>finish();if(c.q!=='does')light(c.x);else{target=null;setXray([]);Life.on=false;Life.brainOn(false);Marks.hide();recolor()}
    panel.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>answer(c,b))}
  function answer(c,b){
    const right=c.q==='nerve'?c.x.nerve[0]:c.x.n,yes=b.dataset.o===right,k=c.x.id+'|'+c.q,r=(S.know??={})[k]??={box:0,seen:0,right:0};
    r.seen++;r.box=yes?Math.min(5,r.box+1):0;r.due=today()+(yes?BOX[r.box]:0);if(yes){r.right++;run.right++}else run.miss.push(c);save();
    panel.querySelectorAll('[data-o]').forEach(x=>{x.disabled=true;if(x.dataset.o===right)x.classList.add('right');else if(x===b)x.classList.add('wrong')});
    const w=!yes&&c.q!=='nerve'?run.us.flatMap(itemsOf).find(x=>x.n===b.dataset.o&&x.kind===c.x.kind):null,two=w&&!['text','brain','organ'].includes(c.x.kind)&&(c.x.kind!=='mark'||Marks.get(w.n)?.b===Marks.get(c.x.n).b);   // red is only drawn on bones, muscles and nerves
    if(w){const p=[c.x.n,w.n].sort().join(' / ');(S.mix??={})[p]=(S.mix[p]||0)+1;save()}
    $('clFb').innerHTML=`<h3>${yes?'Yes':'Not quite'}</h3>${c.q!=='does'&&action(c.x)?`<p><b>${esc(c.x.n)}:</b> ${esc(action(c.x))}</p>`:''}${w&&action(w)?`<p><b>${esc(w.n)}:</b> ${esc(action(w))}</p>`:''}${two?`<p class="note">Blue-green is the ${esc(c.x.n)}. Red is the ${esc(w.n)}, which you picked.${c.x.kind==='mark'?' Turn the bone if you cannot see both.':''}</p>`:''}<div class="row"><button class="btn primary" id="clNext">Next</button>${c.x.kind==='mark'?'<button class="btn" id="clWhole">Show on the skeleton</button>':''}</div>`;if($('clWhole'))$('clWhole').onclick=()=>{Marks.whole=!Marks.whole;$('clWhole').textContent=Marks.whole?'Show the bone alone':'Show on the skeleton'};
    if(c.x.kind!=='text')light(c.x,two?w:null);$('clNext').onclick=()=>{run.i++;ask()};$('clNext').scrollIntoView({block:'nearest'})}
  function done(){const m=run.miss,r=run,us=r.us;rest();
    show(`<h2 id="clDone">${r.right} of ${r.q.length}</h2><p>${m.length?'The ones you missed come back first.':'All of them.'}</p>${m.length?'<ul class="steps">'+m.map(c=>`<li><b>${esc(c.x.n)}</b>${c.q==='nerve'?': '+esc(c.x.nerve[0]):action(c.x)?': '+esc(action(c.x)):''}</li>`).join('')+'</ul>':''}<div class="row"><button class="btn primary" id="clMore">Ten more</button><button class="btn" id="clBack">Done</button></div>`);
    $('clMore').onclick=()=>quiz(us,r.back);$('clBack').onclick=()=>{run=r;finish()}}
  function finish(){const b=run?.back;if(b)b();else open()}
  /* ---------- showing it on the body ---------- */
  let was=null;
  async function ready(x){if(x.kind==='mark')return Marks.load();if(x.kind==='brain'||x.kind==='organ')await Life.load();if(x.kind==='brain')await loadNeuro();
    if(x.on==='f'&&Body.state.sex!=='f'){was??=Body.state.sex;await Body.set({sex:'f'})}else if(x.on!=='f'&&was){const w=was;was=null;await Body.set({sex:w})}}
  async function leave(){busy++;run=null;Marks.hide();target=other=null;Life.only=null;Life.sel=-1;if(was){const w=was;was=null;await Body.set({sex:w})}}
  function light(x,y){
    target=x;other=y||null;const k=x.kind,L=places(x);Life.brainOn(false);
    if(k==='mark'){Life.on=false;setXray([]);const m=Marks.get(x.n);return Marks.show(m.b,m,y&&Marks.get(y.n))}Marks.hide();
    if(k==='organ'||k==='brain'){
      const own=new Set([...L,...(y&&k==='organ'?places(y):[])]);setXray([]);Life.on=true;Life.cuts=[];
      Life.only=k==='brain'?()=>false:p=>Life.sexOk(p)&&(own.has(p.k)||(x.on==='artery'?p.s==='heart'||(p.s==='artery'&&!/branch|cerebral|temporal|parietal|sulcus|choroid/i.test(p.n)):x.on==='vein'?p.s==='heart'||p.s==='vein':x.on==='heart'?p.s==='heart'||/ascending aorta|pulmonary trunk|vena cava|arch of aorta/i.test(p.n):['organ','airway','lung'].includes(p.s)));
      if(k==='brain'){Life.sel=-1;Life.brainOn(true,L.map(i=>NJ.parts[i].n),true).then(()=>dirty=true)}else{Life.sel=L.find(i=>/right/i.test(Life.data.parts[i].n))??L[0];Life.mates=new Set(L)}
      const ps=k==='brain'?L.map(i=>NJ.parts[i]):L.map(i=>Life.data.parts[i]),one=ps.filter(p=>/^right|of right/i.test(p.n)),q=(one.length?one:ps),c=[0,1,2].map(j=>q.reduce((a,p)=>a+p.c[j],0)/q.length),w=x.on==='f'?c:Shape.at(c),r=k==='brain'?62:Math.max(60,...q.map(p=>p.r||40)),o=bodyCentre(),dx=(w[0]-o[0])*.45,dy=w[1]-o[1];
      anim0Yaw(k==='brain'?-Math.PI/2:Math.hypot(dx,dy)>70?Math.atan2(dx,-dy):0);flyTo(w,Math.min(260,r*(k==='brain'?1.5:1.35)));recolor();return}
    Life.on=false;setXray(k==='muscle'?muscles(x):[],k==='nerve'?[...new Set(L.map(i=>P.parts[i].nv))]:[]);if(k!=='muscle'||!y)xray=xray.filter(i=>P.parts[i].side!=='left');recolor();
    const R=L.filter(i=>P.parts[i].side!=='left'&&!/^left/i.test(P.parts[i].n)),q=(R.length?R:L).map(i=>P.parts[i]);if(!q.length)return;
    const lo=[0,1,2].map(j=>Math.min(...q.map(p=>p.c[j]))),hi=[0,1,2].map(j=>Math.max(...q.map(p=>p.c[j]))),c=lo.map((v,j)=>(v+hi[j])/2),r=Math.max(...q.map(p=>Math.hypot(...sub(p.c,c))+p.r*.8)),o=bodyCentre(),dx=(c[0]-o[0])*.45,dy=c[1]-o[1];
    anim0Yaw(Math.hypot(dx,dy)>8?Math.atan2(dx,-dy):0);flyTo(c,Math.max(45,Math.min(300,r)))}
  const CAGE=/\brib\b|costal|sternum|manubrium|xiphoid|clavicle|scapula/i,HEAD=/skull|mandible|frontal|parietal|temporal|occipital|sphenoid|ethmoid|maxilla|zygomatic|nasal|lacrimal|vomer|palatine|concha|tooth|gingiva|cartilage/i;
  function color(k,p){
    if(!target)return p.k==='muscle'?MUS:p.k==='bone'?BONE:HID;const kind=target.kind,hit=!['organ','brain'].includes(kind)&&places(target).includes(k),bad=other&&!['organ','brain'].includes(kind)&&places(other).includes(k);
    if(kind==='bone')return hit?SEL:bad?BAD:p.k==='bone'?BONE:HID;
    if(kind==='muscle')return hit?SEL:bad?BAD:p.k==='bone'?BONE:p.k==='muscle'?DIM:HID;
    if(kind==='nerve')return hit?SEL:bad?BAD:p.k==='bone'?BONE:HID;
    return p.k==='bone'&&!(CAGE.test(p.n)||HEAD.test(p.n)||(kind==='organ'&&target.on==='f'&&/hip bone|sacrum/i.test(p.n)))?BONE:HID}
  /* ---------- the rest of the app asks these ---------- */
  /** A&P classes use a short list of muscles. Flashcards and the lab practical follow it once a class is set. */
  function core(){if(!me()||me().id==='gross')return null;const o=new Set();for(const s of['mhead','marm','mleg'])for(const x of sets()[s])if(wanted(x))muscles(x).forEach(m=>o.add(m));return o}
  function tile(){                                      // the line on the Study screen
    if(!course())return['Set up my class','Pick your course, or drop in your syllabus'];const e=exam(),[a,b]=known(units());return[course().name+': '+e.name,[e.date&&days(e.date)>=0?cap(when(e.date)):'',b?a+' of '+b+' known':'Choose topics'].filter(Boolean).join(', ')]}
  return{open,leave,color,core,tile,parse,find,date,sets,itemsOf,places,action,quiz,light,ready,asks,marks,get run(){return run},get target(){return target}};
})();

'use strict';
/* Lab practical: a pin on one structure, a clock, a name to type and a follow-up. Overlying parts are
   dissected away until the pinned one can really be seen, using the same id picture that tap-picking uses. */
const Practical=(()=>{
  let run=null,hide=new Set(),keep=-1,pinV=-1,clock=0,opts=null,showing=null;
  const norm_=s=>s.toLowerCase().replace(/peroneal|peroneus/g,x=>x==='peroneal'?'fibular':'fibularis').replace(/\bmm?\.|\bn\.|\ba\./g,' ').replace(/[^a-z0-9]+/g,' ').replace(/\b(the|left|right|muscles?|nerves?|arter(?:y|ies)|bones?|of the)\b/g,' ').replace(/\s+/g,' ').trim();
  function variants(n){                              // "long head of biceps femoris" also as "biceps femoris"
    const v=new Set([norm_(n)]);const b=n.replace(/^(set of|.*\b(?:head|part|belly) of)\s+/i,'');v.add(norm_(b));v.add(norm_(b.replace(/ of (hand|foot)$/i,'')));v.add(norm_(n.replace(/ of (hand|foot)$/i,'')));return v}
  const SKIPM=/rotator|intertransvers|interspinal|levatores|arytenoid|cricothyroid|vocalis|aryepiglott|anal |urethral|perineal|coccygeus|pubo|uvular|salpingo|tensor (veli|tymp)|innermost|transversus thoracis|adductor minimus|spinalis|auricular/;
  const SKIPB=/tooth|cartilage|disk|phalanx|gingiva|concha|sesamoid|\brib\b|lacrimal|palatine|vomer|thoracic vertebra|lumbar vertebra|(third|fourth|fifth|sixth|seventh) cervical|intermediate cuneiform/i;
  const SKIPN=/rami|^nerve to|brachial plexus|ansa|suboccipital|intercostal|thoracoabdominal|subcostal/,SKIPA=/branch|division|deep temporal|buccal|supratrochlear|supraorbital|angular|labial|ophthalmic|recurrent|submental|metacarpal|iliolumbar|infraorbital/;
  let POOL=null;
  function pool(){
    if(POOL)return POOL;const by=new Map();
    P.parts.forEach((p,k)=>{
      let name,kind=p.k;if(kind==='muscle'&&p.m&&!M()[p.m].sculpted&&!SKIPM.test(p.m))name=p.m;
      else if(kind==='bone'&&!SKIPB.test(p.n))name=p.n.replace(/^(Left|Right) /,'').replace(/ of (left|right) foot$/,'').toLowerCase();
      else if(kind==='nerve'&&!SKIPN.test(p.nv))name=p.nv;else if(kind==='artery'&&!SKIPA.test(p.ar))name=p.ar;
      if(!name||p.side==='left'||/\bleft\b/i.test(p.n))return;const id=kind+'|'+name,o=by.get(id);if(!o)by.set(id,{id,kind,name,parts:[k]});else o.parts.push(k)});
    for(const o of by.values()){o.k=o.parts.reduce((a,b)=>P.parts[b].v[1]>P.parts[a].v[1]?b:a);const c=P.parts[o.k].c;
      o.region=o.kind==='muscle'?M()[o.name].region:/scapula|clavicle|humer|^radi|ulna|brachi|^median|musculocut|interosse|\baxill|carp|palmar|pectoral nerve|thoracodorsal|long thoracic|lateral thoracic|thoracoacromial/.test(o.name)?'upper limb':c[2]<760||/hip bone|femor|glute|obturator|sciatic|iliac/.test(o.name)?'lower limb':Math.abs(c[0])>170?'upper limb':'head, neck and trunk'}
    return POOL=[...by.values()];
  }
  /* ---------- marking ---------- */
  function lev(a,b){let r=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=r[0];r[0]=i;for(let j=1;j<=b.length;j++){const t=r[j];r[j]=Math.min(r[j]+1,r[j-1]+1,p+(a[i-1]!==b[j-1]));p=t}}return r[b.length]}
  let NAMES=null;
  const names=()=>NAMES??=(()=>{const m=new Map(),add=(kind,n)=>{for(const v of variants(n))if(v){if(!m.has(v))m.set(v,new Set());m.get(v).add(kind+'|'+n)}};
    Object.keys(M()).forEach(n=>add('muscle',n));Object.keys(G.nerves).forEach(n=>add('nerve',n));for(const o of pool())add(o.kind,o.name);return m})();
  // one structure, spelled nearly right. A slip that lands nearer another real name (abductor/adductor) is wrong.
  function matches(ans,kind,name){
    const id=kind+'|'+name,a=norm_(ans),said=ans.toLowerCase().match(/\b(nerve|artery|muscle|vein)\b/)?.[1];if(!a||(said&&said!==kind&&kind!=='bone'))return false;
    const exact=[...names()].filter(([v,ids])=>v===a&&[...ids].some(x=>x.startsWith(kind+'|')));if(exact.length)return exact.some(([,ids])=>ids.has(id));
    const links=Deck.scan(ans).hits.flatMap(h=>h.links.filter(l=>!l.via&&l.kind===kind).map(l=>l.name));
    if(links.length&&new Set(links).size<=4)return links.includes(name);
    let mine=99,other=99;for(const[v,ids]of names()){if(![...ids].some(x=>x.startsWith(kind+'|')))continue;const d=lev(a,v);if(ids.has(id))mine=Math.min(mine,d);else other=Math.min(other,d)}
    return mine<=Math.max(1,Math.floor(a.length/7))&&mine<other;
  }
  function second(o){
    if(o.kind==='muscle'&&ok(o.name,'nerve')&&nervesOf(o.name).length)return{q:'Which nerve supplies it?',a:nervesOf(o.name).join(' or '),ok:s=>nervesOf(o.name).some(n=>matches(s,'nerve',n)||(G.parent?.[n]&&matches(s,'nerve',G.parent[n])))};
    if(o.kind==='nerve'){const ms=musclesOf(o.name).filter(m=>ok(m,'nerve'));if(ms.length)return{q:'Name one muscle it supplies.',a:ms.slice(0,4).join(', ')+(ms.length>4?'…':''),ok:s=>ms.some(m=>matches(s,'muscle',m))}}
    return null;
  }
  /* ---------- seeing the structure ---------- */
  function ids(){                                   // part id under every screen pixel
    pick(-50,-50);const W=pf.w,H=pf.h,u=new Uint8Array(W*H*4);gl.bindFramebuffer(gl.FRAMEBUFFER,pf.f);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,u);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return{W,H,at:(x,y)=>{const i=((H-1-(y|0))*W+(x|0))*4;return x<0||y<0||x>=W||y>=H||u[i+2]!==255?-1:u[i]+u[i+1]*256-1}}}
  const world=i=>[0,1,2].map(j=>P.pos[i*3+j]/65535*P.sc+P.lo[j]);
  function screen(p,W,H){const w=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15];return[((VP[0]*p[0]+VP[4]*p[1]+VP[8]*p[2]+VP[12])/w*.5+.5)*W,(.5-(VP[1]*p[0]+VP[5]*p[1]+VP[9]*p[2]+VP[13])/w*.5)*H,w]}
  function survey(k){                               // how much of the part can be seen, and what covers the rest
    const im=ids(),p=P.parts[k],step=Math.max(1,Math.floor(p.v[1]/400)),seen=[],over=new Map();let n=0;
    for(let i=p.v[0];i<p.v[0]+p.v[1];i+=step){const s=screen(world(i),im.W,im.H),q=im.at(s[0],s[1]);n++;if(q===k)seen.push([i,s]);else if(q>=0&&q<P.parts.length)over.set(q,(over.get(q)||0)+1)}
    return{im,frac:seen.length/n,seen,over}}
  const tint=(k,c)=>{const p=P.parts[k];for(let i=p.v[0];i<p.v[0]+p.v[1];i++)colors.set(c,i*4);gl.bindBuffer(gl.ARRAY_BUFFER,colBuf);gl.bufferSubData(gl.ARRAY_BUFFER,p.v[0]*4,colors,p.v[0]*4,p.v[1]*4)};
  // take off what covers the part most, one piece at a time and bone last, until a third of it shows or `limit` is passed
  function dissect(k,limit){
    const off=[];let c=0,s=survey(k);
    while(s.frac<.3&&s.over.size&&c<limit){
      const[q]=[...s.over].sort((a,b)=>(P.parts[a[0]].k==='bone')-(P.parts[b[0]].k==='bone')||b[1]-a[1])[0],bone=P.parts[q].k==='bone';if(bone&&s.frac>=.08)break;
      off.push(q);c+=bone?6:1;tint(q,HID);s=survey(k)}
    return{off,s,score:c+(s.frac<.08?20:0)-s.frac};
  }
  function stage(o){
    const k=o.k,p=P.parts[k],c=bodyCentre();stopCamera();hide=new Set();keep=k;pinV=-1;recolor();
    cam.t=p.c.slice();cam.dist=Math.max(330,Math.min(1500,p.r*5.2));
    const dx=(p.c[0]-c[0])*.45,dy=p.c[1]-c[1],y0=Math.hypot(dx,dy)>8?Math.atan2(dx,-dy):0;let best=null;
    // try each side and keep the one that needs the least taken away
    for(const[y,t]of[[y0,.12],[Math.PI,.12],[0,.12],[-Math.PI/2,.12],...(p.c[2]<30?[[0,-1.25]]:[])]){
      cam.yaw=y;cam.pitch=t;const d=dissect(k,best?best.score+1:22);d.off.forEach(q=>tint(q,color(q,P.parts[q])));if(y===-Math.PI/2)d.score+=2.5;   // a side view only when it saves a lot
      if(!best||d.score<best.score-.12)best={...d,y,t};if(best.score<-.4)break}
    cam.yaw=best.y;cam.pitch=best.t;hide=new Set(best.off);recolor();const s=survey(k);
    if(!s.seen.length)return false;
    // pin the spot with the most of the structure around it
    let top=-1;const px=Math.min(devicePixelRatio||1,2);for(const[i,[x,y]]of s.seen){let n=0;for(const r of[4,9,16])for(let a=0;a<8;a++)if(s.im.at(x+Math.cos(a*.785)*r*px,y+Math.sin(a*.785)*r*px)===k)n+=r<9?3:r<16?2:1;if(n>top){top=n;pinV=i}}
    dirty=true;return true;
  }

  function color(k,p){
    if(hide.has(k))return HID;if(showing!=null&&k===showing)return SEL;
    const want=P.parts[keep]?.k;if(p.k==='ctx')return HID;if(p.k==='artery')return want==='artery'?ARTC:HID;if(p.k==='nerve')return want==='nerve'?NERVE:HID;if(p.k==='bone')return BONE;return MUS}
  function pin(){
    const s=$('pinSvg');if(!run||pinV<0||view!=='quiz'||run.over&&showing==null){s.toggleAttribute('hidden',true);return}
    const[x,y]=screen(world(pinV),cv.clientWidth,cv.clientHeight),r=panel.getBoundingClientRect(),hx=x+(x>90?-46:46),hy=Math.max(y-52,110);s.toggleAttribute('hidden',false);
    const l=s.querySelector('line');l.setAttribute('x1',x);l.setAttribute('y1',y);l.setAttribute('x2',hx);l.setAttribute('y2',hy);
    for(const[q,a,b]of[['.tip',x,y],['.head',hx,hy]]){const c=s.querySelector(q);c.setAttribute('cx',a);c.setAttribute('cy',b)}const t=s.querySelector('text');t.setAttribute('x',hx);t.setAttribute('y',hy);t.textContent=run.i+1}

  /* ---------- screens ---------- */
  const button=()=>'<div class="row" style="margin:6px 0"><button class="btn small" onclick="Practical.setup()">Start a lab practical</button></div>';
  const KIND={muscle:'Muscles',nerve:'Nerves',artery:'Arteries',bone:'Bones'};
  async function setup(){
    quiz=null;run=null;stop();frameRegion('all');anim0Yaw(0);cam.pitch=.12;panel.innerHTML='<h2>Lab practical</h2><p class="note">Preparing…</p>';await Deck.ready();if(view!=='quiz')return;
    opts??={region:region,kinds:['muscle','nerve','artery','bone'],n:10,secs:60,lecture:''};const L=[...new Set(Deck.list().map(c=>c.course).filter(Boolean))];if(!L.includes(opts.lecture))opts.lecture='';
    paint=()=>null;npaint=()=>null;setXray([]);recolor();
    const chip=(a,v,l,on)=>`<span class="chip ${on?'on':''}" data-${a}="${esc(v)}">${esc(l)}</span>`;
    const draw=()=>{const n=scope().length;
      panel.innerHTML='<h2>Lab practical</h2><p>Name the pinned structure at each station before time runs out. You can rotate and zoom. Answers come at the end.</p>'+
        (L.length?'<h3>From</h3><select id="prL" style="width:100%" aria-label="Lecture"><option value="">The whole app</option>'+L.map(x=>`<option ${x===opts.lecture?'selected':''}>${esc(x)}</option>`).join('')+'</select>':'')+
        (opts.lecture?'':'<h3>Region</h3><div class="row">'+['upper limb','lower limb','head, neck and trunk','all'].map(r=>chip('pr',r,cap(r),opts.region===r)).join('')+'</div>')+
        '<h3>Structures</h3><div class="row">'+Object.entries(KIND).map(([k,l])=>chip('pk',k,l,opts.kinds.includes(k))).join('')+'</div><h3>Stations</h3><div class="row">'+[5,10,20].map(k=>chip('pn',k,String(k),opts.n===k)).join('')+'</div><h3>Time per station</h3><div class="row">'+[[45,'45 s'],[60,'60 s'],[90,'90 s'],[0,'No limit']].map(([k,l])=>chip('pt',k,l,opts.secs===k)).join('')+'</div>'+
        '<div class="row" style="margin-top:14px"><button class="btn primary" id="prGo" '+(n?'':'disabled')+'>Start</button><button class="btn" id="prBack">Back to cards</button></div><p class="note">'+(n?n+' structures to draw from.':opts.lecture?'No cards in this lecture link to these structures. Turn on another type.':'Pick at least one type.')+'</p>';
      const on=(a,f)=>panel.querySelectorAll('[data-'+a+']').forEach(b=>b.onclick=()=>{f(b.getAttribute('data-'+a));draw()});
      on('pr',v=>opts.region=v);on('pk',v=>opts.kinds=opts.kinds.includes(v)?opts.kinds.filter(x=>x!==v):[...opts.kinds,v]);on('pn',v=>opts.n=+v);on('pt',v=>opts.secs=+v);
      if($('prL'))$('prL').onchange=e=>{opts.lecture=e.target.value;draw()};$('prBack').onclick=()=>nextCard();$('prGo').onclick=()=>begin()};draw();
  }
  function scope(){
    const core=Classes.core();let p=pool().filter(o=>opts.kinds.includes(o.kind)&&(!core||o.kind!=='muscle'||core.has(o.name)));
    if(opts.lecture){const w=new Set(Deck.list().filter(c=>c.course===opts.lecture).flatMap(c=>c.links.filter(l=>['muscle','nerve','artery'].includes(l.kind)).map(l=>l.kind+'|'+l.name)));return p.filter(o=>w.has(o.id))}
    return opts.region==='all'?p:p.filter(o=>o.region===opts.region)}
  function draw_(){                                 // about six muscles in ten, the rest shared out
    const all=scope(),by={};for(const o of all)(by[o.kind]??=[]).push(o);const want=Math.min(opts.n,all.length),out=[];
    for(const k in by)by[k]=pickN(by[k],by[k].length);const ks=Object.keys(by),rest=ks.filter(k=>k!=='muscle');
    for(let i=0;out.length<want&&i<999;i++){const k=by.muscle?.length&&(i%5<3||!rest.some(r=>by[r].length))?'muscle':rest[i%Math.max(1,rest.length)];if(k&&by[k]?.length)out.push(by[k].pop())}
    return pickN(out,out.length)}
  function begin(list){run={list:list||draw_(),i:-1,ans:[],over:false};next()}
  function next(){
    clearInterval(clock);showing=null;run.i++;
    while(run.i<run.list.length&&!stage(run.list[run.i])){run.list.splice(run.i,1)}   // never ask about something that can't be shown
    if(run.i>=run.list.length)return finish();
    const o=run.list[run.i],q2=second(o),end=performance.now()+opts.secs*1000,me=run;
    panel.innerHTML='<div class="row" style="justify-content:space-between"><h2 style="margin:0">Station '+(run.i+1)+' of '+run.list.length+'</h2><b id="prT" role="timer" style="font-variant-numeric:tabular-nums">'+(opts.secs?opts.secs+' s':'')+'</b></div>'+
      '<form id="prF" autocomplete="off"><label><p class="big">What '+{muscle:'muscle',nerve:'nerve',artery:'artery',bone:'bone'}[o.kind]+' is pinned?</p><input type="text" id="prA" class="edit" style="width:100%" autocapitalize="off" autocorrect="off" spellcheck="false"></label>'+
      (q2?'<label><p>'+q2.q+'</p><input type="text" id="prB" class="edit" style="width:100%" autocapitalize="off" autocorrect="off" spellcheck="false"></label>':'')+
      '<div class="row" style="margin-top:12px"><button class="btn primary">'+(run.i+1<run.list.length?'Next station':'Finish')+'</button><button type="button" class="btn small" id="prX">End early</button></div></form>'+(hide.size?'<p class="note">Covering parts have been removed.</p>':'');
    panel.scrollTop=0;if(matchMedia('(hover:hover)').matches)$('prA').focus();
    const take=()=>{const a=$('prA')?.value.trim()||'',b=$('prB')?.value.trim()||'';run.ans[run.i]={o,a,b,q2,ok:matches(a,o.kind,o.name),ok2:q2?q2.ok(b):null}};
    $('prF').onsubmit=e=>{e.preventDefault();take();next()};$('prX').onclick=()=>{take();run.list=run.list.slice(0,run.i+1);finish()};
    if(opts.secs)clock=setInterval(()=>{if(run!==me||view!=='quiz')return clearInterval(clock);const s=Math.ceil((end-performance.now())/1000),t=$('prT');if(t){t.textContent=Math.max(0,s)+' s';t.style.color=s<=10?'var(--bad)':''}if(s<=0){take();next()}},250);
  }
  function finish(){
    clearInterval(clock);run.over=true;showing=null;hide=new Set();const A=run.ans.filter(Boolean),got=A.reduce((s,x)=>s+x.ok+(x.ok2?1:0),0),max=A.reduce((s,x)=>s+1+(x.q2?1:0),0),miss=A.filter(x=>!x.ok||x.ok2===false);
    // anything missed comes up sooner in the ordinary cards
    const weak=new Set(miss.filter(x=>x.o.kind==='muscle').map(x=>x.o.name));for(const c of CARDS)if(weak.has(c.m)&&S.cards[c.id])S.cards[c.id].due=today();
    (S.practical??=[]).push({d:today(),got,max});S.practical=S.practical.slice(-30);save();dirty=true;recolor();
    const row=(good,label,a,right)=>'<div class="fact"><b>'+label+'</b><span class="'+(good?'agree':'conflict')+'">'+(good?'✓ ':'✗ ')+esc(a||'No answer')+'</span>'+(good&&norm_(a)===norm_(right)?'':'<br>'+esc(cap(right)))+'</div>';
    panel.innerHTML='<h2>'+got+' of '+max+'</h2><div class="row">'+(miss.length?'<button class="btn primary" id="prRe">Redo the '+miss.length+' missed</button>':'')+'<button class="btn" id="prNew">New practical</button></div>'+
      A.map((x,i)=>'<article class="dc"><div class="note">Station '+(i+1)+'</div>'+row(x.ok,'Name',x.a,x.o.name)+(x.q2?row(x.ok2,x.o.kind==='muscle'?'Nerve':'Supplies',x.b,x.q2.a):'')+'<div class="row"><button class="btn small" data-see="'+i+'">Show me</button></div></article>').join('');panel.scrollTop=0;
    if($('prRe'))$('prRe').onclick=()=>begin(miss.map(x=>x.o));$('prNew').onclick=()=>setup();
    panel.querySelectorAll('[data-see]').forEach(b=>b.onclick=()=>{run.i=+b.dataset.see;showing=null;const o=A[run.i].o;stage(o);showing=o.k;recolor()});
  }
  function stop(){clearInterval(clock);run=null;hide=new Set();showing=null;keep=-1;pinV=-1;const s=$('pinSvg');s?.toggleAttribute('hidden',true)}
  return{button,setup,pin,color,stop,matches,pool,stage,begin,second,state:()=>({run,hide,pinV,keep}),get live(){return!!run},set opts(o){opts=o}};
})();

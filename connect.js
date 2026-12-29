'use strict';
/* Connections: one structure and the few things it is really joined to, pinned to their places on the 3D body.
   Every link already exists in the app (nerve supply, artery supply, injury levels, the student's own cards),
   except conditions, which come from conditions.js. It never draws the whole web: at most 16 nodes, and a tap moves the centre. */
const Connect=(()=>{
  const MAX=8;                                       // nodes in each column on a wide screen
  let at=null,trail=[],nodes=[],more=0,t=0,last='';  // at = {kind,name}
  const same=(a,b)=>a&&b&&a.kind===b.kind&&a.name===b.name;
  const svg=()=>{let s=$('conn');if(!s){s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.id='conn';$('names').after(s)}return s};
  const KIND={muscle:'Muscle',nerve:'Nerve',artery:'Artery',injury:'Injury',notes:'Your notes',disease:'Condition',organ:'Inside',brain:'Brain',bone:'Bone',place:'Tendon'};
  const cond=n=>CONDITIONS.find(d=>d.n===n);
  const nodeOf=([kind,name,label,near])=>({kind,name,label,near});
  /** Conditions that touch this muscle, nerve or artery. */
  const illOf=c=>CONDITIONS.filter(d=>d.ar===c.name||[...d.w,...d.h].some(([k,n])=>(k===c.kind&&n===c.name)||(k==='injury'&&c.kind==='nerve'&&n.split('|')[0]===c.name))).map(d=>d.n);
  const siteName=n=>{const[a,k]=n.split('|');return Injury.SITES[a][+k].n};

  /* ---------- what is joined to what ---------- */
  const cardsOf=n=>Deck.list().filter(c=>(c.links||[]).some(l=>l.name===n));
  /** Injury levels that weaken this muscle: a site on its nerve, or on a nerve above it, that does not spare it. */
  function hurts(m){
    const o=[];
    for(let n of nervesOf(m))for(const seen=new Set();n&&!seen.has(n);n=G.parent[n]){seen.add(n);(Injury.SITES[n]||[]).forEach((s,k)=>{if(s.spare!=='all'&&!s.spare.includes(m))o.push(n+'|'+k)})}
    return[...new Set(o)]
  }
  /** Left column: where it comes from and what goes wrong. Right column: what shares it. */
  function links(c){
    const N=(kind,names)=>names.map(name=>({kind,name}));
    if(c.kind==='disease'){const d=cond(c.name);return{left:d.w.map(nodeOf),right:d.h.map(nodeOf)}}
    const ill=N('disease',illOf(c).slice(0,3));
    if(c.kind==='muscle'){
      const a=AJ?.supply[c.name]||[],i=hurts(c.name);
      return{left:[...N('nerve',nervesOf(c.name)),...ill,...N('artery',a.slice(0,2)),...N('injury',i.slice(0,ill.length?2:3))],right:N('muscle',siblings(c.name))}
    }
    if(c.kind==='nerve'){
      const up=G.parent[c.name],k=KIDS[c.name]||[],s=(Injury.SITES[c.name]||[]).map((_,i)=>c.name+'|'+i);
      return{left:[...N('nerve',[...(up?[up]:[])]),...ill,...N('nerve',k),...N('injury',s)],right:N('muscle',G.nerves[c.name]||[])}
    }
    const up=AJ?.parent[c.name],kids=Object.keys(AJ?.parent||{}).filter(a=>AJ.parent[a]===c.name);
    return{left:[...ill,...N('artery',[...(up?[up]:[]),...kids])],right:N('muscle',Object.keys(AJ?.supply||{}).filter(m=>AJ.supply[m].includes(c.name)&&M()[m]))}
  }
  const points=p=>{const o=[];for(let v=p.v[0];v<p.v[0]+p.v[1];v++)o.push([0,1,2].map(j=>P.pos[v*3+j]/65535*P.sc+P.lo[j]));return o};
  /** A point on an inner part: its own vertex nearest its middle, because vessels curve away from theirs. */
  const seen={};function organ(n){if(seen[n])return seen[n];const D=Life.data,p=D?.parts.find(p=>p.n===n);if(!p)return null;let b=1e18,r=p.c;for(let i=p.v0;i<p.v1;i+=3){const q=[0,1,2].map(j=>D.lo[j]+D.g.pos[i*3+j]/65535*D.sc),d=(q[0]-p.c[0])**2+(q[1]-p.c[1])**2+(q[2]-p.c[2])**2;if(d<b){b=d;r=q}}return seen[n]=r}
  /** A real point on the right side of the body, or null when the model has no such part. */
  function spot(x){
    if(x.kind==='injury'){const[n,k]=x.name.split('|');return Injury.point(n,+k)||(x.near?spot({kind:'muscle',name:x.near}):x.label?spot({kind:'nerve',name:n}):null)}
    if(x.kind==='disease')return at?.kind==='disease'&&at.name===x.name?null:spot(nodeOf(cond(x.name).w[0]));
    if(x.kind==='brain')return NJ?.parts.find(p=>p.n===x.name)?.c||null;
    if(x.kind==='organ')return organ(x.name);
    if(x.kind==='bone')return P.parts.find(p=>p.k==='bone'&&p.n===x.name)?.c||null;
    if(x.kind==='place'){const p=P.parts.find(p=>p.m==='soleus'&&p.side==='right'),q=points(p),z=Math.min(...q.map(v=>v[2]))+40,b=q.filter(v=>Math.abs(v[2]-z)<6);return[0,1,2].map(j=>b.reduce((a,v)=>a+v[j],0)/b.length)} // 4 cm above the heel
    const ps=x.kind==='muscle'?(muscleParts[x.name]||[]).map(k=>P.parts[k]):P.parts.filter(p=>x.kind==='nerve'?p.nv===x.name:p.k==='artery'&&p.ar===x.name);
    const p=ps.find(p=>p.side==='right')||ps[0];if(!p)return null;
    if(x.kind==='muscle')return p.c;
    // a nerve or artery is long and curved, so its middle can lie off it: use its own nearest vertex
    let b=1e18,r=p.c;for(let v=p.v[0];v<p.v[0]+p.v[1];v+=5){const q=[0,1,2].map(j=>P.pos[v*3+j]/65535*P.sc+P.lo[j]),d=(q[0]-p.c[0])**2+(q[1]-p.c[1])**2+(q[2]-p.c[2])**2;if(d<b){b=d;r=q}}return r
  }

  /* ---------- the heatmap, on the same nodes ---------- */
  function know(x){
    if(x.kind==='muscle')return mastery(x.name);
    if(x.kind==='disease'){const r=S.dis?.[x.name];return r?Math.min(1,r.box/3):null}
    if(x.kind!=='nerve')return null;
    const v=musclesOf(x.name).map(mastery).filter(z=>z!==null);return v.length?v.reduce((a,z)=>a+z,0)/v.length:null
  }
  const rgb=c=>`rgb(${c.slice(0,3).map(Math.round)})`;
  const TINT={nerve:'#e0ab1c',artery:'#d0252f',injury:'#c0392b',notes:'#5b6fd6',muscle:'#12a5b3',disease:'#8250c4',organ:'#d0252f',brain:'#b0568a',bone:'#8d8468',place:'#8d8468'};
  const tint=x=>{if(!S.heat)return TINT[x.kind];const k=know(x);return k===null?'#a9aeab':rgb(heat(k))};

  /* ---------- drawing ---------- */
  function area(){const w=innerWidth>700,r=$('side').getBoundingClientRect();return w?{x0:$('rail').getBoundingClientRect().right+14,x1:r.left-14,y0:78,y1:innerHeight-86,row:46,max:MAX}:{x0:8,x1:innerWidth-8,y0:66,y1:r.top-14,row:42,max:Math.max(3,Math.min(6,Math.floor((r.top-80)/42)))}}
  function project(q){const[x,y,z]=Shape.at(q),w=VP[3]*x+VP[7]*y+VP[11]*z+VP[15];return[(.5+.5*(VP[0]*x+VP[4]*y+VP[8]*z+VP[12])/w)*innerWidth,(.5-.5*(VP[1]*x+VP[5]*y+VP[9]*z+VP[13])/w)*innerHeight]}
  const label=x=>x.label?x.label:x.kind==='injury'?'Cut: '+siteName(x.name).replace(/^./,c=>c.toLowerCase()):x.kind==='notes'?x.n+' of your cards':cap(x.name.replace(/^set of | muscle$/g,''));
  /** Put each column in the order its targets appear, so lines do not cross. */
  function layout(){
    if(!at||view!=='connect')return;const A=area(),L=links(at),mine=cardsOf(at.name);matrices();more=Math.max(0,L.right.length-A.max);
    const left=L.left.slice(0,A.max-(mine.length?1:0)),right=[...L.right].sort((a,b)=>+(spot(b)!==null)-+(spot(a)!==null)).slice(0,A.max);if(mine.length)left.push({kind:'notes',name:at.name,n:mine.length});
    nodes=[];const wide=Math.max(104,Math.min(178,(A.x1-A.x0)*.34));
    [left,right].forEach((col,side)=>{
      col.forEach(x=>{x.side=side;x.q=x.kind==='notes'?null:spot(x);x.p=x.q&&project(x.q)});
      col.sort((a,b)=>(a.p?.[1]??1e4)-(b.p?.[1]??1e4));
      const h=col.length*A.row,y=A.y0+Math.max(0,(A.y1-A.y0-h)/2);
      col.forEach((x,i)=>{x.y=y+(i+.5)*A.row;x.w=wide;x.x=side?A.x1-wide:A.x0;nodes.push(x)})
    });
    // Long names take two lines. If that is not enough, shorten the first words: the last one (longus, brevis) tells them apart.
    const SHORT={extensor:'Ext.',flexor:'Flex.',abductor:'Abd.',adductor:'Add.',superior:'Sup.',inferior:'Inf.',anterior:'Ant.',posterior:'Post.',superficial:'Superf.',descending:'Desc.'};
    const fold=(s,w)=>{const o=wrap(s,w);if(o.length<3)return trim(o,w);const p=wrap(cap(s.replace(/[a-z]+/gi,q=>SHORT[q.toLowerCase()]||q)),w);return trim(p,w)};
    const per=w=>Math.floor((w-32)/(innerWidth>700?6.7:6.2)),trim=(o,w)=>{const n=per(w);return(o.length>2?[o[0],o.slice(1).join(' ')]:o).map(l=>l.length>n?l.slice(0,n-1)+'…':l)};
    const wrap=(s,w)=>{const n=per(w),o=[''];for(const q of s.split(' ')){const j=o.length-1;if(!o[j])o[j]=q;else if((o[j]+' '+q).length<=n)o[j]+=' '+q;else o.push(q)}return o};
    svg().setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);
    svg().innerHTML=nodes.map((x,i)=>`<g data-i="${i}" role="button" tabindex="0" aria-label="${esc(KIND[x.kind]+': '+label(x))}"><title>${esc(label(x))}</title><path style="stroke:${tint(x)}"/><circle class="end" r="3.5" style="fill:${tint(x)}"/><rect x="${x.x}" y="${x.y-(fold(label(x),x.w).length>1?20:15)}" width="${x.w}" height="${fold(label(x),x.w).length>1?40:30}" rx="10"/><circle cx="${x.x+14}" cy="${x.y}" r="5" style="fill:${tint(x)};stroke:none"/>${fold(label(x),x.w).map((l,j,o)=>`<text x="${x.x+26}" y="${x.y+4.5+(o.length>1?(j?8:-8):0)}">${esc(l)}</text>`).join('')}</g>`).join('');
    svg().querySelectorAll('g').forEach(g=>{const f=()=>tap(nodes[+g.dataset.i]);g.onclick=f;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f()}}});lines()
  }
  /** Runs on every drawn frame, so the lines stay attached while the body turns. */
  function lines(){const g=svg().children;nodes.forEach((x,i)=>{const e=g[i];if(!e)return;const p=e.querySelector('path'),c=e.querySelector('.end');if(!x.q){p.setAttribute('d','');c.setAttribute('r',0);return}
    const[a,b]=project(x.q),s=x.side?x.x:x.x+x.w,k=x.side?-1:1,m=Math.min(46,Math.abs(a-s)*.45);p.setAttribute('d',`M${s} ${x.y}C${s+k*m} ${x.y} ${a-k*m} ${b} ${a} ${b}`);c.setAttribute('cx',a);c.setAttribute('cy',b)})}
  function frame(){if(view!=='connect'||!at)return;lines();const k=[cam.yaw,cam.pitch,cam.dist,...cam.t,innerWidth,innerHeight,$('side').getBoundingClientRect().top].map(v=>v.toFixed(2)).join();if(k===last)return;last=k;clearTimeout(t);t=setTimeout(()=>{if(!ptr.size&&!anim)layout();else{last='';dirty=true}},240)}

  /* ---------- moving around ---------- */
  function tap(x){
    if(x.kind==='injury'&&at.kind==='disease')return go({kind:'nerve',name:x.name.split('|')[0]});
    if(x.kind==='injury'){const[n,k]=x.name.split('|');setView('cut');cutMode='nerve';region='all';Injury.choose(n,+k);selectNerve(n);const q=Injury.point(n,+k);if(q)flyTo(Shape.at(q),210);return}
    if(x.kind==='notes')return setView('deck');
    if(x.kind==='organ'){const n=x.name;setView('inside');Inside.open().then(()=>{const k=Life.data?.parts.findIndex(p=>p.n===n);if(k>=0&&view==='inside')Inside.pickPart(Life.data.parts[k].k)});return}
    if(x.kind==='brain')return setView('neuro');
    if(x.kind==='bone')return void Inside.go(x.name.toLowerCase());
    if(x.kind==='place')return go({kind:'muscle',name:'soleus'});
    go(x)
  }
  function go(x,back){if(at&&!back&&!same(at,x))trail.push(at);if(trail.length>12)trail.shift();at={kind:x.kind,name:x.name};show()}
  /* ---------- conditions: the same view, with the living body switched on when the problem is inside ---------- */
  const NECK=/skull|mandible|frontal|parietal|temporal|occipital|sphenoid|ethmoid|maxilla|zygomatic|nasal|lacrimal|vomer|palatine|concha|tooth|hyoid/i,CAGE=/\brib\b|costal|sternum|manubrium|xiphoid|clavicle|scapula/i;
  const LIFE={heart:p=>p.s==='heart'||/coronary|interventricular|septal branch|conus artery|ascending aorta|arch of aorta/i.test(p.n)&&p.s!=='vein',brain:p=>p.s==='artery'&&/cerebral|communicating|basilar|internal carotid|vertebral|cerebellar/i.test(p.n),
    leg:p=>p.s==='artery'&&/^right .*(femoral|popliteal|tibial|fibular|peroneal|dorsalis pedis|plantar|external iliac)/i.test(p.n),gut:p=>p.s==='organ'&&/appendix|ascending colon|ileocecal/i.test(p.n)&&!/descending|sigmoid|transverse/i.test(p.n)};
  const inner=()=>at?.kind==='disease'&&view==='connect'?cond(at.name).life?.show:null;
  /** Parts of the outer body that would hide what this condition is about. */
  function mask(p){const d=at?.kind==='disease'&&cond(at.name);if(d?.bare)return p.k==='ctx'||p.k==='nerve'?p.side==='left'||!d.bare.includes(p.nv):p.k==='muscle'&&(p.side==='left'||!d.h.some(x=>x[1]===p.m));const s=inner();if(!s||!Life.on)return false;if(p.k==='nerve'||p.k==='ctx')return true;if(p.k==='muscle')return p.side==='left'||!links(at).right.some(x=>x.name===p.m);if(p.k!=='bone')return false;return s==='brain'?p.c[2]>SKULLZ-30&&!/vertebra/i.test(p.n):s==='leg'?false:CAGE.test(p.n)||NECK.test(p.n)}
  function alive(){const s=inner();if(!s||!Life.data){if(Life.on||Life.cuts.length){Life.on=false;Life.cuts=[];Life.mins=0;Life.brainOn(false)}return}
    Life.sel=-1;Life.on=true;Life.cuts=[];Life.only=LIFE[s];const b=cond(at.name).life.block;if(b){Life.block(b);Life.mins=60}else Life.mins=0;const k=cond(at.name).life.mark;if(k)Life.sel=Life.data.parts.findIndex(p=>p.n===k);Life.brainOn(s==='brain').then(()=>{dirty=true})}
  async function ready(){try{if(inner()&&!Life.data)await Life.load();if(inner()==='brain')await loadNeuro()}catch(e){console.error(e)}}
  function colour(){
    alive();
    if(at.kind==='disease'){const d=cond(at.name),hit=new Set(d.h.filter(x=>x[0]==='muscle').map(x=>x[1])),src=new Set(d.w.filter(x=>x[0]==='muscle').map(x=>x[1])),fam=d.bare||d.w.filter(x=>x[0]==='injury').map(x=>x[1].split('|')[0]);
      paint=(m,p)=>{if(p?.side==='left'||!(hit.has(m)||src.has(m)))return DIM;if(S.heat){const k=mastery(m);return k===null?[176,172,168,255]:heat(k)}return src.has(m)?BAD:d.rest?SIB:d.w[0][0]==='muscle'?SIB:BAD};
      npaint=(n,p)=>p?.side!=='left'&&fam.includes(n)?NERVE:NDIM;apaint=()=>null;showArt=false;HLB=new Set(d.w.filter(x=>x[0]==='bone').map(x=>P.parts.findIndex(p=>p.n===x[1])));setXray([...hit,...src],fam);xray=xray.filter(k=>P.parts[k].side!=='left');recolor();return}
    HLB=new Set();
    const L=links(at),ms=new Set([...L.right.map(x=>x.name),...(at.kind==='muscle'?[at.name]:[])]),fam=at.kind==='nerve'?[at.name]:at.kind==='muscle'?nervesOf(at.name):[];
    paint=(m,p)=>{if(p?.side==='left'||!ms.has(m))return DIM;if(S.heat){const k=mastery(m);return k===null?[176,172,168,255]:heat(k)}return m===at.name?SEL:SIB};
    npaint=(n,p)=>p?.side!=='left'&&fam.includes(n)?NERVE:NDIM;apaint=a=>at.kind==='artery'&&a===at.name?ARTH:null;
    showArt=at.kind==='artery';setXray([...ms],fam);xray=xray.filter(k=>P.parts[k].side!=='left');recolor()
  }
  /** Face the group and step back far enough to see all of it. */
  function aim(){
    const L=links(at),q=[at,...L.left,...L.right.slice(0,MAX)].map(spot).filter(Boolean);if(!q.length)return frameRegion('all');
    const c=[0,1,2].map(j=>(Math.min(...q.map(v=>v[j]))+Math.max(...q.map(v=>v[j])))/2),r=Math.max(...q.map(v=>Math.hypot(...sub(v,c)))),o=bodyCentre(),dx=(c[0]-o[0])*.45,dy=c[1]-o[1];
    const y=at.kind==='disease'&&cond(at.name).y;if(y)anim0Yaw(y);else if(Math.hypot(dx,dy)>8)anim0Yaw(Math.atan2(dx,-dy));flyTo(Shape.at(c),Math.max(95,Math.min(300,r*.85+50)))
  }
  const say=()=>{const L=links(at),n=L.right.length,s=n===1?'':'s';return at.kind==='muscle'?(n?`${n} other muscle${s} share${n===1?'s':''} its nerve.`:'No other muscle here shares its nerve.'):at.kind==='nerve'?`Supplies ${n} muscle${s} directly.`:n?`Feeds ${n} muscle${s} here.`:'No muscle here is listed under it. Follow its branches.'};
  function show(){
    const now=at;if(at.kind==='disease'&&((inner()&&!Life.data)||(inner()==='brain'&&!NJ))&&!show.tried){show.tried=true;panel.innerHTML='<h2>'+esc(cap(at.name))+'</h2><p class="note">Loading the inside of the body (5 MB, once)…</p>';ready().then(()=>{if(view==='connect'&&at===now)show();show.tried=false});return}
    Injury.choose(null);colour();aim();if(at.kind==='disease')return ill();
    const g=links(at).right.map(x=>x.name).concat(at.kind==='muscle'?[at.name]:[]),cards=CARDS.filter(c=>g.includes(c.m)),memo=S.memo?.[at.name]||'';
    panel.innerHTML=`<div class="row">${trail.length?'<button class="btn small" id="cnBack">← '+esc(cap(trail.at(-1).name))+'</button>':''}<button class="btn small" id="cnDone">Done</button></div><div class="kicker" style="margin-top:16px">${KIND[at.kind]}</div><h2 id="cnName">${esc(cap(at.name))}</h2><p>${say()} <span id="cnMore" class="note"></span></p><p class="note">Tap a name to move there. Turn the body and the lines follow.</p>
      <div class="set"><span>Color by what I know<small>Orange is weak, blue is strong, gray is not studied</small></span><input type="checkbox" class="sw" id="cnHeat" ${S.heat?'checked':''} aria-label="Color by what I know"></div>${S.heat?'<div class="legend">weak <i></i> strong</div>':''}
      <div class="row" style="margin-top:14px">${cards.length?`<button class="btn primary" id="cnQuiz">Quiz me on these</button>`:''}<button class="btn" id="cnPage">Open its page</button></div>
      <h3><label for="cnMemo">My note on this</label></h3><textarea id="cnMemo" class="edit" rows="3" maxlength="2000" placeholder="A memory trick, or what your professor said">${esc(memo)}</textarea><p class="note" id="cnSaved" role="status">Stays with this structure, on this device.</p>`;
    if($('cnBack'))$('cnBack').onclick=()=>go(trail.pop(),true);$('cnDone').onclick=()=>{trail=[];setView('explore')};
    $('cnHeat').onchange=e=>{S.heat=e.target.checked;save();show()};$('cnPage').onclick=page;
    if($('cnQuiz'))$('cnQuiz').onclick=()=>quizGroup(shuffle(cards).sort((a,b)=>(S.cards[a.id]?.box??-1)-(S.cards[b.id]?.box??-1)).slice(0,10),at);
    $('cnMemo').oninput=e=>{keep(at.name,e.target.value);$('cnSaved').textContent='Saved on this device.'};
    panel.scrollTop=0;layout();$('cnMore').textContent=more?`Showing ${links(at).right.length-more}.`:''
  }
  const memoArea=n=>`<h3><label for="cnMemo">My note on this</label></h3><textarea id="cnMemo" class="edit" rows="3" maxlength="2000" placeholder="A memory trick, or what your professor said">${esc(S.memo?.[n]||'')}</textarea><p class="note" id="cnSaved" role="status">Stays with this structure, on this device.</p>`;
  const wireMemo=()=>{$('cnMemo').oninput=e=>{keep(at.name,e.target.value);$('cnSaved').textContent='Saved on this device.'}};
  function ill(){
    const d=cond(at.name),li=a=>a.map(t=>'<li>'+esc(t)+'</li>').join('');
    panel.innerHTML=`<div class="row">${trail.length?'<button class="btn small" id="cnBack">← '+esc(cap(trail.at(-1).name))+'</button>':''}<button class="btn small" id="cnAll">All conditions</button><button class="btn small" id="cnDone">Done</button></div><div class="kicker" style="margin-top:16px">Condition</div><h2 id="cnName">${esc(cap(d.n))}</h2>
      <h3>How it happens</h3><ol class="steps">${li(d.how)}</ol><h3>What you find</h3><ul class="steps">${li(d.find)}</ul><h3>Easy to confuse</h3><p>${esc(d.apart)}</p>${d.rest?'<p class="note">The names on the right are '+esc(d.rest[0].toLowerCase()+d.rest.slice(1))+'.</p>':''}
      <div class="set"><span>Color by what I know<small>Orange is weak, blue is strong, gray is not studied</small></span><input type="checkbox" class="sw" id="cnHeat" ${S.heat?'checked':''} aria-label="Color by what I know"></div>${S.heat?'<div class="legend">weak <i></i> strong</div>':''}
      <div class="row" style="margin-top:14px"><button class="btn primary" id="cnTest">Test me on conditions</button></div>${memoArea(at.name)}
      <p class="note">Sources: ${d.s.map(([t,u])=>`<a href="${u}" target="_blank" rel="noopener">StatPearls, ${esc(t)}</a>`).join(', ')}. Checked against these pages by AI, not yet by a clinician. For study, not for care.</p>`;
    if($('cnBack'))$('cnBack').onclick=()=>go(trail.pop(),true);$('cnAll').onclick=conditions;$('cnDone').onclick=()=>{trail=[];setView('explore')};$('cnHeat').onchange=e=>{S.heat=e.target.checked;save();show()};$('cnTest').onclick=()=>test();wireMemo();panel.scrollTop=0;layout()
  }
  /** Leave the current structure: whole body, no lines. */
  function clear(){at=null;nodes=[];svg().innerHTML='';alive();HLB=new Set();paint=()=>null;npaint=()=>null;apaint=()=>null;showArt=false;setXray([],[]);recolor()}
  /** The list of conditions, grouped by where they are. */
  async function conditions(){
    if(view!=='connect')setView('connect');trail=[];clear();frameRegion('all');anim0Yaw(0);const gs=[...new Set(CONDITIONS.map(d=>d.g))];
    panel.innerHTML=`<div class="row"><button class="btn small" id="cnDone">Done</button></div><h2 id="cnName" style="margin-top:16px">Conditions</h2><p>Pick one to see where it starts and what it affects.</p><div class="row"><button class="btn primary" id="cnTest">Test me</button></div>${gs.map(g=>'<h3>'+esc(g)+'</h3>'+CONDITIONS.filter(d=>d.g===g).map(d=>{const k=know({kind:'disease',name:d.n});return`<button class="example ill" data-ill="${esc(d.n)}"><i style="background:${k===null?'#a9aeab':rgb(heat(k))}"></i>${esc(cap(d.n))}</button>`}).join('')).join('')}<div class="legend">weak <i></i> strong</div><p class="note">Gray means not tested yet.</p>`;
    $('cnDone').onclick=()=>setView('explore');$('cnTest').onclick=()=>test();panel.querySelectorAll('[data-ill]').forEach(b=>b.onclick=()=>open('disease',b.dataset.ill));panel.scrollTop=0
  }
  /** Read the findings, name the structure. Weakest first. The body shows the answer afterwards, never before. */
  let run=null;
  function test(){const box=d=>S.dis?.[d.n]?.box??-1;run={q:shuffle([...CONDITIONS]).sort((a,b)=>box(a)-box(b)),i:0,right:0};ask()}
  function ask(){
    const d=run.q[run.i];trail=[];clear();frameRegion('all');anim0Yaw(0);
    if(!d){panel.innerHTML=`<h2 id="cnName">${run.right} of ${run.q.length}</h2><p>${run.right===run.q.length?'All of them.':'The ones you missed come first next time.'}</p><div class="row"><button class="btn primary" id="cnAll">See all conditions</button><button class="btn" id="cnDone">Done</button></div>`;$('cnAll').onclick=conditions;$('cnDone').onclick=()=>setView('explore');return}
    const near=shuffle(CONDITIONS.filter(x=>x!==d&&x.g===d.g)),far=shuffle(CONDITIONS.filter(x=>x.g!==d.g)),o=shuffle([d,...[...near,...far].slice(0,3)]);
    panel.innerHTML=`<div class="row"><button class="btn small" id="cnAll">Stop</button></div><div class="kicker" style="margin-top:16px">${run.i+1} of ${run.q.length}</div><h2 id="cnName">Where is the problem?</h2><ul class="steps">${d.find.map(t=>'<li>'+esc(t)+'</li>').join('')}</ul><div id="cnOpts">${o.map((x,i)=>`<button class="btn opt" data-o="${i}">${esc(x.a)}</button>`).join('')}</div><div id="cnFb" role="status"></div>`;
    $('cnAll').onclick=conditions;panel.scrollTop=0;
    panel.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{const x=o[+b.dataset.o],ok=x===d,r=(S.dis??={})[d.n]??={box:0,seen:0,right:0};r.seen++;r.box=ok?Math.min(3,r.box+1):0;if(ok){r.right++;run.right++}save();
      panel.querySelectorAll('[data-o]').forEach(c=>{const y=o[+c.dataset.o];c.disabled=true;if(y===d)c.classList.add('right');else if(c===b)c.classList.add('wrong')});
      $('cnFb').innerHTML=`<h3>${ok?'Yes':'Not this time'}: ${esc(d.n)}</h3><p>${esc(ok?d.how[2]:d.how[0]+' '+d.how[1])}</p><div class="row"><button class="btn primary" id="cnNext">Next</button><button class="btn" id="cnSee">Read about it</button></div>`;
      $('cnNext').onclick=()=>{run.i++;ask()};$('cnSee').onclick=()=>open('disease',d.n);$('cnNext').focus({preventScroll:true});$('cnFb').scrollIntoView({block:'nearest'});
      at={kind:'disease',name:d.n};const me=at;ready().then(()=>{if(view==='connect'&&at===me){colour();aim();layout()}})})
  }
  function page(){const x=at;if(x.kind==='muscle'){setView('explore');sel=x.name;renderExplore();focusMuscle(x.name)}else if(x.kind==='nerve'){setView('cut');cutMode='nerve';selectNerve(x.name)}else{setView('cut');cutMode='artery';showArt=true;renderCut();setTimeout(()=>panel.querySelector('[data-ar="'+CSS.escape(x.name)+'"]')?.click(),60)}}
  const keep=(n,v)=>{S.memo??={};v.trim()?S.memo[n]=v:delete S.memo[n];save()};
  /** The student's own line about a structure, shown wherever that structure appears. */
  const memoBox=n=>S.memo?.[n]?`<div class="ref memo"><b>My note</b><br>${esc(S.memo[n])}</div>`:'';
  async function open(kind,name){
    setView('connect');panel.innerHTML='<h2>Connections</h2><p class="note">Loading…</p>';await Promise.all([loadArteries(),Deck.ready()]);if(view!=='connect')return;
    const x=name?{kind,name}:at||{kind:'nerve',name:'radial nerve'};if(!name||!same(x,at))trail=name?[]:trail;at=x;show()
  }
  function leave(){clearTimeout(t);last='';nodes=[];HLB=new Set();if(Life.data){Life.only=null;Life.mins=0}const s=$('conn');if(s)s.innerHTML='';apaint=()=>null;showArt=false}
  return{open,conditions,test,mask,illOf,go,leave,frame,links,spot,know,keep,memoBox,get at(){return at},get nodes(){return nodes}}
})();

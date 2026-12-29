'use strict';
/* Moving joints. Every vertex belongs to one or two of 13 segments (rig.bin); a pose is one matrix per segment.
   The right side can be injured while the left stays healthy, so the lost movement is visible by comparison. */
const Move=(()=>{
  const ID=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],J=new Float32Array(16*13);for(let i=0;i<13;i++)J.set(ID,i*16);
  let M=null,ready=false,job=null,cur='elbowF',inj='',amt=.6,playing=true,t0=0,raf=0,shown=0;
  const BIC=['short head of biceps brachii','long head of biceps brachii'],TRI=['long head of triceps brachii','lateral head of triceps brachii','medial head of triceps brachii'],FCU=['humeral head of flexor carpi ulnaris','ulnar head of flexor carpi ulnaris'],
    HAM=['semitendinosus','semimembranosus','long head of biceps femoris'],GAS=['medial head of gastrocnemius','lateral head of gastrocnemius'],VAS=['rectus femoris','vastus lateralis','vastus medialis','vastus intermedius'];
  // max: how far the picture moves. normal: typical healthy range. from: joint already bent when the movement starts.
  const LIST=[
    {id:'shF',joint:'shoulder',name:'Flexion',seg:'arm',to:'front',max:90,normal:180,prime:['clavicular part of deltoid','clavicular part of pectoralis major'],help:['coracobrachialis',...BIC]},
    {id:'shE',joint:'shoulder',name:'Extension',seg:'arm',to:'back',max:45,normal:50,prime:['latissimus dorsi','teres major','spinal part of deltoid'],help:['long head of triceps brachii']},
    {id:'shA',joint:'shoulder',name:'Abduction',seg:'arm',to:'out',max:85,normal:180,prime:['supraspinatus','acromial part of deltoid'],help:[]},
    {id:'elbowF',joint:'elbow',name:'Flexion',seg:'fore',to:'front',max:130,normal:140,prime:[...BIC,'brachialis','brachioradialis'],help:['humeral head of pronator teres']},
    {id:'elbowE',joint:'elbow',name:'Extension',seg:'fore',to:'front',max:100,normal:140,back:true,prime:TRI,help:['anconeus']},
    {id:'wrF',joint:'wrist',name:'Flexion',seg:'hand',to:'palm',max:60,normal:60,prime:['flexor carpi radialis',...FCU,'palmaris longus'],help:['flexor digitorum superficialis','flexor digitorum profundus']},
    {id:'wrE',joint:'wrist',name:'Extension',seg:'hand',to:'backhand',max:60,normal:60,prime:['extensor carpi radialis longus','extensor carpi radialis brevis','extensor carpi ulnaris'],help:['extensor digitorum'],drop:[-50,'Wrist drop: with the palm facing down, the hand hangs. This model’s palms face forward, so it bends toward the palm.']},
    {id:'hipF',joint:'hip',name:'Flexion',seg:'thigh',to:'front',max:75,normal:130,prime:['psoas major','iliacus','rectus femoris'],help:['sartorius','tensor fasciae latae','pectineus']},
    {id:'hipE',joint:'hip',name:'Extension',seg:'thigh',to:'back',max:18,normal:20,prime:['gluteus maximus',...HAM],help:['adductor magnus']},
    {id:'hipA',joint:'hip',name:'Abduction',seg:'thigh',to:'out',max:38,normal:40,prime:['gluteus medius','gluteus minimus'],help:['tensor fasciae latae'],drop:[0,'Trendelenburg sign: the pelvis tips toward the healthy side when standing on this leg.']},
    {id:'knF',joint:'knee',name:'Flexion',seg:'leg',to:'back',max:115,normal:140,prime:[...HAM,'short head of biceps femoris'],help:['sartorius','gracilis',...GAS,'popliteus','plantaris']},
    {id:'knE',joint:'knee',name:'Extension',seg:'leg',to:'back',max:90,normal:140,back:true,prime:VAS,help:[]},
    {id:'anD',joint:'ankle',name:'Dorsiflexion',seg:'foot',to:'up',max:20,normal:20,prime:['tibialis anterior'],help:['extensor digitorum longus','extensor hallucis longus','fibularis tertius'],drop:[-30,'Foot drop: the toes drag when the leg swings forward.']},
    {id:'anP',joint:'ankle',name:'Plantar flexion',seg:'foot',to:'down',max:40,normal:50,prime:[...GAS,'soleus'],help:['plantaris','tibialis posterior','flexor hallucis longus','flexor digitorum longus','fibularis longus','fibularis brevis']}];
  const JOINTS=['shoulder','elbow','wrist','hip','knee','ankle'],CHAIN={arm:['shoulder',1],fore:['elbow',2],hand:['wrist',3],thigh:['hip',4],leg:['knee',5],foot:['ankle',6]};
  function rot(c,axis,deg){const a=deg*Math.PI/180,[x,y,z]=norm(axis),s=Math.sin(a),k=Math.cos(a),q=1-k,R=[k+x*x*q,y*x*q+z*s,z*x*q-y*s,x*y*q-z*s,k+y*y*q,z*y*q+x*s,x*z*q+y*s,y*z*q-x*s,k+z*z*q];
    const t=c.map((v,i)=>v-(R[i]*c[0]+R[3+i]*c[1]+R[6+i]*c[2]));return[R[0],R[1],R[2],0,R[3],R[4],R[5],0,R[6],R[7],R[8],0,...t,1]}
  function dir(q,to){return{front:[0,-1,0],back:[0,1,0],out:q.lat,palm:q.palm,backhand:q.palm.map(v=>-v),up:q.leg.map(v=>-v),down:q.leg}[to]}
  // pose: {right:{arm:deg...}, left:{...}} with each angle turned toward the direction named in `to`
  function pose(p){
    ['right','left'].forEach((s,k)=>{const q=M.joints[s],base=k*6;let up=ID;
      for(const seg of['arm','fore','hand','thigh','leg','foot']){if(seg==='thigh')up=ID;const[jn,i]=CHAIN[seg],e=p[s]?.[seg];if(e&&e[1])up=mul(up,rot(Shape.at(q[jn]),cross(q[seg],dir(q,e[0])),e[1]));J.set(up,(base+i)*16)}});dirty=true}
  const reset=()=>{for(let i=0;i<13;i++)J.set(ID,i*16);dirty=true};
  async function load(){if(ready)return;return job??=(async()=>{M=await maps();const u=await gunzipFetch('rig.bin'),n=P.nv,ab=new Uint8Array(n*2);for(let i=0;i<n;i++){ab[i*2]=u[i];ab[i*2+1]=u[n+i]}
      gl.bindVertexArray(VAO);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,ab,gl.STATIC_DRAW);gl.enableVertexAttribArray(7);gl.vertexAttribIPointer(7,2,gl.UNSIGNED_BYTE,0,0);
      b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,u.slice(2*n,3*n),gl.STATIC_DRAW);gl.enableVertexAttribArray(8);gl.vertexAttribPointer(8,1,gl.UNSIGNED_BYTE,true,0,0);gl.bindVertexArray(null);ready=true})().catch(e=>{job=null;throw e})}
  // ok | part | lost for one muscle under the chosen injury
  function state(m,injury=inj){if(!injury||!M_(m))return'ok';
    if(injury.startsWith('root ')){const st=muscleStatus({type:'root',level:injury.slice(5),side:'right'},m,'right');return st==='lmn'?'lost':st?'part':'ok'}
    const fam=family(injury),ns=M_(m).nerve;if(Injury.spared(m,injury)||!ns.length||!ns.some(n=>fam.includes(n)))return'ok';return ns.every(n=>fam.includes(n))?'lost':'part'}
  const M_=m=>G.muscles[m];
  function verdict(mv,injury=inj){const p=mv.prime.filter(M_).map(m=>state(m,injury)),h=mv.help.filter(M_).map(m=>state(m,injury));
    if(!injury||[...p,...h].every(s=>s==='ok'))return'normal';if(p.every(s=>s==='lost'))return h.some(s=>s!=='lost')?'trace':'lost';return p.some(s=>s!=='ok')?'weak':'normal'}
  const injuries=mv=>{const all=[...mv.prime,...mv.help].filter(M_),ns=Object.keys(G.nerves).filter(n=>all.some(m=>state(m,n)!=='ok')&&!/ventral rami|dorsal rami/.test(n)),rs=LEVS().filter(l=>/^C[5-8]|^T1$|^L[1-5]|^S1/.test(l)&&mv.prime.some(m=>M_(m)&&state(m,'root '+l)!=='ok'));return{ns,rs}};
  const mv=()=>LIST.find(x=>x.id===cur);
  function apply(){
    const v=verdict(mv()),m=mv(),right={},left={},f=shown;
    const can=v==='lost'||v==='trace'?0:1;                                     // weak still moves here; the text says it is weak
    const ang=(k,ok_)=>m.back?m.max*(1-k*ok_):m.max*k*ok_;
    left[m.seg]=[m.to,ang(f,1)];right[m.seg]=[m.to,ang(f,can)];if(!can&&m.drop)right[m.seg]=[m.to,m.drop[0]];
    if(m.joint==='wrist')left.fore=right.fore=['front',35];if(m.id==='hipF')left.leg=right.leg=['back',f*60];if(m.id==='hipF'&&!can)right.leg=['back',0];
    pose({right,left});
  }
  function tick(){cancelAnimationFrame(raf);if(view!=='move')return;if(playing){shown=(1-Math.cos((performance.now()-t0)/900))/2;const s=$('mvR');if(s){s.value=Math.round(shown*100);label()}apply();raf=requestAnimationFrame(tick)}else{shown=amt;apply()}}
  function label(){const m=mv(),e=$('mvA');if(e)e.textContent=Math.round(m.back?m.max*(1-shown):m.max*shown)+'°'}
  const TXT={normal:'Not affected',weak:'Weak: some of its muscles still work',trace:'Main muscles lost. Only weak helpers are left',lost:'Lost: no working muscle'};
  function render(){
    const m=mv(),v=verdict(m),I=injuries(m);if(inj&&!I.ns.includes(inj)&&!I.rs.includes(inj.slice(5))){inj='';return render()}
    const list=(xs,w)=>xs.filter(M_).map(x=>{const s=state(x),c=s==='lost'?'var(--bad)':s==='part'?'#ec9650':w?'var(--sel-dot)':'#7eb8ba';return`<div class="fact"><b style="color:${c};min-width:0">●</b> <span class="chip" data-m="${esc(x)}">${esc(cap(x))}</span>${inj?`<span class="note">${s==='lost'?' lost':s==='part'?' weak':''}</span>`:''}</div>`}).join('');
    panel.innerHTML='<h2>'+esc(cap(m.joint)+' '+m.name.toLowerCase())+'</h2><div class="row">'+JOINTS.map(j=>`<span class="chip ${m.joint===j?'on':''}" data-j="${j}">${cap(j)}</span>`).join('')+'</div><div class="row" style="margin-top:4px">'+LIST.filter(x=>x.joint===m.joint).map(x=>`<span class="chip ${x.id===cur?'on':''}" data-mv="${x.id}">${x.name}</span>`).join('')+'</div>'+
      `<div class="row" style="margin-top:12px;flex-wrap:nowrap"><button class="btn small" id="mvP" aria-label="${playing?'Pause':'Play'}">${playing?'Pause':'Play'}</button><input type="range" id="mvR" min="0" max="100" value="${Math.round(shown*100)}" style="flex:1;min-width:0" aria-label="How far"><b id="mvA" style="min-width:44px;text-align:right"></b></div>`+
      `<h3>Injury on the body’s right side</h3><select id="mvI" style="width:100%" aria-label="Injury"><option value="">None</option><optgroup label="Cut a nerve">${I.ns.map(n=>`<option ${n===inj?'selected':''} value="${esc(n)}">${esc(cap(n))}</option>`).join('')}</optgroup><optgroup label="Nerve root">${I.rs.map(l=>`<option value="root ${l}" ${inj==='root '+l?'selected':''}>${l} root</option>`).join('')}</optgroup></select>`+
      (inj?`<div class="ref" id="mvV"><b class="${v==='normal'?'agree':v==='weak'?'':'conflict'}">${TXT[v]}</b>${v!=='normal'&&v!=='weak'&&m.drop?'<br>'+esc(m.drop[1]):''}<div class="note">The left side is healthy, for comparison.</div></div>`:'')+
      '<h3>Main muscles</h3>'+list(m.prime,1)+(m.help.length?'<h3>Helpers</h3>'+list(m.help,0):'')+
      `<p class="note">Typical full range: ${m.normal}°.${m.normal-m.max>15?` The picture stops at ${m.max}°`+(m.joint==='shoulder'?', because the shoulder blade does not move here.':'.'):''} Main and helper lists are drafted from textbook roles and await review.</p>`;
    setXray([...m.prime,...m.help].filter(M_));npaint=()=>NDIM;
    paint=(x,p)=>{const a=m.prime.includes(x),h=m.help.includes(x);if(!a&&!h)return DIM;const s=p?.side==='left'?'ok':state(x);return s==='lost'?BAD:s==='part'?PARTC:a?SEL:SIB};recolor();label();
    panel.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>{cur=LIST.find(x=>x.joint===b.dataset.j).id;start(true)});
    panel.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{cur=b.dataset.mv;start(true)});
    panel.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const x=b.dataset.m;setView('explore');sel=x;renderExplore();focusMuscle(x)});
    $('mvP').onclick=()=>{playing=!playing;amt=shown;t0=performance.now()-Math.acos(1-2*shown)*900;$('mvP').textContent=playing?'Pause':'Play';tick()};
    $('mvR').oninput=e=>{playing=false;$('mvP').textContent='Play';amt=shown=e.target.value/100;label();tick()};$('mvI').onchange=e=>{inj=e.target.value;render();tick()};
  }
  function aim(){                                                              // frame both sides at the angle that shows this movement
    const m=mv(),q=M.joints,c=q.right[m.joint].map((v,i)=>(v+q.left[m.joint][i])/2),r={shoulder:260,elbow:235,wrist:290,hip:250,knee:235,ankle:140}[m.joint];
    c[2]+={shoulder:-60,elbow:0,wrist:60,hip:-120,knee:-20,ankle:20}[m.joint];flyTo(c,r);
    anim0Yaw({shF:.2,shE:.72,shA:0,elbowF:.16,elbowE:.8,wrF:.12,wrE:.12,hipF:.2,hipE:.7,hipA:0,knF:.7,knE:.16,anD:.2,anP:.2}[m.id]*Math.PI)}
  function start(move){t0=performance.now();shown=0;render();if(move)aim();tick()}
  async function open(){panel.innerHTML='<h2>Movement</h2><p class="note">Getting the joints ready…</p>';try{await load()}catch(e){panel.innerHTML='<h2>Movement</h2><p>The joints could not be loaded. Reconnect and try again.</p>';return}if(view==='move')start(true)}
  // from Cut a nerve: the most telling movement for this nerve
  const best=n=>{const r={lost:3,trace:2,weak:1,normal:0};return LIST.map(x=>[r[verdict(x,n)],x.drop?1:0,x]).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]||b[1]-a[1])[0]?.[2]};
  /* ---- for Examine the patient: act out one test, then return to rest ---- */
  let turn_=0;
  function play(ms,frame){const me=++turn_,s=performance.now();return new Promise(done=>{(function go(){if(me!==turn_)return done();const k=Math.min(1,(performance.now()-s)/ms);frame(k);if(k<1&&view==='localize')requestAnimationFrame(go);else{reset();done()}})()})}
  const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  async function act(id,side,r){await load();const m=LIST.find(x=>x.id===id),q=M.joints[side][m.joint];flyTo(q,m.joint==='ankle'?110:190);anim0Yaw(({shF:.3,shE:.6,shA:0,elbowF:.3,elbowE:.4,wrF:.25,wrE:.25,hipF:.35,hipE:.6,hipA:0,knF:.6,knE:.35,anD:.35,anP:.35}[id])*Math.PI*(side==='right'?-1:1));
    return play(2000,k=>{const hold=ease(k*6)*ease((1-k)*6),up=ease((k-.15)*4),f=(r==='none'?0:r==='weak'?up*(1-.55*ease((k-.45)*4)):up),p={[m.seg]:[m.to,(m.back?m.max*(1-f):m.max*f)*hold]};if(m.joint==='wrist')p.fore=['front',35*hold];if(id==='hipF')p.leg=['back',50*f*hold];if(id==='knE')p.thigh=['front',70*hold];pose({[side]:p})})}
  async function jerk(id,side,r){await load();const J_={biceps:['elbow','fore','front',60,1],triceps:['elbow','fore','front',90,-1],brachioradialis:['elbow','fore','front',60,1],patellar:['knee','leg','back',85,-1],Achilles:['ankle','foot','down',0,1]}[id],a=r==='brisk'?38:r==='calm'?14:0;
    flyTo(M.joints[side][J_[0]],J_[0]==='ankle'?110:190);anim0Yaw(.35*Math.PI*(side==='right'?-1:1));
    return play(1500,k=>{const hold=ease(k*6)*ease((1-k)*6),z=(k-.4)/.3,b=z>0&&z<1?Math.sin(Math.PI*Math.sqrt(z)):0,p={[J_[1]]:[J_[2],(J_[3]+J_[4]*a*b)*hold]};if(id==='patellar')p.thigh=['front',70*hold];pose({[side]:p})})}
  return{J,act,jerk,open,reset,LIST,verdict,state,best,load,pose:p=>pose(p),to(n){const b=best(n);if(b){cur=b.id;inj=n;setView('move')}},set(id,injury='',k=null){cur=id;inj=injury;if(k!==null){playing=false;amt=shown=k}render();aim();tick()},stop(){cancelAnimationFrame(raf);reset()},still:()=>{anim=null}};
})();

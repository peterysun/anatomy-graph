'use strict';
/* Quick cases: endless patients made from the injury engine. The story is computed from what each injury really takes away in this body,
   and the wrong answers are the injuries the engine itself finds hardest to tell apart. Injuries you miss come back sooner. */
const Quick=(()=>{
  let c=null;const ST=()=>S.quick??={n:0,right:0,by:{}},pickR=a=>a[Math.random()*a.length|0],low=s=>s.charAt(0).toLowerCase()+s.slice(1),lab=x=>/^[CLST]\d/.test(x)?x:x;
  const PEOPLE=['A 22-year-old','A 34-year-old','A 41-year-old','A 58-year-old','A 67-year-old','A runner','A carpenter','A nurse','A pianist','A student'];
  const HEAD=new Set(['facial nerve','vagus nerve','hypoglossal nerve','spinal accessory nerve','phrenic nerve']);
  /** Which part of the body an answer belongs to, so no option can be crossed off by region alone. */
  const zone=r=>r.t==='root'?(/^[CT]/.test(r.l)?'arm':'leg'):HEAD.has(r.n)?'head':M()[musclesOf(r.n)[0]].region==='lower limb'?'leg':'arm';
  function make(only){
    const cand=[];for(const[n,SS]of Object.entries(Injury.SITES))SS.forEach((s,k)=>cand.push({n,k,s,id:n+'|'+k}));const by=ST().by,w=x=>{const r=by[x.id];return r?1+2.5*(r.wrong+.5)/(r.right+r.wrong+1):1.6};
    for(let tries=0;tries<40;tries++){let t=Math.random()*cand.reduce((a,x)=>a+w(x),0),x=cand.find(q=>(t-=w(q))<=0)||cand[0];if(only)x=cand.find(q=>q.id===only);
      const st={moves:[],numb:[]},V=Ask.verdicts(x.n,x.k),lost=V.filter(v=>v.v==='lost'),kept=V.filter(v=>v.v==='ok');if(!lost.length&&x.s.skin!=='none'&&typeof x.s.skin!=='string')continue;
      shuffle(lost).slice(0,2).forEach(v=>st.moves.push({f:v.f,bad:true}));
      const nm=Ask.SKIN.filter(z=>z.nv===x.n||(x.n==='tibial nerve'&&z.nv==='tibial nerve'));const skinQuiet=x.s.skin==='none';if(skinQuiet)st.numb.push({none:true});else if(typeof x.s.skin!=='string'&&nm.length)st.numb.push({...pickR(nm),bad:true});
      // add the one kept movement that rules out the most rivals
      let R=Ask.solve(st);const mine=r=>r.t==='nerve'&&r.n===x.n&&r.k===x.k;for(let i=0;i<3;i++){const me=R.find(mine);if(!me)break;const riv=R.filter(r=>!mine(r)&&r.s>me.s-1.2).slice(0,6);if(!riv.length)break;let b=[0,null];for(const v of kept){if(st.moves.some(m=>m.f.id===v.f.id))continue;const g=riv.filter(r=>r.V[v.f.id]!=='ok').length;if(g>b[0])b=[g,v]}if(!b[1])break;st.moves.push({f:b[1].f,bad:false});R=Ask.solve(st)}
      const me=R.find(mine);if(!me||R[0].s-me.s>.01||!st.moves.length&&!st.numb.length)continue;const same=R.filter(r=>!mine(r)&&Math.abs(r.s-me.s)<.35);if(same.length)continue;                  // never a case with two right answers
      const wrong=R.filter(r=>!mine(r)&&r.s<me.s-.35&&zone(r)===zone(me)).slice(0,3);if(wrong.length<3)continue;
      const can=st.moves.filter(m=>m.bad).map(m=>m.f.say),ok_=st.moves.filter(m=>!m.bad).map(m=>m.f.say),nb=st.numb.map(z=>z.none?'No skin is numb.':cap(z.say)+' is numb.'),and=a=>a.length>1?a.slice(0,-1).join(', ')+' or '+a.at(-1):a[0];
      return{x,me,st,wrong,opts:shuffle([me,...wrong]),text:`${pickR(PEOPLE)} ${can.length?'cannot '+and(can):'has a new numb patch'}. ${ok_.length?'They can still '+(ok_.length>1?ok_.slice(0,-1).join(', ')+' and '+ok_.at(-1):ok_[0])+'. ':''}${nb.join(' ')}`,done:false}}
    return null}
  function open(){if(view!=='quiz')setView('quiz');Practical.stop();next()}
  function next(only){c=make(only);setXray([]);paint=()=>null;npaint=()=>null;recolor();region='all';frameRegion('all');draw()}
  function draw(){const s=ST();if(!c){panel.innerHTML='<h2>Quick cases</h2><p>No case could be made. Try again.</p>';return}
    panel.innerHTML=`<h2>Quick cases</h2><p class="note">${s.n?s.right+' of '+s.n+' right':'A new patient every time'}</p><p class="big">${esc(c.text)}</p><p>Where is the injury?</p>${c.opts.map((o,i)=>`<button class="btn opt" data-qo="${i}">${esc(o.label)}</button>`).join('')}<div id="fb"></div>`;
    panel.querySelectorAll('[data-qo]').forEach(b=>b.onclick=()=>answer(+b.dataset.qo))}
  function record(id,ok){const s=ST(),r=s.by[id]??={right:0,wrong:0};s.n++;if(ok){s.right++;r.right++}else r.wrong++}
  function answer(i){if(c.done)return;c.done=true;record(c.x.id,c.opts[i]===c.me);save();feedback(i)}
  function feedback(i){const o=c.opts[i],ok=o===c.me;
    panel.querySelectorAll('[data-qo]').forEach((b,k)=>{if(c.opts[k]===c.me)b.classList.add('right');else if(k===i)b.classList.add('wrong')});
    const sp=!ok&&Ask.splitter(c.me,o);$('fb').innerHTML=`<p style="color:var(--${ok?'good':'bad'})">${ok?'Correct.':'Not quite.'}</p><p>${esc(c.x.s.tell)}</p>${!ok&&o.miss.length?`<p class="note">${esc(o.label)} ${esc(o.miss[0])}.</p>`:''}${sp?`<div class="ref"><b>The test that separates them:</b> ask the patient to ${esc(sp[0])}. Failing points to: ${esc(sp[1])}.</div>`:''}<p class="note">Typical cause: ${esc(c.x.s.cause)}.</p><div class="row"><button class="btn primary" id="qNext">Next case</button><button class="btn" id="qSee">See it on the body</button></div>`;$('qNext').onclick=()=>next();$('qSee').onclick=()=>Ask.openCand(c.me);
    $('qSee').insertAdjacentHTML('afterend','<button class="btn" id="caseCompare">Compare predictions</button>');
    $('caseCompare').onclick=()=>Contrast.open(c.me,ok?c.wrong[0]:o,()=>{draw();feedback(i)});
    Contrast.paint(c.me,Contrast.affected(c.me));$('fb').scrollIntoView({block:'nearest',behavior:'smooth'})}
  return{zone,record,open,make,next,get cur(){return c}}
})();

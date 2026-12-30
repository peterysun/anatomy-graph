'use strict';
/* Review: a person who knows anatomy approves or corrects each written fact, with the source text beside it. Kept on this device; exported as a file. */
const Review=(()=>{
  let q=[],i=0,filter='open',region_='all';const R=()=>S.review??={by:'',facts:{}},key=(m,f)=>m+'|'+f;
  const get=(m,f)=>S.review?.facts[key(m,f)];
  function list(){const o=[];for(const m of Object.keys(M()).sort())for(const f of['nerve','action','origin','insertion']){const v=f==='nerve'?M()[m].nerve.join(', '):M()[m].facts[f];if(!v||(region_!=='all'&&M()[m].region!==region_))continue;const d=get(m,f),st=M()[m].status[f];if(filter==='open'&&!d&&st==='needs review'||filter==='rest'&&!d&&st==='MATCH'||filter==='done'&&d)o.push([m,f])}return o}
  const val=(m,f)=>f==='nerve'?M()[m].nerve.join(', '):M()[m].facts[f];
  function open(){setView('explore');sel=null;view_()}
  async function view_(){q=list();i=Math.min(i,Math.max(0,q.length-1));const all=Object.values(R().facts),ok_=all.filter(x=>x.ok).length;
    let h=`<h2>Review the facts</h2><p class="note">For someone who knows anatomy. Read the fact, check it against the source, then approve or fix it.</p><input type="text" id="rvBy" placeholder="Your name and training" value="${esc(R().by)}"><div class="row wrapchips" style="margin-top:10px">${[['open','No match found'],['rest','Matched by computer'],['done','Reviewed']].map(([k,l])=>`<span class="chip ${filter===k?'on':''}" role="button" data-rf="${k}">${l}</span>`).join('')}</div>`;
    if(q.length){const[m,f]=q[i],d=get(m,f),s=M()[m].src||{};h+=`<h3>${esc(cap(m))}</h3><p class="note">${cap(f)}, ${i+1} of ${q.length}</p><textarea id="rvT" rows="2">${esc(d?.text||val(m,f))}</textarea><div class="row" style="margin-top:10px"><button class="btn primary" id="rvOk">Correct as written</button><button class="btn" id="rvFix" disabled>Save my correction</button><button class="btn" id="rvSkip">Skip</button></div>${evidence(m,f).replace('<details class="evidence">','<details class="evidence" open>')}<p>${Object.entries(s).filter(x=>x[1]).map(([n,u])=>`<a target="_blank" rel="noopener noreferrer" href="${esc(u)}">${n}</a>`).join(' &nbsp; ')}</p>`}
    else h+='<p>Nothing left in this list.</p>';
    h+=`<h3>Progress</h3><p>${all.length} reviewed: ${ok_} correct, ${all.length-ok_} fixed.</p><div class="row"><button class="btn small" id="rvOut" ${all.length?'':'disabled'}>Export review</button><label class="btn small filebtn">Load a review<input type="file" id="rvIn" accept=".json" hidden></label><button class="btn small" id="rvEnd">Done</button></div>`;
    panel.innerHTML=h;wireEvidence();panel.querySelectorAll('.evidence').forEach(d=>d.ontoggle?.());const go=()=>{save();view_()};
    $('rvBy').onchange=e=>{R().by=e.target.value;save()};panel.querySelectorAll('[data-rf]').forEach(b=>b.onclick=()=>{filter=b.dataset.rf;i=0;view_()});
    if(q.length){const[m,f]=q[i];setXray([m]);paint=x=>x===m?SEL:null;recolor();focusMuscle(m);$('rvT').oninput=()=>{$('rvFix').disabled=$('rvT').value.trim()===val(m,f);$('rvOk').disabled=!$('rvFix').disabled};
      $('rvOk').onclick=()=>{R().facts[key(m,f)]={ok:true,by:R().by,at:new Date().toISOString().slice(0,10)};go()};$('rvFix').onclick=()=>{R().facts[key(m,f)]={ok:false,text:$('rvT').value.trim(),by:R().by,at:new Date().toISOString().slice(0,10)};apply();go()};$('rvSkip').onclick=()=>{i=(i+1)%q.length;view_()}}
    $('rvOut').onclick=out;$('rvEnd').onclick=()=>{setXray([]);setView('explore')};$('rvIn').onchange=async e=>{try{const j=JSON.parse(await e.target.files[0].text());if(!j.facts)throw 0;Object.assign(R().facts,j.facts);if(!R().by)R().by=j.by||'';apply();go()}catch{alert('This is not a review file.')}}}
  function out(){const r=R(),b=new Blob([JSON.stringify({app:'Anatomy Graph',by:r.by,date:new Date().toISOString().slice(0,10),facts:r.facts,original:Object.fromEntries(Object.keys(r.facts).map(k=>{const[m,f]=k.split('|');return[k,val(m,f)]}))},null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='anatomy-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
  /** Corrections replace the written fact on this device, so cards and answers use them at once. */
  function apply(){for(const[k,d]of Object.entries(S.review?.facts||{})){const[m,f]=k.split('|');if(d.ok===false&&d.text&&f!=='nerve'&&M()[m]?.facts)M()[m].facts[f]=d.text}}
  const mark=(m,f)=>{const d=get(m,f);return d?`<span class="b v">${d.ok?'Approved':'Corrected'} by ${esc((d.by||'a reviewer').split(/[,(]/)[0])}</span>`:''};
  return{open,apply,get,mark}
})();

/* First run: thirty seconds that show what this is. Cut a nerve, see the hand drop, answer one question. */
const Intro=(()=>{
  let step=0,anchor;
  // Project a point on the actual nerve mesh. Never infer a landmark from screen coordinates.
  function pin(){
    const pin=$('introPin');if(!pin)return;
    anchor??=Injury.point('radial nerve',1);if(!anchor)return;
    const [x,y,z]=Shape.at(anchor),w=VP[3]*x+VP[7]*y+VP[11]*z+VP[15];
    pin.style.left=(.5+.5*(VP[0]*x+VP[4]*y+VP[8]*z+VP[12])/w)*100+'%';
    pin.style.top=(.5-.5*(VP[1]*x+VP[5]*y+VP[9]*z+VP[13])/w)*100+'%';
    pin.hidden=false
  }
  const box=()=>{let b=$('intro');if(!b){b=document.createElement('section');b.id='intro';b.className='glass';document.body.append(b)}return b};
  const end=()=>{S.seen=1;save();$('introPin')?.remove();box().remove();document.body.classList.remove('intro');setView('practice');frameRegion('all');anim0Yaw(0);cam.pitch=.12};
  function show(h,f){$('introPin')?.remove();const b=box();b.setAttribute('aria-live','polite');b.innerHTML='<div class="kicker">Patient’s right &nbsp; / &nbsp; '+(++step)+' of 4</div>'+h+'<button class="skip" id="inX">Skip</button>';$('inX').onclick=end;dirty=true;f?.(b)}
  function start(force){if((S.seen||navigator.webdriver)&&!force)return;document.body.classList.add('intro');setView('explore');step=0;show('<h2>Can you make a hand drop?</h2><p>Follow the yellow radial nerve down the right arm.</p><button class="btn primary" id="inA">Cut the nerve</button>',()=>{$('inA').onclick=cut});document.body.insertAdjacentHTML('beforeend','<span id="introPin" hidden>Radial nerve</span>');
    paint=()=>DIM;npaint=(n,p)=>p.side==='right'&&n==='radial nerve'?NERVE:NDIM;setXray([],['radial nerve']);xray=xray.filter(k=>P.parts[k].side==='right');recolor();const c=[-205,-80,1060];anim0Yaw(-.55);flyTo(c,215)}
  function cut(){setView('cut');cutMode='nerve';region='all';Injury.choose('radial nerve',1);selectNerve('radial nerve');anim0Yaw(-.55);flyTo([-215,-85,1010],225);show('<h2>Now try lifting both hands.</h2><p>Red marks the muscles affected by this cut.</p><button class="btn primary" id="inB">Try to lift it</button>',()=>{$('inB').onclick=move})}
  function move(){Injury.choose('radial nerve',1);cutN='radial nerve';Move.to('radial nerve');show('<h2>Which movement is spared?</h2><p>Watch the red side. The right hand hangs in wrist drop.</p><div class="row"><button class="btn" data-a="0">Lifting the wrist</button><button class="btn" data-a="1">Straightening the elbow</button><button class="btn" data-a="0">Straightening the thumb</button></div>',b=>b.querySelectorAll('[data-a]').forEach(x=>x.onclick=()=>last(x.dataset.a==='1')))}
  function last(ok){show(`<h2>${ok?'Right.':'The elbow still straightens.'}</h2><p>The triceps branches leave the nerve above the break, so the elbow still straightens. That clue helps locate the cut.</p><div class="row"><button class="btn primary" data-g="ask">Ask a question</button><button class="btn" data-g="inside">See a beating heart</button><button class="btn" data-g="practice">Test myself</button></div>`,b=>b.querySelectorAll('[data-g]').forEach(x=>x.onclick=()=>{end();const g=x.dataset.g;if(g==='ask'){setView('explore');$('findQ').focus()}else setView(g)}))}
  return{start,pin}
})();

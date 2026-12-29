'use strict';
/* Flip between two predictions without moving the camera. Only differing muscles get ink. */
const Contrast=(()=>{
  let changes=[];
  const labels={lost:'Lost',part:'Partial',ok:'Spared'};
  function snapshot(c){
    const prior=[Injury.nerve,Injury.index];
    try{
      Injury.choose(c.n||null,c.k||0);
      return Object.fromEntries(Object.keys(M()).map(m=>[m,Move.state(m,c.inj)]))
    }finally{Injury.choose(...prior)}
  }
  const affected=c=>Object.entries(snapshot(c)).filter(([,s])=>s!=='ok').map(([m])=>m);
  function display(c,ms,focus=true){
    const states=snapshot(c),active=new Set(ms);
    npaint=(n,p)=>n===c.n&&p.side==='right'?NERVE:NDIM;
    paintBody(active,states);
    setXray(ms,c.n?[c.n]:[]);xray=xray.filter(k=>P.parts[k].side!=='left');recolor();
    if(focus){
      const m=ms.find(x=>muscleParts[x]?.length);
      if(m){
        focusMuscle(m);
        const parts=ms.flatMap(x=>muscleParts[x]||[]).map(k=>P.parts[k]).filter(p=>p.side!=='left');
        if(parts.length>1){
          const center=[0,1,2].map(j=>parts.reduce((n,p)=>n+p.c[j],0)/parts.length);
          flyTo(center,Math.max(120,...parts.map(p=>Math.hypot(...p.c.map((v,j)=>v-center[j]))+p.r)))
        }
      }else frameRegion('all')
    }
  }
  function paintBody(active,states){
    paint=(m,p)=>p.side==='left'||!active.has(m)?DIM:
      states[m]==='part'?PARTC:states[m]==='lost'?BAD:SEL
  }
  function offer(n){
    if(Injury.SITES[n]?.length<2||!Injury.SITES[n])return;
    $('another').insertAdjacentHTML('afterend','<button class="btn" id="compareLevel">Compare levels</button>');
    $('compareLevel').onclick=()=>{
      const options=Ask.solve({moves:[],numb:[]}).filter(x=>x.n===n);
      const a=options.find(x=>x.k===Injury.index),b=options.find(x=>x.k===(a.k?0:1));
      open(a,b,()=>{Injury.choose(n,a.k);selectNerve(n)},options)
    }
  }
  function open(a,b,back,options=null){
    Ask.close();Skin.off();
    if(pathVAO){gl.deleteVertexArray(pathVAO.vao);pathVAO=null}
    const x=snapshot(a),y=snapshot(b),test=Ask.splitter(a,b);
    changes=Object.keys(x).filter(m=>x[m]!==y[m]).map(m=>({m,a:x[m],b:y[m]}));
    const ms=changes.map(d=>d.m);
    const option=(c,i)=>`<button class="btn" data-side-${i} aria-pressed="false"><b>${i.toUpperCase()}</b>${esc(c.label)}</button>`;
    const notes=c=>c.t==='nerve'?Injury.SITES[c.n][c.k].tell:c.why.join('. ');
    panel.innerHTML=`<button class="btn small" id="returnPair">← Back</button>
      <h2 id="difference">What changes?</h2>
      <p class="note">Patient’s right · Flip between A and B</p>
      <div class="switchPair">${option(a,'a')}${option(b,'b')}</div>
      <div id="prediction" aria-live="polite"></div>
      ${options?.length>2?`<label>Compare A with <select id="compareWith">${options.filter(o=>o!==a).map(o=>`<option value="${o.k}" ${o===b?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`:''}
      ${test?`<div class="ref"><b>Try to ${esc(test[0])}.</b> In the model, loss favors ${esc(test[1])}.</div>`:''}
      ${ms.length?`<h3>Only the differences · patient’s right</h3>
      <p class="note">Red for lost, amber for partial, teal for spared. Tap a row to locate it.</p>
      <div class="diffRow"><strong>Muscle</strong><b>A</b><b>B</b></div>${changes.map(({m,a,b},j)=>`<button class="diffRow" data-delta="${j}"><span>${esc(cap(m))}</span><span class="v-${a}">${labels[a]}</span><span class="v-${b}">${labels[b]}</span></button>`).join('')}`:
        '<p>These predictions have the same muscle pattern. The model cannot separate them by muscle loss.</p>'}
      <p class="note">Teaching simulation using the movement model. It assumes the standard branching pattern. A match cannot establish a diagnosis.</p>`;
    const buttons=[panel.querySelector('[data-side-a]'),panel.querySelector('[data-side-b]')];
    function show(i,focus=false){
      const c=i?b:a;
      buttons.forEach((e,k)=>e.setAttribute('aria-pressed',String(i===k)));
      $('prediction').innerHTML=(test?'<b>'+esc(cap(test[0]))+' · '+(test[1]===c.label?'Lost':'Spared')+'</b>':'')+'<p>'+esc(notes(c))+'</p>';
      display(c,ms,focus)
    }
    buttons.forEach((e,i)=>e.onclick=()=>show(i));
    panel.querySelectorAll('[data-delta]').forEach((e,j)=>e.onclick=()=>focusMuscle(ms[j]));
    if($('compareWith'))$('compareWith').onchange=e=>open(a,options.find(o=>o.k===+e.target.value),back,options);
    $('returnPair').onclick=()=>{panel.scrollTop=0;back()};
    panel.scrollTop=0;show(0,true)
  }
  return {open,offer,affected,paint:display,diff:()=>changes}
})();

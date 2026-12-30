'use strict';
/* Six decisions, two of each kind. A session owns its order, never its own scheduler. */
const Daily=(()=>{
  const kinds={recall:'Recall',spot:'Spot the muscle',case:'Case'};
  const day=()=>new Date().toDateString();
  const live=()=>S.day?.date===day()&&S.day.version===1;
  function launch(){
    const d=live()&&S.day;
    const title=!d?'Start today’s six':d.index<d.items.length?'Resume · '+(d.index+1)+' of '+d.items.length:'Review today’s session';
    return `<button id="startDay" class="launch">${title}</button>`
  }
  const score=c=>{
    const r=S.cards[c.id];
    if(!r)return 2;
    return (r.due<=today()?4:0)+r.wrong/(1+r.seen)+(r.box===0?1:0)
  };
  function make(){
    const pool=shuffle(CARDS.filter(c=>c.type==='nerve'&&M()[c.m].nerve.length===1&&muscleParts[c.m]?.length));
    const used=new Set(),items=[];
    for(let round=0;round<2;round++){
      for(const kind of ['recall','spot']){
        const list=pool.filter(c=>!used.has(c.m)).map(c=>kind==='spot'?{id:'tap:'+c.m,m:c.m}:c);
        const {id,m}=list.sort((a,b)=>score(b)-score(a))[0];used.add(m);
        const same=pool.filter(c=>c.m!==m&&M()[c.m].region===M()[m].region);
        const value=x=>kind==='spot'?x:M()[x].nerve[0],right=value(m);
        const choices=[...new Set([...same,...pool].map(c=>value(c.m)))].filter(x=>x!==right).slice(0,3);
        items.push({id,m,kind,right,choices:shuffle([right,...choices])})
      }
      // Keep the simulated observations, not the solver's whole prediction matrix.
      let c;
      for(let j=0;j<8;j++){c=Quick.make();if(c&&!used.has(c.x.id))break}
      if(!c)throw Error('Could not assemble a case');
      used.add(c.x.id);
      items.push({id:c.x.id,kind:'case',st:c.st,text:c.text,right:c.me.label,choices:c.opts.map(x=>x.label)})
    }
    return {version:1,date:day(),items,index:0}
  }
  function open(){
    if(['mine','cases'].includes(S.track)){S.track=S.course||'nursing';$('track').value=S.track;buildCards()}
    if(!live()||S.day.items.some(i=>i.m&&!ok(i.m,'nerve'))){
      try{S.day=make();save()}catch{
        panel.innerHTML='<h2>Today</h2><p>A case could not be prepared.</p><button class="btn" id="dayAgain">Try again</button>';
        $('dayAgain').onclick=open;return
      }
    }
    draw()
  }
  function showMuscle(m,other){
    setXray(other?[m,other]:[m]);paint=x=>x===m?SEL:x===other?BAD:DIM;
    npaint=()=>NDIM;recolor();focusMuscle(m)
  }
  function spot(i){
    let at=0;
    const select=offset=>{
      at=(at+offset+i.choices.length)%i.choices.length;
      showMuscle(i.choices[at]);
      $('spotPosition').textContent='Structure '+(at+1)+' of '+i.choices.length
    };
    $('spotNext').onclick=()=>select(1);
    $('spotPrev').onclick=()=>select(-1);
    $('chooseSpot').onclick=()=>answer(i.choices[at]);
    select(0)
  }
  function explain(i){
    if(i.kind==='case'){
      const ranked=Ask.solve(i.st),a=ranked.find(r=>r.label===i.right),b=ranked.find(r=>r.label===i.pick);
      const s=Injury.SITES[a.n][a.k],hit=Contrast.affected(a);
      Contrast.paint(a,hit);
      const miss=b!==a&&b.miss[0],test=b!==a&&Ask.splitter(a,b);
      return `<p>${esc(s.tell)}</p>${miss?`<p>${esc(b.label)} ${esc(miss)}.</p>`:''}
        ${test?`<p>Try to ${esc(test[0])}. Loss favors ${esc(test[1])} in this model.</p>`:''}
        <button class="btn" id="dayCompare">Compare predictions</button>`
    }
    const wrong=i.pick!==i.right,spot=i.kind==='spot';
    const other=wrong&&(spot?i.pick:musclesOf(i.pick).find(x=>eligibleNerve(x)&&muscleParts[x]?.length&&M()[x].nerve.includes(i.pick)));
    showMuscle(i.m,other);
    const why=other?`<p>Red shows the ${esc(other)}, supplied by the ${esc(M()[other].nerve.join(', '))}.</p><div class="row"><button class="btn small" data-focus="${esc(i.m)}">Find teal</button><button class="btn small" data-focus="${esc(other)}">Find red</button></div>`:'';
    return `<p>Teal shows the ${esc(i.m)}, supplied by the ${esc(M()[i.m].nerve.join(', '))}.</p>${why}${evidence(i.m,'nerve')}`
  }
  function answer(pick){
    const d=S.day,i=d.items[d.index];if(!i||i.pick!==undefined||view!=='daily')return;
    i.pick=pick;
    if(!d.retry){
      if(i.kind==='case')Quick.record(i.id,pick===i.right);
      else recordGrade(i.id,pick===i.right)
    }
    save();draw()
  }
  function draw(){
    const d=S.day,i=d.items[d.index];
    panel.scrollTop=0;setXray([]);paint=npaint=()=>null;recolor();
    if(!i)return finish(d);
    const done=i.pick!==undefined,correct=i.pick===i.right;
    const title=i.kind==='case'?'Where is the injury?':i.kind==='spot'?'Find the '+i.m:`Which nerve supplies the ${i.m}?`;
    const buttons=i.kind==='spot'?'<p>Compare four structures on the body. When the right one is teal, choose it.</p><div class="row spotNav"><button class="btn" id="spotPrev" aria-label="Previous structure">←</button><b id="spotPosition" aria-live="polite"></b><button class="btn" id="spotNext" aria-label="Next structure">→</button></div><button id="chooseSpot" class="launch">Choose the teal muscle</button>':i.choices.map((x,j)=>`<button data-daily-choice="${j}" class="btn opt">${esc(x)}</button>`).join('');
    panel.innerHTML=`<div class="kicker">${d.retry?'Retry':kinds[i.kind]} · ${d.index+1} of ${d.items.length}</div>
      <progress class="dayMeter" value="${d.index+Number(done)}" max="${d.items.length}"></progress>
      <h2>${esc(title)}</h2>${i.text?`<p>${esc(i.text)}</p>`:''}
      ${done?`<div id="dayWhy" role="status"><b class="${correct?'agree':'conflict'}">${correct?'Correct':'Try again later'} · ${esc(i.right)}</b>
      ${correct?'':`<p class="note">You chose ${esc(i.pick)}.</p>`}${explain(i)}</div>
      <button id="dayNext" class="launch">${d.index+1===d.items.length?'See results':'Continue'}</button>`:buttons}`;
    if(done){
      wireEvidence();
      panel.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>focusMuscle(b.dataset.focus));
      if($('dayCompare'))$('dayCompare').onclick=()=>{
        const r=Ask.solve(i.st),a=r.find(x=>x.label===i.right);
        Contrast.open(a,correct?r.find(x=>x!==a):r.find(x=>x.label===i.pick),draw)
      };
      $('dayNext').onclick=()=>{d.index++;save();draw()};return
    }
    if(i.kind==='spot')return spot(i);
    if(i.m)showMuscle(i.m);else{frameRegion('all');anim0Yaw(0)}
    panel.querySelectorAll('[data-daily-choice]').forEach((b,j)=>b.onclick=()=>answer(i.choices[j]))
  }
  function finish(d){
    const missed=d.items.filter(x=>x.pick!==x.right);
    frameRegion('all');anim0Yaw(0);
    panel.innerHTML=`<div class="kicker">${d.retry?'Second look':'Today’s six'}</div><h2 id="dayDone">${d.items.length-missed.length} of ${d.items.length} correct</h2>
      <p>${missed.length?'Give these another try. Your first score stays on record.':'Session complete. Your next set arrives tomorrow.'}</p>
      ${missed.map(x=>`<div class="fact">${esc(kinds[x.kind])} · ${esc(x.right)}</div>`).join('')}
      ${missed.length?'<button id="dayRetry" class="launch">Retry misses</button>':''}
      <button class="btn" id="dayExit">${d.retry?'See first score':'Back to the body'}</button>`;
    if($('dayRetry'))$('dayRetry').onclick=()=>{
      S.day={...d,original:d.original||d.items,items:missed.map(({pick,...item})=>({...item,choices:shuffle(item.choices)})),retry:true,index:0};
      save();draw()
    };
    $('dayExit').onclick=()=>{if(!d.retry)return setView('practice');S.day={version:1,date:day(),items:d.original,index:d.original.length};save();draw()}
  }
  return {launch,open,get current(){return S.day?.items[S.day.index]},tap(m){
    const i=this.current;if(i?.kind==='spot'&&i.choices.includes(m))answer(m)
  }}
})();

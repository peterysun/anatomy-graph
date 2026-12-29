'use strict';
// Draft review is distinct from the graded PA / pre-med deck.
const Cases=(()=>{
  function findings(cfg){
    const f=simulate(cfg).findings.filter(x=>!x.src).map(x=>x.text);
    if(cfg.type==='root'&&ROOTSIGN[cfg.level]){
      f.push(...ROOTSIGN[cfg.level].filter(s=>!s.startsWith('no ')).map(s=>cap(cfg.side)+' · '+s));
    }
    return f.map(s=>s.replace(/^At [A-Z]\d+: /,'Muscles involved include ').replace(/^Brown-Séquard pattern: /,'')).join('\n');
  }
  function generate(){
    // The review set represents standard anatomy, regardless of the learner's toggles.
    const vars=S.vars;
    try{
      S.vars={};
      const source=Localize.configs().filter(c=>BRAIN.includes(c.type)||
        c.type==='root'&&ROOTSIGN[c.level]||['hemi','complete'].includes(c.type)&&['C5','C7','T4','T6','T10','L1','L3'].includes(c.level));
      const unique=new Map();
      for(const cfg of source){
        const text=findings(cfg);
        if(text&&!unique.has(text))unique.set(text,{cfg,text,signs:Localize.predict(cfg).signs});
      }
      const bank=[...unique.values()];
      return bank.map((a,i)=>{
        const distance=b=>{
          const common=[...a.signs].filter(s=>b.signs.has(s)).length;
          return 1-common/(a.signs.size+b.signs.size-common||1);
        };
        const options=bank.filter(b=>a!==b).sort((x,y)=>distance(x)-distance(y)).slice(0,3);
        options.splice((i*7+Math.floor(i/4))%4,0,a);
        const configs=options.map(o=>o.cfg);
        const intro=BRAIN.includes(a.cfg.type)?'A patient is examined for new focal weakness.':
          a.cfg.type==='root'?'A patient reports radiating limb symptoms.':'A patient is being assessed after a spinal injury.';
        return {id:locKey(a.cfg),status:'needs review',prompt:intro+' The exam shows the following findings.\n'+a.text+'\nWhich simulated lesion best fits?',
          findings:a.text,configs,options:configs.map(lesionLabel),answer:lesionLabel(a.cfg),
          src:'Anatomy Graph · simulate / describe / ROOTSIGN · '+locKey(a.cfg)};
      });
    }finally{S.vars=vars}
  }
  function open(){
    if(!NJ){panel.textContent='Neuro data unavailable.';return}
    const all=generate();
    quiz=null;setXray([]);npaint=()=>null;paint=()=>null;recolor();
    panel.innerHTML='<h2>PA / pre-med cases</h2><p class="note">No approved cases yet. These '+all.length+' drafts use standard anatomy and have not been reviewed by a clinician. Excluded from scores, scheduling and Anki.</p><button class="btn" id="previewCase">Preview for review</button><div id="casePanel"></div>';
    function preview(i){
      const c=all[i];
      $('casePanel').innerHTML='<article class="dc"><div class="note">Draft '+(i+1)+' of '+all.length+' · Needs review</div><p class="answer">'+esc(c.prompt)+'</p>'+
        c.options.map((o,j)=>'<div class="fact">'+String.fromCharCode(65+j)+'. '+esc(o)+'</div>').join('')+
        '<p class="ref">Model key · '+esc(c.answer)+'</p><div class="note">Check laterality, level, possible competing answers and clinical accuracy. Record review in HANDOFF/review/cases.csv.</div></article><div class="row"><button class="btn small" id="prevCase">Previous</button><button class="btn small" id="nextCase">Next draft</button></div>';
      $('prevCase').onclick=()=>preview((i+all.length-1)%all.length);
      $('nextCase').onclick=()=>preview((i+1)%all.length);
    }
    $('previewCase').onclick=()=>preview(0);
  }
  return {generate,open,findings};
})();

'use strict';
/* Skin: which patch goes numb. One surface, two maps per point (dermatome and cutaneous nerve), built by build/body_maps.py.
   'numb' paints only the affected skin over the open body; 'map' covers the body with either full map. */
const Skin=(()=>{
  let B=null,job=null,vao=null,cb=null,col=null,D={},drawMode='off',kind='derm',quiz=null,picked=0,numbSet=null,fb=null,nb=null,fem=null,nSex=false,plainOn=false,before='off';
  const NUMB=[84,150,255],PAIN=[80,205,225],POS=[245,190,80];
  const hue=i=>{const h=(i*.618)%1,l=i%2?.62:.48,f=n=>{const k=(n+h*12)%12;return Math.round(255*(l-.72*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1))))};return[f(0),f(8),f(4)]};
  const POINT={C2:'beside the bump at the back of the skull',C3:'hollow above the collarbone',C4:'top of the shoulder joint',C5:'outer side of the elbow crease',C6:'back of the thumb',C7:'back of the middle finger',C8:'back of the little finger',T1:'inner side of the elbow crease',T2:'top of the armpit',
    T4:'nipple line',T6:'bottom of the breastbone',T10:'navel',T12:'middle of the groin crease',L1:'just below the groin',L2:'middle of the front of the thigh',L3:'inner side of the knee',L4:'inner ankle bone',L5:'top of the foot at the third toe',S1:'outer side of the heel',S2:'back of the knee',S3:'sitting bone','S4-5':'around the anus'};
  async function load(){
    if(vao)return true;
    return job??=(async()=>{
      B=await maps();const buf=(await gunzipFetch('skin.bin')),n=B.nv,at=(o,len)=>buf.subarray(o,o+len);let o=0;const take=len=>{const r=at(o,len);o+=len;return r};
      const copy=(T,u)=>new T(u.slice().buffer),pos=copy(Uint16Array,take(n*6)),nor=copy(Int8Array,take(n*3));D.pos=pos;D.nor=nor;D.derm=take(n);D.nerve=take(n);const a=take(n),b=take(n),w=take(n);o+=(4-o%4)%4;D.a=a;D.b=b;D.w=w;const idx=copy(Uint32Array,take(B.ni*4));
      D.right=new Uint8Array(n);for(let i=0;i<n;i++)D.right[i]=pos[i*3]/65535*P.sc+P.lo[0]<0?1:0;
      const ids=new Uint16Array(n);for(let i=0;i<n;i++)ids[i]=50001+D.derm[i]*24+D.nerve[i];
      col=new Uint8Array(n*4);vao=gl.createVertexArray();gl.bindVertexArray(vao);
      const vb=(d,l,s,t,nm,int)=>{const x=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,x);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);gl.enableVertexAttribArray(l);int?gl.vertexAttribIPointer(l,s,t,0,0):gl.vertexAttribPointer(l,s,t,nm,0,0);return x};
      vb(pos,0,3,gl.UNSIGNED_SHORT,true);nb=vb(nor,1,3,gl.BYTE,true);cb=vb(col,2,4,gl.UNSIGNED_BYTE,true);vb(ids,3,1,gl.UNSIGNED_SHORT,false,true);
      const ab=new Uint8Array(n*2);for(let i=0;i<n;i++){ab[i*2]=a[i];ab[i*2+1]=b[i]}vb(ab,7,2,gl.UNSIGNED_BYTE,false,true);vb(w.slice(),8,1,gl.UNSIGNED_BYTE,true);
      D.idx=idx;fb=vb(new Int16Array(n*3),5,3,gl.SHORT,false);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindVertexArray(null);return true;
    })().catch(e=>{job=null;console.warn('skin',e);return false});
  }
  /* the scanned female skin: how far each point settles after the shape field */
  function normals(f){if(!vao||nSex===f||(f&&!Shape.F?.skinN))return;nSex=f;gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferSubData(gl.ARRAY_BUFFER,0,f?Shape.F.skinN:D.nor)}
  async function female(){if(!await load()||fem)return;fem=(await Shape.load()).skin;gl.bindBuffer(gl.ARRAY_BUFFER,fb);gl.bufferSubData(gl.ARRAY_BUFFER,0,fem);dirty=true}
  const place=i=>{const q=[0,1,2].map(j=>D.pos[i*3+j]/65535*P.sc+P.lo[j]);if(!Shape.on)return q;const r=Shape.at(q,true);if(Body.female&&fem)for(let j=0;j<3;j++)r[j]+=fem[i*3+j]/10;return r};
  const armW=i=>{const r=x=>x>=1&&x<=3;return(r(D.a[i])?1-D.w[i]/255:0)+(r(D.b[i])?D.w[i]/255:0)};
  function plain(v){if(v&&!vao){load().then(ok=>{if(ok&&(view==='needle'||Body.isOpen))plain(true)});return}if(v===plainOn)return;plainOn=v;if(v){for(let i=0;i<B.nv;i++){col[i*4]=214;col[i*4+1]=172;col[i*4+2]=148;col[i*4+3]=Needle.armOff&&view==='needle'&&armW(i)>.4?0:255}drawMode='exam';upload()}else{drawMode='off';dirty=true}}
  function upload(){gl.bindBuffer(gl.ARRAY_BUFFER,cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,col);dirty=true}
  // rule(derm name, nerve name, right side?) -> colour or null
  function fill(rule){const memo=new Map();let hit=0;for(let i=0;i<B.nv;i++){const k=D.derm[i]*64+D.nerve[i]*2+D.right[i];let c=memo.get(k);if(c===undefined){c=rule(B.derm[D.derm[i]],B.nerve[D.nerve[i]],!!D.right[i])||null;memo.set(k,c)}
      if(c){col[i*4]=c[0];col[i*4+1]=c[1];col[i*4+2]=c[2];col[i*4+3]=c[3]??255;hit++}else{col[i*4]=col[i*4+1]=col[i*4+2]=150;col[i*4+3]=5}}upload();return hit}
  const norml=l=>/^S[45]$/.test(l)?'S4-5':l;
  // What each injury does to the skin. Returns null when this model has no skin area for it.
  function rule(what){
    if(what.nerve){
      const fam=new Set(family(what.nerve)),own=n=>fam.has(n);
      const names=[...new Set(B.nerve.filter(n=>n&&(own(n)||(n==='sural nerve'&&(fam.has('tibial nerve')||fam.has('common fibular nerve'))))))];if(!names.length)return null;
      const half=!(fam.has('tibial nerve')&&fam.has('common fibular nerve'));
      return{names:names.map(n=>n==='sural nerve'&&half?'sural nerve (shared, partly spared)':n),f:(d,n)=>own(n)?NUMB:n==='sural nerve'&&names.includes(n)?[...NUMB.map(x=>Math.round(x*.6+90)),half?120:255]:null};
    }
    const c=what.cfg;if(!c)return null;
    const lv=l=>lidx(l==='S4-5'?'S4':l),below=(d,L)=>/^[CTLS]\d/.test(d)&&lv(d)>=lidx(L);
    if(c.type==='root')return c.level==='C1'?null:{names:[`${c.side} ${norml(c.level)} dermatome`],f:(d,n,r)=>d===norml(c.level)&&r===(c.side==='right')?NUMB:null};
    if(c.type==='complete')return{names:[`everything from ${c.level} down, both sides`],f:d=>below(d,c.level)?NUMB:null};
    if(c.type==='hemi')return{two:true,names:[`${c.side}: vibration and position sense lost`,`${contra(c.side)}: pain and temperature lost (often starting 1–2 levels lower)`],f:(d,n,r)=>below(d,c.level)?(r===(c.side==='right')?POS:PAIN):null};
    if(c.type==='disc'){const R=simulateDisc(c).cfgs;if(R.some(x=>x.type!=='root'))return null;
      const set=new Set(R.map(x=>x.side+norml(x.level)));return{names:[c.dtype==='central'?`both sides, ${norml(R[0].level)} down to S4-5 (saddle area)`:`${R[0].side} ${norml(R[0].level)} dermatome`],f:(d,n,r)=>set.has((r?'right':'left')+d)?NUMB:null}}
    return null;
  }
  const on=()=>S.numb!==false;
  // Paint an injury and return the panel text for it
  function numb(what){
    const chip=`<h3>Skin</h3><span class="chip ${on()?'on':''}" data-numb>Show numb skin</span>`;numbSet=null;
    if(!B){maps().then(b=>{B=b;if(view==='cut')renderCut();else if(view==='neuro')renderNeuro()}).catch(()=>{});drawMode='off';return''}
    const r=rule(what);if(!r){drawMode='off';dirty=true;return what.nerve?'<h3>Skin</h3><p class="note">No skin area in this map. This nerve is mostly or entirely motor.</p>':''}
    numbSet=r;if(on())load().then(ok=>{if(ok&&numbSet===r&&['cut','neuro'].includes(view)){fill(r.f);drawMode='numb';dirty=true}});else{drawMode='off';dirty=true}
    const dot=c=>`<b style="color:rgb(${c});min-width:0">●</b> `;
    return chip+(r.two?`<div class="fact">${dot(POS)}${esc(cap(r.names[0]))}</div><div class="fact">${dot(PAIN)}${esc(cap(r.names[1]))}</div>`:`<div class="fact">${dot(NUMB)}${esc(cap(r.names.join(', ')))}</div>`)+
      `<p class="note">Typical area. Neighbouring areas overlap, so the truly numb patch is often smaller.</p>`;
  }
  const wire=again=>{const b=panel.querySelector('[data-numb]');if(b)b.onclick=()=>{S.numb=!on();save();again()}};
  /* ---- full map, in Explore ---- */
  async function openMap(){if(!await load()||view!=='explore')return;drawMode='map';quiz=null;picked=0;sel=null;renderExplore();frameRegion('all')}
  function closeMap(){drawMode='off';quiz=null;dirty=true;renderExplore()}
  function paintMap(){const tab=kind==='derm'?B.derm:B.nerve,cur=kind==='derm'?Math.floor(picked/24):picked%24;fill((d,n)=>{const x=kind==='derm'?d:n,i=tab.indexOf(x);if(!x)return[165,150,140];const c=hue(i+2);return quiz&&!quiz.done?[178,158,146]:cur&&i!==cur?c.map(v=>Math.round(v*.35+70)):c})}
  function panelMap(){
    const d=B.derm[Math.floor(picked/24)],n=B.nerve[picked%24];paintMap();
    let h='<h2>Skin map</h2><div class="row">'+[['derm','Dermatomes (roots)'],['nerve','Nerve areas']].map(([k,l])=>`<span class="chip ${kind===k?'on':''}" data-sk="${k}">${l}</span>`).join('')+'</div>';
    if(quiz){h+=`<p class="big" style="margin-top:12px">Tap skin supplied by <b>${esc(quiz.ask)}</b>.</p><div class="note">${quiz.right} of ${quiz.n} right</div><div id="sfb" role="status">${quiz.msg||''}</div><div class="row" style="margin-top:10px">${quiz.done?'<button class="btn primary" id="skNext">Next</button>':''}<button class="btn small" id="skStop">Stop</button></div>`}
    else{
      h+=picked?`<h3>${esc(kind==='derm'?(d+(d[0]==='V'?' · trigeminal':' dermatome')):cap(n||'Not in this map'))}</h3>`+(kind==='derm'&&POINT[d]?`<div class="fact"><b>Tested at</b>${esc(POINT[d])}</div>`:'')+(kind==='derm'?(n?`<div class="fact"><b>Nerve here</b>${esc(n)}</div>`:''):(d?`<div class="fact"><b>Root here</b>${esc(d)}</div>`:''))+
        '<div class="row" style="margin-top:8px">'+(/^[CLS]\d|^T1$/.test(d)&&!/^C2/.test(d)?`<button class="btn small" id="skRoot">Injure the ${esc(d)} root</button>`:'')+(n&&(G.nerves[n]||KIDS[n])?`<button class="btn small" id="skNerve">Cut the ${esc(n)}</button>`:'')+'</div>':'<p>Tap any skin.</p>';
      h+='<div class="row" style="margin-top:12px"><button class="btn" id="skQuiz">Quiz me</button></div>';
    }
    h+='<p class="note">Dermatomes are drawn so that all 40 points checked from the international spinal injury exam (ISNCSCI) fall in their own zone. Nerve areas are simplified textbook territories. People vary and borders overlap; not reviewed by a clinician yet.</p>';
    panel.innerHTML=h;
    panel.querySelectorAll('[data-sk]').forEach(b=>b.onclick=()=>{kind=b.dataset.sk;quiz=null;panelMap()});
    if($('skQuiz'))$('skQuiz').onclick=()=>{quiz={n:0,right:0};ask()};if($('skNext'))$('skNext').onclick=ask;if($('skStop'))$('skStop').onclick=()=>{quiz=null;picked=0;panelMap()};
    if($('skRoot'))$('skRoot').onclick=()=>{Object.assign(NC,{type:'root',level:d==='S4-5'?'S4':d,side:'right'});setView('neuro')};if($('skNerve'))$('skNerve').onclick=()=>{region='all';setView('cut');selectNerve(n)};
  }
  function ask(){const pool=kind==='derm'?B.derm.filter(x=>POINT[x]&&x!=='S4-5'&&x!=='S3'):B.nerve.filter(Boolean);let x;do x=pickN(pool,1)[0];while(x===quiz.ask);Object.assign(quiz,{ask:x,done:false,msg:''});picked=0;panelMap()}
  function tap(id){picked=id-50000;                                              // pick() already took one off
    if(quiz&&!quiz.done){const got=kind==='derm'?B.derm[Math.floor(picked/24)]:B.nerve[picked%24],ok_=got===quiz.ask;quiz.n++;if(ok_)quiz.right++;quiz.done=true;
      quiz.msg=ok_?'<p style="color:var(--good)">Correct.</p>':`<p style="color:var(--bad)">That is ${esc(got||'outside this map')}.</p>`;const tab=kind==='derm'?B.derm:B.nerve;picked=kind==='derm'?tab.indexOf(quiz.ask)*24:tab.indexOf(quiz.ask)}
    else if(quiz)return;panelMap()}
  /* ---- drawing ---- */
  function consts(t){gl.vertexAttrib1f(4,0);gl.vertexAttrib3f(5,0,0,0);gl.vertexAttrib1f(6,t/255)}
  function draw(mode,late){
    if(!vao||drawMode==='off')return;normals(Body.female);
    if(drawMode==='map'||drawMode==='exam'){if(late||(plainOn?!(view==='needle'||Body.isOpen):view!==(drawMode==='map'?'explore':'localize')))return;gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1f(U.ov,0);consts(8);gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,B.ni,gl.UNSIGNED_INT,0);consts(0);return}
    if(!late||mode!==0||!['cut','neuro'].includes(view))return;
    // the near side of the skin only: fill depth with the whole surface, then colour the affected part of what is in front
    consts(8);gl.bindVertexArray(vao);gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1f(U.ov,.62);gl.colorMask(false,false,false,false);gl.drawElements(gl.TRIANGLES,B.ni,gl.UNSIGNED_INT,0);
    gl.colorMask(true,true,true,true);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawElements(gl.TRIANGLES,B.ni,gl.UNSIGNED_INT,0);gl.disable(gl.BLEND);gl.depthFunc(gl.LESS);consts(0);
  }
  /* ---- for Examine the patient ---- */
  const at=i=>[0,1,2].map(j=>D.pos[i*3+j]/65535*P.sc+P.lo[j]),normal=i=>[0,1,2].map(j=>D.nor[i*3+j]/127);
  const zoneOf=i=>({derm:B.derm[D.derm[i]],nerve:B.nerve[D.nerve[i]],side:D.right[i]?'right':'left'});
  function exam(marks){                              // plain skin with a dot wherever the patient was tested
    if(!vao)return;for(let i=0;i<B.nv;i++){col[i*4]=205;col[i*4+1]=172;col[i*4+2]=152;col[i*4+3]=255}
    for(const[v,r]of marks){const p=at(v),c=r==='feels'?[70,190,110]:r==='dull'?[150,185,235]:NUMB;for(let i=0;i<B.nv;i++){const q=at(i);if(Math.abs(q[2]-p[2])<14&&Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])<14){col[i*4]=c[0];col[i*4+1]=c[1];col[i*4+2]=c[2]}}}
    drawMode='exam';upload()}
  function vertexAt(x,y){                            // the skin point under the finger: closest on screen among those in front
    matrices();const W=cv.clientWidth,H=cv.clientHeight,near=Math.max(12,16*H/(.64*cam.dist)),hit=[];let dm=1e9;
    for(let i=0;i<B.nv;i++){const p=Shape.on?place(i):at(i),w=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15];if(w<=0)continue;const sx=((VP[0]*p[0]+VP[4]*p[1]+VP[8]*p[2]+VP[12])/w*.5+.5)*W,sy=(.5-(VP[1]*p[0]+VP[5]*p[1]+VP[9]*p[2]+VP[13])/w*.5)*H,d=Math.hypot(sx-x,sy-y);if(d<near){hit.push([d,w,i]);dm=Math.min(dm,w)}}
    return hit.filter(h=>h[1]<dm+30).sort((a,b)=>a[0]-b[0])[0]?.[2]??-1}
  return{female,plain,isPlain:()=>plainOn,mesh:()=>vao?{pos:D.pos,idx:D.idx,at:Shape.on?place:null}:null,at,normal,zoneOf,exam,vertexAt,ruleNow:rule,load,numb,wire,draw,tap,openMap,panelMap,isMap:()=>drawMode==='map',off(){plainOn=false;drawMode='off';numbSet=null;quiz=null;dirty=true},rule:async w=>{await maps();B=await maps();return rule(w)},
    zones:async()=>{await load();return{...B,D}},mode:()=>drawMode};
})();
let mapsJob=null;const maps=()=>mapsJob??=fetch('body_maps.json').then(r=>{if(!r.ok)throw Error('body_maps');return r.json()}).catch(e=>{mapsJob=null;throw e});

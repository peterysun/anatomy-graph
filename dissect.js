'use strict';
/* Dissect: names on the body, tapping layers away, and muscle attachments painted on bone. */
const Dissect=(()=>{
  /* ---------- what is on screen, from the picking pass ---------- */
  function seen(){                                    // structure -> how many samples, and where
    matrices();pick(-50,-50);const W=pf.w,H=pf.h,st=Math.max(2,Math.round(W/420)),row=new Uint8Array(W*4),o=new Map();gl.bindFramebuffer(gl.FRAMEBUFFER,pf.f);
    const dpr=W/cv.clientWidth,buf=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,buf);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const r=$('side').getBoundingClientRect(),wide=innerWidth>700,x1=(wide?r.left-8:innerWidth)*dpr,x0=(wide?$('rail').getBoundingClientRect().right+6:0)*dpr,y1=(wide?innerHeight:r.top)*dpr,y0=62*dpr;
    for(let y=0;y<H;y+=st)for(let x=0;x<W;x+=st){const i=(y*W+x)*4;if(buf[i+2]!==255)continue;const Y=H-y;if(x<x0||x>x1||Y<y0||Y>y1)continue;const id=buf[i]+buf[i+1]*256-1;const n=name(id);if(!n)continue;let q=o.get(n);if(!q)o.set(n,q={n,id,c:0,x:0,y:0,p:[]});q.c++;q.x+=x;q.y+=Y;if(q.c%5===1)q.p.push([x,Y])}
    for(const q of o.values()){q.x/=q.c;q.y/=q.c;let b=q.p[0],bd=1e9;for(const p of q.p){const d=(p[0]-q.x)**2+(p[1]-q.y)**2;if(d<bd){bd=d;b=p}}q.x=b[0]/dpr;q.y=b[1]/dpr}
    return{list:[...o.values()],st,box:[x0/dpr,y0/dpr,x1/dpr,y1/dpr]}}
  function name(id){if(id>=50000)return'';if(id>=30000){const p=Life.data?.parts[id-30000];return p?Life.nice(cap(Inside.keyOf(p))):''}const p=P.parts[id];if(!p)return NJ?.parts[id-P.parts.length]?.n||'';if(/gingiva|tooth/i.test(p.n))return'';return cap(p.m||p.nv||p.ar||p.n.replace(/^(left|right) /i,'').replace(/ of (left|right) /,' of '))}
  /* ---------- names, with lines to the structure ---------- */
  let on=false,mode='names',shown=new Set(),t=0,last='',score=[0,0];
  const svg=()=>$('names'),VIEWS=['explore','inside','cut','neuro','move'];
  function place(){
    const s=svg();if(!on||!VIEWS.includes(view)||Skin.isMap()){s.innerHTML='';s.hidden=true;return}const{list,box}=seen(),[x0,y0,x1,y1]=box,h=y1-y0,row=mode==='quiz'?30:24,max=Math.max(3,Math.floor((h-40)/row)),mid=(x0+x1)/2;
    const L=list.filter(q=>q.c>14).sort((a,b)=>b.c-a.c),A=[],B=[];for(const q of L){const T=q.x<mid?A:B;if(T.length<Math.min(max,innerWidth<700?6:13))T.push(q)}
    let out='';for(const[T,side]of[[A,0],[B,1]]){T.sort((a,b)=>a.y-b.y);const n=T.length;if(!n)continue;let ys=T.map(q=>q.y);for(let k=0;k<60;k++)for(let i=1;i<n;i++){const d=ys[i]-ys[i-1];if(d<row){const m=(row-d)/2;ys[i]+=m;ys[i-1]-=m}}const lo=Math.min(...ys)-y0-14;if(lo<0)ys=ys.map(v=>v-lo);const hi=Math.max(...ys)-y1+(innerWidth>700?78:22);if(hi>0)ys=ys.map(v=>v-hi);
      T.forEach((q,i)=>{const x=side?x1-10:x0+10,hid=mode==='quiz'&&!shown.has(q.n),txt=hid?'Name it':q.n.length>30?q.n.slice(0,29)+'…':q.n,w=txt.length*6.9+18,tx=side?x-w:x;out+=`<g data-n="${esc(q.n)}" class="${hid?'hid':''}" role="button" tabindex="0"><path d="M${side?tx:tx+w} ${ys[i]}L${side?Math.max(q.x,Math.min(tx-14,tx)):Math.min(q.x,Math.max(tx+w+14,tx+w))} ${ys[i]}L${q.x} ${q.y}"/><circle cx="${q.x}" cy="${q.y}" r="3"/><rect x="${tx}" y="${ys[i]-11}" width="${w}" height="22" rx="11"/><text x="${tx+w/2}" y="${ys[i]+4.5}" text-anchor="middle">${esc(txt)}</text></g>`})}
    s.removeAttribute('hidden');s.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);s.innerHTML=out;s.querySelectorAll('g').forEach(g=>{g.onclick=()=>{const n=g.dataset.n;if(mode==='quiz'&&!shown.has(n)){shown.add(n);place();return}open(n)}})}
  function open(n){const k=n.toLowerCase();Inside.info().then(()=>{Inside.go(k)||Inside.go(Object.keys(M()).find(m=>m.toLowerCase()===k)||k)})}
  /** Called every drawn frame: hide the names while the body moves, bring them back when it rests. */
  function frame(){if(!on)return;const k=[cam.yaw,cam.pitch,cam.dist,...cam.t,view,S.lights].map(v=>typeof v==='number'?v.toFixed(3):v).join();if(k!==last){last=k;svg().innerHTML='';}clearTimeout(t);t=setTimeout(()=>{if(!ptr.size&&!anim)place();else frame()},260)}
  function toggle(m){if(on&&mode===m)on=false;else{on=true;mode=m;shown=new Set()}last='';if(!on){svg().innerHTML='';svg().setAttribute('hidden','')}dirty=true;if(on)setTimeout(place,60)}
  /* ---------- dissect: a tap takes the structure off ---------- */
  let cutting=false,steps=[];
  function take(k){const p=P.parts[k];if(!p||p.k==='bone')return;const n=p.m||p.nv||p.ar||p.n;steps.push([n]);Shell.hidden.add(n);sel=null;refresh()}
  /** Take off everything that faces you, leaving what it was covering. */
  function peel(){const L=seen().list.filter(q=>q.id<P.parts.length&&['muscle','ctx'].includes(P.parts[q.id].k));if(!L.length)return false;const tot=L.reduce((a,q)=>a+q.c,0),go=L.filter(q=>q.c>tot*.012).map(q=>{const p=P.parts[q.id];return p.m||p.n});const G_=go.length?go:L.map(q=>P.parts[q.id].m||P.parts[q.id].n);steps.push(G_);G_.forEach(n=>Shell.hidden.add(n));sel=null;refresh();return G_.length}
  function back(){const s=steps.pop();if(!s)return;s.forEach(n=>Shell.hidden.delete(n));refresh()}
  function refresh(){recolor();panelD()}
  function panelD(){
    const last_=steps[steps.length-1],n=[...Shell.hidden].length;panel.innerHTML=`<h2>Dissect</h2><p class="note">Tap a structure to take it off. Peel removes everything facing you in one go, so you can work down to the bone.</p><div class="row"><button class="btn primary" id="dPeel">Peel a layer</button><button class="btn" id="dBack" ${steps.length?'':'disabled'}>Put back</button></div>`+
      (last_?`<h3>Just removed</h3><div>${last_.slice(0,14).map(x=>`<span class="chip" data-dm="${esc(x)}">${esc(cap(x))}</span>`).join('')}</div>`:'')+(n?`<p class="note">${n} structure${n>1?'s':''} off the body.</p>`:'')+`<div class="row" style="margin-top:14px"><button class="btn small" id="dEnd">Finish and restore</button></div>`;
    $('dPeel').onclick=()=>{if(!peel())$('dPeel').textContent='Nothing left to peel here'};$('dBack').onclick=back;$('dEnd').onclick=()=>stop(true);panel.querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>{const m=b.dataset.dm;if(M()[m]){stop(true);sel=m;renderExplore();focusMuscle(m)}})}
  function start(){if(view!=='explore')setView('explore');cutting=true;steps=[];sel=null;setXray([]);paint=()=>null;npaint=()=>null;region='all';recolor();panelD()}
  function stop(show){cutting=false;steps=[];if(show){Shell.hidden.clear();if(view==='explore')renderExplore()}}
  /* ---------- attachments ---------- */
  let A=null,ids=null,job=null,act=false;const RED=[214,48,40],BLUE=[44,98,214];
  const loadA=()=>job??=Promise.all([fetch('attach.json').then(r=>r.json()),gunzipFetch('attach.bin')]).then(([j,u])=>{ids=new Uint32Array(u.slice().buffer);A=j}).catch(e=>{job=null;throw e});
  async function attach(m){await loadA();act=!act;if(!A[m])act=false;recolor();renderExplore();return!!A[m]}
  const has=m=>A?.[m];
  /** Runs at the end of recolor: red where the muscle starts, blue where it ends. */
  function stamp(){if(!A||!act||view!=='explore'||!sel||!A[sel])return;for(const[k,c]of[['o',RED],['i',BLUE]]){const r=A[sel][k];if(!r)continue;for(let i=r[0];i<r[0]+r[1];i++){const v=ids[i]*4;if(colors[v+3]){colors[v]=c[0];colors[v+1]=c[1];colors[v+2]=c[2]}}}}
  const maskA=p=>act&&view==='explore'&&sel&&A?.[sel]&&p.k!=='bone';
  return{frame,toggle,place,get on(){return on},get mode(){return mode},seen,start,stop,take,peel,back,get cutting(){return cutting},attach,stamp,maskA,has,loadA,get act(){return act},endAttach(){if(act){act=false}}}
})();

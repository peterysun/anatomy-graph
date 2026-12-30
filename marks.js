'use strict';
/* Bone markings: one sharp bone at a time, like a loose bone in the lab, with a marking lit on it. Data: build/marks.py. */
const Marks=(()=>{
  let D=null,B=null,prog=null,U={},job=null,bone=null,lit=null,bad=null,whole=false,cur=null;
  const VS=`#version 300 es
layout(location=0) in vec3 pos;layout(location=1) in vec3 nor;layout(location=2) in vec2 mk;uniform mat4 VP;uniform vec3 lo;uniform float sc;out vec3 n,w;out vec2 m;
void main(){w=lo+pos*sc;n=nor;m=mk;gl_Position=VP*vec4(w,1.);}`,FS=`#version 300 es
precision highp float;in vec3 n,w;in vec2 m;uniform vec3 eye,ld;out vec4 O;
void main(){vec3 N=normalize(n),V=normalize(eye-w);if(dot(N,V)<0.)N=-N;vec3 K=normalize(ld+V*.5),b=vec3(.89,.84,.76);
b=mix(b,vec3(.0,.60,.62),smoothstep(.35,.6,m.x));b=mix(b,vec3(.86,.25,.20),smoothstep(.35,.6,m.y));
float k=max(dot(N,K),0.),h=pow(max(dot(N,normalize(K+V)),0.),30.),up=N.z*.5+.5,r=max(dot(N,V),0.);
vec3 c=b*(mix(vec3(.26,.27,.29),vec3(.34,.34,.33),up)+vec3(.62,.60,.57)*k+vec3(.22)*r)*mix(.6,1.,smoothstep(0.,.5,r))+h*.08;O=vec4(pow(min(c,1.),vec3(.94)),1.);}`;
  const load=()=>job??=(async()=>{
    const[j,u]=await Promise.all([fetch('bones.json').then(r=>r.json()),gunzipFetch('bones.bin')]),b=u.slice().buffer,n=j.nv;let o=0;const take=(T,c)=>{const a=new T(b,o,c);o+=a.byteLength;return a};
    const undo=(a,c)=>{const out=new Uint16Array(c*3);for(let x=0;x<3;x++)for(let i=0,s=0;i<c;i++){s=s+a[x*c+i]&65535;out[i*3+x]=s}return out};
    const pos=undo(take(Uint16Array,n*3),n),nn=take(Int8Array,n*3),nor=new Int8Array(n*3);for(let x=0;x<3;x++)for(let i=0;i<n;i++)nor[i*3+x]=nn[x*n+i];if(o%2)o++;
    const idx=undo(take(Uint16Array,j.ni),j.ni/3);j.ids=take(Uint16Array,j.nm);j.w=take(Uint8Array,j.nm);
    prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));for(const k of['VP','lo','sc','eye','ld'])U[k]=gl.getUniformLocation(prog,k);
    B={mk:new Uint8Array(n*2)};for(const k in j.bones){const q=j.bones[k],vao=q.vao=gl.createVertexArray();gl.bindVertexArray(vao);
      const vb=(d,l,s,T,use)=>{const x=use||gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,x);if(!use)gl.bufferData(gl.ARRAY_BUFFER,d,l===2?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,T,true,0,0);return x},a=q.v[0],c=a+q.v[1];
      vb(pos.subarray(a*3,c*3),0,3,gl.UNSIGNED_SHORT);vb(nor.subarray(a*3,c*3),1,3,gl.BYTE);q.mb=vb(new Uint8Array(q.v[1]*2),2,2,gl.UNSIGNED_BYTE);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx.subarray(q.i[0],q.i[0]+q.i[1]),gl.STATIC_DRAW);gl.bindVertexArray(null)}
    return D=j})().catch(e=>{job=null;throw e});
  const get=n=>D?.marks.find(m=>m.n===n),on=()=>!!bone;
  function paint(){const q=D.bones[bone],a=new Uint8Array(q.v[1]*2);[lit,bad].forEach((m,c)=>{if(m&&m.b===bone)for(let i=m.at[0];i<m.at[0]+m.at[1];i++)a[D.ids[i]*2+c]=D.w[i]});gl.bindBuffer(gl.ARRAY_BUFFER,q.mb);gl.bufferData(gl.ARRAY_BUFFER,a,gl.DYNAMIC_DRAW);dirty=true}
  /** Show a bone alone, a marking on it in blue-green, and a second one in red. */
  function show(b,m,m2){bone=b;lit=m||null;bad=m2&&m2.b===b?m2:null;paint();recolor();aim()}
  function hide(){if(!bone)return;bone=lit=bad=null;whole=false;recolor()}
  function aim(){const q=D.bones[bone],far=whole?Math.max(700,q.r*6):q.r*3;let c=q.c;if(lit){const k=whole?.8:q.r>90?.55:.3;c=q.c.map((v,i)=>v+(lit.c[i]-v)*k)}
    stopCamera();cam.pitch=lit?lit.p:.1;anim0Yaw(lit?lit.y:0);anim={s:performance.now(),a:{t:cam.t.slice(),dist:cam.dist},b:{t:c.slice(),dist:whole?far:Math.max(150,Math.min(far,lit&&q.r>90?Math.max(q.r*1.7,lit.r*7):far))}};dirty=true}
  function draw(){if(!bone)return;gl.useProgram(prog);gl.uniformMatrix4fv(U.VP,false,VP);gl.uniform3fv(U.lo,D.lo);gl.uniform1f(U.sc,D.sc);gl.uniform3fv(U.eye,eye);const s=Math.sin(cam.yaw),c=Math.cos(cam.yaw);const cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),k=[.45,.55,.7],f=[s*cp,-c*cp,sp],r=[c,s,0],u=[-s*sp,c*sp,cp];gl.uniform3fv(U.ld,f.map((x,i)=>x*k[2]-r[i]*k[0]+u[i]*k[1]));   // over the student's left shoulder, whichever way the bone is turned
    
    const q=D.bones[bone];if(whole)gl.clear(gl.DEPTH_BUFFER_BIT);gl.bindVertexArray(q.vao);gl.drawElements(gl.TRIANGLES,q.i[1],gl.UNSIGNED_SHORT,0);gl.bindVertexArray(null);gl.useProgram(MAINPROG)}
  const color=(k,p)=>!whole||p.k!=='bone'||D.bones[bone].p.includes(p.n)?HID:[128,132,138,255];
  /* ---------- the page ---------- */
  const GROUP=[['Skull',['Skull base','Frontal bone','Temporal bone','Occipital bone','Sphenoid bone','Ethmoid bone','Maxilla','Mandible']],['Spine and chest',['Axis (C2)','Cervical vertebra','Thoracic vertebra','Lumbar vertebra','Sacrum','Rib','Sternum']],['Arm',['Clavicle','Scapula','Humerus','Radius','Ulna']],['Leg',['Hip bone','Femur','Tibia','Fibula','Calcaneus']]];
  let want_=null;
  async function open(){
    const go=want_;want_=null;if(!D){panel.innerHTML='<h2>Bone markings</h2><p role="status">Loading the detailed bones (once)…</p>';try{await load()}catch(e){console.error(e);if(view==='marks')panel.innerHTML='<h2>Bone markings</h2><p>The bones could not be loaded. Connect to the internet and open this page again.</p>';return}if(view!=='marks')return}
    if(go)return page(go[0],go[1]);list()}
  function list(){
    hide();frameRegion('all');const n=b=>D.marks.filter(m=>m.b===b).length;
    panel.innerHTML='<h2>Bone markings</h2><p>Pick a bone. You see it alone, like a loose bone in the lab.</p>'+GROUP.map(([g,L])=>`<h3>${g}</h3><div class="tiles">${L.map(b=>`<button class="tile" data-b="${esc(b)}"><span>${esc(b)}<small>${n(b)} marking${n(b)>1?'s':''}</small></span></button>`).join('')}</div>`).join('')+'<p class="note">Most positions come from the open Z-Anatomy atlas. The rest were placed by hand on the same bones. No clinician has reviewed them.</p>';
    panel.scrollTop=0;panel.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>page(b.dataset.b))}
  function page(b,name){
    const L=Classes.marks().filter(x=>get(x.n)?.b===b);cur=name||null;
    panel.innerHTML=`<div class="row"><button class="btn small" id="mkBack">← All bones</button></div><h2 style="margin-top:14px">${esc(b)}</h2><div id="mkFact" class="ref" role="status" style="min-height:62px;box-sizing:border-box">Tap a marking to see it on the bone.</div><div id="mkList">${L.map(x=>`<button class="btn opt" data-m="${esc(x.n)}" aria-pressed="false">${esc(x.n)}</button>`).join('')}</div><div class="row" style="margin-top:14px"><button class="btn primary" id="mkQuiz">Quiz me on this bone</button><button class="btn" id="mkWhole">Show on the skeleton</button></div>`;
    panel.scrollTop=0;whole=false;const pick=n=>{cur=n;const x=L.find(x=>x.n===n);panel.querySelectorAll('[data-m]').forEach(q=>q.setAttribute('aria-pressed',q.dataset.m===n));$('mkFact').innerHTML=`<b>${esc(n)}</b><br>${esc(x.fact)}`;show(b,get(n))};
    panel.querySelectorAll('[data-m]').forEach(q=>q.onclick=()=>pick(q.dataset.m));$('mkBack').onclick=list;$('mkWhole').onclick=()=>{whole=!whole;$('mkWhole').textContent=whole?'Show the bone alone':'Show on the skeleton';recolor();aim()};
    $('mkQuiz').onclick=()=>{setView('class');Classes.quiz([{0:'',1:b,2:['bone:'+b],all:true}],()=>go(b))};
    if(name)pick(name);else show(b)}
  function go(b,n){want_=[b,n];setView('marks')}
  /** Which sharp bone stands for a bone of the main body. */
  const of=n=>{const s=n.toLowerCase();for(const[k,re]of[['Frontal bone',/^frontal bone/],['Temporal bone',/temporal bone/],['Occipital bone',/occipital bone/],['Sphenoid bone',/sphenoid/],['Ethmoid bone',/ethmoid/],['Maxilla',/maxilla/],['Mandible',/^mandible/],['Axis (C2)',/^axis/],['Cervical vertebra',/cervical vertebra/],['Thoracic vertebra',/thoracic vertebra/],['Lumbar vertebra',/lumbar vertebra/],['Sacrum',/^sacrum/],['Rib',/ rib$/],['Sternum',/manubrium|body of sternum|xiphoid/],['Clavicle',/clavicle/],['Scapula',/scapula/],['Humerus',/humerus/],['Radius',/radius/],['Ulna',/ulna/],['Hip bone',/hip bone/],['Femur',/femur/],['Tibia',/tibia/],['Fibula',/fibula/],['Calcaneus',/calcaneus/]])if(!/disk/.test(s)&&re.test(s))return k;return null};
  return{open,page,go,of,load,show,hide,draw,color,get,aim,get on(){return on()},get bone(){return bone},get data(){return D},get whole(){return whole},set whole(v){whole=v;recolor();aim()}}
})();

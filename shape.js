'use strict';
/* Shape: one body, many builds. A coarse 3D field says how far every point moves when the body changes sex, height, fat or muscle.
   The graphics card samples it for every structure, so skin, muscle, nerve and organ stay in step. at() is the same sum on the processor. */
const Shape=(()=>{
  const GLSL=`uniform highp sampler3D sfA; uniform highp sampler3D sfB; uniform vec3 sfLo; uniform vec3 sfSz; uniform float sfOn;
vec3 shape(vec3 q,bool skin){ if(sfOn<.5) return q; vec3 u=(q-sfLo)/sfSz; vec3 d=texture(sfA,u).xyz; if(skin) d+=texture(sfB,u).xyz; return q+d; }`;
  const UNI=['sfA','sfB','sfLo','sfSz','sfOn'];
  let F=null,ta=null,tb=null,on=0,A=null,Bf=null,w={};
  const mk=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_3D,k,v);return t};
  function init(){ta=mk();gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA16F,1,1,1,0,gl.RGBA,gl.FLOAT,new Float32Array(4));tb=mk();gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA16F,1,1,1,0,gl.RGBA,gl.FLOAT,new Float32Array(4))}
  function uniforms(U){if(!ta)init();gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_3D,ta);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_3D,tb);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(U.sfA,4);gl.uniform1i(U.sfB,5);gl.uniform1f(U.sfOn,on);gl.uniform3fv(U.sfLo,F?F.lo:[0,0,0]);gl.uniform3fv(U.sfSz,F?F.sz:[1,1,1])}
  /* fields: {lo, sz, n:[nx,ny,nz], modes:{name:{a:Float32Array, b:Float32Array}}}; set({name: weight}) mixes them */
  function setData(f){F=f}
  let job=null;const load=()=>job??=(async()=>{const[j,u]=await Promise.all([fetch('shape.json').then(r=>r.json()),gunzipFetch('shape.bin')]),d=new Int16Array(u.slice(0,u.length&~1).buffer),N=j.n[0]*j.n[1]*j.n[2]*3,modes={};j.modes.forEach((m,i)=>{const f=o=>{const a=new Float32Array(N);for(let k=0;k<N;k++)a[k]=d[o+k]/10;return a};modes[m]={a:f(i*2*N),b:f((i*2+1)*N)}});F={lo:j.lo,sz:j.sz,n:j.n,modes,skin:d.slice(j.modes.length*2*N,j.modes.length*2*N+j.nskin*3),skinN:new Int8Array(u.slice((j.modes.length*2*N+j.nskin*3)*2).buffer),move:j.move};return F})().catch(e=>{job=null;throw e})
  function set(weights){w=weights;const[nx,ny,nz]=F.n,N=nx*ny*nz;A=new Float32Array(N*4);Bf=new Float32Array(N*4);on=0;
    for(const[k,v]of Object.entries(weights)){const m=F.modes[k];if(!v||!m)continue;on=1;for(let i=0;i<N;i++)for(let j=0;j<3;j++){A[i*4+j]+=v*m.a[i*3+j];Bf[i*4+j]+=v*m.b[i*3+j]}}
    if(!ta)init();for(const[t,d]of[[ta,A],[tb,Bf]]){gl.bindTexture(gl.TEXTURE_3D,t);gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA16F,nx,ny,nz,0,gl.RGBA,gl.FLOAT,d)}dirty=true}
  function at(q,skin=false){if(!on)return q.slice();const n=F.n,g=q.map((v,i)=>Math.max(0,Math.min(n[i]-1,(v-F.lo[i])/F.sz[i]*n[i]-.5))),i0=g.map(Math.floor),f=g.map((v,i)=>v-i0[i]),r=[0,0,0];
    for(let c=0;c<8;c++){const o=[c&1,c>>1&1,c>>2&1],k=i0.map((v,i)=>Math.min(n[i]-1,v+o[i])),wt=o.reduce((a,x,i)=>a*(x?f[i]:1-f[i]),1),p=(k[0]+n[0]*(k[1]+n[1]*k[2]))*4;for(let j=0;j<3;j++)r[j]+=wt*(A[p+j]+(skin?Bf[p+j]:0))}return q.map((v,i)=>v+r[i])}
  return{load,get F(){return F},GLSL,UNI,uniforms,setData,set,at,get on(){return on},get weights(){return w}}
})();

/* Body: the person on the table. Sex swaps in a real scanned female frame; the other dials mix builds on top of it. */
const Body=(()=>{
  let st={sex:'m',fat:0,muscle:0,age:0};const FULL={fat:1,thin:1.15,muscle:1.5,old:1.1};
  const label=()=>{const a=[];if(st.fat>.15)a.push(st.fat>.6?'heavy':'fuller');if(st.fat<-.15)a.push('lean');if(st.muscle>.15)a.push('muscular');if(st.age>.3)a.push('older');return(st.sex==='f'?'Female':'Male')+(a.length?', '+a.join(', '):'')};
  async function set(n){Object.assign(st,n);const plain=st.sex==='m'&&!st.fat&&!st.muscle&&!st.age;if(!plain)await Shape.load();if(Shape.F)Shape.set({female:st.sex==='f'?1:0,fat:Math.max(0,st.fat)*FULL.fat,thin:Math.max(0,-st.fat)*FULL.thin,muscle:st.muscle*FULL.muscle,old:st.age*FULL.old});
    if(st.sex==='f'){await Life.load();await Skin.female()}Life.paint();recolor();dirty=true}
  /* Female organs and pelvis must show even outside the Organs view, so the frame is never left with a gap. */
  const PRE=[['Average',{fat:0,muscle:0,age:0}],['Lean',{fat:-.8,muscle:0,age:0}],['Athletic',{fat:-.25,muscle:1,age:0}],['Heavy',{fat:1,muscle:0,age:0}],['Older',{fat:.2,muscle:0,age:1}]];
  function panelBody(){Skin.plain(true);
    panel.innerHTML=`<h2>Whose body?</h2><p class="note">Muscles, nerves, vessels and organs move together. Every tool works on the body you choose.</p><div class="row"><span class="chip ${st.sex==='m'?'on':''}" data-sex="m" role="button">Male</span><span class="chip ${st.sex==='f'?'on':''}" data-sex="f" role="button">Female</span></div><div class="row" style="margin-top:10px">${PRE.map(([l],i)=>`<span class="chip" data-pre="${i}" role="button">${l}</span>`).join('')}</div>
      <label class="rng">Fat<input type="range" id="bF" min="-100" max="100" value="${st.fat*100}"></label><label class="rng">Muscle<input type="range" id="bM" min="0" max="100" value="${st.muscle*100}"></label><label class="rng">Age<input type="range" id="bA" min="0" max="100" value="${st.age*100}"></label><div class="row" style="margin-top:12px"><button class="btn primary" id="bGo">Use this body</button><button class="btn" id="bSkin">See inside</button></div>
      <p class="note">The female frame, pelvis, breasts and reproductive organs come from the Visible Human Female scan (HuBMAP CCF, CC BY 4.0). Her muscles and nerves are the atlas ones refitted to it. Fat, muscle and age use average body shapes from MakeHuman (CC0), so they show the pattern, not one patient. To see a real patient, open a scan.</p>`;
    const go=n=>set(n).then(panelBody);panel.querySelectorAll('[data-sex]').forEach(b=>b.onclick=()=>go({sex:b.dataset.sex}));panel.querySelectorAll('[data-pre]').forEach(b=>b.onclick=()=>go(PRE[+b.dataset.pre][1]));
    for(const[id,k]of[['bF','fat'],['bM','muscle'],['bA','age']])$(id).oninput=e=>{const v=+e.target.value/100;clearTimeout(set.t);set.t=setTimeout(()=>set({[k]:Math.abs(v)<.06?0:v}),30)};
    $('bGo').onclick=()=>{Skin.plain(false);open_=false;setView('explore')};$('bSkin').onclick=()=>{Skin.plain(!Skin.isPlain());$('bSkin').textContent=Skin.isPlain()?'See inside':'Show skin'}}
  let open_=false;
  async function open(){if(view!=='explore')setView('explore');open_=true;await Skin.load();frameRegion('all');panelBody()}
  return{open,set,label,get female(){return st.sex==='f'},get state(){return{...st}},get isOpen(){return open_},close(){open_=false}}
})();

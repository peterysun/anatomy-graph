'use strict';
/* Life: the inside of the body, alive. Heart, vessels, airways and organs (BodyParts3D, CC BY 4.0) with a blood-flow tree worked out in build/life.py.
   Each artery vertex carries its distance from the heart and its number in one tree. A block is a pair of numbers, and everything inside that range loses its blood. */
const Life=(()=>{
  const VS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in uint aI; layout(location=4) in uint aK; layout(location=5) in float aD; layout(location=6) in uint aE;
uniform mat4 VP; uniform vec3 lo; uniform float sc; uniform float t; uniform vec3 hc; uniform uvec2 cut[4]; uniform float beat; uniform mat4 Jt;
SHAPE
out vec3 w; out vec3 n; out vec4 col; flat out uint pid; flat out uint kind; out float dead; out float wave;
float bump(float x,float a,float b){return smoothstep(a,a+.06,x)*(1.-smoothstep(b,b+.16,x));}
void main(){ vec3 q=lo+aP*sc; uint k=aK&15u; float dn=0.; for(int i=0;i<4;i++) if(cut[i].y>cut[i].x&&aE!=4294967295u&&aE>=cut[i].x&&aE<cut[i].y) dn=1.;
  float ph=fract(t); wave=0.;
  if((aK&16u)!=0u){ float atr=smoothstep(8.,30.,q.z-hc.z+(q.y-hc.y)*.35); float s=mix(bump(ph,.12,.42),bump(fract(ph+.02),0.,.09),atr)*beat*(1.-dn*.75); q=mix(q,hc+vec3(0,0,-8),s*mix(.085,.05,atr)); }
  if(k==0u){ float x=fract(ph-aD/900.); wave=(1.-dn)*(smoothstep(0.,.05,x)*(1.-smoothstep(.05,.34,x)))*beat; q+=normalize(aN)*wave*.4; }
  if((aK&32u)==0u) q=shape(q,false); w=(Jt*vec4(q,1.)).xyz; n=mat3(Jt)*aN; col=aC; pid=aI; kind=k; dead=dn; gl_Position=VP*vec4(w,1.); }`;
  const FS=`#version 300 es
precision highp float; in vec3 w; in vec3 n; in vec4 col; flat in uint pid; flat in uint kind; in float dead; in float wave;
uniform vec3 eye; uniform vec3 ld; uniform int mode; uniform float isch; uniform float al; out vec4 O;
void main(){ if(col.a<.01) discard; if(mode==1){O=vec4(float(pid&255u),float(pid>>8u),255.,255.)/255.;return;}
  vec3 N=normalize(n),V=normalize(eye-w); if(dot(N,V)<0.) N=-N; vec2 R2=vec2(-ld.y,ld.x); vec3 K=normalize(vec3(.35*R2+.55*ld.xy,.75*ld.z)),H=normalize(K+V),Fl=normalize(vec3(-.6*R2+.2*ld.xy,.25*ld.z));
  vec3 b=col.rgb; vec3 pale=mix(b,vec3(.78,.74,.72),.72), dusk=vec3(.27,.17,.29); vec3 gone=mix(pale,dusk,isch); if(kind==0u) gone=mix(b*.4,vec3(.16,.11,.15),.75);
  b=mix(b,gone,smoothstep(.35,.65,dead)); 
  float k=max(dot(N,K),0.),f=max(dot(N,Fl),0.),up=N.z*.5+.5,fr=pow(1.-max(dot(N,V),0.),3.);
  vec3 c=b*(mix(vec3(.2,.18,.19),vec3(.36,.34,.33),up)+vec3(1.,.95,.9)*k*.95+vec3(.5,.55,.65)*f*.3)+vec3(.3)*pow(max(dot(N,H),0.),38.)*(1.-.5*dead)+b*vec3(.8,.35,.3)*fr*.35; c+=vec3(1.,.42,.3)*wave*.42;
  O=vec4(clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.),al); }`;
  const KIND=['artery','vein','lungart','heart','airway','organ'];
  let D=null,B=null,prog=null,U={},on=false,cuts=[],t0=performance.now(),mins=0,shown={artery:true,vein:false,organ:true,airway:true,heart:true},only=null,hid=new Set(),selK=-1,loading=null,brain=false,ghost=null,mates=null;
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const COL=(p)=>{const n=p.n.toLowerCase();if(p.s==='fbone')return[230,220,200];if(p.s==='lung')return[226,150,150];if(p.s==='artery'||p.s==='artery2')return[204,34,40];if(p.s==='vein'||p.s==='vein2')return[62,92,168];if(p.s==='lungart')return[84,104,176];
    if(p.s==='heart')return/cusp|leaflet/.test(n)?[236,214,190]:/papillary/.test(n)?[206,104,88]:/atrium/.test(n)?[176,72,66]:[186,52,48];
    if(p.s==='airway')return/cartilage|epiglottis/.test(n)?[214,222,214]:/ligament|membrane|conus/.test(n)?[228,214,190]:/lung/.test(n)?[222,150,146]:[190,208,206];
    const m=[[/gallbladder|biliary|hepatic duct|cystic|duct of caudate/,[92,146,74]],[/liver/,[136,58,46]],[/pancrea/,[226,184,120]],[/spleen/,[112,46,72]],[/stomach/,[222,142,124]],[/esophagus/,[204,132,118]],[/duodenum/,[226,164,120]],[/jejunum/,[230,158,142]],[/ileum/,[218,140,130]],[/colon|rectum|ileocecal|appendix/,[196,136,104]],[/kidney/,[150,62,54]],[/adrenal/,[230,186,84]],[/ureter|urethra/,[226,206,150]],[/bladder/,[222,178,150]],[/thymus/,[222,190,168]],[/gland/,[226,170,140]],[/tongue/,[204,102,104]],[/testis|epididymis|prostate|seminal|deferent|ovar|uter|tube|vagina|cervix/,[216,162,150]]].find(x=>x[0].test(n));return m?m[1]:[214,166,150]};
  async function load(){
    if(D)return D;return loading??=(async()=>{
      const[j,buf]=await Promise.all([fetch('life.json').then(r=>r.json()),gunzipFetch('life.bin')]);const b=buf.buffer.byteLength===buf.byteLength&&!buf.byteOffset?buf.buffer:buf.slice().buffer,n=j.nv;let o=0;const take=(T,c)=>{const a=new T(b,o,c);o+=a.byteLength;return a};
      const g={pos:take(Uint16Array,n*3),nor:take(Int8Array,n*3),flag:take(Uint8Array,n)};if(o%2)o++;try{g.dist=take(Uint16Array,n);g.pid=take(Uint16Array,n)}catch(e){throw e}o+=(4-o%4)%4;g.feed=take(Uint32Array,n);g.last=take(Uint32Array,n);g.idx=take(Uint32Array,j.ni);g.brain=take(Uint32Array,j.nneuro);g.skin=take(Uint32Array,j.nskin);
      j.g=g;j.count={};j.parts.forEach((p,k)=>{p.k=k});for(let i=0;i<n;i++){const p=j.parts[g.pid[i]];p.v0??=i;p.v1=i+1}
      prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS.replace('SHAPE',Shape.GLSL)));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw gl.getProgramInfoLog(prog);
      for(const k of['VP','lo','sc','t','hc','cut','beat','eye','ld','mode','isch','al','Jt',...Shape.UNI])U[k]=gl.getUniformLocation(prog,k);
      const ids=new Uint16Array(n);for(let i=0;i<n;i++)ids[i]=30001+g.pid[i];B={col:new Uint8Array(n*4)};
      B.vao=gl.createVertexArray();gl.bindVertexArray(B.vao);const vb=(d,l,s,T,nm,int)=>{const x=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,x);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);gl.enableVertexAttribArray(l);int?gl.vertexAttribIPointer(l,s,T,0,0):gl.vertexAttribPointer(l,s,T,nm,0,0);return x};
      vb(g.pos,0,3,gl.UNSIGNED_SHORT,true);vb(g.nor,1,3,gl.BYTE,true);B.cb=vb(B.col,2,4,gl.UNSIGNED_BYTE,true);vb(ids,3,1,gl.UNSIGNED_SHORT,false,true);vb(g.flag,4,1,gl.UNSIGNED_BYTE,false,true);vb(g.dist,5,1,gl.UNSIGNED_SHORT,false);vb(g.feed,6,1,gl.UNSIGNED_INT,false,true);
      const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,g.idx,gl.STATIC_DRAW);gl.bindVertexArray(null);D=j;return D})()}
  const sexOk=p=>!p.sex||p.sex===(Body.female?'f':'m');
  const visible=p=>sexOk(p)&&(p.s==='fbone'?true:only?only(p):shown[p.s==='lungart'?'airway':p.s]&&!hid.has(p.n));
  function paint(){if(!D)return;const c=B.col;for(const p of D.parts){const v=visible(p),k=selK===p.k||mates?.has(p.k)?SEL:COL(p),a=v?255:0;for(let i=p.v0;i<p.v1;i++){c[i*4]=k[0];c[i*4+1]=k[1];c[i*4+2]=k[2];c[i*4+3]=a}}
    B.spans=spans(D.parts,visible);gl.bindBuffer(gl.ARRAY_BUFFER,B.cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,c);dirty=true}
  let deep=null;
  /** The surface of the brain, or with a list of names the deep parts instead (cortex away, those parts in color). */
  async function brainOn(v,names,lean){brain=v;const key=names?names.join()+(lean?'|lean':''):'';if(!v||(B.bvao&&deep===key))return;await loadNeuro();if(B.bvao)gl.deleteVertexArray(B.bvao);deep=key;const x=NEU.src,b=gl.createVertexArray();gl.bindVertexArray(b);const vb=(d,l,s,T,nm,int)=>{gl.bindBuffer(gl.ARRAY_BUFFER,d.byteLength!==undefined?(()=>{const q=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,q);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return q})():d);gl.enableVertexAttribArray(l);int?gl.vertexAttribIPointer(l,s,T,0,0):gl.vertexAttribPointer(l,s,T,nm,0,0)};
    const c=new Uint8Array(NJ.nv*4);NJ.parts.forEach(p=>{const pick=names?.includes(p.n),show=lean?pick||['cbl','stem'].includes(p.k):names?pick||['cbl','stem'].includes(p.k)||/caudate|putamen|thalamus$|ventricle|corpus callosum|optic|pituitary|hippocampus/i.test(p.n):['cortex','cbl','stem'].includes(p.k),k=pick?(lean?SEL:[232,96,72]):names?[190,178,170]:NCOL[p.k]||NCOL.nucleus;for(let i=p.v[0];i<p.v[0]+p.v[1];i++)c.set([k[0],k[1],k[2],show?255:0],i*4)});const kind=new Uint8Array(NJ.nv).fill(5);
    vb(x.pos,0,3,gl.UNSIGNED_SHORT,true);vb(x.nor,1,3,gl.BYTE,true);vb(c,2,4,gl.UNSIGNED_BYTE,true);vb(x.ids,3,1,gl.UNSIGNED_SHORT,false,true);vb(kind,4,1,gl.UNSIGNED_BYTE,false,true);vb(D.g.brain,6,1,gl.UNSIGNED_INT,false,true);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,NEU.ib);gl.bindVertexArray(null);B.bvao=b;dirty=true}
  function draw(mode){
    if(!on||!D)return;gl.useProgram(prog);gl.uniformMatrix4fv(U.VP,false,VP);gl.uniform3fv(U.lo,D.lo);gl.uniform1f(U.sc,D.sc);gl.uniform3fv(U.eye,eye);gl.uniform1i(U.mode,mode);gl.uniform3f(U.ld,Math.sin(cam.yaw),-Math.cos(cam.yaw),Math.max(-1,Math.min(1,(cam.pitch+.6)*4)));gl.uniformMatrix4fv(U.Jt,false,Move.J.subarray?Move.J.subarray(0,16):Move.J.slice(0,16));Shape.uniforms(U);
    gl.uniform1f(U.t,(performance.now()-t0)/1000*(62/60));gl.uniform3fv(U.hc,D.heart);gl.uniform1f(U.beat,still.matches||mode===1?0:1);gl.uniform1f(U.isch,Math.min(1,mins>0?.35+.65*Math.min(1,Math.log10(1+mins)/2.4):.1));gl.uniform1f(U.al,1);
    const u=new Uint32Array(8);cuts.slice(0,4).forEach((c,i)=>{u[i*2]=c.lo;u[i*2+1]=c.hi});gl.uniform2uiv(U.cut,u);
    gl.vertexAttrib1f(5,0);gl.vertexAttribI4ui(6,4294967295,0,0,0);gl.bindVertexArray(B.vao);for(const[a,n]of B.spans||[[0,D.g.idx.length]])gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,a*4);
    if(brain&&B.bvao){gl.uniform3fv(U.lo,P.lo);gl.uniform1f(U.sc,P.sc);gl.bindVertexArray(B.bvao);gl.drawElements(gl.TRIANGLES,NEU.ni,gl.UNSIGNED_INT,0)}
    if(mode===0&&selK>=0&&visible(D.parts[selK])){gl.bindVertexArray(B.vao);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1f(U.al,.78);gl.uniform3fv(U.lo,D.lo);gl.uniform1f(U.sc,D.sc);const k=D.parts[selK];for(const p of D.parts)if(p===k||(mates&&mates.has(p.k)))gl.drawElements(gl.TRIANGLES,p.i[1],gl.UNSIGNED_INT,p.i[0]*4);gl.disable(gl.BLEND)}
    gl.bindVertexArray(null);gl.vertexAttrib1f(6,0);gl.vertexAttrib3f(5,0,0,0);gl.vertexAttrib1f(4,0);gl.useProgram(MAINPROG)}
  let lastF=0;const tick=now=>{if(!on||still.matches||document.hidden)return false;if(now-lastF<28)return false;lastF=now;return true};
  /* ---- names, sides and blocks ---- */
  const nice=n=>n.replace(/^Trunk of (.*)$/,'$1').replace(/^Set of /,'').replace(/anterior interventricular branch of left coronary artery/i,'left anterior descending artery').replace(/Posterior interventricular branch of right coronary artery/i,'Posterior descending artery').replace(/^Sphenoid part of (left|right) middle cerebral artery/i,'$1 middle cerebral artery').replace(/^Precommunicating part of (left|right) posterior cerebral artery/i,'$1 posterior cerebral artery').replace(/^./,c=>c.toUpperCase());
  const short=n=>nice(n).toLowerCase().replace(/^(left|right) /,'').replace(/ of (left|right) /,' of ');
  const part=n=>D.parts.find(p=>p.n===n);
  function block(name){const p=part(name);if(!p?.cut)return null;cuts=[{lo:p.cut[0],hi:p.cut[1],name:p.n,at:p.cut[2]}];return cuts[0]}
  /** Block an artery at the exact spot tapped: only what lies past it is lost. */
  function blockAt(k,pt){const p=D.parts[k];if(!p?.cut)return null;let b=-1,bd=1e9;const g=D.g;for(let i=p.v0;i<p.v1;i++){let d=0;for(let j=0;j<3;j++)d+=(D.lo[j]+g.pos[i*3+j]/65535*D.sc-pt[j])**2;if(d<bd){bd=d;b=i}}
    cuts=[{lo:g.feed[b],hi:g.last[b],name:p.n,at:g.dist[b],spot:true}];return cuts[0]}
  const inCut=e=>e!==4294967295&&cuts.some(c=>e>=c.lo&&e<c.hi);
  function effects(){ // share of every organ and brain area past the block
    if(!cuts.length)return{organs:[],brain:[],vessels:[]};const g=D.g,o={};
    for(const p of D.parts){if(p.s==='artery'||!p.fed)continue;let c=0;for(let i=p.v0;i<p.v1;i++)if(inCut(g.feed[i]))c++;const n=group(p.n),x=o[n]??=[0,0];x[0]+=c;x[1]+=p.v1-p.v0}
    const br=NJ?NJ.parts.filter(p=>p.k==='cortex'||/^(pons|midbrain|cerebellum|medulla oblongata)$/i.test(p.n)).map(p=>{let c=0;for(let i=p.v[0];i<p.v[0]+p.v[1];i++)if(inCut(g.brain[i]))c++;return[p.n,c/p.v[1]]}).filter(x=>x[1]>.04).sort((a,b)=>b[1]-a[1]):[];
    return{organs:Object.entries(o).map(([n,x])=>[n,x[0]/x[1]]).filter(x=>x[1]>.02).sort((a,b)=>b[1]-a[1]),brain:br,vessels:D.parts.filter(p=>p.cut&&cuts.some(c=>p.cut[0]>=c.lo&&p.cut[0]<c.hi))}}
  const sideless=0,group=n=>{const s=n.toLowerCase();return/wall of ventricle|papillary/.test(s)?'Heart: ventricles':/wall of (left|right) atrium/.test(s)?'Heart: '+s.match(/left|right/)[0]+' atrium':/cusp|leaflet/.test(s)?'Heart valves':/biliary|hepatic duct|cystic duct|duct of caudate/.test(s)?'Bile ducts':/liver/.test(s)?'Liver':/pancrea/.test(s)?'Pancreas':/jejunum/.test(s)?'Jejunum':/ileum/.test(s)?'Ileum':cap(s)};
  return{load,draw,paint,block,blockAt,effects,brainOn,nice,short,group,part,inCut,tick,
    get on(){return on},set on(v){on=v;dirty=true},get data(){return D},get cuts(){return cuts},set cuts(v){cuts=v;dirty=true},get shown(){return shown},get sel(){return selK},set sel(v){selK=v;mates=null;paint()},set mates(v){mates=v;paint()},sexOk,set only(f){only=f;paint()},set mins(v){mins=v;dirty=true},get mins(){return mins},hid,color:COL}
})();

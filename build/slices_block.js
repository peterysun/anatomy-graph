/* ===================== SLICES: real cross-sections synced with the 3D body =====================
   Visible Human Male, Segmented Inner Organs (VOXEL-MAN, CC BY 4.0): CT + cryosection photo + 180 labels, 2 mm voxels,
   neck to upper thigh. Loaded only when the tab opens. Volumes are (Z,Y,X): Z head->feet, Y posterior->anterior, X patient right->left. */
let SJ=null,SV=null,SL={plane:'axial',mod:'ct',win:'soft',lab:false,z:180,y:80,x:143,pick:0,quiz:null};
const WIN={soft:[52,122],bone:[95,255],lung:[0,110]};
async function gunzipFetch(u){const b=await(await fetch(u)).arrayBuffer(),u8=new Uint8Array(b);
  return(u8[0]===0x1f&&u8[1]===0x8b)?new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()):u8}
async function loadSlices(note){if(SV)return SV;SJ=await fetch('slices.json').then(r=>r.json());const[X,Y,Z]=SJ.size;
  note('CT and labels…');const[ct,lab]=await Promise.all([gunzipFetch('ct.bin'),gunzipFetch('lab.bin')]);
  const ph=new Uint8Array(X*Y*Z*3),{n,per,nx}=SJ.photo,cvs=document.createElement('canvas'),cx=cvs.getContext('2d',{willReadFrequently:true});
  for(let i=0;i<n;i++){note(`Cryosection photos ${i+1}/${n}…`);const im=new Image();im.src=`photo_${String(i).padStart(2,'0')}.webp`;await im.decode();
    cvs.width=im.width;cvs.height=im.height;cx.drawImage(im,0,0);const d=cx.getImageData(0,0,im.width,im.height).data;
    for(let j=0;j<per;j++){const z=i*per+j;if(z>=Z)break;const r=Math.floor(j/nx),c=j%nx;
      for(let y=0;y<Y;y++){let s=((r*Y+y)*im.width+c*X)*4,o=((z*Y+y)*X)*3;for(let x=0;x<X;x++,s+=4,o+=3){ph[o]=d[s];ph[o+1]=d[s+1];ph[o+2]=d[s+2]}}}}
  // centroid of every label, for "jump to structure"
  const cen={},acc=new Float64Array(256*4);for(let z=0;z<Z;z++)for(let y=0;y<Y;y++)for(let x=0;x<X;x++){const l=lab[(z*Y+y)*X+x];if(l){const a=l*4;acc[a]+=z;acc[a+1]+=y;acc[a+2]+=x;acc[a+3]++}}
  for(let l=1;l<256;l++){const a=l*4;if(acc[a+3])cen[l]=[acc[a]/acc[a+3],acc[a+1]/acc[a+3],acc[a+2]/acc[a+3],acc[a+3]]}
  SV={ct,lab,ph,X,Y,Z,cen};return SV}
const vidx=(z,y,x)=>(z*SV.Y+y)*SV.X+x;
// atlas mm <-> voxel through the fitted affine ([z y x 1] (mm units of voxel*2) @ A = atlas mm)
function mmToVox(mm){const A=SJ.affine,M3=[A[0],A[1],A[2]],t=A[3],b=[mm[0]-t[0],mm[1]-t[1],mm[2]-t[2]];
  // solve v @ M3 = b  (3x3, Cramer)
  const m=M3,det=m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
  const T=[[m[0][0],m[1][0],m[2][0]],[m[0][1],m[1][1],m[2][1]],[m[0][2],m[1][2],m[2][2]]];  // v @ M3 = b  <=>  M3^T v^T = b^T
  const sol=k=>{const R=T.map((row,i)=>row.map((v,j)=>j===k?b[i]:v));return(R[0][0]*(R[1][1]*R[2][2]-R[1][2]*R[2][1])-R[0][1]*(R[1][0]*R[2][2]-R[1][2]*R[2][0])+R[0][2]*(R[1][0]*R[2][1]-R[1][1]*R[2][0]))/det};
  const f=SJ.mm;return[sol(0)/f,sol(1)/f,sol(2)/f]}
const clampV=v=>[Math.max(0,Math.min(SV.Z-1,Math.round(v[0]))),Math.max(0,Math.min(SV.Y-1,Math.round(v[1]))),Math.max(0,Math.min(SV.X-1,Math.round(v[2])))];
function labelOfPart(k){const p=P.parts[k];if(!p)return 0;for(const[l,v]of Object.entries(SJ.link)){if(v.m&&p.m===v.m&&(!v.side||v.side===p.side))return+l;if(v.bone&&p.n.toLowerCase()===v.bone)return+l;if(v.ar&&p.ar===v.ar)return+l}return 0}
function jumpToPart(k){const l=labelOfPart(k);let v;if(l&&SV.cen[l])v=SV.cen[l];else v=mmToVox(P.parts[k].c);[SL.z,SL.y,SL.x]=clampV(v);SL.pick=l||SV.lab[vidx(SL.z,SL.y,SL.x)]}
// a hashed colour per label for the overlay
const labCol=l=>[(l*97)%200+55,(l*57)%200+55,(l*151)%200+55];
function sliceImage(){const{X,Y,Z,ct,lab,ph}=SV,pl=SL.plane,W=pl==='sagittal'?Y:X,H=pl==='axial'?Y:Z,img=new ImageData(W,H),d=img.data,[w0,w1]=WIN[SL.win];
  const hl=SL.quiz?SL.quiz.l:SL.pick;
  for(let r=0;r<H;r++)for(let c=0;c<W;c++){let z,y,x;
    if(pl==='axial'){z=SL.z;y=Y-1-r;x=c}else if(pl==='coronal'){z=r;y=SL.y;x=c}else{z=r;y=Y-1-c;x=SL.x}  // anterior up (axial) / left (sagittal)
    const i=vidx(z,y,x),o=(r*W+c)*4,l=lab[i];
    if(SL.mod==='ct'){const v=Math.max(0,Math.min(255,(ct[i]-w0)*255/(w1-w0)));d[o]=d[o+1]=d[o+2]=v}else{d[o]=ph[i*3];d[o+1]=ph[i*3+1];d[o+2]=ph[i*3+2]}
    if(SL.lab&&l&&!SL.quiz){const k=labCol(l);d[o]=d[o]*.55+k[0]*.45;d[o+1]=d[o+1]*.55+k[1]*.45;d[o+2]=d[o+2]*.55+k[2]*.45}
    if(hl&&l===hl){const edge=(()=>{const nb=pl==='axial'?[[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]:pl==='coronal'?[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]:[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]];
        return nb.some(([a,b,e])=>{const zz=z+a,yy=y+b,xx=x+e;return zz<0||yy<0||xx<0||zz>=Z||yy>=Y||xx>=X||lab[vidx(zz,yy,xx)]!==l})})();
      if(edge){d[o]=255;d[o+1]=220;d[o+2]=60}else if(!SL.quiz){d[o]=Math.min(255,d[o]*.7+90);d[o+1]=d[o+1]*.8+40}}
    d[o+3]=255}
  return img}
function drawSlice(){const cv2=$('slc');if(!cv2||!SV)return;const img=sliceImage();cv2.width=img.width;cv2.height=img.height;const cx=cv2.getContext('2d');cx.putImageData(img,0,0);
  if(!SL.quiz){cx.strokeStyle='rgba(120,200,255,.55)';cx.lineWidth=1;const pl=SL.plane;let px,py;
    if(pl==='axial'){px=SL.x;py=SV.Y-1-SL.y}else if(pl==='coronal'){px=SL.x;py=SL.z}else{px=SV.Y-1-SL.y;py=SL.z}
    cx.beginPath();cx.moveTo(px+.5,0);cx.lineTo(px+.5,img.height);cx.moveTo(0,py+.5);cx.lineTo(img.width,py+.5);cx.stroke()}
  const s=$('sls');if(s){s.max=SL.plane==='axial'?SV.Z-1:SL.plane==='coronal'?SV.Y-1:SV.X-1;s.value=SL.plane==='axial'?SL.z:SL.plane==='coronal'?SL.y:SL.x}
  const lv=$('slv');if(lv)lv.textContent=SL.plane==='axial'?`${SL.z*SJ.mm} mm below the top of the block`:SL.plane==='coronal'?`${(SV.Y-1-SL.y)*SJ.mm} mm from the front`:`${SL.x*SJ.mm} mm from the right side`}
function nearestVertebra(z){let best=null,bd=1e9;for(const[l,n]of Object.entries(SJ.names)){if(!/vertebra|sacrum/.test(n)||!SV.cen[l])continue;const d=Math.abs(SV.cen[l][0]-z);if(d<bd){bd=d;best=n}}return best}
function paintSlicePick(){HLB=new Set();apaint=()=>null;paint=()=>null;setXray([]);const v=SL.pick&&SJ.link[SL.pick];
  if(v){if(v.m){paint=m=>m===v.m?SEL:null;setXray([v.m])}else if(v.bone){const k=P.parts.findIndex(p=>p.n.toLowerCase()===v.bone);if(k>=0)HLB.add(k)}else if(v.ar){showArt=true;apaint=a=>a===v.ar?ARTH:ARTD}}recolor()}
async function renderSlices(){
  if(!SV){panel.innerHTML='<h2>Slices</h2><p class="note" id="sln">Loading real cross-sections (about 11 MB, once)…</p>';
    try{await loadSlices(t=>{const n=$('sln');if(n)n.textContent='Loading '+t})}catch(e){panel.innerHTML='<h2>Slices</h2><p>The cross-sections could not be loaded.</p>';return}
    if(slicePend!=null){jumpToPart(slicePend);slicePend=null}}
  const q=SL.quiz;
  let h=`<h2>Slices</h2><p class="note">A real body (Visible Human Male), neck to upper thigh. Tap the slice to name a structure; tap the 3D body to jump there.</p>`+
    `<div class="row">${['axial','coronal','sagittal'].map(p=>`<span class="chip ${SL.plane===p?'on':''}" data-pl="${p}">${cap(p)}</span>`).join('')}</div>`+
    `<div class="row" style="margin-top:6px"><span class="chip ${SL.mod==='ct'?'on':''}" data-mo="ct">CT</span><span class="chip ${SL.mod==='photo'?'on':''}" data-mo="photo">Cryosection photo</span>`+
    (SL.mod==='ct'?['soft','bone','lung'].map(w=>`<span class="chip ${SL.win===w?'on':''}" data-wi="${w}">${{soft:'Soft tissue',bone:'Bone',lung:'Lung'}[w]}</span>`).join(''):'')+
    (q?'':`<span class="chip ${SL.lab?'on':''}" id="sll">Labels</span>`)+`</div>`+
    `<canvas id="slc" style="width:100%;image-rendering:auto;border-radius:10px;margin-top:8px;background:#000;cursor:crosshair"></canvas>`+
    `<input type="range" id="sls" min="0" style="width:100%"><div class="note" id="slv"></div>`;
  if(q){h+=`<h3>Mystery slice ${q.n?`· ${q.right}/${q.n}`:''}</h3><p class="big">Name the structure outlined in yellow.</p>`+q.opts.map(o=>`<button class="btn opt" data-sq="${o}">${esc(cap(SJ.names[o]))}</button>`).join('')+`<div id="sfb"></div>`+
     `<div class="row" style="margin-top:8px"><button class="btn small" id="sqx">Stop quiz</button></div>`}
  else{const nm=SL.pick?SJ.names[SL.pick]:'';h+=`<div id="sli">${nm?`<div class="fact"><b style="min-width:0">${esc(cap(nm))}</b>${SJ.link[SL.pick]?' <span class="note">highlighted on the 3D body</span>':' <span class="note">not in the 3D model yet</span>'}</div>`:''}<div class="note">Level: near ${esc(nearestVertebra(SL.z)||'—')}</div></div>`+
    `<div class="row" style="margin-top:8px"><button class="btn" id="sqs">Mystery slice quiz</button></div>`}
  h+=`<p class="note">${esc(SJ.credit)} The 3D model is a different person, so a jump from 3D lands on the matching structure or, if it is not labelled here, the nearest point (fitted on 50 shared bones, about 2 cm accuracy).</p>`;
  panel.innerHTML=h;drawSlice();if(!q)paintSlicePick();
  panel.querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>{SL.plane=b.dataset.pl;renderSlices()});
  panel.querySelectorAll('[data-mo]').forEach(b=>b.onclick=()=>{SL.mod=b.dataset.mo;renderSlices()});
  panel.querySelectorAll('[data-wi]').forEach(b=>b.onclick=()=>{SL.win=b.dataset.wi;renderSlices()});
  const ll=$('sll');if(ll)ll.onclick=()=>{SL.lab=!SL.lab;renderSlices()};
  $('sls').oninput=e=>{const v=+e.target.value;if(SL.plane==='axial')SL.z=v;else if(SL.plane==='coronal')SL.y=v;else SL.x=v;drawSlice();const i=$('sli');if(i)i.querySelector('.note:last-child').textContent='Level: near '+(nearestVertebra(SL.z)||'—')};
  $('slc').onclick=e=>{if(SL.quiz)return;const c=e.target,r=c.getBoundingClientRect(),px=Math.floor((e.clientX-r.left)/r.width*c.width),py=Math.floor((e.clientY-r.top)/r.height*c.height);
    if(SL.plane==='axial'){SL.x=px;SL.y=SV.Y-1-py}else if(SL.plane==='coronal'){SL.x=px;SL.z=py}else{SL.y=SV.Y-1-px;SL.z=py}
    SL.pick=SV.lab[vidx(SL.z,SL.y,SL.x)];renderSlices();const v=SL.pick&&SJ.link[SL.pick];if(v){const k=P.parts.findIndex(p=>(v.m&&p.m===v.m&&(!v.side||p.side===v.side))||(v.bone&&p.n.toLowerCase()===v.bone)||(v.ar&&p.ar===v.ar));if(k>=0)flyTo(P.parts[k].c,P.parts[k].r*.9)}};
  const qs=$('sqs');if(qs)qs.onclick=()=>{SL.quiz={n:0,right:0};nextMystery();renderSlices()};
  const qx=$('sqx');if(qx)qx.onclick=()=>{SL.quiz=null;renderSlices()};
  panel.querySelectorAll('[data-sq]').forEach(b=>b.onclick=()=>answerMystery(b))}
function nextMystery(){const q=SL.quiz,pool=SJ.pool.filter(l=>SV.cen[l]);const l=pool[Math.floor(Math.random()*pool.length)];
  // a random axial slice through the structure (not always the middle, so the shape varies)
  const zs=[];for(let z=0;z<SV.Z;z+=2){let n=0;for(let i=z*SV.X*SV.Y,e=i+SV.X*SV.Y;i<e;i+=3)if(SV.lab[i]===l)n++;if(n>12)zs.push(z)}
  SL.plane='axial';SL.z=zs.length?zs[Math.floor(Math.random()*zs.length)]:Math.round(SV.cen[l][0]);
  const here=new Set();for(let i=SL.z*SV.X*SV.Y,e=i+SV.X*SV.Y;i<e;i+=2){const v=SV.lab[i];if(v&&SJ.pool.includes(v))here.add(v)}here.delete(l);
  const others=shuffle([...here]).slice(0,3);while(others.length<3){const o=pool[Math.floor(Math.random()*pool.length)];if(o!==l&&!others.includes(o))others.push(o)}
  Object.assign(q,{l,opts:shuffle([l,...others]),done:false});paint=()=>null;HLB=new Set();setXray([]);recolor()}
function answerMystery(b){const q=SL.quiz;if(q.done)return;q.done=true;const ok=+b.dataset.sq===q.l;q.n++;if(ok)q.right++;
  S.mys=S.mys||{n:0,right:0};S.mys.n++;if(ok)S.mys.right++;save();
  panel.querySelectorAll('[data-sq]').forEach(x=>{if(+x.dataset.sq===q.l)x.classList.add('right');else if(x===b)x.classList.add('wrong')});
  SL.pick=q.l;paintSlicePick();const v=SJ.link[q.l];
  $('sfb').innerHTML=(ok?`<p style="color:var(--good)">Correct.</p>`:`<p style="color:var(--bad)">It is the ${esc(SJ.names[q.l])}.</p>`)+`<p class="note">Slice level: near ${esc(nearestVertebra(SL.z)||'—')}.${v?' Shown on the 3D body.':''}</p><div class="row"><button class="btn" id="sqn">Next slice</button></div>`;
  $('sqn').onclick=()=>{nextMystery();renderSlices()}}
let slicePend=null;

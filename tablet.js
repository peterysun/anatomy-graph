'use strict';
// Temporary motion mesh. Collapse vertices only within a part, never across labels.
const LOD={
  active:false,count:0,
  prepare(pos,idx,full){
    this.full=full;
    const cluster=()=>{
      const coarse=new Uint32Array(idx.length),remap=new Uint32Array(P.nv);
      const cells=new Map(),step=65535*5/P.sc;
      let count=0;
      for(const p of P.parts){
        const [v,n]=p.v,[offset,len]=p.i;
        cells.clear();
        for(let i=v;i<v+n;i++){
          const j=i*3;
          const key=Math.floor(pos[j]/step)*1048576+Math.floor(pos[j+1]/step)*1024+Math.floor(pos[j+2]/step);
          if(!cells.has(key))cells.set(key,i);
          remap[i]=cells.get(key);
        }
        const start=count;
        for(let i=offset;i<offset+len;i+=3){
          const a=remap[idx[i]],b=remap[idx[i+1]],c=remap[idx[i+2]];
          if(a!==b&&b!==c&&a!==c){coarse[count++]=a;coarse[count++]=b;coarse[count++]=c}
        }
        if(count-start<36){coarse.set(idx.subarray(offset,offset+len),start);count=start+len}
      }
      gl.bindVertexArray(null);this.buffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.buffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,coarse.subarray(0,count),gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);this.count=count;
    };
    requestAnimationFrame(()=>setTimeout(cluster,100));
  },
  draw(mode){
    this.active=!!(this.count&&mode===0&&ptr.size&&cam.dist>850);
    if(this.active)gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.buffer);
    if(this.active||!SPANS)gl.drawElements(gl.TRIANGLES,this.active?this.count:NI,gl.UNSIGNED_INT,0);else for(const[a,n]of SPANS)gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,a*4);
    if(this.active)gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.full);
  }
};
function setupTablet(){
  const guide=$('guide'),ink=$('ink'),clear=$('eraseInk');
  let stroke=null;
  function erase(){ink.replaceChildren();clear.hidden=true}
  clear.onclick=erase;
  guide.querySelectorAll('[data-tour]').forEach(b=>b.onclick=()=>{guide.close();setView(b.dataset.tour)});
  const xy=e=>e.clientX+','+e.clientY;
  cv.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='pen'){erase();return}
    e.stopImmediatePropagation();if(e.isTrusted)cv.setPointerCapture(e.pointerId);
    stroke={x:e.clientX,y:e.clientY,points:[xy(e)]};
  },true);
  cv.addEventListener('pointermove',e=>{
    if(!stroke||e.pointerType!=='pen')return;
    e.stopImmediatePropagation();
    if(!stroke.line&&Math.hypot(e.clientX-stroke.x,e.clientY-stroke.y)<6)return;
    if(!stroke.line){
      stroke.line=document.createElementNS('http://www.w3.org/2000/svg','polyline');
      ink.append(stroke.line);clear.hidden=false;
    }
    stroke.points.push(xy(e));stroke.line.setAttribute('points',stroke.points.join(' '));
  },true);
  cv.addEventListener('pointerup',e=>{
    if(e.pointerType!=='pen')return;
    e.stopImmediatePropagation();
    if(stroke&&!stroke.line)onTap(pick(e.clientX,e.clientY));
    stroke=null;
  },true);
  cv.addEventListener('pointercancel',()=>{stroke=null});
  cv.addEventListener('wheel',erase,{passive:true});
  window.addEventListener('resize',erase);
  $('top').addEventListener('click',erase);
  panel.addEventListener('click',erase);
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||$('load')||e.target.matches('input,select,textarea,[contenteditable]'))return;
    if(e.key==='?'){guide.showModal();return}
    if(e.key==='Escape'){erase();if(panel.classList.contains('expanded'))$('enlarge')?.click();return}
    const v=({e:'explore',c:'cut',n:'neuro',l:'localize',s:'slices',p:'progress',q:'quiz',d:'deck',m:'move',t:'practice'})[e.key.toLowerCase()];
    if(v){erase();setView(v)}
    if(e.key==='Enter'&&e.target.matches('[role=button]'))e.target.click();
  });
  new MutationObserver(()=>{
    panel.querySelectorAll('span.chip').forEach(x=>{x.setAttribute('role','button');x.tabIndex=0});
  }).observe(panel,{childList:true,subtree:true});
}

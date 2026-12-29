'use strict';
const SliceTools=(()=>{
  let plane=false;
  function leave(){
    plane=false;$('planeOverlay').style.display='none';panel.classList.remove('expanded');
  }
  function project(){
    const svg=$('planeOverlay');
    if(!plane||view!=='slices'||!SV||SL.quiz){svg.style.display='none';return}
    const {X,Y,Z}=SV;
    const corners=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>{
      const coords=SL.plane==='axial'?[SL.z,b*(Y-1),a*(X-1)]:SL.plane==='coronal'?[b*(Z-1),SL.y,a*(X-1)]:[b*(Z-1),a*(Y-1),SL.x];
      const mm=SJ.affine[3].map((v,i)=>v+coords.reduce((sum,t,j)=>sum+t*SJ.mm*SJ.affine[j][i],0));
      const clip=[0,1,3].map(i=>VP[i+12]+mm.reduce((s,v,j)=>s+v*VP[4*j+i],0));
      return clip[2]<=0?null:[innerWidth*(1+clip[0]/clip[2])/2,innerHeight*(1-clip[1]/clip[2])/2];
    });
    if(corners.some(v=>!v)){svg.style.display='none';return}
    svg.style.display='block';svg.firstElementChild.setAttribute('points',corners.map(p=>p.join(',')).join(' '));
  }
  function levels(){
    return Object.keys(SJ.names).map(Number).filter(l=>SV.cen[l]&&/^(cervical|thoracic|lumbar) vertebra/.test(SJ.names[l])).sort((a,b)=>SV.cen[a][0]-SV.cen[b][0]);
  }
  function move(value){
    if(SL.quiz)return;
    const range=$('sls');range.value=value;
    SL[({axial:'z',coronal:'y',sagittal:'x'})[SL.plane]]=+range.value;
    SL.pick=0;paintSlicePick();drawSlice();project();
    $('sli').textContent='Near '+nearestVertebra(SL.z)+' · Tap the image to identify a structure.';
  }
  function install(){
    const image=$('slc'),range=$('sls');
    range.setAttribute('aria-label','Slice position');
    image.setAttribute('aria-label','Cross-section. Scroll or slide two fingers to step through slices.');
    if(SL.quiz){
      range.disabled=true;panel.querySelectorAll('[data-pl],[data-mo],[data-wi]').forEach(x=>x.onclick=null);
      project();return;
    }
    panel.querySelector('h2').insertAdjacentHTML('afterend','<div class="row"><button class="btn small" id="enlarge">'+(panel.classList.contains('expanded')?'Exit full screen':'Full screen')+'</button><button class="btn small" id="plane3d">3D plane · '+(plane?'on':'off')+'</button></div>');
    $('enlarge').onclick=()=>{panel.classList.toggle('expanded');renderSlices();panel.scrollTop=0;dirty=true};
    $('plane3d').onclick=()=>{
      plane=!plane;
      if(plane){panel.classList.remove('expanded');frameRegion('all');anim0Yaw(.4)}
      renderSlices();dirty=true;
    };
    range.oninput=()=>move(range.value);
    image.onwheel=e=>{e.preventDefault();move(+range.value+Math.sign(e.deltaY))};
    let start=null;
    const center=e=>(e.touches[0].clientY+e.touches[1].clientY)/2;
    image.ontouchstart=e=>{if(e.touches.length===2){e.preventDefault();start=[center(e),+range.value]}};
    image.ontouchmove=e=>{if(start&&e.touches.length===2){e.preventDefault();move(start[1]+Math.round((center(e)-start[0])/6))}};
    image.ontouchend=image.ontouchcancel=()=>{start=null};
    if(SL.plane==='axial'){
      const ticks=levels().map(l=>'<button class="chip" data-level="'+l+'">'+SJ.names[l].split(' ').pop()+'</button>').join('');
      $('slv').insertAdjacentHTML('afterend','<div class="row" id="ruler">'+ticks+'</div>');
      panel.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>move(Math.round(SV.cen[b.dataset.level][0])));
    }
    $('sqs').textContent='Name structure';
    $('sqs').classList.add('small');
    $('sqs').insertAdjacentHTML('afterend','<button class="btn small" id="levelQuiz">Name level</button><button class="btn small" id="findQuiz">Find structure</button>');
    for(const [id,mode] of [['sqs','name'],['levelQuiz','level'],['findQuiz','find']]){
      $(id).onclick=()=>{SL.quiz={n:0,right:0,mode};nextMystery();renderSlices();imageTop()};
    }
    project();
  }
  function imageTop(){panel.scrollTop=Math.max(0,$('slc').offsetTop-40)}
  function levelQuestion(q){
    const ids=levels(),i=Math.floor(Math.random()*ids.length),l=ids[i];
    const start=Math.max(0,Math.min(ids.length-4,i-1));
    SL.plane='axial';SL.z=Math.round(SV.cen[l][0]);Object.assign(q,{l,opts:shuffle(ids.slice(start,start+4)),done:false});
    paint=()=>null;HLB=new Set();setXray([]);recolor();
  }
  return {install,leave,project,levelQuestion,imageTop};
})();

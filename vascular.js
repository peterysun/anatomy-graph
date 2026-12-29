'use strict';
// These are educational changes in topology, not new geometry or flow estimates.
const Vascular=(()=>{
  const scenarios={
    shared:{label:'Shared arch origin',block:'first arch opening',target:'left common carotid artery',
      change:'The left common carotid shares the first opening with the brachiocephalic artery. Compare an ostial block before they separate.',
      prevalence:'20% of 861 CT examinations',src:'https://pubmed.ncbi.nlm.nih.gov/20451016/',cite:'PMID 20451016'},
    aberrant:{label:'Aberrant right subclavian',block:'first arch opening',target:'right subclavian artery',
      change:'The right subclavian arises separately from the arch. In this example the right common carotid occupies the first opening.',
      prevalence:'1% pooled prevalence',src:'https://pubmed.ncbi.nlm.nih.gov/38394517/',cite:'PMID 38394517'},
    fetal:{label:'Complete fetal PCA',block:'basilar artery',target:'posterior cerebral artery',
      change:'For the modeled side, the posterior cerebral artery is supplied through the internal carotid system. The P1 connection is absent.',
      prevalence:'51 of 536 patients with ischemic stroke (9.5%)',src:'https://pubmed.ncbi.nlm.nih.gov/23577277/',cite:'PMID 23577277'},
    radialHigh:{label:'High radial origin',block:'brachial artery',target:'radial artery',
      change:'The radial artery branches from the axillary artery above the brachial block. Cross-connections at the elbow are omitted.',
      prevalence:'Axillary origin in 2 of 120 dissected limbs (1.67%)',src:'https://doi.org/10.1155/2018/1520929',cite:'Haładaj et al., 2018'}
  };
  let active='';
  function parents(base,key=active){
    const tree={...base,'first arch opening':'aortic arch','brachiocephalic artery':'first arch opening'};
    if(key==='shared')tree['left common carotid artery']='first arch opening';
    if(key==='aberrant'){
      delete tree['brachiocephalic artery'];
      tree['right common carotid artery']='first arch opening';
      tree['right subclavian artery']='aortic arch';
    }
    if(key==='fetal')tree['posterior cerebral artery']='internal carotid artery';
    if(key==='radialHigh')tree['radial artery']='axillary artery';
    return tree;
  }
  function controls(){
    let out='<h3>Compare a branching variant</h3>'+Object.entries(scenarios).map(([id,s])=>'<button class="btn small vascular" aria-pressed="'+(active===id)+'" data-vascular="'+id+'">'+esc(s.label)+'</button>').join(' ');
    if(active){
      const s=scenarios[active],base=downstream(s.block,''),changed=downstream(s.block);
      const state=set=>set.has(s.target)?'downstream':'outside this block';
      out+='<article class="dc" id="vascularEffect"><strong>'+esc(cap(s.block))+' blocked</strong><p>'+esc(s.change)+'</p><p class="ref">'+esc(cap(s.target))+'<br>Standard · '+state(base)+'<br>Variant · '+state(changed)+'</p><p class="note">'+esc(s.prevalence)+' · <a target="_blank" rel="noopener noreferrer" href="'+s.src+'">'+s.cite+'</a></p><p class="note">Branch model only. Meshes retain standard geometry. Side-specific arch and brain changes are vessel-level comparisons. No prediction of tissue survival.</p></article>';
    }
    return out;
  }
  function wire(){
    panel.querySelectorAll('[data-vascular]').forEach(b=>b.onclick=()=>{
      active=b.dataset.vascular===active?'':b.dataset.vascular;
      cutA=scenarios[active]?.block||null;
      if(active==='radialHigh')frameRegion('upper limb');
      renderCut();
      panel.scrollTop=0;
    });
  }
  return {parents,controls,wire,reset(){active=''}};
})();

'use strict';
/* Clinic: the tools a doctor or a student on placement reaches for. */
const Clinic=(()=>{
  function open(){setXray([]);npaint=()=>null;paint=()=>null;recolor();frameRegion('all');
    const go=(id,ic,t,d)=>`<button class="go" id="${id}"><span class="ic">${Shell.icon(ic)}</span><strong>${t}</strong><small>${d}</small><em></em></button>`;
    panel.innerHTML='<h2>Clinic</h2>'+go('clNeedle','clinic','Needle path','See every layer, its depth and what lies close')+go('clScan','scan','Open a CT or MRI','Your own file, in 3D and in slices, with measurements')+go('clBody','body','Change the body','Female or male, lean, heavy, muscular or older')+go('clPatient','patient','Examine a patient','Find a hidden injury with bedside tests');
    $('clNeedle').onclick=()=>setView('needle');$('clScan').onclick=()=>setView('scan');$('clBody').onclick=()=>Body.open();$('clPatient').onclick=()=>Shell.patient()}
  return{open}
})();

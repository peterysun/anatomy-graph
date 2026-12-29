'use strict';
/* Photos and scans of handwritten notes -> text the student has checked.
   A vision model on this Mac types out the page; it also makes words up when the writing is small or blurry,
   so no card is ever made from a page until the student has compared the typed text with the photo. */
const Photos=(()=>{
  const IMG=/\.(jpe?g|png|webp|heic|heif)$/i;
  const PROMPT=`This is part of a photo of a student's handwritten notes. Type out the handwriting exactly as written.
- One idea per line. If a line wraps, join it.
- Put "# " before a heading and "- " before a bullet point.
- Include every box and side column. Finish one before starting the next.
- Skip drawings, the labels on drawings, usernames and decoration.
- Keep the student's words, spelling and abbreviations. Do not correct, complete or add anything.
- Write [?] for a word that is unreadable or cut off at the edge.
Return only the typed text.`;
  async function open(file){                         // -> canvas, upright, at most 2400 px wide
    let b;try{b=await createImageBitmap(file,{imageOrientation:'from-image'})}
    catch{throw Error(/hei[cf]$/i.test(file.name)?'This browser can’t open HEIC photos. Use Safari, or open the photo in Preview and export it as JPEG.':'This picture could not be opened.')}
    const k=Math.min(1,2400/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();return c;
  }
  function turn(c){const o=document.createElement('canvas');o.width=c.height;o.height=c.width;const g=o.getContext('2d');g.translate(o.width,0);g.rotate(Math.PI/2);g.drawImage(c,0,0);return o}
  // whole pages made the model loop and skip boxes; overlapping bands read far better
  function bands(c){
    const w=Math.max(800,Math.min(1100,c.width*2)),k=w/c.width,H=c.height*k,n=Math.max(1,Math.min(4,Math.ceil(H/900))),h=n===1?H:H/(n-(n-1)*.12),out=[];
    for(let i=0;i<n;i++){const y=n===1?0:(H-h)*i/(n-1),o=document.createElement('canvas');o.width=Math.round(w);o.height=Math.round(h);const g=o.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,y/k,c.width,h/k,0,0,o.width,o.height);out.push(o.toDataURL('image/jpeg',.9).split(',')[1])}
    return out;
  }
  const key=l=>l.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  function looping(t){                               // the same line, or the same short run of lines, over and over
    const l=t.split('\n').map(key).filter(Boolean);for(let n=1;n<=4;n++){if(l.length<n*4)continue;const a=l.slice(-n).join('|');if([2,3,4].every(k=>l.slice(-n*k,-n*(k-1)).join('|')===a))return n*3}
    return 0;
  }
  const PAIR=/\s(?:-|–|—|=|→|->)\s|^\S+-\s|:/;
  function clean(t){
    t=t.replace(/<think>[\s\S]*?(<\/think>|$)/g,'').replace(/^```\w*$/gm,'').replace(/\*\*/g,'');let l=t.split('\n').map(x=>x.trim()).filter(Boolean);const n=looping(l.join('\n'))/3;if(n)while(l.length>=2*n&&l.slice(-n).map(key).join('|')===l.slice(-2*n,-n).map(key).join('|'))l=l.slice(0,-n);   // keep one copy of what it repeated
    l=l.map((x,i)=>/^- /.test(x)&&/^>/.test(l[i+1]||'')&&!PAIR.test(x.replace(/:$/,''))?'# '+x.slice(2).replace(/:$/,''):x);   // a bullet with its own sub-bullets is a heading
    l=l.map(x=>x.replace(/^[>•·*]\s*/,'- ').replace(/^#{2,}\s*/,'# ')).filter(x=>!/(^|\s)@\w+|^[#-]?\s*(ig|insta\w*|tiktok|snap)\s*:/i.test(x));
    const hs=l.filter(x=>x.startsWith('# ')).length;   // every line marked as a heading means none of them is
    if(l.length>3&&hs/l.length>.5)l=l.map(x=>x.startsWith('# ')&&(PAIR.test(x.slice(2).replace(/:$/,''))||x.slice(2,3)===x.slice(2,3).toLowerCase()||x.split(' ').length>6)?x.slice(2):x);
    const out=[];for(const x of l){const p=out.at(-1);if(p&&!p.startsWith('# ')&&/^[a-z&+]/.test(x)&&!PAIR.test(x)&&!/[.;?!]$/.test(p)&&key(p).split(' ').length>2)out[out.length-1]=p+' '+x;else out.push(x)}
    return out.join('\n');
  }
  function merge(parts){                             // bands overlap, so drop the second copy of a shared line
    let out=parts[0]?parts[0].split('\n'):[];
    for(const p of parts.slice(1)){const tail=out.slice(-14).map(x=>new Set(key(x).split(' '))),l=p.split('\n');
      l.forEach((x,i)=>{const w=key(x).split(' ').filter(Boolean);if(i<8&&!x.startsWith('# ')&&w.length&&tail.some(s=>w.filter(a=>s.has(a)).length/w.length>=.75))return;out.push(x)})}
    // the model sometimes types a box twice; the later copy sits under its own heading
    out=out.filter((x,i)=>!PAIR.test(x)||!out.slice(i+1).some(y=>key(y)===key(x)));
    return out.filter((x,i)=>!(x.startsWith('# ')&&(out[i+1]||'# ').startsWith('# '))).join('\n');
  }
  // one term with two unrelated meanings on the same page: one of them was probably misread
  function clash(t){
    const seen={},bad=new Set();
    for(const x of t.split('\n')){const m=x.replace(/^(- |# )/,'').match(/^(.{2,50}?)\s*(?:[:=→–—]|->|\s-\s)\s*(.{2,})$/);if(!m)continue;const k=key(m[1]),w=key(m[2]).split(' ').filter(a=>a.length>2);
      for(const o of seen[k]||[])if(!w.some(a=>o.includes(a)))bad.add(m[1].trim());(seen[k]??=[]).push(w)}
    return[...bad];
  }
  async function transcribe(provider,model,canvas,{signal,say=()=>{}}={}){
    const bs=bands(canvas),parts=[];
    for(let i=0;i<bs.length;i++){
      const part=bs.length>1?`Part ${i+1} of ${bs.length}`:'Reading';say(part+'…',parts);
      const stop=new AbortController(),link=()=>stop.abort();signal?.addEventListener('abort',link);let t='';
      try{await provider.see({model,image:bs[i],prompt:PROMPT,signal:stop.signal,onText:x=>{t+=x;say(part+' · '+t.split('\n').length+' lines',[...parts,clean(t)]);if(looping(t))stop.abort()}})}
      catch(e){if(signal?.aborted||!stop.signal.aborted)throw e}      // stopped by us because it began to repeat itself
      finally{signal?.removeEventListener('abort',link)}
      parts.push(clean(t));
    }
    return merge(parts.filter(Boolean));
  }
  /* pages: [{loc,canvas}] -> fills in .text once the student has checked each one; resolves to null if they go back */
  function screen(pages,provider,help){
    return new Promise(done=>{
      let job=null;pages.forEach(p=>{p.text=p.text||'';p.ok=false});
      const end=r=>{job?.abort();done(r)};
      panel.innerHTML='<h2>Check your handwriting</h2><p>Type or read each page into text, then compare it with the photo. Cards are made only from text you have checked.</p>'+
        '<div class="dc" id="seeBox"><strong>Read it with AI</strong><div class="note">Uses a model that can see pictures, running on this Mac.</div><div class="row"><button class="btn small" id="seeFind">Find models on this Mac</button></div><div class="note" role="status" id="seeMsg"></div></div>'+
        '<p class="note">No AI needed on Apple devices: open the photo in Photos or Preview, select the writing, copy it and paste it below.</p>'+
        pages.map((p,i)=>`<article class="dc" data-p="${i}"><strong>${esc(p.loc||'Page '+(i+1))}</strong><div class="shot" tabindex="0" aria-label="Photo, scroll to move around"></div><div class="row"><button class="btn small" data-turn>Rotate</button><button class="btn small" data-read hidden>Read this page</button></div><textarea data-text rows="10" class="edit" aria-label="Text of this page" placeholder="Paste or type what the page says">${esc(p.text)}</textarea><div class="note" data-q role="status"></div><label class="row" style="margin:0"><input type="checkbox" data-ok> <span>I compared this with the photo</span></label></article>`).join('')+
        '<div class="row"><button class="btn primary" id="shotGo" disabled>Make cards</button><button class="btn" id="shotBack">Back</button></div>';panel.scrollTop=0;
      const go=()=>{const used=pages.filter(p=>p.text.trim());$('shotGo').disabled=!!job||!used.length||used.some(p=>!p.ok)};
      const el=i=>panel.querySelector(`[data-p="${i}"]`),mark=i=>{const n=(pages[i].text.match(/\[\?\]/g)||[]).length;const two=clash(pages[i].text);el(i).querySelector('[data-q]').textContent=(n?n+' unreadable word'+(n>1?'s':'')+' marked [?]. Lines with [?] are left out until you fix them. ':'')+(two.length?'Two different meanings for '+two.join(', ')+'. One is probably misread.':'');go()};
      const put=(i,t)=>{pages[i].text=t;pages[i].ok=false;const a=el(i);if(!a)return;a.querySelector('[data-text]').value=t;a.querySelector('[data-ok]').checked=false;mark(i)};
      pages.forEach((p,i)=>{const a=el(i),draw=()=>{p.canvas.style.cssText='position:static;touch-action:auto;cursor:default;width:150%;max-width:none;height:auto;border-radius:8px;display:block';p.canvas.setAttribute('role','img');p.canvas.setAttribute('aria-label','Photo of '+(p.loc||'page '+(i+1)));a.querySelector('.shot').replaceChildren(p.canvas)};draw();
        a.querySelector('[data-turn]').onclick=()=>{p.canvas=turn(p.canvas);draw()};
        a.querySelector('[data-text]').oninput=e=>{p.text=e.target.value;p.ok=false;a.querySelector('[data-ok]').checked=false;mark(i)};
        a.querySelector('[data-ok]').onchange=e=>{p.ok=e.target.checked;go()};
        a.querySelector('[data-read]').onclick=()=>run([i])});
      $('shotBack').onclick=()=>end(null);$('shotGo').onclick=()=>{pages.forEach(p=>p.text=p.text.split('\n').filter(l=>!l.includes('[?]')).join('\n'));end(pages)};
      async function run(which){
        if(job){job.abort();return}
        const model=$('seeModel').value,b=$('seeAll');try{localStorage.setItem('anatomygraph_see_model',model)}catch{}
        job=new AbortController();b.textContent='Stop';go();let msg='';
        try{for(const i of which){const t=await transcribe(provider,model,pages[i].canvas,{signal:job.signal,say:(s,parts)=>{const m=$('seeMsg');if(m)m.textContent=(pages[i].loc||'Page '+(i+1))+' · '+s;const x=el(i)?.querySelector('[data-text]');if(x)x.value=merge(parts)}});put(i,t);if(!t.trim())msg='No writing found on one page. Try rotating it.'}
          msg=msg||'Done. It can misread or invent words, so check every line.'}
        catch(e){msg=job.signal.aborted?'Stopped.':'The model failed: '+e.message;which.forEach(i=>{const x=el(i)?.querySelector('[data-text]');if(x)put(i,x.value)})}
        job=null;if($('seeMsg')){$('seeMsg').textContent=msg;b.textContent=pages.length>1?'Read all pages':'Read this page';go()}
      }
      async function find(){
        const m=$('seeMsg');m.textContent='Looking for Ollama. If the browser asks to reach devices on your network, allow it.';let ms;
        try{ms=await provider.seers()}catch{if($('seeBox')){$('seeBox').innerHTML=help('qwen3-vl:4b-instruct','3.3 GB','seeFind')+'<div class="note" role="status" id="seeMsg"></div>';$('seeFind').onclick=find}return}
        if(!$('seeBox'))return;
        if(!ms.length){m.innerHTML='Ollama is running, but none of its models can see pictures. In Terminal: <code>ollama pull qwen3-vl:4b-instruct</code> (3.3 GB)';return}
        let last='';try{last=localStorage.getItem('anatomygraph_see_model')||''}catch{}
        $('seeBox').innerHTML='<strong>Read it with AI</strong><div class="row"><select id="seeModel" class="linkpick" aria-label="Model">'+ms.map(x=>'<option '+(x===last?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select><button class="btn small primary" id="seeAll">'+(pages.length>1?'Read all pages':'Read this page')+'</button></div><div class="note" role="status" id="seeMsg">'+esc(provider.label)+'. Your photos don’t leave this computer.</div>';
        $('seeAll').onclick=()=>run(pages.map((p,i)=>i));if(pages.length>1)panel.querySelectorAll('[data-read]').forEach(b=>b.hidden=false);
      }
      $('seeFind').onclick=find;pages.forEach((p,i)=>mark(i));
    });
  }
  return{is:f=>IMG.test(f.name)||/^image\//.test(f.type),open,bands,clean,merge,clash,looping,transcribe,screen,PROMPT};
})();

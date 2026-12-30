'use strict';
/* Class notes -> cards on the body. Everything here runs on the student's own device.
   1. read a file (PDF, PowerPoint, Word, text)   2. rules turn lines into recall cards
   3. optional: a model running on this Mac (Ollama) drafts cards from the lines the rules can't phrase
   4. the student reviews every card before it joins the deck   5. "Walk me through it" plays the lecture on the body */
const Notes=(()=>{
  const MAX=60e6;                                  // bytes per file
  let draft=[],lines=[],name='',left=0,job=null;

  /* ---------- 1. files -> [{loc,text}] ---------- */
  async function unzip(buf,want){                  // docx and pptx are zip files; read only the entries we need
    const v=new DataView(buf),u=new Uint8Array(buf);let e=buf.byteLength-22;
    while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
    if(e<0)throw Error('This file is damaged or not a real Office file.');
    let p=v.getUint32(e+16,true);const out={};
    for(let k=v.getUint16(e+10,true);k--;){
      const method=v.getUint16(p+10,true),csize=v.getUint32(p+20,true),size=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),at=v.getUint32(p+42,true);
      const file=new TextDecoder().decode(u.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
      if(!want.test(file))continue;
      if(size>20e6)throw Error('A page in this file is too large to read.');
      const s=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),raw=u.subarray(s,s+csize);
      out[file]=method===0?new TextDecoder().decode(raw):await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    return out;
  }
  // text of each paragraph; the XML is parsed as data and never put on the page
  function paragraphs(xml){
    const doc=new DOMParser().parseFromString(xml,'application/xml'),out=[];
    for(const p of doc.getElementsByTagNameNS('*','p')){
      let s='';for(const t of p.getElementsByTagNameNS('*','*')){if(t.localName==='t')s+=t.textContent;else if(t.localName==='tab'||t.localName==='br')s+=' '}
      const style=[...p.getElementsByTagNameNS('*','pStyle')][0]?.getAttributeNS?.('http://schemas.openxmlformats.org/wordprocessingml/2006/main','val')||'';
      const mark=/^(Heading|Title)/i.test(style)?'# ':/List/i.test(style)||p.getElementsByTagNameNS('*','numPr').length?'• ':'';
      if(s.trim())out.push(mark+s.trim());
    }
    return out;
  }
  async function pdf(buf,note){
    const lib=await import('./vendor/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',location.href).href;
    const doc=await lib.getDocument({data:buf,isEvalSupported:false}).promise,out=[];
    try{
      for(let i=1;i<=doc.numPages;i++){
        note(`Reading page ${i} of ${doc.numPages}…`);
        const page=await doc.getPage(i),c=await page.getTextContent();let s='',y=null;
        for(const it of c.items){if(!('str' in it))continue;
          if(y!==null&&Math.abs(it.transform[5]-y)>2&&s&&!s.endsWith('\n'))s+='\n';   // a new baseline is a new line
          s+=it.str;y=it.transform[5];if(it.hasEOL&&!s.endsWith('\n'))s+='\n'}
        const one={loc:'Page '+i,text:s};
        if(s.trim().length<20){                       // a scan: no text layer, so keep the picture for the handwriting screen
          const v0=page.getViewport({scale:1}),v=page.getViewport({scale:Math.min(3,1700/v0.width)}),c=document.createElement('canvas');c.width=Math.round(v.width);c.height=Math.round(v.height);
          await page.render({canvasContext:c.getContext('2d'),canvas:c,viewport:v}).promise;
          const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let ink=0;for(let k=0;k<d.length;k+=404)if(d[k]+d[k+1]+d[k+2]<600)ink++;if(ink>20)one.canvas=c}
        out.push(one);
      }
    }finally{doc.destroy?.()}
    return out;
  }
  async function read(file,note=()=>{}){
    if(file.size>MAX)throw Error('This file is over 60 MB. Export fewer pages and try again.');
    const ext=file.name.toLowerCase().split('.').pop();let pages;
    if(Photos.is(file))return[{loc:'',text:'',canvas:await Photos.open(file)}];
    if(ext==='pdf')pages=await pdf(await file.arrayBuffer(),note);
    else if(ext==='pptx'){
      const f=await unzip(await file.arrayBuffer(),/^ppt\/(slides|notesSlides)\/(slide|notesSlide)\d+\.xml$/),num=k=>+k.match(/(\d+)\.xml$/)[1];
      pages=Object.keys(f).sort((a,b)=>num(a)-num(b)||(a.includes('notes')?1:-1)).map(k=>({loc:'Slide '+num(k)+(k.includes('notes')?' notes':''),text:paragraphs(f[k]).join('\n')}));
    }else if(ext==='docx'){
      const f=await unzip(await file.arrayBuffer(),/^word\/document\.xml$/);if(!f['word/document.xml'])throw Error('No text found in this Word file.');
      pages=[{loc:'',text:paragraphs(f['word/document.xml']).join('\n')}];
    }else if(['ppt','doc','key','pages'].includes(ext))throw Error(`Save this .${ext} file as PDF first, then import the PDF.`);
    else if(['txt','md','text','markdown'].includes(ext))pages=[{loc:'',text:await file.text()}];
    else throw Error('Use a PDF, PowerPoint (.pptx), Word (.docx), text file or photo.');
    if(!pages.some(p=>p.canvas||p.text.trim().length>20))throw Error('No text in this file. Take a photo or screenshot of the page and import that instead.');
    return pages;
  }

  /* ---------- 2. lines -> cards, rules only ---------- */
  const BULLET=/^\s*(?:[-*+•◦▪‣·o–—]|\d{1,2}[.)]|[a-z][.)])\s+/;
  function split(pages){                           // undo hard wraps, then one idea per line
    const out=[];
    for(const {loc,text} of pages){
      const raw=text.normalize('NFKC').replace(/\r\n?/g,'\n').replace(/[ \t\u00a0]+/g,' ').split('\n').map(x=>x.trim()).filter(Boolean),joined=[];
      for(const l of raw){
        const prev=joined[joined.length-1];
        if(prev&&!BULLET.test(l)&&/^[a-z(,;]/.test(l)&&!/[.:;?!]$/.test(prev)&&prev.length>40)joined[joined.length-1]=prev+' '+l;
        else joined.push(l);
      }
      for(const l of joined){
        const bullet=BULLET.test(l),body=l.replace(BULLET,'').replace(/^#+\s*/,'').replace(/\*\*|__/g,'').trim();
        // sentences, without breaking after "n." or "e.g."
        for(const s of body.split(/(?<=[a-z)\]]{3}[.!?])\s+(?=[A-Z])/))if(s.trim())out.push({loc,text:s.trim().slice(0,600),bullet,head:/^#/.test(l)});
      }
    }
    return out;
  }
  const words=s=>Deck.norm(s).split(' ').filter(Boolean);
  const isEntity=h=>h.links.some(l=>['muscle','nerve','artery','lesion'].includes(l.kind));
  function blank(text,hits){
    let s=text;for(const h of [...hits].sort((a,b)=>b.start-a.start))s=s.slice(0,h.start)+'____'+s.slice(h.end);
    return s.replace(/____(?:\s*\(?____\)?)+/g,'____');
  }
  function cloze(text,head=''){
    const {hits}=Deck.scan(text),e=hits.filter(isEntity);if(!e.length)return null;
    const kind=k=>e.filter(h=>h.links.some(l=>l.kind===k&&!l.via)),sign=e.filter(h=>h.links.some(l=>l.via));
    const ids=h=>h.links.map(l=>l.via?'sign '+l.via:l.kind+l.name).sort().join('|');   // a sign and its nerve are different answers
    const ns=kind('nerve'),ms=kind('muscle'),as=kind('artery'),rest=words(text).length;
    let target;
    if(ns.length&&ms.length)target=ns[0];                                          // recall the nerve from the muscle
    else if(sign.length&&(ns.length||e.length>1))target=[...sign,...ns].sort((a,b)=>b.start-a.start)[0];
    else if(new Set(e.map(ids)).size>1)target=e[e.length-1];
    else if(rest-e[0].word.split(' ').length>=3){                                  // one structure and something said about it
      const m=text.match(/^(.{2,60}?)\s*(?::|=|→|->|–|—|\s-\s)\s*(.{3,})$/);
      if(m&&Deck.scan(m[1]).hits.some(isEntity))return{front:m[1].trim(),back:m[2].trim()};
      target=e[0];
    }else return null;
    const same=e.filter(h=>ids(h)===ids(target)),front=blank(text,same),back=text.slice(target.start,target.end).trim();
    if(words(front).length<2)return null;
    // "Runs in the radial groove…" under the heading "Radial nerve" needs its subject back
    const topic=head&&!ns.length&&!ms.some(h=>h.start===0)?Deck.scan(head).hits.find(h=>h.links.some(l=>l.kind==='nerve')):null;
    return{front:(topic&&ids(topic)!==ids(target)?head+': ':'')+front,back};
  }
  // "Sagittal plane - divides the body into right and left": a term and its meaning, with no structure to link
  const ADMIN=/\b(exam|quiz|midterm|final|due|reading|chapter|homework|assignment|office hours|professor|prof|room|zoom|email|page|slide|figure|fig|note|see|today|week|lab|lecture)\b/i;
  function define(text,head){
    const m=text.match(/^(.{2,60}?)\s*(?::|=|→|->|–|—|\s-\s|-\s)\s*(.{3,})$/);if(!m)return null;let[,t,d]=m;t=t.trim();
    if(words(t).length>6||!/[a-z]{3}/i.test(t)||ADMIN.test(t)||words(d).length<1||!/[a-z]{3}/i.test(d))return null;
    if(/\bplanes\b/i.test(head)&&!/plane/i.test(t))t+=' plane';
    return{front:t,back:d.trim()};
  }
  // short, unpunctuated, and naming at most one structure: "Radial nerve", not "Masseter innervated by facial nerve"
  const isHead=l=>!l.bullet&&(l.head||(words(l.text).length<=6&&!/[.:;=]|→|->|\s-\s/.test(l.text)&&Deck.scan(l.text).hits.filter(isEntity).length<2));
  function propose(all,course){
    const out=[],seen=new Set();let head='',skipped=0;
    const put=(c,l)=>{const k=Deck.norm(c.front+'|'+c.back);if(seen.has(k))return;seen.add(k);
      out.push({...c,course,loc:[l.loc,head&&head!==l.text?head:''].filter(Boolean).join(' · '),origin:'rules',quote:l.text})};
    for(let i=0;i<all.length;i++){
      const l=all[i],n=words(l.text).length,hits=Deck.scan(l.text).hits.filter(isEntity);
      if(isHead(l)){
        head=l.text.slice(0,60);
        // "Radial nerve" followed by a bare list of muscles is an innervation list
        const h=hits[0],run=[];
        if(h&&h.links.some(x=>x.kind==='nerve')&&n<=4)for(let j=i+1;j<all.length&&words(all[j].text).length<=5&&!Deck.HURT.test(Deck.norm(all[j].text));j++){
          const k=Deck.scan(all[j].text).hits.filter(isEntity);
          if(!k.length||!k.every(x=>x.links.some(y=>y.kind==='muscle')))break;run.push(all[j].text)}
        if(run.length>1){const back=run.join(', ');put({front:l.text+': which muscles?',back},{loc:l.loc,text:l.text+': '+back});i+=run.length}
        continue;
      }
      const c=hits.length?cloze(l.text,head):null,d=c?null:define(l.text,head);
      if(c)put(c,l);else if(d)put(d,{...l,text:d.front+': '+d.back});else if(n>3)skipped++;
    }
    left=skipped;return out;
  }

  /* ---------- 3. a model on this Mac ----------
     One small interface, so a hosted model or an API key can be added later without touching the rest:
     provider.models() -> [names]      provider.complete({model,system,prompt,schema,signal}) -> {cards:[…]}
     The small in-browser model is not good enough to write questions. It only picks a phrase to hide: hideWith(). */
  const HOST='http://localhost:11434';              // this computer only; never a remote address
  const ollama={
    label:'Ollama on this Mac',
    models:NoteAI.models,
    async complete({model,system,prompt,schema,signal}){
      const r=await fetch(HOST+'/api/chat',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({model,stream:false,format:schema,think:false,
        options:{temperature:0,num_ctx:4096},messages:[{role:'system',content:system},{role:'user',content:prompt}]})});
      if(!r.ok)throw Error('Ollama answered '+r.status+'. '+(await r.text()).slice(0,120));
      return JSON.parse((await r.json()).message.content);
    },
    // models that can see. Ollama accepts a picture for a text-only model without complaint, so ask before sending one.
    async seers(){
      const ms=await this.models(),ok=await Promise.all(ms.map(async m=>{try{const r=await fetch(HOST+'/api/show',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:m}),signal:AbortSignal.timeout(20000)});return r.ok&&((await r.json()).capabilities||[]).includes('vision')}catch{return false}}));
      return ms.filter((m,i)=>ok[i]);
    },
    async see({model,image,prompt,signal,onText}){
      const r=await fetch(HOST+'/api/chat',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({model,stream:true,...(/instruct/.test(model)?{}:{think:false}),
        options:{temperature:0,repeat_penalty:1.05,num_ctx:8192,num_predict:900},messages:[{role:'user',content:prompt,images:[image]}]})});
      if(!r.ok)throw Error('Ollama answered '+r.status+'. '+(await r.text()).slice(0,120));
      const rd=r.body.pipeThrough(new TextDecoderStream()).getReader();let buf='';
      const line=s=>{if(!s.trim())return;const x=JSON.parse(s);if(x.error)throw Error(x.error);if(x.message?.content)onText(x.message.content)};
      for(;;){const{done,value}=await rd.read();if(done)break;buf+=value;const l=buf.split('\n');buf=l.pop();l.forEach(line)}line(buf);
    }};
  let provider=ollama;
  const SCHEMA={type:'object',required:['cards'],properties:{cards:{type:'array',items:{type:'object',required:['line','question','answer','structure'],
    properties:{line:{type:'integer'},question:{type:'string'},answer:{type:'string'},structure:{type:'string'}}}}}};
  const SYSTEM=`You turn a student's own lecture notes into recall cards for anatomy.
Use ONLY what the numbered lines say. Never add, correct or complete facts, even if you know better.
Go through the lines one by one, in order. Write one card for EVERY line that teaches a testable fact. Never combine two lines in one card. For each card give:
- line: the number of the line the fact comes from
- question: a short, complete question that does not contain the answer
- answer: a few words copied from that line
- structure: the one muscle, nerve or artery the card is about, spelled in full (for example "pec minor" is "pectoralis minor"). Use "" if there is none.
Skip headings, dates, reminders and lines that teach nothing. Return JSON: {"cards":[...]}`;
  function chunks(all){
    const out=[];let c=[],n=0;
    let head='';
    all.forEach((l,i)=>{
      const few=words(l.text).length;
      if(isHead(l)){head=l.text;return}   // a heading gives context, not a card
      if(few<2)return;
      if((n+l.text.length>900||c.length>=8)&&c.length){out.push(c);c=[];n=0}                 // short batches: small models skip lines in long ones
      c.push({...l,head,id:i+1});n+=l.text.length});
    if(c.length)out.push(c);return out;
  }
  const stem=w=>w.slice(0,5),LV=/^[ctls]\d{1,2}$/;
  const entities=s=>new Set(Deck.scan(s).hits.flatMap(h=>h.links.filter(l=>['muscle','nerve','artery'].includes(l.kind)&&!l.via).map(l=>l.name)));
  // Reject anything the notes don't say. One line, with its section heading, must support the whole card:
  // checking neighbouring lines too once let a model pair "sartorius" with the nerve named one bullet up.
  function backs(c,l){
    const near=l.head+' \n '+l.text,low=near.toLowerCase(),have=new Set(words(near)),stems=new Set([...have].map(stem)),named=entities(near);
    for(const x of entities(c.question+' . '+c.answer))if(!named.has(x))return'names a structure that line doesn’t';
    for(const w of words(c.question+' '+c.answer))if(LV.test(w)&&!have.has(w)&&!low.includes(w))return'gives a level that line doesn’t';
    const a=words(c.answer).filter(w=>w.length>2),hit=a.filter(w=>stems.has(stem(w))).length;
    if(a.length?hit/a.length<.75:!low.includes(c.answer.trim().toLowerCase()))return'answer isn’t in that line';
    // the question must also come mostly from that line, apart from ordinary question words
    const q=words(c.question).filter(w=>w.length>3&&!PLAIN.test(w)),qh=q.filter(w=>stems.has(stem(w))).length;
    if(q.length&&qh/q.length<.5)return'question isn’t about that line';
    return'';
  }
  const PLAIN=/^(what|which|where|when|does|nerve\w*|muscle\w*|artery|arter\w*|innervat\w*|suppl\w*|caus\w*|result\w*|happen\w*|affect\w*|associat\w*|involv\w*|responsib\w*|injur\w*|damag\w*|sign\w*|condition|structure|called|name\w*|type|following|from|with|this|that|after|and)$/;
  function check(c,chunk){
    if(!c||typeof c.question!=='string'||typeof c.answer!=='string'||!c.question.trim()||!c.answer.trim()||c.question.length>300||c.answer.length>300)return{why:'incomplete'};
    if(words(c.answer).length&&Deck.norm(c.question).includes(Deck.norm(c.answer)))return{why:'question gives the answer away'};
    const qe=entities(c.question),ae=entities(c.answer);if(ae.size&&[...ae].every(x=>qe.has(x)))return{why:'answer repeats the question'};
    // "Which nerve…?" answered with a muscle, or "Which nerve is the trochlear nerve?" answered with something unknown: the model mixed up the line
    const asks=c.question.match(/\b(?:which|what)\s+(nerve|muscle|artery)\b/i)?.[1].toLowerCase(),kinds=x=>new Set(Deck.scan(x).hits.flatMap(h=>h.links).filter(l=>['nerve','muscle','artery'].includes(l.kind)).map(l=>l.kind)),got=kinds(c.answer);
    if(asks&&!got.has(asks)&&(got.size||kinds(c.question).has(asks)))return{why:'answer is the wrong kind of structure'};
    const cited=chunk.find(l=>l.id===c.line),order=cited?[cited,...chunk.filter(l=>l!==cited)]:chunk;let why='';
    for(const l of order){const w=backs(c,l);if(!w)return{line:l};why=why||w}      // models miscount lines; trust the text, not the number
    return{why};
  }
  /** Real questions, written by a model on this Mac. Every card must be backed by one of the student's own lines. */
  async function draftWith(model,all,course,{signal,progress=()=>{}}={}){
    const parts=chunks(all),good=[],bad=[],seen=new Set();
    for(let i=0;i<parts.length;i++){
      progress(i,parts.length,good.length);
      const prompt=parts[i].map((l,j,p)=>(l.head&&l.head!==p[j-1]?.head?'Section: '+l.head+'\n':'')+l.id+': '+l.text).join('\n');let r=null;
      for(let t=0;t<2&&!r;t++)try{r=await provider.complete({model,system:SYSTEM,prompt,schema:SCHEMA,signal});if(!Array.isArray(r?.cards))r=null}
        catch(e){if(signal?.aborted)throw e;if(!(e instanceof SyntaxError))throw e}    // retry once on broken JSON only
      for(const c of r?.cards||[]){
        const{why,line:src}=check(c,parts[i]);if(why){bad.push({...c,why});continue}
        const k=Deck.norm(c.question);if(seen.has(k))continue;seen.add(k);
        good.push({front:c.question.trim(),back:c.answer.trim(),course,loc:[src.loc,src.head].filter(Boolean).join(' · '),origin:'ai',quote:src.text,suggest:typeof c.structure==='string'?c.structure.slice(0,80):''});
      }
    }
    progress(parts.length,parts.length,good.length);return{good,bad};
  }
  /** Fill in the blank: the in-browser model picks the phrase; every word shown is the student's. */
  async function hideWith(aiProvider,all,course,{signal,progress=()=>{}}={}){
    await Deck.ready();
    const parts=chunks(all),good=[],bad=[],seen=new Set();
    for(let i=0;i<parts.length;i++){
      const part=parts[i],rows=part.map(l=>({line:l.id,text:l.text,candidates:NoteAI.candidates(l.text)}));
      if(!rows.some(r=>r.candidates.length))continue;
      progress(i,parts.length,good.length);
      const prompt=JSON.stringify(rows);
      let concepts=null;
      for(let t=0;t<3;t++){
        signal?.throwIfAborted();
        try{
          const format=NoteAI.schemaFor(rows,t);
          const r=await aiProvider.complete(prompt,format);
          signal?.throwIfAborted();
          concepts=NoteAI.validate(r,rows,format);
          if(concepts)break
        }catch(e){if(signal?.aborted||!(e instanceof SyntaxError))throw e}   // say why it failed; retry only on broken JSON
      }
      if(!concepts){bad.push({why:'Could not validate this batch'});continue}
      for(const c of concepts){
        const src=part.find(l=>l.id===c.line),front=c.quote.replaceAll(c.answer,'_____');
        const key=front+'|'+c.answer;if(seen.has(key))continue;seen.add(key);
        good.push({front,back:c.answer,course,loc:[src.loc,src.head].filter(Boolean).join(' · '),origin:'ai',quote:c.quote,entity_id:c.entity_id})
      }
    }
    progress(parts.length,parts.length,good.length);return{good,bad}
  }

  /* ---------- 4. screens ---------- */
  const quoteless=c=>{const{suggest,on,mine,...x}=c;return x};
  function linked(c){                                // link by rules; use the model's structure name only when the rules find nothing
    const r=Deck.link(quoteless(c));if(r.links.length||!c.suggest)return r;
    const s=Deck.link({front:c.suggest,back:''});return s.links.length?{...r,links:s.links,guessed:true}:r;
  }
  async function open(){
    setXray([]);paint=()=>null;npaint=()=>null;recolor();
    panel.innerHTML='<h2>Import class notes</h2><p class="note">Preparing…</p>';job?.abort();job=null;await Deck.ready();if(view!=='deck')return;
    panel.innerHTML='<h2>Import class notes</h2><p>Typed lectures, slides, or photos of handwritten pages.</p><p class="note">Your files stay on this device. Nothing is uploaded.</p>'+
      '<input type="file" id="noteFile" multiple aria-label="Lecture file" accept=".pdf,.pptx,.docx,.txt,.md,image/*,.heic,.heif" style="max-width:100%;margin:8px 0">'+
      '<details><summary>Or paste text</summary><textarea id="raw" rows="6" aria-label="Notes text" placeholder="LTN: serratus anterior → winged scapula"></textarea></details>'+
      '<label class="note">Lecture name<input type="search" id="noteName" placeholder="Example: Brachial plexus, week 3" style="margin-top:4px"></label>'+
      '<div class="row" style="margin-top:12px"><button class="btn primary" id="readNotes">Make cards</button><button class="btn" id="noteBack">Back</button></div><div class="note" role="status" id="noteMsg" style="margin-top:10px"></div>';
    panel.scrollTop=0;$('noteBack').onclick=()=>setView('deck');
    $('noteFile').onchange=e=>{const f=e.target.files[0];if(f&&!$('noteName').value)$('noteName').value=f.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ')};
    $('readNotes').onclick=async()=>{
      const say=t=>{if($('noteMsg'))$('noteMsg').textContent=t},files=[...$('noteFile').files],pasted=$('raw').value.trim();
      if(!files.length&&!pasted)return say('Choose a file or paste some text.');
      name=($('noteName').value.trim()||'Class notes').slice(0,80);$('readNotes').disabled=true;
      try{
        const pages=[];
        for(const f of files){say('Reading '+f.name+'…');for(const p of await read(f,say))pages.push(files.length>1&&!p.canvas?{...p,loc:[f.name.replace(/\.[^.]+$/,''),p.loc].filter(Boolean).join(' · ')}:p)}
        if(pasted)pages.push({loc:'',text:pasted});
        if(view!=='deck')return;
        const shots=pages.filter(p=>p.canvas);shots.forEach((p,i)=>{if(!p.loc&&shots.length>1)p.loc='Photo '+(i+1)});
        if(shots.length){const seen=await Photos.screen(shots,provider,setup);if(view!=='deck')return;if(!seen)return open()}
        demo=false;lines=split(pages);draft=propose(lines,name).map(c=>({...c,on:true}));review();
      }catch(e){say(e.message);if($('readNotes'))$('readNotes').disabled=false}
    };
  }
  function review(msg=''){
    if(view!=='deck')return;
    const cs=draft.map(linked),bad=cs.filter(c=>c.verdict==='conflict').length,order=cs.map((c,i)=>i).sort((a,b)=>(cs[b].verdict==='conflict')-(cs[a].verdict==='conflict')||a-b);
    panel.innerHTML='<h2>'+esc(name)+'</h2><p>'+draft.length+' card'+(draft.length===1?'':'s')+' from '+lines.length+' lines.'+(left?' <span class="note">'+left+' line'+(left===1?'':'s')+' had nothing the rules could turn into a card.</span>':'')+'</p>'+
      (demo?'<p>One line in this sample is wrong on purpose. The app caught it, below, and left it unticked.</p>':bad?'<p class="conflict">'+bad+' card'+(bad>1?'s disagree':' disagrees')+' with the app’s sources. Check '+(bad>1?'them':'it')+' against your lecture.</p>':'')+
      '<div class="dc" id="aiBox" '+(demo?'hidden':'')+'><strong>Read my notes with AI</strong><div class="note">Writes proper questions from messy lines, using a model that runs on this Mac. Each one is checked against your notes.</div><div class="row"><button class="btn small" id="aiFind">Find models on this Mac</button></div><div class="note" role="status" id="aiMsg"></div></div>'+
      '<div class="row"><button class="btn primary" id="keep"></button><button class="btn small" id="none">Clear all ticks</button><button class="btn small" id="noteBack">Cancel</button></div><div class="note" role="status" id="noteMsg">'+esc(msg)+'</div>'+
      order.map(i=>{const c=cs[i];return'<article class="dc" data-i="'+i+'"><label class="row" style="margin:0"><input type="checkbox" data-on '+(draft[i].on?'checked':'')+' aria-label="Include this card"> <span class="note">'+(c.origin==='ai'?'AI-drafted from your notes':'Rules')+(c.loc?' · '+esc(c.loc):'')+'</span></label>'+
        '<textarea data-front rows="2" class="edit" aria-label="Question">'+esc(c.front)+'</textarea><textarea data-back rows="1" class="edit" aria-label="Answer">'+esc(c.back)+'</textarea>'+
        (c.origin==='ai'?'<div class="note">Your notes: “'+esc(c.quote)+'”</div>':'')+
        (c.links.length?'<div class="note">Opens '+esc(c.links[0].kind+' · '+c.links[0].name)+(c.guessed?' (AI’s guess)':'')+'</div>':'<div class="note">No structure linked. Stays a plain card.</div>')+
        (c.verdict==='conflict'?'<div class="ref"><b class="conflict">Your notes disagree</b><br>App’s sources: '+esc(c.reference)+'</div>':c.verdict==='agree'?'<div class="note agree">Matches the app’s sources</div>':'')+'</article>'}).join('');
    const count=()=>{const n=draft.filter(c=>c.on).length;$('keep').textContent='Add '+n+' card'+(n===1?'':'s');$('keep').disabled=!n};count();
    panel.querySelectorAll('article[data-i]').forEach(a=>{const c=draft[+a.dataset.i];
      a.querySelector('[data-on]').onchange=e=>{c.on=e.target.checked;count()};
      a.querySelector('[data-front]').onchange=e=>{c.front=e.target.value.trim()||c.front;c.mine=true};a.querySelector('[data-back]').onchange=e=>{c.back=e.target.value.trim()||c.back;c.mine=true}});
    $('none').onclick=()=>{const all=draft.some(c=>c.on);draft.forEach(c=>c.on=!all);review()};
    $('noteBack').onclick=()=>{job?.abort();draft=[];setView('deck')};
    $('keep').onclick=()=>{try{
      job?.abort();const keep=draft.filter(c=>c.on).map(c=>{const g=linked(c);return g.guessed?{...quoteless(c),quote:c.quote,back:c.back,front:c.front+' ('+g.links[0].name+')'}:quoteless(c)});
      Deck.addLecture(keep,name);draft=[]}catch(e){$('noteMsg').textContent=e.message}};
    $('aiFind').onclick=findModels;browserChoice();panel.scrollTop=0;
  }
  function setup(model,size,id){                    // the same three steps for either kind of model
    const origin=location.origin,local=/^http:\/\/(localhost|127\.0\.0\.1)/.test(origin);
    return'<strong>No AI model reachable</strong><ol class="note" style="padding-left:18px"><li>On a Mac, install Ollama from ollama.com and open it.</li><li>In Terminal: <code>ollama pull '+model+'</code> ('+size+')</li>'+
      (local?'':'<li>Let this site use it: <code>launchctl setenv OLLAMA_ORIGINS "'+esc(origin)+'"</code>, then quit and reopen Ollama.</li>')+'<li>Use Chrome'+(local?' or Safari':'. Safari blocks websites from reaching apps on your Mac')+'.</li></ol><div class="row"><button class="btn small" id="'+id+'">Try again</button></div>';
  }
  function browserChoice(){
    const box=$('aiBox');if(!box||$('aiBrowser'))return;
    box.insertAdjacentHTML('beforeend','<p class="note">No Ollama? A smaller model can run in this browser. It makes fill-in-the-blank cards only. The first use downloads a large file from Hugging Face. Your notes stay here.</p><button id="aiBrowser" class="btn small">Download the small model</button>');
    $('aiBrowser').onclick=()=>runModel(true)
  }
  async function findModels(){
    const box=$('aiBox');$('aiMsg').textContent='Looking for Ollama. If the browser asks to reach devices on your network, allow it.';
    let ms=[];try{ms=await provider.models()}catch{}
    if(!box.isConnected)return;
    if(!ms.length){
      box.innerHTML=setup('qwen2.5:7b','4.7 GB','aiFind')+'<div class="note" role="status" id="aiMsg">Your other cards still work without it.</div>';
      $('aiFind').onclick=findModels;browserChoice();return
    }
    let last='';try{last=localStorage.getItem('anatomygraph_ai_model')||''}catch{}
    box.innerHTML='<strong>Read my notes with AI</strong><div class="row"><select id="aiModel" class="linkpick" aria-label="Model">'+ms.map(m=>'<option '+(m===last?'selected':'')+'>'+esc(m)+'</option>').join('')+'</select><button class="btn small primary" id="aiGo">Start</button></div><div class="note" role="status" id="aiMsg">'+esc(provider.label)+'. Your notes stay here.</div>';
    $('aiGo').onclick=()=>runModel(false);browserChoice()
  }
  async function runModel(browser){
    if(job){job.abort();return}
    const model=browser?'WebLLM':$('aiModel').value;
    if(!browser)try{localStorage.setItem('anatomygraph_ai_model',model)}catch{}
    const box=$('aiBox'),msg=$('aiMsg'),button=$(browser?'aiBrowser':'aiGo'),title=button.textContent;
    const ctrl=job=new AbortController(),say=t=>{if(box.isConnected)msg.textContent=t};
    button.textContent='Stop';
    const others=[...box.querySelectorAll('button,select')].filter(b=>b!==button);
    others.forEach(b=>b.disabled=true);
    const opt={signal:ctrl.signal,progress:(i,n,k)=>say('Reading part '+Math.min(i+1,n)+' of '+n+' · '+k+' cards so far. Ticks and edits below are kept.')};
    try{
      const {good,bad}=browser?await hideWith(NoteAI.webllm(ctrl.signal,say),lines,name,opt):await draftWith(model,lines,name,opt);
      if(!box.isConnected||ctrl.signal.aborted)return;
      if(!good.length){say((bad.length?'The model’s cards went beyond your notes, so none were kept.':'The model found nothing to ask about.')+' Your other cards are unchanged.');return}
      // Cards the student edited are never dropped or unticked. Running it again replaces only untouched AI cards.
      const covered=new Set(good.map(c=>c.quote)),rest=draft.filter(c=>c.mine||c.origin==='rules'||browser),fresh=good.filter(c=>!rest.some(d=>d.front===c.front&&d.back===c.back));
      // a real question replaces the blank made from the same line; the small model's blanks only add to the list, unticked
      draft=[...fresh.map(c=>({...c,on:!browser})),...rest.map(c=>!browser&&!c.mine&&covered.has(c.quote)?{...c,on:false}:c)];
      review(browser?fresh.length+' more blank'+(fresh.length===1?'':'s')+' to look at. Tick the ones to keep.':'AI wrote '+good.length+' card'+(good.length===1?'':'s')+(bad.length?'. '+bad.length+' more '+(bad.length===1?'was':'were')+' thrown out for not matching your notes':'')+'. Fill-in-the-blank cards from the same lines are unticked.')
    }catch(e){say(ctrl.signal.aborted?'Stopped.':'The model failed: '+e.message+' Your other cards still work.')}
    finally{
      if(job===ctrl)job=null;
      if(box.isConnected){button.textContent=title;others.forEach(b=>b.disabled=false)}
    }
  }

  /* ---------- 5. the lecture, played on the body ---------- */
  function walk(ids){
    document.getElementById('lesson')?.remove();if(!ids.length)return;
    const bar=document.createElement('div');bar.id='lesson';document.body.append(bar);let k=0;
    const stop=()=>{bar.remove();document.removeEventListener('keydown',key)};
    function key(e){if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;if(e.key==='Escape')stop()}
    document.addEventListener('keydown',key);
    async function step(){
      const c=Deck.list()[ids[k]];if(!c)return stop();
      bar.innerHTML='<div class="note">'+(k+1)+' of '+ids.length+(c.loc?' · '+esc(c.loc):'')+'</div><strong>'+esc(c.quote||c.front+(c.back?' → '+c.back:''))+'</strong>'+
        (c.verdict==='conflict'?'<div class="conflict">The app’s sources say: '+esc(c.reference)+'</div>':'')+
        '<div class="row"><button class="btn small" id="lb" '+(k?'':'disabled')+'>Back</button><button class="btn small primary" id="ln">'+(k<ids.length-1?'Next':'Finish')+'</button><button class="btn small" id="lx">Stop</button></div>';
      $('lb').onclick=()=>{k--;step()};$('ln').onclick=()=>{if(++k>=ids.length){stop();setView('deck')}else step()};$('lx').onclick=()=>{stop();setView('deck')};
      await Deck.show(ids[k],0);
      [...panel.querySelectorAll('h2,h3')].find(h=>/ (cut|blocked)\b/.test(h.textContent))?.scrollIntoView({block:'start'});   // what this line does to the body, not the menu
    }
    return step();
  }
  /** One tap shows what a lecture turns into. One line is wrong on purpose, and starts unticked. */
  const EG=['Long thoracic nerve: serratus anterior → winged scapula','____: serratus anterior → winged scapula','Long thoracic nerve']; // a test checks that the importer really makes this;
  const SAMPLE='Brachial plexus injuries\n- Long thoracic nerve: serratus anterior → winged scapula\n- Radial nerve → wrist drop\n- Axillary nerve supplies deltoid and teres minor\n- Musculocutaneous nerve supplies biceps brachii\n- Suprascapular nerve supplies supraspinatus and infraspinatus\n- Ulnar nerve supplies pronator teres\n- Median nerve supplies flexor carpi radialis';
  let demo=false;
  async function sample(){if(view!=='deck')setView('deck');job?.abort();job=null;await Deck.ready();if(view!=='deck')return;name='Sample: brachial plexus';lines=split([{loc:'',text:SAMPLE}]);draft=propose(lines,name).map(c=>({...c,on:linked(c).verdict!=='conflict'}));demo=true;review()}
  return {EG,sample,open,read,split,propose,cloze,check,chunks,draftWith,hideWith,walk,SCHEMA,SYSTEM,use:p=>{provider=p||ollama}};
})();

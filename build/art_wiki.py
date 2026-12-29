# Wikipedia muscle infobox 'artery' field for every graph muscle (text CC BY-SA). Titles tried: "<name> muscle", "<name>".
import json,re,urllib.request,urllib.error,urllib.parse,time
G=json.load(open('/home/claude/studyapp/app/graph.json'));ms=list(G['muscles'])
def api(titles):
    q={'action':'query','prop':'revisions','rvprop':'content','rvslots':'main','format':'json','redirects':1,'titles':'|'.join(titles)}
    r=urllib.request.Request('https://en.wikipedia.org/w/api.php?'+urllib.parse.urlencode(q),headers={'User-Agent':'AnatomyGraph/0.1 (study app)'})
    for k in range(6):
        try: return json.load(urllib.request.urlopen(r,timeout=60))['query']
        except urllib.error.HTTPError as e:
            if e.code!=429: raise
            time.sleep(int(e.headers.get('Retry-After') or 10)+5*k)
    raise SystemExit('rate limited')
def clean(n):
    n=re.sub(r'^set of ','',n);n=re.sub(r' of (hand|foot)$',lambda m:' ('+m.group(1)+')',n);return n
cand={m:[clean(m)[0].upper()+clean(m)[1:]+' muscle',clean(m)[0].upper()+clean(m)[1:]] for m in ms}
out={}
allt=[t for v in cand.values() for t in v]
pages={}
for i in range(0,len(allt),20):
    q=api(allt[i:i+20]);red={x['from']:x['to'] for x in q.get('redirects',[])+q.get('normalized',[])}
    for p in q['pages'].values():
        if 'revisions' in p: pages[p['title']]=p['revisions'][0]['slots']['main']['*']
    for f,t in red.items():
        if t in pages: pages[f]=pages[t]
    time.sleep(3)
    # resolve chains after each batch
    for f,t in red.items():
        tt=red.get(t,t)
        if tt in pages: pages[f]=pages[tt]
for m,ts in cand.items():
    for t in ts:
        txt=pages.get(t)
        if not txt: continue
        a=re.search(r'\|\s*artery\s*=\s*(.+)',txt,re.I)
        if a:
            names=re.findall(r'\[\[([^\]|#]+)(?:[^\]]*)\]\]',a.group(1))
            names=[n.lower().strip() for n in names if 'arter' in n.lower() or 'branch' in n.lower() or 'arch' in n.lower()]
            if names: out[m]={'arteries':names,'page':t};break
json.dump(out,open('/home/claude/audit/raw/wiki_artery.json','w'),indent=0)
print('found',len(out),'/',len(ms));print(list(out.items())[:5])

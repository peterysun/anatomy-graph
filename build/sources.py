"""Refresh public muscle records. Only graph labels leave this build machine."""
import json,re,subprocess,sys,time,tempfile
from pathlib import Path
from urllib.parse import urlencode
root=Path(__file__).resolve().parents[1]
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True,parents=True)
props={'P3189':'nerve','P3490':'origin','P3491':'insertion','P3310':'action'}
def api(host,**params):
    url='https://'+host+'.org/w/api.php?'+urlencode(dict(format='json',**params))
    with tempfile.TemporaryDirectory() as t:
        body=Path(t)/'response'
        for i in range(5):
            time.sleep(1+2**i-1)
            result=subprocess.run(['curl','-LsS','--max-time','60','-A','AnatomyGraph/1.0 (https://peterysun.github.io/anatomy-graph/)','-o',str(body),'-w','%{http_code}',url],capture_output=True,text=True)
            if result.stdout=='429':
                time.sleep(30*(i+1));continue
            if result.stdout!='200':
                print(host,result.stdout,result.stderr[:90],flush=True);continue
            d=json.loads(body.read_text())
            if 'error' in d:
                print(d['error']);continue
            return d
        raise RuntimeError(host+' unavailable')
def batches(items,size=35):
    items=sorted(set(items))
    for i in range(0,len(items),size): yield items[i:i+size]
def names(m):
    s=re.sub('^set of ','',m)
    base=re.split(r'(?:head|part|belly) of ',s)[-1]
    alt=re.sub(' of (hand|foot)$',r' muscle (\1)',base)
    return list(dict.fromkeys(x.title()[0]+x[1:] for x in [s+' muscle',s,alt,base+' muscle',base]))
def fetch():
    muscles=json.loads((root/'graph.json').read_text())['muscles']
    titles={m:names(m) for m in muscles}
    pages={};redirects={}
    for i,group in enumerate(batches(sum(titles.values(),[]),25)):
        path=cache/f'wp{i}.json'
        if not path.exists():
            q=api('en.wikipedia',action='query',prop='revisions|pageprops',rvprop='content|ids',rvslots='main',ppprop='wikibase_item',titles='|'.join(group),redirects=1)['query']
            path.write_text(json.dumps(q))
        q=json.loads(path.read_text())
        for r in q.get('redirects',[])+q.get('normalized',[]):redirects[r['from']]=r['to']
        for p in q['pages'].values():
            if not p.get('revisions'):continue
            rev=p['revisions'][0]
            src=rev['slots']['main']['*']
            match=re.search(r'\{\{\s*infobox\s+(muscle|anatomy)\b',src,re.I)
            if not match:continue
            box=re.sub(r'<ref\b[^>]*?/>|<ref\b[^>]*>.*?</ref>','',src[match.end():],flags=re.I|re.S).split('\n}}')[0]
            entry=dict(title=p['title'],qid=p.get('pageprops',{}).get('wikibase_item'),url='https://en.wikipedia.org/w/index.php?oldid='+str(rev['revid']))
            for f in props.values():
                found=re.search(r'^\|\s*'+f+r's?\s*=\s*([^\n|][^\n]*)',box,re.I|re.M)
                if found:
                    s=re.sub(r'<ref.*?(?:/>|</ref>)','',found[1],flags=re.I)
                    s=re.sub(r'\[\[(?:[^]|]+\|)?([^]]+)\]\]',r'\1',s)
                    entry[f]=re.sub('<[^>]+>',' ',s).strip()[:500]
            pages[p['title']]=entry
        print(i,len(pages),'Wikipedia pages',flush=True)
    records={}
    for m,opts in titles.items():
        for x in opts:
            for _ in range(3):x=redirects.get(x,x)
            if x in pages:
                records[m]={'wp':pages[x],'wd':{}};break
    target=cache/'sources.json';target.write_text(json.dumps(records))
    def entities(keys,prop):
        out={}
        for i,group in enumerate(batches(keys)):
            path=cache/f'{prop}{i}.json'
            if not path.exists():
                data=api('www.wikidata',action='wbgetentities',ids='|'.join(group),props=prop,languages='en')['entities']
                path.write_text(json.dumps(data))
            out.update(json.loads(path.read_text()))
            print(prop,len(out),flush=True)
        return out
    ents=entities([r['wp']['qid'] for r in records.values() if r['wp']['qid']],'claims')
    ids=set()
    for r in records.values():
        claims=ents.get(r['wp']['qid'],{}).get('claims',{})
        for p,f in props.items():
            for claim in claims.get(p,[]):
                if claim.get('rank')=='deprecated':continue
                q=claim['mainsnak'].get('datavalue',{}).get('value',{}).get('id')
                if q:
                    ids.add(q);r['wd'].setdefault(f,[]).append(q)
    labels=entities(ids,'labels')
    for r in records.values():
        for f,values in r['wd'].items():
            r['wd'][f]='; '.join(labels.get(q,{}).get('labels',{}).get('en',{}).get('value',q) for q in values)
    target.write_text(json.dumps(records))
if __name__=='__main__':fetch()

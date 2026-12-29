"""Conservative agreement with named public records. No automatic promotions."""
import csv, gzip, json, re, sys
from collections import Counter
from pathlib import Path
root=Path(__file__).resolve().parents[1]
folder=Path(sys.argv[1])
records=json.loads((folder/'sources.json').read_text())
gray=json.loads((folder/'gray.json').read_text())
g=json.loads((root/'graph.json').read_text())
def normalize(s):
    s=s.lower().replace('peroneal','fibular').replace('peroneus','fibularis')
    s=re.sub(r'\b(?:inferior|lower|upper|superior) subscapular nerve','subscapular nerve',s)
    return ' '+re.sub(r'[^a-z0-9]+',' ',s).strip()+' '
def agrees(value,external):
    return bool(external) and all(normalize(x) in normalize(external) for x in value.split('; ') if x)
evidence={}
rows=[]
counts=Counter()
for m,r in g['muscles'].items():
    rec=records.get(m,{})
    wp,wd=rec.get('wp',{}),rec.get('wd',{})
    grayrec=gray.get(m,{})
    url=wp.get('url','')
    wdurl='https://www.wikidata.org/wiki/'+wp['qid'] if wp.get('qid') else ''
    r['src']={'Wikipedia':url,'Wikidata':wdurl}
    for f,status in list(r['status'].items()):
        val='; '.join(r['nerve']) if f=='nerve' else r['facts'][f]
        old=r.setdefault('audit',{}).get(f,{}).get('prior',status)
        sources=[name for name,data in [('Wikipedia',wp),('Wikidata',wd)] if val and agrees(val,data.get(f,''))]
        e={'sources':sources,'agree':len(sources),'prior':old}
        passage=grayrec.get('passages',{}).get(f,'')
        if old=='verified' and len(sources)==2:
            new='verified'
        elif old=='MATCH' and grayrec.get(f)=='MATCH' and passage:
            new='MATCH'
            e['gray']=m+'|'+f
            evidence[e['gray']]=passage
        else:new='needs review'
        r['audit'][f]=e
        r['status'][f]=new
        counts[(f,new)]+=1
        if new!='verified' or not val:
            rows.append([m,f,val,new,old,'; '.join(sources),wp.get(f,''),url,wd.get(f,''),wdurl,
                         grayrec.get(f,''),passage,'https://archive.org/details/101532328.nlm.nih.gov' if passage else ''])
    for f,v in r.get('unverified',{}).items():
        rows.append([m,f,v,'needs review','single source','',wp.get(f,''),url,wd.get(f,''),wdurl,'','',''])
def dump(v):return json.dumps(v,ensure_ascii=False,separators=(',',':')).encode()
(root/'graph.json').write_bytes(dump(g))
(root/'evidence.bin').write_bytes(gzip.compress(dump(evidence),mtime=0))
with (root/'HANDOFF/review/conflicts.csv').open('w',newline='') as f:
    w=csv.writer(f)
    w.writerow(['muscle','field','graph','status','prior','agreeing sources','Wikipedia','Wikipedia URL','Wikidata','Wikidata URL','Gray check','Gray OCR window','Gray URL'])
    for row in rows:w.writerow(["'"+v if v.startswith(('=','+','-','@')) else v for v in row])
print(counts)
print('Nursing deck',251+sum(n for (f,s),n in counts.items() if f in ('nerve','action') and s!='needs review'))

# Pull the artery branch tree from Wikidata (P3261 'anatomical branch of'), CC0.
import json,urllib.request,urllib.parse
Q='''SELECT ?a ?aLabel ?p ?pLabel WHERE { ?a wdt:P3261 ?p . ?a wdt:P31/wdt:P279* wd:Q9655 .
 SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }'''
u='https://query.wikidata.org/sparql?format=json&query='+urllib.parse.quote(Q)
r=urllib.request.Request(u,headers={'User-Agent':'AnatomyGraph/0.1 (study app; contact via github peterysun)'})
d=json.load(urllib.request.urlopen(r,timeout=120))
rows=[(b['aLabel']['value'].lower(),b['pLabel']['value'].lower()) for b in d['results']['bindings']]
json.dump(rows,open('/home/claude/audit/raw/wd_artery_tree.json','w'));print(len(rows),rows[:10])

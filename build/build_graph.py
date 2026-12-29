# Adds AI-written facts (ai_facts.F, F2) with their Gray's 1918 check status to graph.json and rebuilds nerve->muscle edges.
import sys;sys.path.insert(0,'/home/claude/studyapp/build')
from za_parts import MUS as ZMUS
import json, sys
sys.path.insert(0, '.')
from ai_facts import F, F2, PARENT
R = json.load(open('gray_check.json')); G = json.load(open('../app/graph.json'))
for m, (region, nerves, branch, action, origin, insertion) in {**F, **F2}.items():
    r = R[m]
    G['muscles'][m] = {'name': m, 'region': region, 'nerve': nerves, 'branch': branch, 'facts': {'action': action, 'origin': origin, 'insertion': insertion},
                       'unverified': {}, 'source': 'ai', 'sculpted': m in F2 and m not in ZMUS and m not in ('straight part of cricothyroid','oblique part of cricothyroid','posterior crico-arytenoid','lateral crico-arytenoid','transverse arytenoid','oblique arytenoid','thyro-arytenoid','vocalis','thyrohyoid'),
                       'status': {k: r[k] for k in ('nerve', 'action', 'origin', 'insertion')}, 'gray_name': r.get('gray_name', '')}
G['nerves'] = {}
for m, rec in G['muscles'].items():
    for n in rec['nerve']: G['nerves'].setdefault(n, []).append(m)
G['parent'] = PARENT
json.dump(G, open('../app/graph.json', 'w'), indent=1)
print(len(G['muscles']), 'muscles', len(G['nerves']), 'nerves')

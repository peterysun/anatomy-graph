"""Rewrite HANDOFF/review/cases.csv from the engine. Run after any change to root levels or findings; reviewer columns start empty."""
import asyncio, csv, subprocess, sys, time
from pathlib import Path
from playwright.async_api import async_playwright
root = Path(__file__).resolve().parents[1]; out = root / 'HANDOFF/review/cases.csv'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8799', '--bind', '127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(); await pg.goto('http://127.0.0.1:8799/index.html'); await pg.wait_for_selector('#load', state='detached', timeout=180000)
        cases = await pg.evaluate('Cases.generate()')
        if '--links' in sys.argv:
            await pg.evaluate("Deck.ready()")
            print(await pg.evaluate("()=>{S.track='pa';buildCards();return Deck.parse(['#separator:tab','#html:true',...ankiRows()].join('\\n')).filter((c,i)=>!c.links.length||(CARDS[i].m&&!c.links.some(l=>l.kind==='muscle'&&l.name===CARDS[i].m))).map(c=>[c.front,c.back,c.links.slice(0,3).map(l=>l.kind+l.name)])}"))
        with out.open('w', newline='') as f:
            w = csv.writer(f); w.writerow('ID,Status,Question,A,B,C,D,Key,Model source,Check side,Check level,Check ambiguity,Reviewer,Notes'.split(','))
            for c in cases: w.writerow([c['id'], c['status'], c['prompt'], *c['options'], c['answer'], c['src'], '', '', '', '', ''])
        print(len(cases), 'cases'); await b.close()
try: asyncio.run(main())
finally: srv.terminate()

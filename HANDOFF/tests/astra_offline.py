"""Playwright real CacheStorage upgrade. Pass the directory of a clean v19 export."""
import asyncio, sys, threading, http.server
from pathlib import Path
from playwright.async_api import async_playwright
from astra_walk import ARGS, ROOT, Quiet

class Version(Quiet):
    root=ROOT
    def __init__(self,*args,**kwargs):
        super().__init__(*args,**kwargs,directory=str(self.root))

async def run():
    old=Path(sys.argv[1]).resolve()
    assert "prefix+'v19'" in (old/'sw.js').read_text()
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Version)
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{srv.server_port}/'
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(args=ARGS)
        for upgrade in [False,True]:
            Version.root=old if upgrade else ROOT
            ctx=await browser.new_context()
            page=await ctx.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            await page.goto(url)
            await page.wait_for_function("!!navigator.serviceWorker.controller",timeout=120000)
            await page.evaluate("""async()=>{
              S.cards['tap:soleus']={box:2,seen:3,right:2,wrong:1,due:1};save()
              localStorage.setItem('anatomygraph_deck_v1',JSON.stringify({version:1,cards:[{front:'My note',back:'My text'}]}))
              await (await fetch('rig.bin')).arrayBuffer()
            }""")
            await page.wait_for_function("async()=>!!(await caches.match('rig.bin'))")
            if upgrade:
                Version.root=ROOT
                await page.evaluate("""async()=>{
                  const r=await navigator.serviceWorker.ready
                  const done=new Promise(ok=>navigator.serviceWorker.addEventListener('controllerchange',()=>ok(1),{once:true}))
                  await r.update()
                  return Promise.race([done,new Promise((_,fail)=>setTimeout(()=>fail(Error('No upgrade')),90000))])
                }""")
            # controllerchange may fire while the new worker is still migrating volumes.
            await page.wait_for_function("navigator.serviceWorker.controller?.state==='activated'",timeout=90000)
            keys=await page.evaluate("caches.keys()")
            assert len(keys)==1 and not keys[0].endswith('v19'),keys
            await ctx.set_offline(True)
            await page.reload()
            await page.wait_for_selector('#load',state='detached',timeout=120000)
            assert await page.evaluate("""async()=>{
                await Deck.ready()
                setView('practice')
                return !!$('startDay') && S.cards['tap:soleus'].seen===3 &&
                 Deck.list().some(c=>c.front==='My note') && (await (await fetch('rig.bin')).arrayBuffer()).byteLength>0
            }""")
            await page.click('#startDay')
            await page.wait_for_selector('[data-daily-choice]')
            await page.click('[data-daily-choice]')
            await page.wait_for_selector('#dayWhy')
            await page.reload()
            await page.wait_for_selector('#load',state='detached',timeout=120000)
            await page.click('#startDay')
            await page.wait_for_selector('#dayWhy')
            assert not errors,errors
            print('PASS', 'v19 upgrade' if upgrade else 'fresh install',keys,'offline reload, study, saved note, progress, optional rig')
            await ctx.close()
        await browser.close()
    srv.shutdown()
asyncio.run(run())

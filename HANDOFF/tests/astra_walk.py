"""Run from a checkout with a Playwright browser. Optional second argument is an older static root."""
import asyncio, json, sys, functools, threading, http.server
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
ARGS=['--use-angle=metal','--ignore-gpu-blocklist']
out = ROOT/'HANDOFF'/'astra'/(sys.argv[1] if __name__=='__main__' else '')
out.mkdir(exist_ok=True,parents=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

async def walk():
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(sys.argv[2] if len(sys.argv)>2 else ROOT)))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(args=ARGS)
        for w,h in [(1180,820),(390,844),(820,1180),(1440,900)]:
            p=await browser.new_page(viewport=dict(width=w,height=h),has_touch=True,service_workers='block')
            p.on('pageerror',lambda e:print('ERROR',str(e)))
            await p.goto(f'http://127.0.0.1:{srv.server_port}/')
            await p.wait_for_selector('#load',state='detached',timeout=120000)
            async def shot(name,js,ms=600):
                await p.evaluate('async()=>{'+js+'}')
                await p.wait_for_timeout(ms)
                if name=='slices': await p.wait_for_selector('#slc',timeout=90000)
                stat=await p.evaluate("""()=>[panel.querySelector('h2')?.textContent, panel.scrollWidth-panel.clientWidth,panel.scrollHeight-panel.clientHeight, [...document.querySelectorAll('button')].filter(b=>b.offsetHeight&&b.offsetHeight<40).length]""")
                print(w,name,*stat,flush=True)
                await p.screenshot(path=str(out/f'{w}-{name}.jpg'),quality=72)
            await shot('welcome','Intro.start(true)',1000)
            await shot('cut',"$('inA').click()",900)
            await shot('wrist',"$('inB').click()",1300)
            await shot('answer',"document.querySelector('[data-a]').click()")
            await shot('home',"$('inX').click();setView('explore');frameRegion('all');anim0Yaw(0)",900)
            await shot('structure',"sel='flexor carpi radialis';renderExplore();focusMuscle(sel)",900)
            for group,items in [('explore','inside skin move slices'),('injure','nerve artery neuro')]:
                await p.click(f'[data-place={group}]')
                for key in items.split():
                    await shot(key,f'document.querySelector("[data-seg={key}]").click()',1050)
            for key in ['clinic','needle','scan','practice','quiz','progress','deck']:
                await shot(key,f"setView('{key}')",800)
            for key,js in [('import',"await Deck.ready();Notes.open()"),('shape',"setView('clinic');$('clBody').click()"),('patient','Shell.patient()'),('signs','Shell.signs()'),('lab',"setView('practice');$('prLab').click()"),('case','Quick.open()'),('search',"setView('explore');$('findQ').focus()"),('ask',"$('findQ').blur();Ask.ask(Ask.TRY[0])"),('settings',"$('anX')?.click();$('gear').click()"),('guide',"$('openGuide').click()"),('review',"$('guide').close();$('settings').close();Review.open()")]:
                await shot(key,js,850)
            if await p.evaluate("typeof Daily!=='undefined'"):
                await shot('daily',"setView('practice');$('startDay').click()")
                await shot('feedback',"document.querySelector('[data-daily-choice]').click()")
                await shot('spot',"$('dayNext').click()")
                await shot('compare',"setView('cut');selectNerve('radial nerve');$('compareLevel').click()",900)
                await shot('alternate',"document.querySelector('[data-side-b]').click()")
                await shot('dim',"Shell.lights('dim');setView('explore');frameRegion('all');anim0Yaw(0)",900)
            await p.close()
        await browser.close()
    srv.shutdown()
if __name__=='__main__': asyncio.run(walk())

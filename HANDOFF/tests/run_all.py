#!/usr/bin/env python3
"""End-to-end checks for Anatomy Graph. Usage:  python HANDOFF/tests/run_all.py
Starts a static server at the repo root, drives headless Chromium (software WebGL), prints PASS/FAIL per check,
saves screenshots to HANDOFF/tests/shots/, exits non-zero on any failure or page error.
Add new checks as functions named check_* (they receive the page and return True or raise)."""
import asyncio, os, subprocess, sys, time, socket, contextlib
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]          # repo root = the app folder
SHOTS = Path(__file__).parent / 'shots'; SHOTS.mkdir(exist_ok=True)
PORT = int(os.environ.get('PORT', '8765'))
URL = f'http://127.0.0.1:{PORT}/index.html'
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']


def ev(js):  # helper: evaluate an expression in the page
    return f'() => ({js})'


async def check_load_and_pick(pg):
    hit = await pg.evaluate("()=>{for(let y=200;y<700;y+=40)for(let x=150;x<700;x+=40){const k=pick(x,y);if(k>=0&&P.parts[k].m)return P.parts[k].m}return null}")
    assert hit, 'tap-picking found no muscle'
    await pg.screenshot(path=str(SHOTS / 'explore.png')); return True


async def check_cut_radial(pg):
    await pg.click('.tab[data-v="cut"]'); await pg.wait_for_timeout(300)
    await pg.evaluate("()=>selectNerve('radial nerve')"); await pg.wait_for_timeout(800)
    n = await pg.evaluate(ev("musclesOf('radial nerve').length"))
    assert n >= 14, f'radial nerve supplies only {n} muscles'
    await pg.screenshot(path=str(SHOTS / 'cut_radial.png')); return True


async def check_variant_reversible(pg):
    base = await pg.evaluate("()=>{const v=variantFx('ulnar nerve');return v.spare.size+v.add.size}")
    await pg.evaluate("()=>{toggleVar('mga')}"); on = await pg.evaluate("()=>{const v=variantFx('ulnar nerve');return v.spare.size}")
    await pg.evaluate("()=>{toggleVar('mga')}"); off = await pg.evaluate("()=>{const v=variantFx('ulnar nerve');return v.spare.size+v.add.size}")
    assert on > 0 and off == base, f'variant not reversible (base {base}, on {on}, off {off})'; return True


async def check_artery_tree(pg):
    ok = await pg.evaluate("()=>{const a='brachial artery',b='radial artery';const A=downstream(a),B=downstream(b);return A.has(a)&&[...B].every(x=>A.has(x))&&blockArtery(a).lost.length>=blockArtery(b).lost.length}")
    assert ok, 'artery downstream sets are not nested'
    await pg.click('[data-cm="artery"]'); await pg.wait_for_timeout(300); await pg.click('[data-ar="brachial artery"]'); await pg.wait_for_timeout(1200)
    await pg.screenshot(path=str(SHOTS / 'block_brachial.png')); return True


async def check_disc_mapping(pg):
    table = {('C4/C5', 'posterolateral'): 'C5', ('C5/C6', 'posterolateral'): 'C6', ('C6/C7', 'posterolateral'): 'C7', ('C7/T1', 'posterolateral'): 'C8',
             ('L3/L4', 'posterolateral'): 'L4', ('L4/L5', 'posterolateral'): 'L5', ('L5/S1', 'posterolateral'): 'S1',
             ('L4/L5', 'foraminal'): 'L4', ('L5/S1', 'foraminal'): 'L5'}
    for (d, t), want in table.items():
        got = await pg.evaluate(f"()=>discRoots('{d}','{t}')[0]")
        assert got == want, f'{d} {t}: got {got}, want {want}'
    return True


async def check_laterality(pg):
    await pg.click('.tab[data-v="neuro"]'); await pg.wait_for_timeout(4000)
    bad = await pg.evaluate("""()=>{const out=[];for(const t of['capsule','midbrain','pons','medulla'])for(const s of['left','right']){const R=simulate({type:t,side:s});
      for(const[k,st]of R.hit){const p=P.parts[k],r=M()[p.m].region;if(st==='umn'&&p.side===s&&(r==='upper limb'||r==='lower limb'))out.push(t+' '+s+' '+p.n)}}return out.slice(0,5)}""")
    assert not bad, f'ipsilateral limb UMN weakness: {bad}'; return True


async def check_cord_monotonic(pg):
    bad = await pg.evaluate("""()=>{const out=[];for(const L of['C6','T6','L1']){const R=simulate({type:'complete',level:L});
      for(const[k,st]of R.hit){const rs=mRoots(P.parts[k].m);if(rs.length&&rs.every(r=>lidx(r)<lidx(L)))out.push(L+' '+P.parts[k].n)}}return out.slice(0,5)}""")
    assert not bad, f'cord lesion weakened muscles above its level: {bad}'; return True


async def check_cards_honest(pg):
    bad = await pg.evaluate("""()=>CARDS.filter(c=>c.type==='fact'||c.type==='nerve').filter(c=>!ok(c.m,c.type==='nerve'?'nerve':c.f)).map(c=>c.id).slice(0,5)""")
    assert not bad, f'cards built from unverified facts: {bad}'; return True


async def check_slices(pg):
    await pg.evaluate("()=>{setView('explore');sel='psoas major';renderExplore()}"); await pg.wait_for_timeout(300)
    await pg.click('#toslice'); await pg.wait_for_selector('#slc', timeout=180000); await pg.wait_for_timeout(1200)
    lab = await pg.evaluate("()=>SJ.names[SV.lab[vidx(SL.z,SL.y,SL.x)]]||''")
    assert 'psoas' in lab, f'3D psoas jumped to "{lab}"'
    await pg.screenshot(path=str(SHOTS / 'slices.png'))
    await pg.click('#sqs'); await pg.wait_for_timeout(800); await (await pg.query_selector('[data-sq]')).click(); await pg.wait_for_timeout(300)
    assert await pg.evaluate(ev("!!$('sfb').textContent")), 'mystery slice gave no feedback'; return True


async def check_anki(pg):
    rows = await pg.evaluate(ev("ankiRows().length"))
    assert rows >= 600, f'only {rows} Anki rows'; return True


async def main():
    with contextlib.closing(socket.socket()) as s:
        if s.connect_ex(('127.0.0.1', PORT)) == 0: srv = None
        else: srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    fails, errs = [], []
    try:
        async with async_playwright() as p:
            exe = os.environ.get('CHROME') or next((c for c in ['/usr/bin/google-chrome'] if os.path.exists(c) and not os.environ.get('USE_BUNDLED')), None)
            b = await p.chromium.launch(args=ARGS, **({'executable_path': exe} if exe else {}))
            pg = await b.new_page(viewport={'width': 1180, 'height': 820})
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text)); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_selector('#load', state='detached', timeout=180000); await pg.wait_for_timeout(800)
            for name, fn in [(n, f) for n, f in globals().items() if n.startswith('check_')]:
                try: await fn(pg); print('PASS', name)
                except Exception as e: fails.append(name); print('FAIL', name, '-', str(e)[:300])
            await b.close()
    finally:
        if srv: srv.terminate()
    if errs: print('PAGE ERRORS:', errs[:8])
    print(f'{len(fails)} failed' if fails or errs else 'ALL PASS')
    sys.exit(1 if fails or errs else 0)

asyncio.run(main())

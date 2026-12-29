"""Local headless smoke benchmark. Use identical browser, arguments and viewport between runs."""
import os,sys,time,subprocess,asyncio
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
    port=8797
    root=Path(sys.argv[1] if len(sys.argv)>1 else '.').resolve()
    proc=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        async with async_playwright() as pw:
            browser=await pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--use-angle=metal','--ignore-gpu-blocklist'] if os.getenv('METAL')=='1' else ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
            pg=await browser.new_page(viewport={'width':1180,'height':820})
            await pg.add_init_script("""const drawOld=WebGL2RenderingContext.prototype.drawElements;
            WebGL2RenderingContext.prototype.drawElements=function(...args){
              const result=drawOld.apply(this,args);
              if(!window.firstDraw){window.firstDraw=performance.now();requestAnimationFrame(()=>{window.firstPaint=performance.now()})}
              return result
            }""")
            await pg.goto(f'http://127.0.0.1:{port}/index.html')
            await pg.wait_for_function('window.firstPaint>0')
            await pg.wait_for_timeout(1250)
            await pg.mouse.move(320,240)
            await pg.mouse.down()
            print(await pg.evaluate("""async()=>{
              const start=performance.now(),n=12;

              for(let i=0;i<n;i++){
                cam.yaw+=.06;dirty=true;
                await new Promise(requestAnimationFrame);
              }
              gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
              return {firstFrameMs:Math.round(firstPaint),fps:n*1000/(performance.now()-start),bytes:performance.getEntriesByType('resource').reduce((s,r)=>s+r.encodedBodySize,performance.getEntriesByType('navigation')[0].encodedBodySize)}
            }"""))
            await browser.close()
    finally:proc.terminate()
asyncio.run(main())

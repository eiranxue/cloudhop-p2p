from playwright.sync_api import sync_playwright
import sys
from pathlib import Path
root=Path(__file__).parent
url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8342/'
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',headless=True)
 err=[]
 for mode in ['flight','mahjong','poker']:
  for w in [390,1280]:
   t=b.new_page(viewport=dict(width=w,height=844))
   t.set_default_timeout(5000)
   t.on('pageerror',lambda e:(print(e),err.append(e)))
   t.goto(url)
   t.locator('[data-mode='+mode+']').click()
   def shot(name):
    t.wait_for_timeout(350)
    t.screenshot(path=str(root/(mode+str(w)+name+'.png')),full_page=True)
    print(mode,w,name,t.evaluate('''[document.body.scrollWidth,...["#felt","#table",".hand",".controls"].map(s=>{let e=document.querySelector(s);if(e)return [e.clientHeight,e.scrollHeight,e.clientWidth,e.scrollWidth]})]'''))
   shot('home')
   t.locator('#solo').click()
   if mode=='flight':
    t.locator('#roll').click()
    t.wait_for_timeout(500)
    if t.locator('#moves button').count():
     t.locator('#moves button').first.click()
     t.wait_for_timeout(860)
   if mode=='poker':
    t.get_by_role('button',name='3 分').click()
    t.get_by_role('button',name='提示').click()
   if mode=='mahjong': t.locator('.hand button').first.click()
   shot('play')
   t.close()
 assert not err,err
 b.close()


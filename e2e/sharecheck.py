from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
url='https://eiranxue.github.io/cloudhop-p2p/'
root=Path(__file__).resolve().parent
local=Path('index.html').resolve().as_uri()
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',headless=True)
 errors=[]
 def page(w):
  t=b.new_page(viewport=dict(width=w,height=844))
  t.set_default_timeout(18000)
  t.on('pageerror',lambda e:(print(e),errors.append(str(e))))
  t.on('console',lambda m:print(m.text[:200]) if m.type=='error' else None)
  t.add_init_script("Object.defineProperty(navigator.clipboard,'writeText',{value:async text=>window.copied=text})")
  return t
 def click(t,s):t.get_by_role('button',name=s,exact=True).click()
 def share(t,target):
  click(t,'分享链接')
  assert t.input_value('.share-url')==target,t.input_value('.share-url')
  click(t,'复制链接')
  t.locator('dialog').wait_for(state='hidden')
  assert t.evaluate('copied')==target
 a=page(1280)
 c=page(375)
 try:
  a.goto(sys.argv[1] if len(sys.argv)>1 else local)
  a.locator('#board .counter').first.wait_for()
  assert a.locator('#board .counter').count()==16
  for w in [320,360,390,1280]:
   a.set_viewport_size(dict(width=w,height=844))
   assert a.evaluate('document.body.scrollWidth<=innerWidth && document.querySelector("#share").clientHeight<50')
   if w in (320,1280):a.screenshot(path=str(root/f'good-{w}.png'),full_page=True)
  share(a,url)
  print('Home and copy OK')
  a.locator('#host').click()
  code=a.inner_text('#code').replace('-','')
  link=url+'#'+code
  share(a,link)
  a.locator('#invite').click()
  assert a.evaluate('copied')==link
  print('Host and invitation OK',a.inner_text('#network'))
  a.wait_for_function("document.querySelector('#network').innerText.includes('邀请')")
  c.goto(link)
  c.locator('#join').click()
  c.get_by_text('已直连房主，等待开局',exact=True).wait_for()
  click(a,'开始游戏')
  c.locator('#playing').wait_for()
  share(a,link)
  a.locator('#roll').click()
  c.wait_for_function("document.querySelector('#log').innerText.includes('掷出')")
  print('P2P local/online OK',c.inner_text('#log'))
  c.close()
  click(a,'退出')
  click(a,'退出房间')
  a.locator('#host').wait_for()
  a.locator('#board .counter').first.wait_for()
  print('Exit OK')
  assert not errors
 finally:
  b.close()

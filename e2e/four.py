from playwright.sync_api import sync_playwright
import sys,os,time
from pathlib import Path
root=Path(__file__).resolve().parent
url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8342/'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True)
 errors=[]
 def tab(i,w=1280,h=840):
  ctx=b.new_context(viewport=dict(width=w,height=h),permissions=['clipboard-write','clipboard-read'])
  t=ctx.new_page()
  t.set_default_timeout(23000)
  t.on('pageerror',lambda e: (print('ERROR',i,str(e)),errors.append(e)))
  t.on('console',lambda e:print(i,e.type,e.text[:140]) if e.type=='error' else None)
  t.on('response',lambda r: print(i,'post',r.status) if 'ntfy' in r.url else None)
  t.on('websocket',lambda s:s.on('close',lambda s:print(i,'WS closed')))
  t.add_init_script("""window.pcs=[];window.openSockets=new Set();const rtc=window.RTCPeerConnection,ws=window.WebSocket;window.RTCPeerConnection=class extends rtc{constructor(c){super(c);pcs.push(this);this.oniceconnectionstatechange=()=>console.log(this.iceConnectionState)}};window.WebSocket=class extends ws{constructor(...a){super(...a);openSockets.add(this);this.addEventListener('close',()=>openSockets.delete(this))}}""")
  return t
 def shot(t,n):
  t.screenshot(path=str(root/(n+'.png')),full_page=True)
 def click(t,id):t.locator('#'+id).click()
 def press(t,s):t.get_by_role('button',name=s,exact=True).click()
 a=tab('a'); c=tab('c',390,844)
 try:
  a.goto(url);a.locator('#board .counter').first.wait_for()
  shot(a,'home')
  a.fill('#nickname','房主小白')
  click(a,'host')
  code=a.inner_text('#code').replace('-','')
  a.wait_for_function("document.getElementById('network').innerText.includes('邀请')")
  c.goto(url+'#'+code)
  c.fill('#nickname','同学小绿')
  shot(c,'mobile')
  click(c,'join')
  time.sleep(1)
  a.get_by_text('开始游戏',exact=True).wait_for()
  print('paired', c.inner_text('#crew'))
  shot(a,'lobby')
  more=[]
  for idx in [2,3]:
   d=tab(str(idx))
   d.goto(url)
   d.fill('#room',code)
   d.fill('#nickname','同学'+str(idx))
   click(d,'join')
   d.get_by_text('已直连房主，等待开局',exact=True).wait_for()
   more.append(d)
  players=[a,c]+more
  press(a,'开始游戏')
  c.locator('#playing').wait_for()
  for t in players:
   t.wait_for_function("openSockets.size===0")
   print('connected',t.evaluate("pcs.map(p=>p.connectionState)"))
   t.route('**/*',lambda r:r.abort())
  shot(c,'mobilegame')
  for n in range(22):
   a.wait_for_function("document.querySelector('.seat.active')")
   i=a.evaluate("[...document.querySelectorAll('.seat')].findIndex(t=>t.classList.contains('active'))")
   active=players[i]
   active.wait_for_function("!document.querySelector('#roll').disabled||document.querySelector('#moves button')")
   old=a.locator('#log').inner_html()
   if active.locator('#moves button').count():active.locator('#moves button').first.click()
   else:click(active,'roll')
   a.wait_for_timeout(200)
   assert a.locator('#log').inner_html()==c.locator('#log').inner_html(),(a.inner_text('#log'),c.inner_text('#log'))
   for d in more:
    assert d.evaluate('openSockets.size')==0
    assert d.locator('#log').inner_html()==a.locator('#log').inner_html()
   assert a.evaluate("openSockets.size")==c.evaluate("openSockets.size")==0
  shot(a,'played')
  print('played', a.inner_text('#log'))
  for t in players:t.unroute('**/*')
  c.evaluate("pcs[0].close()")
  a.get_by_text('开放重连',exact=True).wait_for()
  press(a,'开放重连')
  a.wait_for_function("document.getElementById('network').innerText.includes('邀请')")
  press(c,'重新连接')
  c.locator('#playing').wait_for()
  c.wait_for_timeout(550)
  assert a.locator('#log').inner_html()==c.locator('#log').inner_html()
  print('reconnect OK')
  assert not errors
 finally:
  for t,n in [(a,'host-final'),(c,'guest-final')]:
   try:
    print(n,t.inner_text('#desk')[:260])
    shot(t,n)
   except:pass
  b.close()

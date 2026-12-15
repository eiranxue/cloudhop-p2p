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
 for t in [a,c]:
  t.add_init_script("""window.WebSocket=class{constructor(){this.readyState=3;setTimeout(()=>this.onclose?.(),50)}close(){}}""")
 print('starting manual');a.goto(url)
 click(a,'host')
 c.goto(url+'#'+a.inner_text('#code'))
 click(c,'join')
 for t in [a,c]:t.locator('summary').click()
 print(c.inner_text('#desk'));print(a.inner_text('#desk'))
 def exchange(src,dst):
  src.wait_for_function("document.getElementById('outCode').value.startsWith('CH1.')")
  signal=src.input_value('#outCode')
  print('encrypted signal size',len(signal))
  dst.fill('#inCode',signal)
  click(dst,'accept')
 exchange(c,a)
 exchange(a,c)
 press(a,'开始游戏')
 c.locator('#playing').wait_for()
 click(a,'roll')
 c.wait_for_timeout(350)
 assert a.locator('#log').inner_html()==c.locator('#log').inner_html()
 print('Manual OK')
 assert not errors
 b.close()

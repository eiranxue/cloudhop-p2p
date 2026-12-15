from playwright.sync_api import sync_playwright
import sys
from pathlib import Path
root=Path(__file__).parent
url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8342/'
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',headless=True)
 for mode in ['flight']:
  ctx=browser.new_context()
  ctx.add_init_script("""window.pcs=[];window.received=[];
   const U=window.RTCPeerConnection;
   window.RTCPeerConnection=class extends U{constructor(){super({iceServers:[]});pcs.push(this)}
    createDataChannel(...a){let c=super.createDataChannel(...a);c.addEventListener('message',e=>{let m=JSON.parse(e.data);if(m.type==='state')received.push(m)});return c}}
   let ch;
   window.WebSocket=class{constructor(url){ch=this.c=new BroadcastChannel(url);ch.onmessage=e=>this.onmessage?.({data:e.data});this.readyState=1;setTimeout(()=>this.onmessage?.({data:'{"event":"open"}'}),10)}
   close(){this.c.close();this.readyState=3}}
   const f=window.fetch;window.fetch=(url,o)=>{if(!url.includes('ntfy.sh'))return f(url,o);ch.postMessage(JSON.stringify({event:'message',message:o.body}));return Promise.resolve({ok:true})}
   const orig=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a.length===1&&a instanceof Uint8Array){a[0]=5;return a}return orig(a)}
  """)
  errors=[]
  def page(i):
   t=ctx.new_page()
   t.set_viewport_size(dict(width=1280 if i==0 else 390,height=845))
   t.set_default_timeout(7500)
   t.on('pageerror',lambda e:(print('ERROR',e),errors.append(str(e))))
   t.goto(url if i==0 else url+'#'+code)
   t.fill('#nickname','测试玩家'+str(i))
   return t
  def click(t,name):t.get_by_role('button',name=name,exact=True).click()
  a=page(0)
  a.locator('[data-mode='+mode+']').click()
  a.locator('#host').click()
  code=a.inner_text('#code')
  players=[a]
  try:
   for j in range(1,dict(mahjong=4,poker=3,flight=2)[mode]):
    t=page(j)
    players.append(t)
    t.locator('#join').click()
    t.get_by_text('已直连房主，等待开局',exact=True).wait_for()
   click(a,'开始游戏')
   c=players[1]
   for t in players:t.locator('#playing').wait_for()
   a.wait_for_function("document.querySelector('#crew').textContent.includes('ms')")
   print(mode,a.inner_text('#crew'))
   if mode=='flight':
    a.locator('#roll').click()
    a.locator('#moves button').first.click()
    a.locator('.landing').wait_for(state='attached')
    a.wait_for_timeout(810)
    print(a.evaluate("""[document.visibilityState,document.getAnimations().map(x=>[x.effect.target.className,x.currentTime,x.playState]),document.querySelector('#action').innerText]"""))
    a.wait_for_function("!document.querySelector('.landing')")
    assert a.locator('.counter:not(.base):visible').count()==1
   else:
    for t in players[1:]:
     assert t.evaluate("!('hands' in received.at(-1).game)&&!('wall' in received.at(-1).game)&&!received.at(-1).game.kitty?.length")
    for k in range(18):
     i=a.evaluate("[...document.querySelectorAll('.seat')].findIndex(t=>t.classList.contains('active'))")
     t=players[i]
     if a.locator('#wait button').count():break
     t.wait_for_function("document.querySelector('.controls button')")
     if mode=='poker':
      if k==0:click(t,'3 分')
      elif t.locator('.controls .go').count():
       if t.locator('.controls button:disabled').count()>=3:click(t,'不出')
       else:
        click(t,'提示')
        t.locator('.controls .go').click()
     else:
      if t.locator('.hand button:enabled').count():
       t.locator('.hand button').first.click()
       click(t,'打出')
      else:t.locator('.controls button').first.click()
     for t in players[1:]:t.wait_for_function("n=>received.at(-1).game.rev===n",arg=k+1)
   for t in players[1:]:
    assert t.inner_html('#log')==a.inner_html('#log')
    assert t.evaluate("received.every(m=>!m.game||(!('hands' in m.game)&&!('wall' in m.game)))")
   for t,label in [(a,'host'),(c,'guest')]:
    t.screenshot(path=str(root/(mode+label+'.png')),full_page=True)
   old=c.inner_html('#log')
   hand=c.locator('.hand button').all_text_contents()
   c.evaluate("pcs[0].close()")
   click(a,'开放重连')
   click(c,'重新连接')
   c.locator('#playing').wait_for()
   assert c.inner_html('#log')==old and hand==c.locator('.hand button').all_text_contents()
   print('reconnected',mode,c.inner_text('#connection'),c.inner_text('#crew'))
   assert not errors
  finally:
   for t in players:print(t.inner_text('#desk')[:150])
   ctx.close()
 browser.close()


from playwright.sync_api import sync_playwright
import sys
u='https://eiranxue.github.io/cloudhop-p2p/'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True)
 a=b.new_page()
 c=b.new_page(viewport=dict(width=390,height=844))
 errs=[]
 for t in [a,c]:
  t.on('pageerror',lambda e:errs.append(str(e)))
  t.set_default_timeout(22000)
 def click(t,s):t.get_by_role('button',name=s,exact=True).click()
 try:
  a.goto(u)
  print(a.title(),a.locator('#modes').count())
  if not a.locator('#modes').count():
   a.goto(u+'?v=d26ecba')
  print(a.inner_text('#modes'))
  a.locator('[data-mode=mahjong]').click()
  a.locator('#host').click()
  a.wait_for_function("document.querySelector('#network').innerText.includes('邀请')")
  code=a.inner_text('#code')
  c.goto(u+'?v=d26ecba#'+code)
  c.locator('#join').click()
  c.get_by_text('已直连房主，等待开局',exact=True).wait_for()
  a.locator('#connection').click()
  assert 'IPv6' in a.inner_text('#dialog')
  click(a,'知道了')
  for j in range(2):click(a,'＋ 添加电脑')
  click(a,'开始游戏')
  c.locator('.hand button').first.wait_for()
  a.locator('.hand button').first.click()
  click(a,'打出')
  c.wait_for_function("document.querySelector('.river .face')")
  print('live P2P',c.inner_text('#role'),c.inner_text('#connection'),c.locator('.metrics').first.inner_text(),c.locator('.hand button').count(),c.inner_text('#log'))
  assert 'ms' in c.locator('.metrics').first.inner_text()
  c.close()
  a.goto(u+'?v=d26ecba')
  a.locator('[data-mode=poker]').click()
  a.locator('#solo').click()
  click(a,'3 分')
  click(a,'提示')
  a.locator('.controls .go').click()
  assert a.locator('.played').count()==1
  print('live poker',a.inner_text('#log'))
  a.goto(u+'?v=d26ecba')
  a.locator('#solo').click()
  a.locator('#roll').click()
  a.wait_for_timeout(800)
  print('live flight',a.inner_text('#log'))
  assert not errs,errs
 finally:
  print('errors',errs)
  b.close()

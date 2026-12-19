from playwright.sync_api import sync_playwright
import sys
from pathlib import Path

root = Path(__file__).parent
url = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8345/'

INIT_SCRIPT = """window.pcs=[];window.received=[];
const U=window.RTCPeerConnection;
window.RTCPeerConnection=class extends U{constructor(){super({iceServers:[]});pcs.push(this)}
 createDataChannel(...a){let c=super.createDataChannel(...a);c.addEventListener('message',e=>{let m=JSON.parse(e.data);if(m.type==='state')received.push(m)});return c}}
let ch;
window.WebSocket=class{constructor(url){ch=this.c=new BroadcastChannel(url);ch.onmessage=e=>this.onmessage?.({data:e.data});this.readyState=1;setTimeout(()=>this.onmessage?.({data:'{"event":"open"}'}),10)}
close(){this.c.close();this.readyState=3}}
const f=window.fetch;window.fetch=(url,o)=>{if(!url.includes('ntfy.sh'))return f(url,o);ch.postMessage(JSON.stringify({event:'message',message:o.body}));return Promise.resolve({ok:true})}
"""

with sync_playwright() as p:
  browser = p.chromium.launch(channel='chrome', headless=True)

  # 1. 首页 4 模式预览 + UNO 4人联机 + 快捷气泡 + 打完/多轮交互
  ctx = browser.new_context()
  ctx.add_init_script(INIT_SCRIPT)
  errors = []

  def make_page(i, code=''):
    t = ctx.new_page()
    t.set_viewport_size(dict(width=1280 if i == 0 else 390, height=845))
    t.set_default_timeout(8000)
    t.on('pageerror', lambda e: (print('ERROR', e), errors.append(str(e))))
    t.goto(url if i == 0 else url + '#' + code)
    t.fill('#nickname', '玩家' + str(i))
    return t

  a = make_page(0)
  a.locator('[data-mode=uno]').click()
  a.screenshot(path=str(root / 'home_uno.png'), full_page=True)
  a.locator('#host').click()
  code = a.inner_text('#code')
  players = [a]
  try:
    for j in range(1, 4):
      t = make_page(j, code)
      players.append(t)
      t.locator('#join').click()
      t.get_by_text('已直连房主，等待开局', exact=True).wait_for()

    a.get_by_role('button', name='开始游戏', exact=True).click()
    for t in players:
      t.locator('#playing').wait_for()

    # 发送快捷表情气泡，验证房主与客人牌桌/座位同步弹出气泡
    players[1].get_by_role('button', name='💥 炸他！', exact=True).click()
    a.locator('.table-bubble').wait_for()
    assert '炸他' in a.locator('.table-bubble').first.inner_text()

    # 进行若干回合 UNO 对局
    for step in range(10):
      if a.locator('#wait button').count():
        break
      idx = a.evaluate("[...document.querySelectorAll('.seat')].findIndex(t=>t.classList.contains('active'))")
      cur = players[idx]
      cur.wait_for_function("document.querySelector('.controls button')")
      enabled_cards = cur.locator('.hand button:enabled')
      if enabled_cards.count() > 0:
        enabled_cards.first.click()
        # 如果选到万能牌会出现颜色按钮
        if cur.locator('.controls .color-pick').count() > 0:
          cur.locator('.controls .color-pick').first.click()
        else:
          go = cur.locator('.controls .go:enabled')
          if go.count() > 0:
            go.click()
      else:
        cur.get_by_role('button', name='摸牌', exact=True).click()
      for t in players[1:]:
        t.wait_for_function("n=>received.at(-1).game.rev>=n", arg=step + 1)

    # 隐私断言：对局中不泄露 hands / deck
    for t in players[1:]:
      assert t.evaluate("received.every(m=>!m.game||(!('hands' in m.game)&&!('deck' in m.game)))")

    a.screenshot(path=str(root / 'unohost.png'), full_page=True)
    players[1].screenshot(path=str(root / 'unoguest.png'), full_page=True)
    print('UNO 4P OK')

    # 2. 验证新开 4 人房直接切 3 人斗地主（观战轮换席）
    ctx2 = browser.new_context()
    ctx2.add_init_script(INIT_SCRIPT)
    h = ctx2.new_page()
    h.set_viewport_size(dict(width=1280, height=845))
    h.set_default_timeout(8000)
    h.on('pageerror', lambda e: (print('ERROR2', e), errors.append(str(e))))
    h.goto(url)
    h.fill('#nickname', '房主A')
    h.locator('[data-mode=poker]').click()
    h.locator('#host').click()
    code2 = h.inner_text('#code')
    guests = []
    for j in range(1, 4):
      g = ctx2.new_page()
      g.set_viewport_size(dict(width=390, height=845))
      g.set_default_timeout(8000)
      g.on('pageerror', lambda e: (print('ERROR2', e), errors.append(str(e))))
      g.goto(url + '#' + code2)
      g.fill('#nickname', '朋友' + str(j))
      g.locator('#join').click()
      g.get_by_text('已直连房主，等待开局', exact=True).wait_for()
      guests.append(g)

    # 4 人同房玩斗地主：大厅显示观战轮换说明，且“开始游戏”可用
    assert '轮换' in h.inner_text('#wait')
    h.get_by_role('button', name='开始游戏', exact=True).click()
    for g in [h, *guests]:
      g.locator('#playing').wait_for()
    # 第 4 位玩家（guests[2]）处于观战态，不拿到任何手牌
    assert '观战中' in guests[2].inner_text('#felt')
    assert guests[2].locator('.hand button').count() == 0
    guests[2].screenshot(path=str(root / 'spectator.png'), full_page=True)
    print('Spectator 4P->Poker OK')

    # 3. 跨标签页重连验证：客人 1 断线并彻底关闭标签页，房主开放重连，用全新页面打开邀请链接自动 reclaim 回原座位！
    old_hand = guests[0].locator('.hand button').all_text_contents()
    guests[0].evaluate("pcs[0].close()")
    guests[0].close()
    h.get_by_role('button', name='开放重连', exact=True).wait_for()
    h.get_by_role('button', name='开放重连', exact=True).click()
    reborn = ctx2.new_page()
    reborn.set_viewport_size(dict(width=390, height=845))
    reborn.set_default_timeout(8000)
    reborn.on('pageerror', lambda e: (print('ERROR_REBORN', e), errors.append(str(e))))
    reborn.goto(url + '#' + code2)
    reborn.locator('#join').click()
    reborn.locator('#playing').wait_for()
    assert reborn.locator('.hand button').all_text_contents() == old_hand
    print('Cross-tab reclaim reconnect OK')
    ctx2.close()

    # 4. 离线 local.js（file:// 协议）启动与单人练习随时切换游戏验证
    ctx3 = browser.new_context()
    f = ctx3.new_page()
    f.set_viewport_size(dict(width=1280, height=845))
    f.set_default_timeout(8000)
    f.on('pageerror', lambda e: (print('ERROR_LOCAL', e), errors.append(str(e))))
    f.goto((root.parent / 'index.html').as_uri())
    f.locator('[data-mode=uno]').click()
    f.locator('#solo').click()
    f.locator('#playing').wait_for()
    # 单人练习中途直接切到斗地主
    f.locator('.switcher').get_by_role('button', name='斗地主', exact=True).click()
    f.wait_for_function("document.querySelector('#felt').classList.contains('poker')")
    print('Offline local.js & solo mid-game switch OK')
    ctx3.close()

    assert not errors, errors
  finally:
    ctx.close()
    browser.close()

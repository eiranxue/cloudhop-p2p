import {choices,colors,teams,FINISH} from './game.js?v=6'
import * as flight from './game.js?v=6'
import * as mahjong from './mahjong.js?v=6'
import * as poker from './poker.js?v=6'
import * as uno from './uno.js?v=6'
import {view} from './cards.js?v=6'
import {preview,drawTable,setTableMuted,resetTableSelection,showTableBubble} from './table.js?v=6'
import {initBoard,drawBoard,jet,fly,previewMove} from './board.js?v=6'
import {Room,newCode,parseCode} from './network.js?v=6'
import {playSound} from './sound.js?v=6'

const $=id=>document.getElementById(id)
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const nameOf=s=>String(s||'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,12)||'小飞侠'
const format=code=>code.match(/.{4}/g).join('-')
const makeButton=(text,fn,parent,kind='primary')=>{
  const b=document.createElement('button')
  b.className=kind
  b.textContent=text
  b.onclick=fn
  parent.append(b)
  return b
}
const ROOM_MAX=6
const seatColors=[...colors,'#8b5cf6','#ec4899']
const EMOTES=[
  {id:'hurry',text:'⏳ 快点吧'},
  {id:'nice',text:'👍 打得好'},
  {id:'boom',text:'💥 炸他！'},
  {id:'close',text:'😱 差点赢'},
  {id:'lol',text:'😂 哈哈'},
  {id:'again',text:'🔥 再来一局'}
]
const emoteMap=Object.fromEntries(EMOTES.map(e=>[e.id,e.text]))
const seatBubbles=new Map()
const emoteCooldown=new Map()

let net,owner=false,solo=false,me=-1,hostLink=null,g=null,players=[],seats=[],roster=[],ticket,reclaimTickets=[],code,round=0
let toastTimer,cpuTimer,offline=false,muted=false,wake,waking=false,leaving=false
const SAVE='cloudhop-host'
const TICKET_PREFIX='cloudhop-ticket:'
const ended=()=>!!g&&['won','draw'].includes(g.phase)
const mySeat=()=>g?roster.indexOf(me):-1
const modes={
  flight:{rules:flight,name:'飞行棋',min:2,max:4,title:'准备起飞！'},
  mahjong:{rules:mahjong,name:'麻将',min:4,max:4,title:'四人麻将'},
  poker:{rules:poker,name:'斗地主',min:3,max:3,title:'斗地主'},
  uno:{rules:uno,name:'UNO',min:2,max:6,title:'UNO 纸牌'}
}
let mode='flight',motion,lastRev

function choose(key){
  mode=key
  const {min,max,title}=modes[key]
  for(const b of $('modes').children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
  document.querySelector('.banner h1').textContent=title
  document.querySelector('.banner p').textContent=(min===max?max:min+'–'+max)+' 人 · 好友直连'
  preview(mode)
}
for(const b of $('modes').children)b.onclick=()=>choose(b.dataset.mode)

const names=['橘子汽水','小小机长','椰子冰','晴天号','奶油云朵','柠檬茶','小豆包','蓝莓派']
$('nickname').value=names[Math.floor(Math.random()*names.length)]
try{$('nickname').value=localStorage.pilotName||$('nickname').value}catch{}
const homeURL=location.href.split(/[?#]/)[0]
const inviteURL=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  ?'https://eiranxue.github.io/cloudhop-p2p/':homeURL
const incoming=parseCode(location.hash)
if(incoming){
  $('modes').hidden=true
  $('room').value=format(incoming)
  $('join').textContent='进房'
  document.querySelector('.banner h1').textContent='收到邀请！'
  document.querySelector('.banner p').textContent='确认昵称，点进房'
  $('host').hidden=true
  document.querySelector('.split span').textContent='好友房间'
  $('solo').textContent='返回首页'
}

function toast(msg) {
  clearTimeout(toastTimer)
  $('toast').textContent=msg
  $('toast').style.display='block'
  toastTimer=setTimeout(()=>$('toast').style.display='none',3400)
}
function modal(title,body,confirm,label='知道了'){
  const d=$('dialog')
  d.innerHTML='<h2>'+title+'</h2>'+body
  makeButton(label,()=>{d.close();confirm?.()},d)
  if(confirm)makeButton('取消',()=>d.close(),d,'link')
  if(!d.open)d.showModal()
}
async function copy(text){
  if(!text)return toast('还没有生成，请稍等')
  try {await navigator.clipboard.writeText(text);toast('已复制，发给同学吧')}
  catch {modal('长按或全选复制','<textarea readonly>'+escape(text)+'</textarea>');$('dialog').querySelector('textarea').select()}
}

$('guide').onclick=()=>mode==='mahjong'?modal('四人麻将',
  '<p>万、筒、条和字牌共 136 张，东家先打。点选手牌后可再点同一张牌或「打出」按钮出牌，摸到的牌在最右侧。选牌时自动提示听牌与场上剩余张数。</p>'+
  '<p>胡优先，其次杠或碰，只有下家能吃。同级按离出牌者的顺序，过牌只放弃当前选项。支持暗杠和补杠，杠后补摸。</p>'+
  '<p>四组顺子或刻子（杠算一组）加一对将，或门清七对（四张相同可作两对）可胡。字牌不组顺子，流局和胡牌结束均会亮牌复盘。</p>'+
  '<p><b>轮庄与记分</b>　每局庄家轮换。自摸三家各付 1 分，点炮由放炮者付 3 分，积分在房间内累计。</p>'):
  mode==='poker'?modal('三人斗地主',
  '<p>每人 17 张，按顺序叫 1–3 分或不叫，最高分当地主并收 3 张底牌。叫 3 分直接当地主，无人叫则重发。</p>'+
  '<p>支持<b>鼠标拖动或手指横滑连选</b>，也支持右上角切换排序方向。连续点击「提示」可在多组可压方案间切换；非自己回合可提前预选牌。快捷键：<code>H</code> 提示、<code>P</code> 不出、<code>Esc</code> 重选、<code>Enter</code> 出牌。</p>'+
  '<p>支持单、对、三张、三带一或一对、顺子、连对、飞机及带单或对子（含拆炸弹与多义牌型）、四带二或两对、炸弹和王炸。2 和王不连。结束自动摊牌复盘。</p>'+
  '<p><b>记分与观战</b>　本局分 = 叫分 × 2<sup>炸弹数</sup>，春天或反春再翻倍。房间超过 3 人时自动安排观战并每局轮换上桌。</p>'):
  mode==='uno'?modal('UNO 彩色纸牌',
  '<p>2–6 人同桌，每人发 7 张牌。轮到你时打出与桌面顶牌<b>同颜色、同数字或同功能</b>的牌，也可随时打出万能变色牌（✦）或 +4 牌并选择下一轮颜色。</p>'+
  '<p>无牌可出时点「摸牌」或直接点中央牌堆摸 1 张；若刚摸的牌正好能出，可直接打出或选「过」保留。2 人局中「反转」等同「跳过」。</p>'+
  '<p>点选一张牌可再点一次直接打出；剩 1 张自动喊出 UNO！先出完手牌者获胜，按其余对手剩余张数结算积分（剩 ≥7 张付 2 分，否则 1 分）。</p>'):
  modal('飞行手册',
  '<p><b>邀请好友</b>　房主发链接，好友进房。满 2 人可开局，最多 4 人上桌（超过则轮流观战），也可添加电脑。请保持房主页面打开。</p>'+
  '<p><b>起飞与连掷</b>　掷出 5 或 6 可从机场起飞，也能选在途飞机。悬停在可选飞机或编号上可预览落点与击回提示。6 可再掷，连续第三次 6 直接换人。</p>'+
  '<p><b>航线</b>　沿箭头顺时针前进。落在同色外圈格加飞 4 格，落在同色 ✦ 加飞 12 格，不连续跳。起飞和最后一段不跳。</p>'+
  '<p><b>抵达与重连</b>　最终落点上的对手全部回机场，先到齐 4 架获胜。掉线后房主开放重连，好友即使重开邀请链接也能凭本地凭证自动回到原座位；房主误刷新可在首页点“继续上次的房间”。</p>')

function speaker(){
  $('sound').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" width="21" height="21"><path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="'+(muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14')+'"/></svg>'
  $('sound').setAttribute('aria-pressed',String(!muted))
  setTableMuted(muted)
}
function sfx(kind){playSound(kind,muted)}
speaker()
$('sound').onclick=()=>{muted=!muted;speaker();sfx('turn')}

$('connection').onclick=()=>modal('连接状态',
  '<p>每位好友单独直连房主。房主能看到所有好友的线路，好友只看到自己与房主之间的线路。</p>'+
  '<p><b>IPv4 / IPv6</b> 表示 WebRTC 当前选用的地址类型。部分浏览器会隐藏地址，此时显示「IP 隐藏」。</p>'+
  '<p><b>ms</b> 是消息往返一次的延迟，每 3 秒测量一次。切到后台可能使读数偏高。</p>'+
  '<p>开局后会关闭临时信令，游戏仍保持直连。掉线后房主点开放重连，好友在原浏览器重连即可回到原座位。</p>')

$('leave').onclick=()=>modal('退出房间？','<p>'+(owner&&!solo?'房主退出后，本房间会解散。':'确定结束本次连接吗？')+'</p>',()=>{
  leaving=true
  const room=net
  net=null
  room?.close()
  try{localStorage.removeItem(SAVE);sessionStorage.removeItem(SAVE)}catch{}
  location.replace(homeURL)
},'退出房间')

window.addEventListener('beforeunload',e=>{
  if(!leaving&&!solo&&g&&!ended()){
    e.preventDefault()
    e.returnValue=''
  }
})

$('copyCode').onclick=()=>copy(format(code))
$('invite').onclick=()=>copy(inviteURL+'#'+code)
$('share').onclick=$('roomShare').onclick=()=>{
  const room=!!code&&!solo
  const url=room?inviteURL+'#'+code:inviteURL
  const title=room?'分享房间链接':'分享在线大厅'
  const note=!room?'好友打开链接后可以选择游戏。':g?'已开局，仅供原玩家重连。请让房主先开放重连。':
    '好友打开链接即可进房（最多 6 人，超出桌位自动观战轮换）。请只发给信任的朋友。'
  const d=$('dialog')
  d.innerHTML='<h2>'+title+'</h2><p>'+note+'</p><textarea class="share-url" aria-label="分享链接" rows="3" readonly></textarea>'
  const field=d.querySelector('textarea')
  field.value=url
  field.onclick=()=>field.select()
  makeButton('复制链接',async()=>{
    try{await navigator.clipboard.writeText(url);d.close();toast('链接已复制')}
    catch{field.focus();field.select();d.querySelector('p').textContent='请长按复制，或按 Ctrl + C。'}
  },d)
  if(navigator.share)makeButton('系统分享',async()=>{
    try{await navigator.share({title:'云上棋社',url});d.close()}
    catch(e){if(e.name!=='AbortError')d.querySelector('p').textContent='系统分享不可用，请复制链接。'}
  },d,'secondary')
  makeButton('关闭',()=>d.close(),d,'link')
  d.showModal()
}
$('copySignal').onclick=()=>copy($('outCode').value)
$('manual').ontoggle=()=>{
  if($('manual').open&&!owner&&net?.accepting&&!$('outCode').value&&!net.pending.size)
    net.offer().catch(()=>toast('请重新生成请求'))
}
$('newOffer').onclick=()=>{
  $('outCode').value=''
  net.offer(true).catch(()=>toast('无法创建请求'))
}
$('accept').onclick=async()=>{
  const raw=$('inCode').value
  if(!raw.trim())return toast('请先粘贴连接码')
  $('accept').disabled=true
  try {
    await net.receive(raw)
    $('inCode').value=''
    toast(owner?'请把应答码发给同学':'正在尝试建立直连')
  } catch {toast('检查连接码和房间码，连接码有效期 5 分钟')}
  finally{$('accept').disabled=false}
}

function identity(){
  const name=nameOf($('nickname').value)
  try{localStorage.pilotName=name}catch{}
  return name
}
function loadSessionTicket(roomCode){
  try{
    const s=sessionStorage.getItem(roomCode)
    if(s&&/^[A-Z2-9]{16}$/.test(s))return s
  }catch{}
  return ''
}
function loadReclaimTickets(roomCode){
  const key=TICKET_PREFIX+roomCode
  try{
    const raw=localStorage.getItem(key)
    if(raw){
      const obj=JSON.parse(raw)
      if(obj&&Date.now()-obj.time<6*3600e3){
        const list=Array.isArray(obj.tickets)?obj.tickets:typeof obj.ticket==='string'?[obj.ticket]:[]
        return list.filter(t=>typeof t==='string'&&/^[A-Z2-9]{16}$/.test(t)).slice(0,6)
      }
      localStorage.removeItem(key)
    }
  }catch{}
  return []
}
function saveTicket(roomCode,value){
  try{
    const prev=loadReclaimTickets(roomCode).filter(t=>t!==value)
    localStorage.setItem(TICKET_PREFIX+roomCode,JSON.stringify({tickets:[value,...prev].slice(0,6),time:Date.now()}))
    sessionStorage.setItem(roomCode,value)
  }catch{}
}

// 快捷表情气泡（房主广播、本机和牌桌联动）。
function triggerBubble(roomIndex,id){
  const text=emoteMap[id]
  if(!text)return
  const prev=seatBubbles.get(roomIndex)
  if(prev)clearTimeout(prev.timer)
  seatBubbles.set(roomIndex,{text,timer:setTimeout(()=>{seatBubbles.delete(roomIndex);paintSeatBubbles()},3200)})
  paintSeatBubbles()
  const seat=g?roster.indexOf(roomIndex):-1
  if(g&&mode!=='flight'&&seat>=0)showTableBubble(seat,text)
  sfx('chat')
}
function paintSeatBubbles(){
  for(const el of $('crew').querySelectorAll('.seat-bubble'))el.remove()
  for(const [idx,entry] of seatBubbles){
    const row=$('crew').children[idx]
    if(!row)continue
    const span=document.createElement('span')
    span.className='seat-bubble'
    span.textContent=entry.text
    row.append(span)
  }
}
function sendEmote(id){
  if(!emoteMap[id]||me<0)return
  const now=Date.now()
  if(now-(emoteCooldown.get('self')||0)<1400)return
  emoteCooldown.set('self',now)
  if(owner){
    triggerBubble(me,id)
    seats.forEach(p=>p?.link?.send({type:'emote',from:me,id}))
  }else if(hostLink){
    triggerBubble(me,id)
    hostLink.send({type:'emote',id})
  }
}
function initChatbar(){
  const bar=$('chatbar')
  bar.replaceChildren()
  for(const e of EMOTES){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=e.text
    b.onclick=()=>sendEmote(e.id)
    bar.append(b)
  }
}
initChatbar()

function pickSoundForState(nextGame,seatIndex){
  if(!nextGame)return
  if(['won','draw'].includes(nextGame.phase))return sfx('win')
  const latest=nextGame.log?.[0]||''
  if(mode==='poker'&&(latest.includes('炸弹')||latest.includes('王炸')))return sfx('bomb')
  if(mode==='uno'&&(latest.includes('+4')||latest.includes('+2')))return sfx('bomb')
  if(mode==='mahjong'&&(latest.includes('碰')||latest.includes('杠')||latest.includes('吃')))return sfx('meld')
  if(mode==='flight'&&nextGame.motion?.type==='roll')return sfx('dice')
  if(mode==='flight'&&nextGame.motion?.hit?.length)return sfx('meld')
  if(seatIndex>=0&&nextGame.turn===seatIndex)return sfx('turn')
  sfx('card')
}

function connect(){
  const old=net
  net=null
  old?.close()
  offline=false
  hostLink=null
  $('network').textContent='正在接通信令…'
  $('outCode').value=$('inCode').value=''
  const room=net=new Room(code,owner,{
    metrics:()=>{if(net===room)showLinks()},
    status:s=>{if(net===room)$('network').textContent=s},
    code:s=>{if(net===room)$('outCode').value=s},
    open:link=>{
      if(net!==room)return
      if(!owner){
        hostLink=link
        link.send({type:'join',ticket,reclaim:reclaimTickets,name:identity(),version:4})
        $('network').textContent='直连已建立，等待入座'
        showLinks()
      }else setTimeout(()=>{if(!seats.some(p=>p?.link===link)) link.close()},8000)
    },
    lost:link=>{
      if(net!==room)return
      if(owner){
        const i=seats.findIndex(p=>p?.link===link)
        if(i<1)return
        if(g&&roster.includes(i)){players[i].gone=true;seats[i].link=null}
        else if(g){players[i].gone=true;seats[i].link=null}
        else{players.splice(i,1);seats.splice(i,1)}
        sync()
      }else if(link===hostLink){
        offline=true
        hostLink=null
        render()
      }
    },
    message:(link,m)=>{
      if(net!==room)return
      if(owner)onGuest(link,m)
      else if(link===hostLink){
        if(m.type==='reject')toast('房间已满、已开局或身份重复')
        if(m.type==='emote'&&Number.isInteger(m.from)&&m.from!==me)triggerBubble(m.from,m.id)
        if(m.type==='state' && Number.isInteger(m.me) && m.me>0 && Array.isArray(m.players) &&
          m.players.length<=ROOM_MAX && m.me<m.players.length && m.players.every(p=>typeof p?.name==='string')){
          const oldRev=g?.rev
          if(Object.hasOwn(modes,m.mode)&&m.mode!==mode)choose(m.mode)
          me=m.me;players=m.players;g=m.game
          roster=Array.isArray(m.roster)?m.roster:players.map((_,i)=>i)
          if(g)g.players=roster.map(idx=>players[idx])
          $('manual').open=false
          if(g && g.rev!==oldRev)pickSoundForState(g,roster.indexOf(me))
          render()
        }
      }
    }
  })
  room.listen().catch(()=>toast('请改用新版 Chrome 或 Safari 浏览器'))
}

function onGuest(link,m){
  const index=seats.findIndex(p=>p?.link===link)
  if(index>=1) {
    if(m.type==='emote'&&typeof m.id==='string'&&emoteMap[m.id]){
      const now=Date.now()
      if(now-(emoteCooldown.get(index)||0)>=1400){
        emoteCooldown.set(index,now)
        triggerBubble(index,m.id)
        seats.forEach((p,k)=>{if(k!==index)p?.link?.send({type:'emote',from:index,id:m.id})})
      }
      return
    }
    const seat=g?roster.indexOf(index):-1
    if(g&&seat>=0&&!paused())hostAct(seat,m)
    return
  }
  if(m.type!=='join' || typeof m.ticket!=='string'|| !/^[A-Z2-9]{16}$/.test(m.ticket))return
  if(!(m.version>=4)){
    link.send({type:'reject'})
    setTimeout(()=>link.close(),600)
    toast('请好友刷新至新版大厅后再加入')
    return
  }
  const seat=seats.findIndex(p=>p?.ticket===m.ticket)
  const reclaimList=Array.isArray(m.reclaim)?m.reclaim:typeof m.reclaim==='string'?[m.reclaim]:[]
  const reclaimSeat=seats.findIndex((p,idx)=>idx>=1&&players[idx]?.gone&&reclaimList.includes(p?.ticket))
  if(seat>=1 && players[seat].gone){
    players[seat].gone=false
    seats[seat].link=link
    if(!paused()) net.stop()
  }else if(reclaimSeat>=1){
    players[reclaimSeat].gone=false
    seats[reclaimSeat].ticket=m.ticket
    seats[reclaimSeat].link=link
    if(!paused()) net.stop()
  }else if(!g && seat<0 && players.length<ROOM_MAX){
    players.push({name:nameOf(m.name)})
    seats.push({ticket:m.ticket,link})
  }else{
    link.send({type:'reject'})
    setTimeout(()=>link.close(),600)
    return
  }
  sfx('join')
  sync()
}

// 仅当本局在桌上的玩家掉线时才暂停对局（观战者掉线不影响牌局）。
function paused(){
  if(offline)return true
  if(!g)return false
  const activeIndices=roster.length?roster:players.map((_,i)=>i)
  return activeIndices.some(i=>players[i]?.gone)
}

// 房主执行操作，对局结束时只结算一次积分。
function hostAct(i,a){
  if(!modes[mode].rules.act(g,i,a))return
  if(ended()&&!g.scored){
    g.scored=true
    modes[mode].rules.score(g)?.forEach((d,k)=>{
      const roomIdx=roster[k]
      if(players[roomIdx])players[roomIdx].score=(players[roomIdx].score||0)+d
    })
  }
  sync()
}

function save(){
  if(!owner)return
  try{
    localStorage[SAVE]=JSON.stringify({code,mode,solo,round,roster,time:Date.now(),
      players,tickets:seats.map(s=>s?.ticket||null),game:g?{...g,players:undefined,motion:undefined}:null})
  }catch{}
}
function sync(){
  if(g)pickSoundForState(g,mySeat())
  seats.forEach((p,i)=>{
    if(!p?.link)return
    const seat=g?roster.indexOf(i):-1
    p.link.send({type:'state',mode,me:i,players,roster,game:!g?null:mode==='flight'?g:view(g,seat)})
  })
  save()
  render()
}
function addBot(){
  if(!owner||g||players.length>=modes[mode].max)return
  players.push({name:'自动驾驶 '+(players.length+1),bot:true})
  seats.push(null)
  sync()
}
// 超出本游戏桌位上限时，按轮次公平轮换上桌，其余成员本局自动观战。
function pickRoster(list,max,turnNo){
  if(list.length<=max)return list.map((_,i)=>i)
  const out=[]
  const shift=turnNo%list.length
  for(let k=0;k<max;k++)out.push((shift+k)%list.length)
  return out
}
function start(){
  if(!owner||players.length<modes[mode].min||paused())return
  net?.stop()
  $('manual').open=false
  resetTableSelection()
  const {max,rules}=modes[mode]
  roster=pickRoster(players,max,round)
  const activePlayers=roster.map(i=>players[i])
  g=rules.create(activePlayers,round++%activePlayers.length)
  sync()
}
// 回到房间大厅，可换游戏（超人数自动启用轮换观战，不强制踢人），也重新开放新朋友加入。
function lobby(key=mode){
  if(!owner||(g&&!ended()&&!solo)||paused())return
  const {min,max}=modes[key]
  if(key!==mode){
    for(let i=players.length-1;i>0&&players.length>max;i--)if(players[i].bot){players.splice(i,1);seats.splice(i,1)}
    players.forEach(p=>delete p.score)
    round=0
    choose(key)
  }
  g=null
  roster=[]
  lastRev=undefined
  resetTableSelection()
  if(solo){
    while(players.length<min)addBot()
    start()
    return
  }else if(net&&!net.accepting){
    net.accepting=true
    net.listen()
  }
  sync()
}

function enter(isHost,practice=false){
  if(!practice && !(window.RTCPeerConnection&&crypto.subtle&&crypto.randomUUID))
    return toast('请使用支持 WebRTC 的新版浏览器通过 HTTPS 打开')
  code=isHost?newCode():parseCode($('room').value)
  if(!code)return toast('请输入完整房间码或粘贴邀请链接')
  solo=practice
  owner=isHost
  reclaimTickets=isHost?[]:loadReclaimTickets(code)
  ticket=isHost?newCode():(loadSessionTicket(code)||newCode())
  if(!owner)saveTicket(code,ticket)
  me=owner?0:-1
  players=owner?[{name:identity()}]:[]
  seats=owner?[null]:[]
  roster=[]
  round=0
  showDesk()
  if(solo){while(players.length<modes[mode].min)addBot();start()}
  else {connect();render()}
  sfx('join')
}
function showDesk(){
  $('home').hidden=true
  $('share').hidden=true
  $('desk').hidden=false
  $('invitation').hidden=!owner
  $('code').textContent=format(code)
  $('newOffer').hidden=owner
  $('explain').textContent=owner?'粘贴好友的请求并确认，再把生成的应答码发回给这位好友。':'复制本机请求发给房主，再粘贴房主的应答码。请保持页面打开。'
}

// 房主刷新或误关后，从 localStorage（兼容旧 sessionStorage）恢复房间。
function saved(){
  try{
    const raw=localStorage[SAVE]||sessionStorage[SAVE]
    const data=JSON.parse(raw||'null')
    if(data&&parseCode(data.code)&&Object.hasOwn(modes,data.mode)&&Date.now()-data.time<3*3600e3&&
      Array.isArray(data.players)&&data.players.length===data.tickets?.length)return data
  }catch{}
  return null
}
function resume(data){
  code=data.code;solo=!!data.solo;owner=true;me=0;round=data.round|0;ticket=newCode()
  choose(data.mode)
  players=data.players
  seats=data.tickets.map(t=>t?{ticket:t,link:null}:null)
  const gameOver=data.game&&['won','draw'].includes(data.game.phase)
  g=gameOver?null:data.game
  roster=g&&Array.isArray(data.roster)&&data.roster.length?data.roster:players.map((_,i)=>i)
  for(let i=players.length-1;i>0;i--){
    if(players[i].bot)continue
    if(g)players[i].gone=true
    else{players.splice(i,1);seats.splice(i,1)}
  }
  if(g)g.players=roster.map(idx=>players[idx])
  showDesk()
  if(!solo)connect()
  sync()
  toast(players.some(p=>p.gone)?'已恢复对局，请好友在原页面或重开链接点“重新连接”':'已恢复房间')
}
const last=!incoming&&saved()
if(last){
  const b=$('resume')
  b.hidden=false
  const activeGame=last.game&&!['won','draw'].includes(last.game.phase)
  b.textContent='↻ 继续上次的'+modes[last.mode].name+(last.solo?'练习':'房间')+(activeGame?'（对局中）':'')
  b.onclick=()=>resume(last)
}
$('host').onclick=()=>enter(true)
$('solo').onclick=()=>incoming?location.replace(homeURL):enter(true,true)
$('join').onclick=()=>enter(false)
$('room').onkeydown=e=>{if(e.key==='Enter')enter(false)}

function play(index){
  sendAction({type:index==null?'roll':'move',index})
}
function sendAction(a){
  const seat=mySeat()
  if(!g||motion||seat<0||g.turn!==seat||paused())return
  a.rev=g.rev
  if(owner)hostAct(seat,a)
  else hostLink?.send(a)
}
$('roll').onclick=()=>play()
initBoard(play)

// 桌面端快捷键：Enter/Space 出牌或掷骰，H 提示，P 不出/过，Esc 重选。
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if($('dialog').open)return
  const tag=document.activeElement?.tagName
  if(tag==='INPUT'||tag==='TEXTAREA')return
  if(!g||ended()||paused())return
  if(e.key==='Escape'){
    resetTableSelection()
    render()
    return
  }
  if(mode==='flight'){
    if((e.key==='Enter'||e.key===' ')&&!$('roll').disabled&&tag!=='BUTTON'){
      e.preventDefault();$('roll').click()
    }
    return
  }
  const controls=$('felt').querySelector('.controls')
  if(!controls)return
  if(e.code==='KeyH'){
    const btn=controls.querySelector('[data-role="hint"]:enabled')
    if(btn){e.preventDefault();btn.click()}
  }else if(e.code==='KeyP'){
    const btn=[...controls.querySelectorAll('button:enabled')].find(b=>['不出','过','过（保留）'].includes(b.textContent))
    if(btn){e.preventDefault();btn.click()}
  }else if((e.key==='Enter'||e.key===' ')&&tag!=='BUTTON'){
    const go=controls.querySelector('button.go:enabled')
    if(go){e.preventDefault();go.click()}
  }
})

const patterns=[[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]]
function showLinks(){
  const bar=$('connection')
  bar.hidden=solo
  if(solo)return
  let count=0,unstable=false
  players.forEach((p,i)=>{
    const line=$('crew').children[i]?.querySelector('.metrics')
    if(!line)return
    const link=owner?seats[i]?.link:i===0?hostLink:null
    if(link&&!link.closed)count++
    const s=link?.status
    unstable ||= !!s?.unstable
    line.dataset.state=p.gone||offline?'bad':s?.unstable?'wait':link?'good':''
    line.textContent=p.bot?'电脑':i===me?'本机':offline||p.gone?'已断开':s?.unstable?'连接不稳':
      link?(s?.family||'检测中')+' · '+(s?.ms==null?'测速中':s.ms<1?'<1 ms':Math.round(s.ms)+' ms'):'在线'
  })
  bar.dataset.state=paused()?'bad':unstable||!count?'wait':'good'
  const label=offline?'已断开 · 等待重连':paused()?'有玩家掉线 · 对局暂停':unstable?'P2P 连接不稳':
    count?owner?'P2P 直连 · '+count+' 位好友':'P2P 已直连房主':owner?g?'本机对局 · 电脑陪玩':'等待好友直连':hostLink?'已直连 · 等待入座':'正在连接房主'
  if(bar.textContent!==label){
    bar.textContent=label
    bar.setAttribute('aria-label',label+'，查看连接说明')
  }
}
function faceDie(n){
  const die=$('roll').firstElementChild
  const val=n||5
  die.dataset.val=String(val)
  die.innerHTML=patterns[val-1].map(v=>'<i style="grid-area:'+Math.ceil(v/3)+' / '+((v-1)%3+1)+'"></i>').join('')
  die.setAttribute('aria-label',n?n+' 点':'骰子')
}
function tumble(){
  const die=$('roll').firstElementChild
  let n=0
  const timer=setInterval(()=>faceDie([3,6,1,4,2,5][n++%6]),65)
  const anim=die.animate([{transform:'rotate(-200deg) scale(.72)'},{transform:'translateY(-7px) rotate(-60deg) scale(1.09)'},{transform:'none'}],430)
  return {finished:anim.finished.catch(()=>{}),cancel(){clearInterval(timer);anim.cancel()}}
}
function renderFlight(animate){
  preview('flight')
  const seat=mySeat()
  const moving=animate&&g.motion.type==='move'
  if(moving){
    for(const b of $('board').querySelectorAll('.pick')){
      b.disabled=true;b.classList.remove('pick');b.querySelector('b')?.remove()
    }
  }else drawBoard(g,paused()||animate?-1:seat)
  if(!g)return
  const won=g.phase==='won',mine=seat>=0&&g.turn===seat,who=mine?'你':g.players[g.turn].name
  const movable=mine&&!paused()&&!animate?choices(g):[]
  $('roll').disabled=!mine||!!g.die||won||paused()||!!animate
  $('action').textContent=paused()?'对局暂停':seat<0?'观战中':animate?moving?'飞行中…':'掷骰中…':won?who+' 获胜！':mine?g.die?'请选择飞机':'掷骰子':'等待 '+who
  faceDie(g.last)
  $('tip').textContent=paused()?'等待重新连线':seat<0?'本局轮空观战，下局自动轮换上桌':animate?g.log[0]:won?'四架飞机全部抵达终点':movable.length?'点击闪烁的飞机或下方编号（悬停可看落点）':mine?'5 或 6 起飞，掷出 6 可再掷':'轮到'+teams[g.turn]+'队'
  $('moves').replaceChildren()
  movable.forEach(j=>{
    const b=makeButton((j+1)+' 号机',()=>play(j),$('moves'),'')
    b.onpointerenter=()=>previewMove(g,seat,j)
    b.onpointerleave=()=>previewMove(null,-1,null)
    b.onfocus=()=>previewMove(g,seat,j)
    b.onblur=()=>previewMove(null,-1,null)
  })
  if(animate){
    const current=motion=moving?fly(g.motion):tumble()
    const finish=()=>{if(motion===current)render()}
    const fallback=setTimeout(finish,moving?1750:650)
    current.finished.then(()=>{clearTimeout(fallback);finish()})
  }
}

document.addEventListener('visibilitychange',()=>{if(document.hidden&&motion)render();awake()})
// 对局中保持屏幕常亮，避免手机锁屏断线。
async function awake(){
  const want=!!g&&!ended()&&!document.hidden
  if(want&&!wake&&!waking&&navigator.wakeLock){
    waking=true
    try{
      wake=await navigator.wakeLock.request('screen')
      wake.addEventListener('release',()=>{wake=null})
    }catch{}
    waking=false
  }else if(!want&&wake){
    wake.release().catch(()=>{})
    wake=null
  }
}

function addSwitcher(parent){
  const bar=document.createElement('div')
  bar.className='switcher'
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label','换个游戏')
  for(const [key,m] of Object.entries(modes)){
    const b=makeButton(m.name,()=>lobby(key),bar,'')
    b.setAttribute('aria-pressed',String(key===mode))
  }
  parent.append(bar)
}

function render(){
  clearTimeout(cpuTimer)
  motion?.cancel()
  motion=null
  const {min,max,name,rules}=modes[mode],isFlight=mode==='flight'
  const animate=g?.motion&&g.rev===lastRev+1&&!paused()&&!document.hidden&&
    !matchMedia('(prefers-reduced-motion: reduce)').matches&&!!Element.prototype.animate
  lastRev=g?.rev
  document.body.classList.toggle('inplay',!!g)
  const crew=$('crew'),wait=$('wait'),session=$('session')
  crew.replaceChildren();wait.replaceChildren();session.replaceChildren()
  const cap=players.length>max?players.length:max
  $('role').textContent=solo?name+' · 单人练习':!owner&&me<0?'加入房间':name+' · '+(owner?'房主 ':'好友 ')+players.length+'/'+cap
  $('lobby').hidden=solo || !net?.accepting
  $('playing').hidden=!g
  $('chatbar').hidden=me<0||offline
  $('roller').hidden=$('moves').hidden=$('tip').hidden=!isFlight

  const seat=mySeat()
  const activePlayers=g?(roster.length?roster.map(i=>players[i]):players):[]
  const state=g&&!isFlight?(owner?view(g,seat):g):null
  if(isFlight)renderFlight(animate)
  else if(state)drawTable(mode,state,activePlayers,seat,paused(),sendAction)
  else preview(mode)

  const activeRoomIdx=g&&!ended()?(roster[g.turn]??g.turn):-1
  players.forEach((p,i)=>{
    const sIdx=g?roster.indexOf(i):-1
    const spectating=!!g&&sIdx<0
    const el=document.createElement('div')
    el.className='seat'+(activeRoomIdx===i?' active':'')+(p.gone?' gone':'')+(spectating?' spectator':'')
    el.style.setProperty('--c',seatColors[i%seatColors.length])
    const stat=p.gone?'掉线':spectating?'观战':g?(isFlight?g.planes[sIdx].filter(d=>d===FINISH).length+'/4':state.counts[sIdx]+' 张'):i===0?'房主':p.bot?'电脑':'就绪'
    const seatName=spectating?'观':mode==='mahjong'?(state&&sIdx>=0?mahjong.wind(state,sIdx):'东南西北'[i%4]):
      mode==='poker'&&state?.landlord===sIdx&&sIdx>=0?'地':mode==='uno'?'U':i+1
    const sc=Math.round(Number(p.score))||0
    const points=sc?'<b class="score'+(sc<0?' minus':'')+'">'+(sc>0?'+':'')+sc+'</b>':''
    el.innerHTML=(isFlight&&!spectating?jet:'<span class="chair">'+seatName+'</span>')+
      '<div><strong>'+escape(p.name)+(i===me?' <i>我</i>':'')+'</strong><small class="metrics"></small></div>'+points+'<small>'+stat+'</small>'
    if(owner&&!g&&p.bot)makeButton('移除',()=>{players.splice(i,1);seats.splice(i,1);sync()},el,'plain')
    crew.append(el)
  })
  paintSeatBubbles()
  showLinks()

  if(!g&&owner){
    addSwitcher(wait)
    if(players.length>max){
      const note=document.createElement('p')
      note.className='rotate-note'
      note.textContent='当前 '+players.length+' 人，'+name+'每局 '+max+' 人上桌，其余自动观战并在下局轮换。'
      wait.append(note)
    }
    if(players.length<max)makeButton('＋ 添加电脑',addBot,wait,'link')
    makeButton(players.length<min?'还差 '+(min-players.length)+' 人开局':'开始游戏',start,wait).disabled=players.length<min
  }
  if(!g&&!owner&&!offline) {
    if(me>=1)session.textContent='已直连房主，等待开局'
    else makeButton('重试连接',()=>{connect();render()},wait,'secondary')
  }
  if(g){
    const end=ended()
    $('log').innerHTML=g.log.slice(0,3).map(s=>'<li>'+escape(s)+'</li>').join('')
    if(end&&owner&&!paused()&&!motion){
      makeButton('再来一局',start,wait)
      if(!solo)makeButton('回到房间 · 换游戏或加人',()=>lobby(),wait,'link')
    }
    if(solo&&!motion){
      addSwitcher(wait)
      if(!end)makeButton('重新开局',start,wait,'link')
    }
    const turnRoomIdx=roster[g.turn]??g.turn
    if(!motion&&!paused()&&owner&&!end&&players[turnRoomIdx]?.bot) {
      cpuTimer=setTimeout(()=>hostAct(g.turn,rules.bot(g)),isFlight?650:820)
    }
  }
  if(offline){
    session.textContent='与房主的连接已断开。请让房主开放重连，保留此页面或重开邀请链接。'
    makeButton('重新连接',()=>{g=null;me=-1;players=[];roster=[];connect();render()},session,'secondary')
  }else if(g&&owner&&paused()){
    session.textContent='有人掉线。重新开放临时信令后，让对方在原页面重连。'
    if(!net.accepting)makeButton('开放重连',()=>{
      net.accepting=true
      net.listen()
      render()
    },session,'secondary')
    roster.forEach(i=>{
      const p=players[i]
      if(p?.gone)makeButton('让电脑接替 '+p.name,()=>modal('电脑接替？','<p>该座位本局将不能再重连。</p>',()=>{
        if(!p.gone)return
        p.gone=false;p.bot=true;p.name='自动驾驶 '+(i+1);seats[i]=null
        if(!paused())net.stop()
        sync()
      },'确认接替'),session,'secondary')
    })
  }
  awake()
}

import {choices,colors,teams,FINISH} from './game.js?v=4'
import * as flight from './game.js?v=4'
import * as mahjong from './mahjong.js?v=4'
import * as poker from './poker.js?v=4'
import {view} from './cards.js?v=4'
import {preview,drawTable} from './table.js?v=4'
import {initBoard,drawBoard,jet,fly} from './board.js?v=4'
import {Room,newCode,parseCode} from './network.js?v=4'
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
let net,owner=false,solo=false,me=-1,hostLink=null,g=null,players=[],seats=[],ticket,code,round=0
let toastTimer,cpuTimer,offline=false,muted=false,audio,wake,waking=false
const SAVE='cloudhop-host'
const ended=()=>!!g&&['won','draw'].includes(g.phase)
const modes={
  flight:{rules:flight,name:'飞行棋',min:2,max:4,title:'准备起飞！'},
  mahjong:{rules:mahjong,name:'麻将',min:4,max:4,title:'四人麻将'},
  poker:{rules:poker,name:'斗地主',min:3,max:3,title:'斗地主'}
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
  '<p>万、筒、条和字牌共 136 张，东家先打。点选手牌再点「打出」，摸到的牌在最右侧。</p>'+
  '<p>胡优先，其次杠或碰，只有下家能吃。同级按离出牌者的顺序，过牌只放弃当前选项。支持暗杠和补杠，杠后补摸。</p>'+
  '<p>四组顺子或刻子（杠算一组）加一对将，或门清七对可胡。字牌不组顺子。先胡即赢，不计番，不抢杠，牌摸完无人胡则流局。</p>'+
  '<p><b>轮庄与记分</b>　每局庄家轮换。自摸三家各付 1 分，点炮由放炮者付 3 分，积分在房间内累计。</p>'):
  mode==='poker'?modal('三人斗地主',
  '<p>每人 17 张，按顺序叫 1–3 分或不叫，最高分当地主并收 3 张底牌。叫 3 分直接当地主，无人叫则重发。</p>'+
  '<p>点选多张牌后出牌，或用「提示」。相同牌型和长度比大小，3 最小，大王最大。两人不出后重新领出。</p>'+
  '<p>支持单、对、三张、三带一或一对、顺子、连对、飞机及带单或对子、四带二或两对、炸弹和王炸。2 和王不连。地主或任一农民先出完，该方获胜。</p>'+
  '<p><b>记分</b>　本局分 = 叫分 × 2<sup>炸弹数</sup>，春天或反春再翻倍。地主与两位农民各自结算。每局由下一位先叫分。</p>'):
  modal('飞行手册',
  '<p><b>邀请好友</b>　房主发链接，好友进房。满 2 人可开局，最多 4 人，也可添加电脑。请保持房主页面打开。</p>'+
  '<p><b>起飞与连掷</b>　掷出 5 或 6 可从机场起飞，也能选在途飞机。6 可再掷，连续第三次 6 直接换人。</p>'+
  '<p><b>航线</b>　沿箭头顺时针前进。落在同色外圈格加飞 4 格，落在同色 ✦ 加飞 12 格，不连续跳。起飞和最后一段不跳。</p>'+
  '<p><b>抵达</b>　最终落点上的对手全部回机场。同队可以叠停。绕行后进入同色跑道，点数超过终点会折返。先到齐 4 架获胜，从每位对手处得 1 分。每局轮流先手。</p>'+
  '<p><b>直连</b>　进房时用公共信令与 STUN，开局后信令关闭。若断线，房主点开放重连，客人用原浏览器与邀请重连。房主误刷新可在首页点“继续上次的房间”。</p>')
function speaker(){
  $('sound').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" width="21" height="21"><path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="'+(muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14')+'"/></svg>'
  $('sound').setAttribute('aria-pressed',String(!muted))
}
function tone(freq) {
  if(muted||!window.AudioContext)return
  try {
    audio??=new AudioContext()
    if(audio.state==='suspended')audio.resume()
    const o=audio.createOscillator(),v=audio.createGain()
    o.connect(v).connect(audio.destination)
    o.frequency.value=freq
    v.gain.value=.055
    v.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.18)
    o.start();o.stop(audio.currentTime+.19)
  }catch{}
}
speaker()
$('sound').onclick=()=>{muted=!muted;speaker();tone(770)}
$('connection').onclick=()=>modal('连接状态',
  '<p>每位好友单独直连房主。房主能看到所有好友的线路，好友只看到自己与房主之间的线路。</p>'+
  '<p><b>IPv4 / IPv6</b> 表示 WebRTC 当前选用的地址类型。部分浏览器会隐藏地址，此时显示「IP 隐藏」。</p>'+
  '<p><b>ms</b> 是消息往返一次的延迟，每 3 秒测量一次。切到后台可能使读数偏高。</p>'+
  '<p>开局后会关闭临时信令，游戏仍保持直连。掉线时请保留原页面，等房主开放重连。</p>')
$('leave').onclick=()=>modal('退出房间？','<p>'+(owner&&!solo?'房主退出后，本房间会解散。':'确定结束本次连接吗？')+'</p>',()=>{
  const room=net
  net=null
  room?.close()
  try{sessionStorage.removeItem(SAVE)}catch{}
  location.replace(homeURL)
},'退出房间')
$('copyCode').onclick=()=>copy(format(code))
$('invite').onclick=()=>copy(inviteURL+'#'+code)
$('share').onclick=$('roomShare').onclick=()=>{
  const room=!!code&&!solo
  const url=room?inviteURL+'#'+code:inviteURL
  const title=room?'分享房间链接':'分享在线大厅'
  const note=!room?'好友打开链接后可以选择游戏。':g?'已开局，仅供原玩家重连。请让房主先开放重连。':
    '好友打开链接即可进房。请只发给信任的朋友。'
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
        link.send({type:'join',ticket,name:identity(),version:3})
        $('network').textContent='直连已建立，等待入座'
        showLinks()
      }else setTimeout(()=>{if(!seats.some(p=>p?.link===link)) link.close()},8000)
    },
    lost:link=>{
      if(net!==room)return
      if(owner){
        const i=seats.findIndex(p=>p?.link===link)
        if(i<1)return
        if(g){players[i].gone=true;seats[i].link=null}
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
        if(m.type==='state' && Number.isInteger(m.me) && m.me>0 && Array.isArray(m.players) &&
          m.players.length<=4 && m.me<m.players.length && m.players.every(p=>typeof p?.name==='string')){
          const oldRev=g?.rev
          if(Object.hasOwn(modes,m.mode)&&m.mode!==mode)choose(m.mode)
          me=m.me;players=m.players;g=m.game
          if(g)g.players=players
          $('manual').open=false
          if(g && g.rev!==oldRev)tone(g.turn===me?770:460)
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
    if(g&&!paused())hostAct(index,m)
    return
  }
  if(m.type!=='join' || typeof m.ticket!=='string'|| !/^[A-Z2-9]{16}$/.test(m.ticket))return
  if(!(m.version>=3)){
    link.send({type:'reject'})
    setTimeout(()=>link.close(),600)
    toast('请好友刷新至新版大厅后再加入')
    return
  }
  const seat=seats.findIndex(p=>p?.ticket===m.ticket)
  if(seat>=1 && players[seat].gone){
    players[seat].gone=false
    seats[seat].link=link
    if(!paused()) net.stop()
  }else if(!g && seat<0 && players.length<modes[mode].max){
    players.push({name:nameOf(m.name)})
    seats.push({ticket:m.ticket,link})
  }else{
    link.send({type:'reject'})
    setTimeout(()=>link.close(),600)
    return
  }
  tone(830)
  sync()
}
function paused(){return offline||players.some(p=>p.gone)}
// 房主执行操作，对局结束时只结算一次积分。
function hostAct(i,a){
  if(!modes[mode].rules.act(g,i,a))return
  if(ended()&&!g.scored){
    g.scored=true
    modes[mode].rules.score(g)?.forEach((d,k)=>{players[k].score=(players[k].score||0)+d})
  }
  sync()
}
function save(){
  if(!owner)return
  try{
    sessionStorage[SAVE]=JSON.stringify({code,mode,solo,round,time:Date.now(),
      players,tickets:seats.map(s=>s?.ticket||null),game:g?{...g,players:undefined,motion:undefined}:null})
  }catch{}
}
function sync(){
  if(g)tone(g.turn===me?780:500)
  seats.forEach((p,i)=>p?.link?.send({type:'state',mode,me:i,players,game:!g||mode==='flight'?g:view(g,i)}))
  save()
  render()
}
function addBot(){
  if(!owner||g||players.length>=modes[mode].max)return
  players.push({name:'自动驾驶 '+(players.length+1),bot:true})
  seats.push(null)
  sync()
}
function start(){
  if(!owner||players.length<modes[mode].min||paused())return
  net?.stop()
  $('manual').open=false
  g=modes[mode].rules.create(players,round++%players.length)
  sync()
}
// 回到房间大厅，可换游戏，也重新开放新朋友加入。
function lobby(key=mode){
  if(!owner||(g&&!ended())||paused())return
  const {min,max}=modes[key]
  if(players.filter(p=>!p.bot).length>max)return toast(modes[key].name+'最多 '+max+' 人')
  if(key!==mode){
    for(let i=players.length-1;i>0&&players.length>max;i--)if(players[i].bot){players.splice(i,1);seats.splice(i,1)}
    players.forEach(p=>delete p.score)
    round=0
    choose(key)
  }
  g=null
  lastRev=undefined
  if(solo){
    while(players.length<min)addBot()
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
  ticket=newCode()
  try{
    if(!owner){
      ticket=sessionStorage[code]||ticket
      sessionStorage[code]=ticket
    }
  }catch{}
  me=owner?0:-1
  players=owner?[{name:identity()}]:[]
  seats=owner?[null]:[]
  round=0
  showDesk()
  if(solo){while(players.length<modes[mode].min)addBot();start()}
  else {connect();render()}
  tone(620)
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
// 房主刷新或页面被系统回收后，从本标签页的 sessionStorage 恢复房间。
function saved(){
  try{
    const data=JSON.parse(sessionStorage[SAVE]||'null')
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
  g=data.game
  for(let i=players.length-1;i>0;i--){
    if(players[i].bot)continue
    if(g)players[i].gone=true
    else{players.splice(i,1);seats.splice(i,1)}
  }
  if(g)g.players=players
  showDesk()
  if(!solo)connect()
  sync()
  toast(players.some(p=>p.gone)?'已恢复对局，请好友在原页面点“重新连接”':'已恢复房间')
}
const last=!incoming&&saved()
if(last){
  const b=$('resume')
  b.hidden=false
  b.textContent='↻ 继续上次的'+modes[last.mode].name+(last.solo?'练习':'房间')+(last.game?'（对局中）':'')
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
  if(!g||motion||g.turn!==me||paused())return
  a.rev=g.rev
  if(owner)hostAct(me,a)
  else hostLink?.send(a)
}
$('roll').onclick=()=>play()
initBoard(play)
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
  die.innerHTML=patterns[(n||5)-1].map(v=>'<i style="grid-area:'+Math.ceil(v/3)+' / '+((v-1)%3+1)+'"></i>').join('')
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
  const moving=animate&&g.motion.type==='move'
  if(moving){
    for(const b of $('board').querySelectorAll('.pick')){
      b.disabled=true;b.classList.remove('pick');b.querySelector('b')?.remove()
    }
  }else drawBoard(g,paused()||animate?-1:me)
  if(!g)return
  const won=g.phase==='won',mine=g.turn===me,who=mine?'你':players[g.turn].name
  const movable=mine&&!paused()&&!animate?choices(g):[]
  $('roll').disabled=!mine||!!g.die||won||paused()||!!animate
  $('action').textContent=paused()?'对局暂停':animate?moving?'飞行中…':'掷骰中…':won?who+' 获胜！':mine?g.die?'请选择飞机':'掷骰子':'等待 '+who
  faceDie(g.last)
  $('tip').textContent=paused()?'等待重新连线':animate?g.log[0]:won?'四架飞机全部抵达终点':movable.length?'点击闪烁的飞机或下方编号':mine?'5 或 6 起飞，掷出 6 可再掷':'轮到'+teams[g.turn]+'队'
  $('moves').replaceChildren()
  movable.forEach(j=>makeButton((j+1)+' 号机',()=>play(j),$('moves'),''))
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
  $('role').textContent=solo?name+' · 单人练习':!owner&&me<0?'加入房间':name+' · '+(owner?'房主 ':'好友 ')+players.length+'/'+max
  $('lobby').hidden=solo || !net?.accepting
  $('playing').hidden=!g
  $('roller').hidden=$('moves').hidden=$('tip').hidden=!isFlight
  const state=g&&!isFlight?(owner?view(g,me):g):null
  if(isFlight)renderFlight(animate)
  else if(state)drawTable(mode,state,players,me,paused(),sendAction)
  else preview(mode)
  players.forEach((p,i)=>{
    const el=document.createElement('div')
    el.className='seat'+(g?.turn===i?' active':'')+(p.gone?' gone':'')
    el.style.setProperty('--c',colors[i])
    const stat=p.gone?'掉线':g?isFlight?g.planes[i].filter(d=>d===FINISH).length+'/4':state.counts[i]+' 张':i===0?'房主':p.bot?'电脑':'就绪'
    const seatName=mode==='mahjong'?(state?mahjong.wind(state,i):'东南西北'[i]):state?.landlord===i?'地':i+1
    const sc=Math.round(Number(p.score))||0
    const points=sc?'<b class="score'+(sc<0?' minus':'')+'">'+(sc>0?'+':'')+sc+'</b>':''
    el.innerHTML=(isFlight?jet:'<span class="chair">'+seatName+'</span>')+
      '<div><strong>'+escape(p.name)+(i===me?' <i>我</i>':'')+'</strong><small class="metrics"></small></div>'+points+'<small>'+stat+'</small>'
    if(owner&&!g&&p.bot)makeButton('移除',()=>{players.splice(i,1);seats.splice(i,1);sync()},el,'plain')
    crew.append(el)
  })
  showLinks()
  if(!g&&owner){
    const humans=players.filter(p=>!p.bot).length
    const bar=document.createElement('div')
    bar.className='switcher'
    bar.setAttribute('role','group')
    bar.setAttribute('aria-label','换个游戏')
    for(const [key,m] of Object.entries(modes)){
      const b=makeButton(m.name,()=>lobby(key),bar,'')
      b.setAttribute('aria-pressed',String(key===mode))
      b.disabled=humans>m.max
    }
    wait.append(bar)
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
      makeButton('回到房间 · 换游戏或加人',()=>lobby(),wait,'link')
    }
    if(!motion&&!paused()&&owner&&!end&&players[g.turn].bot) {
      cpuTimer=setTimeout(()=>hostAct(g.turn,rules.bot(g)),isFlight?650:880)
    }
  }
  if(offline){
    session.textContent='与房主的连接已断开。请让房主开放重连，保留此页面。'
    makeButton('重新连接',()=>{g=null;me=-1;players=[];connect();render()},session,'secondary')
  }else if(g&&owner&&paused()){
    session.textContent='有人掉线。重新开放临时信令后，让对方在原页面重连。'
    if(!net.accepting)makeButton('开放重连',()=>{
      net.accepting=true
      net.listen()
      render()
    },session,'secondary')
    players.forEach((p,i)=>{
      if(p.gone)makeButton('让电脑接替 '+p.name,()=>modal('电脑接替？','<p>该座位本局将不能再重连。</p>',()=>{
        if(!p.gone)return
        p.gone=false;p.bot=true;p.name='自动驾驶 '+(i+1);seats[i]=null
        if(!paused())net.stop()
        sync()
      },'确认接替'),session,'secondary')
    })
  }
  awake()
}

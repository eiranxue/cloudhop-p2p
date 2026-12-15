import {act,bot,create,choices,colors,teams,FINISH} from './game.js'
import {initBoard,drawBoard,jet} from './board.js'
import {Room,newCode,parseCode} from './network.js'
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
let net,owner=false,solo=false,me=-1,hostLink=null,g=null,players=[],seats=[],ticket,code
let toastTimer,cpuTimer,offline=false,muted=false,audio
const names=['橘子汽水','小小机长','椰子冰','晴天号','奶油云朵','柠檬茶','小豆包','蓝莓派']
$('nickname').value=names[Math.floor(Math.random()*names.length)]
try{$('nickname').value=localStorage.pilotName||$('nickname').value}catch{}
const incoming=parseCode(location.hash)
if(incoming){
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
$('guide').onclick=()=>modal('飞行手册',
  '<p><b>邀请好友</b>　房主发链接，好友进房。满 2 人可开局，最多 4 人，也可添加电脑。请保持房主页面打开。</p>'+
  '<p><b>起飞与连掷</b>　掷出 5 或 6 可从机场起飞，也能选在途飞机。6 可再掷，连续第三次 6 直接换人。</p>'+
  '<p><b>航线</b>　沿箭头顺时针前进。落在同色外圈格加飞 4 格，落在同色 ✦ 加飞 12 格，不连续跳。起飞和最后一段不跳。</p>'+
  '<p><b>抵达</b>　最终落点上的对手全部回机场。同队可以叠停。绕行后进入同色跑道，点数超过终点会折返。先到齐 4 架获胜。</p>'+
  '<p><b>直连</b>　进房时用公共信令与 STUN，开局后信令关闭。若断线，房主点开放重连，客人用原浏览器与邀请重连。没有中继，部分网络无法连接。</p>')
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
$('leave').onclick=()=>modal('退出房间？','<p>'+(owner&&!solo?'房主退出后，本房间会解散。':'确定结束本次连接吗？')+'</p>',()=>{
  const room=net
  net=null
  room?.close()
  location.replace(location.pathname)
},'退出房间')
$('copyCode').onclick=()=>copy(format(code))
$('invite').onclick=()=>copy(location.origin+location.pathname+'#'+code)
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
  $('outCode').value=$('inCode').value=''
  const room=net=new Room(code,owner,{
    status:s=>{if(net===room)$('network').textContent=s},
    code:s=>{if(net===room)$('outCode').value=s},
    open:link=>{
      if(net!==room)return
      if(!owner){
        hostLink=link
        link.send({type:'join',ticket,name:identity()})
        $('network').textContent='直连已建立，等待入座'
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
    if(g&&!paused()&&act(g,index,m))sync()
    return
  }
  if(m.type!=='join' || typeof m.ticket!=='string'|| !/^[A-Z2-9]{16}$/.test(m.ticket))return
  const seat=seats.findIndex(p=>p?.ticket===m.ticket)
  if(seat>=1 && players[seat].gone){
    players[seat].gone=false
    seats[seat].link=link
    if(!paused()) net.stop()
  }else if(!g && seat<0 && players.length<4){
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
function sync(){
  if(g)tone(g.turn===me?780:500)
  seats.forEach((p,i)=>p?.link?.send({type:'state',me:i,players,game:g}))
  render()
}
function addBot(){
  if(!owner||g||players.length>=4)return
  players.push({name:'自动驾驶 '+(players.length+1),bot:true})
  seats.push(null)
  sync()
}
function start(){
  if(!owner||players.length<2||paused())return
  net?.stop()
  $('manual').open=false
  g=create(players)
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
  $('home').hidden=true
  $('desk').hidden=false
  $('invitation').hidden=!owner
  $('code').textContent=format(code)
  $('newOffer').hidden=owner
  $('explain').textContent=owner?'粘贴好友的请求并确认，再把生成的应答码发回给这位好友。':'复制本机请求发给房主，再粘贴房主的应答码。请保持页面打开。'
  if(solo){addBot();start()}
  else {connect();render()}
  tone(620)
}
$('host').onclick=()=>enter(true)
$('solo').onclick=()=>incoming?location.replace(location.pathname):enter(true,true)
$('join').onclick=()=>enter(false)
$('room').onkeydown=e=>{if(e.key==='Enter')enter(false)}
function play(index){
  if(!g||g.phase!=='play'||g.turn!==me||paused())return
  const a={type:index==null?'roll':'move',index,rev:g.rev}
  if(owner){if(act(g,me,a))sync()}
  else hostLink?.send(a)
}
$('roll').onclick=()=>play()
initBoard(play)
const patterns=[[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]]
let lastDie=''
function render(){
  clearTimeout(cpuTimer)
  document.body.classList.toggle('inplay',!!g)
  const crew=$('crew'),wait=$('wait'),session=$('session')
  crew.replaceChildren();wait.replaceChildren();session.replaceChildren()
  $('role').textContent=solo?'单人练习':owner?'房主 · '+players.length+'/4':'好友房间 · '+players.length+'/4'
  $('lobby').hidden=solo || !net?.accepting
  $('playing').hidden=!g
  drawBoard(g,paused()?-1:me)
  players.forEach((p,i)=>{
    const el=document.createElement('div')
    el.className='seat'+(g?.turn===i?' active':'')
    el.style.setProperty('--c',colors[i])
    const stat=p.gone?'掉线':g?g.planes[i].filter(d=>d===FINISH).length+'/4':i===0?'房主':p.bot?'电脑':'已连接'
    el.innerHTML=jet+'<strong>'+escape(p.name)+(i===me?' (我)':'')+'</strong><small>'+stat+'</small>'
    if(owner&&!g&&p.bot)makeButton('移除',()=>{players.splice(i,1);seats.splice(i,1);sync()},el,'plain')
    crew.append(el)
  })
  if(!g&&owner){
    if(players.length<4)makeButton('＋ 添加电脑',addBot,wait,'link')
    makeButton(players.length<2?'等待好友加入':'开始游戏',start,wait).disabled=players.length<2
  }
  if(!g&&!owner&&!offline) {
    if(me>=1)session.textContent='已直连房主，等待开局'
    else makeButton('重试连接',()=>{connect();render()},wait,'secondary')
  }
  if(g){
    const won=g.phase==='won',mine=g.turn===me,who=mine?'你':g.players[g.turn].name
    const movable=mine&&!paused()?choices(g):[]
    $('roll').disabled=!mine||!!g.die||won||paused()
    $('action').textContent=paused()?'对局暂停':won?who+' 获胜！':mine?g.die?'请选择飞机':'掷骰子':'等待 '+who
    const key=g.rev+'-'+g.last
    if(lastDie!==key){
      lastDie=key
      const die=$('roll').firstElementChild
      die.innerHTML=patterns[(g.last||5)-1].map(n=>'<i style="grid-area:'+Math.ceil(n/3)+' / '+((n-1)%3+1)+'"></i>').join('')
      die.classList.remove('pop')
      void die.offsetWidth
      if(g.last&&g.die) die.classList.add('pop')
      die.setAttribute('aria-label',g.last?g.last+' 点':'骰子')
    }
    $('tip').textContent=paused()?'等待重新连线':won?'四架飞机全部抵达终点':movable.length?'点击闪烁的飞机或下方编号':mine?'5 或 6 起飞，掷出 6 可再掷':'轮到'+teams[g.turn]+'队'
    $('moves').replaceChildren()
    movable.forEach(j=>makeButton((j+1)+' 号机',()=>play(j),$('moves'),''))
    $('log').innerHTML=g.log.slice(0,3).map(s=>'<li>'+escape(s)+'</li>').join('')
    if(won&&owner&&!paused()) makeButton('再来一局',start,wait)
    if(!paused()&&owner&&!won&&players[g.turn].bot) {
      cpuTimer=setTimeout(()=>{if(act(g,g.turn,bot(g)))sync()},g.die?820:1050)
    }
    if(!solo&&!paused())session.textContent='● 已关闭信令 · WebRTC 直连对局'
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
}

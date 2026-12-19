import {record,remove,shuffled,sorted} from './cards.js?v=5'
export const colors=['red','yellow','green','blue']
export const colorNames=['红','黄','绿','蓝']
// 108 张标准 UNO：0-99 为四色牌（每色 25 张），100-103 为变色，104-107 为 +4。
export function cardInfo(id){
  if(id>=104)return {color:-1,kind:'wild4',value:14,label:'+4',short:'+4',wild:true}
  if(id>=100)return {color:-1,kind:'wild',value:13,label:'变色',short:'✦',wild:true}
  const color=Math.floor(id/25),slot=id%25
  if(slot===0)return {color,kind:'num',value:0,label:'0',short:'0',wild:false}
  if(slot<=18){
    const value=((slot-1)%9)+1
    return {color,kind:'num',value,label:String(value),short:String(value),wild:false}
  }
  if(slot<=20)return {color,kind:'skip',value:10,label:'跳过',short:'⊘',wild:false}
  if(slot<=22)return {color,kind:'reverse',value:11,label:'反转',short:'⇄',wild:false}
  return {color,kind:'draw2',value:12,label:'+2',short:'+2',wild:false}
}
export function cardName(id,chosenColor){
  const info=cardInfo(id)
  if(info.wild)return info.label+(chosenColor>=0?'（'+colorNames[chosenColor]+'）':'')
  return colorNames[info.color]+info.label
}
export function playable(id,topId,activeColor){
  const info=cardInfo(id)
  if(info.wild)return true
  if(info.color===activeColor)return true
  const top=cardInfo(topId)
  if(top.wild)return false
  return info.kind===top.kind&&(info.kind!=='num'||info.value===top.value)
}
function drawOne(g){
  if(!g.deck.length&&g.discard.length>1){
    const top=g.discard.pop()
    const order=shuffled(g.discard.length)
    g.deck=order.map(k=>g.discard[k])
    g.discard=[top]
  }
  return g.deck.length?g.deck.pop():null
}
function drawMany(g,seat,n){
  let got=0
  for(let k=0;k<n;k++){
    const c=drawOne(g)
    if(c==null)break
    g.hands[seat].push(c)
    got++
  }
  sorted(g.hands[seat])
  return got
}
export function create(players,first=0){
  const deck=shuffled(108)
  const hands=players.map(()=>sorted(deck.splice(0,7)))
  // 首张明牌优先选普通数字牌，避免开局歧义。
  let startIdx=deck.findIndex(id=>cardInfo(id).kind==='num')
  if(startIdx<0)startIdx=0
  const [firstCard]=deck.splice(startIdx,1)
  const info=cardInfo(firstCard)
  return {
    players,deck,hands,discard:[firstCard],phase:'play',rev:0,
    turn:first%players.length,dir:1,color:info.color>=0?info.color:0,
    drawn:null,winner:-1,points:0,
    log:['开局翻出 '+cardName(firstCard)+'，'+players[first%players.length].name+' 先出牌。']
  }
}
// 胜者从其余每家得分：对手手牌 ≥7 张付 2 分，否则付 1 分。
export function score(g){
  if(g.phase!=='won')return null
  const fees=g.hands.map((h,i)=>i===g.winner?0:(h.length>=7?2:1))
  const total=fees.reduce((a,b)=>a+b,0)
  return fees.map((f,i)=>i===g.winner?total:-f)
}
export function act(g,i,a){
  if(g.phase!=='play'||g.turn!==i||a?.rev!==g.rev)return false
  const n=g.players.length,h=g.hands[i],name=g.players[i].name
  const step=(from,k)=>((from+k*g.dir)%n+n)%n
  if(a.type==='pass'){
    if(g.drawn==null)return false
    g.drawn=null
    g.turn=step(i,1)
    return record(g,name+' 保留摸牌，换 '+g.players[g.turn].name)
  }
  if(a.type==='draw'){
    if(g.drawn!=null)return false
    const c=drawOne(g)
    if(c==null){
      g.turn=step(i,1)
      return record(g,'牌堆已空，'+name+' 跳过')
    }
    h.push(c)
    sorted(h)
    if(playable(c,g.discard.at(-1),g.color)){
      g.drawn=c
      return record(g,name+' 摸了 1 张可出的牌')
    }
    g.turn=step(i,1)
    return record(g,name+' 摸了 1 张牌')
  }
  if(a.type!=='play'||!Number.isInteger(a.card)||!h.includes(a.card))return false
  if(g.drawn!=null&&a.card!==g.drawn)return false
  const info=cardInfo(a.card)
  if(!playable(a.card,g.discard.at(-1),g.color))return false
  let chosenColor=info.color
  if(info.wild){
    if(!Number.isInteger(a.color)||a.color<0||a.color>3)return false
    chosenColor=a.color
  }
  remove(h,[a.card])
  g.discard.push(a.card)
  g.color=chosenColor
  g.drawn=null
  let text=name+' 打出 '+cardName(a.card,info.wild?chosenColor:-1)
  if(!h.length){
    g.phase='won'
    g.winner=i
    g.points=g.hands.reduce((s,hand,k)=>k===i?s:s+(hand.length>=7?2:1),0)
    return record(g,text+'，获胜！得 '+g.points+' 分')
  }
  if(h.length===1)text+='，UNO！'
  if(info.kind==='reverse'){
    if(n===2){
      // 2 人局反转等同跳过，继续自己出牌。
      text+='（再出一轮）'
    }else{
      g.dir=-g.dir
      g.turn=step(i,1)
    }
  }else if(info.kind==='skip'){
    const skipped=step(i,1)
    g.turn=step(i,2)
    text+='，跳过 '+g.players[skipped].name
  }else if(info.kind==='draw2'){
    const target=step(i,1)
    const got=drawMany(g,target,2)
    g.turn=step(i,2)
    text+='，'+g.players[target].name+' 罚摸 '+got+' 张'
  }else if(info.kind==='wild4'){
    const target=step(i,1)
    const got=drawMany(g,target,4)
    g.turn=step(i,2)
    text+='，'+g.players[target].name+' 罚摸 '+got+' 张'
  }else{
    g.turn=step(i,1)
  }
  return record(g,text)
}
export function bot(g){
  const i=g.turn,h=g.hands[i],n=g.players.length
  const pickColor=()=>{
    const freq=[0,0,0,0]
    for(const c of h){
      const info=cardInfo(c)
      if(!info.wild)freq[info.color]++
    }
    let best=0
    for(let k=1;k<4;k++)if(freq[k]>freq[best])best=k
    return best
  }
  if(g.drawn!=null){
    const info=cardInfo(g.drawn)
    return {type:'play',rev:g.rev,card:g.drawn,color:info.wild?pickColor():info.color}
  }
  const top=g.discard.at(-1)
  const legal=h.filter(c=>playable(c,top,g.color))
  if(!legal.length)return {type:'draw',rev:g.rev}
  const next=((i+g.dir)%n+n)%n
  const urgent=g.hands[next].length<=2
  const scoreCard=c=>{
    const info=cardInfo(c)
    if(urgent){
      if(info.kind==='wild4')return 100
      if(info.kind==='draw2')return 95
      if(info.kind==='skip')return 90
      if(info.kind==='reverse')return 85
    }
    if(info.wild)return info.kind==='wild4'?10:20
    if(info.kind==='num')return 60+info.value
    return 70
  }
  legal.sort((a,b)=>scoreCard(b)-scoreCard(a))
  const card=legal[0],info=cardInfo(card)
  return {type:'play',rev:g.rev,card,color:info.wild?pickColor():info.color}
}

import {record,remove,shuffled,sorted} from './cards.js?v=4'
export const ranks=['3','4','5','6','7','8','9','10','J','Q','K','A','2','小王','大王']
export const rank=c=>c<52?c>>2:c-39
function groups(cards){
  const a=ranks.map(()=>[])
  for(const c of cards)a[rank(c)].push(c)
  return a
}
export function pattern(cards){
  const n=cards.length
  if(!n)return null
  const bins=groups(cards),keys=bins.flatMap((b,i)=>b.length?[i]:[])
  const high=keys.at(-1)
  const result=(kind,value=high)=>({kind,value,n})
  if(n===2 && keys[0]===13 && high===14)return result('王炸')
  if(keys.length===1)return result(['','单张','对子','三张','炸弹'][n])
  const quad=bins.findIndex(b=>b.length===4),triple=bins.findIndex(b=>b.length===3)
  if(n===4&&triple>=0)return result('三带一',triple)
  if(n===5&&triple>=0&&keys.length===2)return result('三带二',triple)
  if(quad>=0){
    if(n===6)return result('四带二',quad)
    if(n===8&&bins.every((b,k)=>k===quad||b.length%2===0)&&bins.filter(b=>b.length===2).length+
      bins.filter((b,k)=>k!==quad&&b.length===4).length*2===2)return result('四带两对',quad)
  }
  if(high<12 && high-keys[0]+1===keys.length){
    if(n>=5&&keys.length===n)return result('顺子')
    if(n>=6&&keys.every(k=>bins[k].length===2))return result('连对')
  }
  // 飞机主体每组取 3 张，剩余的牌（可来自炸弹拆开）作为翅膀。
  for(let wing=0;wing<=2;wing++){
    const len=n/(3+wing)
    if(len<2||!Number.isInteger(len))continue
    for(let end=11;end>=len-1;end--){
      const start=end-len+1
      if(!bins.slice(start,end+1).every(b=>wing?b.length>=3:b.length===3))continue
      const rest=bins.map((b,k)=>b.length-(k>=start&&k<=end?3:0))
      if(wing===2&&!rest.every(c=>c%2===0))continue
      return result(['飞机','飞机带单','飞机带对'][wing],end)
    }
  }
  return null
}
export function beats(next,prev){
  if(!next)return false
  if(!prev)return true
  if(next.kind===prev.kind)return next.n===prev.n&&next.value>prev.value
  return next.kind==='王炸'||(next.kind==='炸弹'&&prev.kind!=='王炸')
}
export function create(players,first=0){
  const deck=shuffled(54)
  const hands=players.map(()=>sorted(deck.splice(0,17)))
  return {players,hands,kitty:deck,phase:'bid',bid:0,best:-1,bids:0,landlord:-1,first,
    table:null,passes:0,turn:first,rev:0,bombs:0,plays:players.map(()=>0),
    log:['每人 17 张牌，'+players[first].name+' 先叫分。']}
}
// 底分 × 2^炸弹数 × 春天翻倍，地主收或付两家。
export function score(g){
  if(g.phase!=='won')return null
  const sign=g.winner==='地主'?1:-1
  return g.players.map((_,i)=>i===g.landlord?2*g.points*sign:-g.points*sign)
}
export function act(g,i,a){
  if(g.turn!==i||a?.rev!==g.rev||g.phase==='won')return false
  const name=g.players[i].name
  if(g.phase==='bid'){
    const n=a.value
    if(a.type!=='bid'||!Number.isInteger(n)||n<0||n>3||(n&&n<=g.bid))return false
    let text=name+(n?' 叫 '+n+' 分':' 不叫')
    if(n){g.bid=n;g.best=i}
    g.turn=(i+1)%3
    if(++g.bids===3||n===3){
      if(g.best===-1){
        const rev=g.rev
        Object.assign(g,create(g.players,(g.first+1)%3),{rev})
        text='无人叫分，重新发牌'
      }else{
        g.phase='play'
        g.turn=g.landlord=g.best
        g.hands[g.turn]=sorted(g.hands[g.turn].concat(g.kitty))
        text+='，'+g.players[g.turn].name+' 当地主'
      }
    }
    return record(g,text)
  }
  if(a.type==='pass'&&g.table){
    g.turn=(i+1)%3
    if(++g.passes===2){g.table=null;g.passes=0}
    return record(g,name+' 不出')
  }
  const h=g.hands[i],cards=a.cards
  if(a.type!=='play'||!Array.isArray(cards)||cards.length>h.length||
    new Set(cards).size!==cards.length||!cards.every(c=>h.includes(c)))return false
  const hand=pattern(cards)
  if(!beats(hand,g.table?.hand))return false
  remove(h,cards)
  g.table={cards:sorted(cards.slice()),hand,who:i}
  g.passes=0
  g.plays[i]++
  if(hand.kind==='炸弹'||hand.kind==='王炸')g.bombs++
  let text=name+' 出了'+hand.kind
  if(h.length)g.turn=(i+1)%3
  else{
    g.phase='won'
    g.winner=i===g.landlord?'地主':'农民'
    const farmers=g.plays.reduce((n,c,k)=>k===g.landlord?n:n+c,0)
    g.spring=g.winner==='地主'?farmers===0:g.plays[g.landlord]===1
    g.points=g.bid*2**g.bombs*(g.spring?2:1)
    text+='，'+g.winner+'获胜！'+(g.spring?(g.winner==='地主'?'春天！':'反春！'):'')+'本局 '+g.points+' 分'
  }
  return record(g,text)
}
// Generate low winning plays without searching all subsets of a 20-card hand.
export function hint(hand,prev){
  const bins=groups(hand),candidates=[]
  const add=cards=>{
    const p=pattern(cards)
    if(beats(p,prev))candidates.push({cards,p})
  }
  for(let r=0;r<bins.length;r++){
    for(let width=1;width<=Math.min(3,bins[r].length);width++){
      const body=[]
      for(let end=r;end<bins.length&&bins[end].length>=width;end++){
        if(end>r && end>=12)break
        body.push(...bins[end].slice(0,width))
        const len=end-r+1
        if(len!==1&&len<[0,5,3,2][width])continue
        add(body.slice())
        if(width===3)addWings(body,r,end,len)
      }
    }
    if(bins[r].length===4){add(bins[r]);addWings(bins[r],r,r,2)}
  }
  function addWings(body,r,end,n){
    const others=bins.filter((b,k)=>k<r||k>end)
    for(const width of [1,2]){
      const wings=others.filter(b=>b.length>=width).sort((a,b)=>a.length-b.length)
      const extra=width===1?wings.flat().slice(0,n):wings.slice(0,n).flatMap(b=>b.slice(0,2))
      if(extra.length===n*width)add([...body,...extra])
    }
  }
  if(bins[13].length&&bins[14].length)add([52,53])
  const score=({cards,p})=>cards.length===hand.length?-1000:
    (p.kind==='王炸'?200:p.kind==='炸弹'?100:0)+p.value-cards.length*4
  return candidates.sort((a,b)=>score(a)-score(b))[0]?.cards??[]
}
export function bot(g){
  const hand=g.hands[g.turn]
  if(g.phase==='bid'){
    const strength=hand.filter(c=>c>=48).length
    const value=Math.min(3,Math.max(1,strength-1))
    return {rev:g.rev,type:'bid',value:value>g.bid?value:0}
  }
  const cards=hint(hand,g.table?.hand)
  const partner=g.table && g.turn!==g.landlord && g.table.who!==g.landlord
  if(!cards.length || (partner&&cards.length!==hand.length&&g.hands[g.landlord].length>2))
    return {rev:g.rev,type:'pass'}
  return {rev:g.rev,type:'play',cards}
}

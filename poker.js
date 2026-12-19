import {record,remove,shuffled,sorted} from './cards.js?v=6'
export const ranks=['3','4','5','6','7','8','9','10','J','Q','K','A','2','小王','大王']
export const rank=c=>c<52?c>>2:c-39
function groups(cards){
  const a=ranks.map(()=>[])
  for(const c of cards)a[rank(c)].push(c)
  return a
}
// 返回这组牌的所有合法牌型解释（处理 33334444、四连纯飞机/三连飞机带单等多义牌型）。
export function patterns(cards){
  const n=cards.length
  if(!n)return []
  const bins=groups(cards),keys=bins.flatMap((b,i)=>b.length?[i]:[])
  const high=keys.at(-1),out=[]
  const add=(kind,value=high)=>out.push({kind,value,n})
  if(n===2 && keys[0]===13 && high===14)return [{kind:'王炸',value:14,n:2}]
  if(keys.length===1)return [{kind:['','单张','对子','三张','炸弹'][n],value:high,n}]
  const triple=bins.findIndex(b=>b.length===3)
  if(n===4&&triple>=0)add('三带一',triple)
  if(n===5&&triple>=0&&keys.length===2)add('三带二',triple)
  if(high<12 && high-keys[0]+1===keys.length){
    if(n>=5&&keys.length===n)add('顺子')
    if(n>=6&&keys.every(k=>bins[k].length===2))add('连对')
  }
  // 两个四张作四带两对时取较大点数作主牌。
  const quad=bins.findLastIndex(b=>b.length===4)
  if(quad>=0){
    if(n===6)add('四带二',quad)
    if(n===8&&bins.every((b,k)=>k===quad||b.length%2===0)&&bins.filter(b=>b.length===2).length+
      bins.filter((b,k)=>k!==quad&&b.length===4).length*2===2)add('四带两对',quad)
  }
  // 飞机主体每组取 3 张，剩余的牌（可来自炸弹拆开）作为翅膀；各翅膀类型互不阻断。
  for(let wing=0;wing<=2;wing++){
    const len=n/(3+wing)
    if(len<2||!Number.isInteger(len))continue
    for(let end=11;end>=len-1;end--){
      const start=end-len+1
      if(!bins.slice(start,end+1).every(b=>wing?b.length>=3:b.length===3))continue
      const rest=bins.map((b,k)=>b.length-(k>=start&&k<=end?3:0))
      if(wing===2&&!rest.every(c=>c%2===0))continue
      add(['飞机','飞机带单','飞机带对'][wing],end)
      break
    }
  }
  return out
}
export function pattern(cards,prev=null){
  const list=patterns(cards)
  if(!list.length)return null
  if(prev)return list.find(p=>beats(p,prev))??list[0]
  return list[0]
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
  const hand=pattern(cards,g.table?.hand)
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
// 列出按拆牌代价排序的全部建议出牌方案，供“提示”按钮循环切换及电脑选牌。
export function hints(hand,prev){
  const bins=groups(hand),hasRocket=bins[13].length&&bins[14].length
  const candidates=new Map()
  const penalty=cards=>{
    const used=Array(15).fill(0)
    for(const c of cards)used[rank(c)]++
    let cost=0
    for(let r=0;r<15;r++){
      if(!used[r])continue
      const total=bins[r].length
      if(total===4&&used[r]<4)cost+=48
      else if(total===3&&used[r]<3)cost+=14
      else if(total===2&&used[r]<2)cost+=8
      if(hasRocket&&(r===13||r===14)&&!(used[13]&&used[14]))cost+=42
    }
    return cost
  }
  const add=cards=>{
    const p=pattern(cards,prev)
    if(!beats(p,prev))return
    const s=cards.length===hand.length?-1000:
      (p.kind==='王炸'?220:p.kind==='炸弹'?110:0)+penalty(cards)+p.value*1.5-cards.length*3.2
    const key=p.kind+':'+p.value+':'+p.n
    const cur=candidates.get(key)
    if(!cur||s<cur.score)candidates.set(key,{cards:sorted(cards.slice()),p,score:s})
  }
  function addWings(body,r,end,n){
    const others=bins.map((b,k)=>({b,k})).filter(({b,k})=>b.length&&(k<r||k>end))
    const weight=({b,k},width)=>{
      const bomb=b.length===4?100:0
      const rocket=hasRocket&&k>=13?90:0
      const split=b.length>width?(b.length===3?22:12):0
      return bomb+rocket+split+k
    }
    for(const width of [1,2]){
      const pool=others.filter(({b})=>b.length>=width).sort((a,b)=>weight(a,width)-weight(b,width))
      let extra=[]
      if(width===1){
        for(const {b} of pool){
          for(const c of b){
            extra.push(c)
            if(extra.length===n)break
          }
          if(extra.length===n)break
        }
      }else{
        extra=pool.slice(0,n).flatMap(({b})=>b.slice(0,2))
      }
      if(extra.length===n*width)add([...body,...extra])
    }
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
  if(hasRocket)add([52,53])
  return [...candidates.values()].sort((a,b)=>a.score-b.score).map(x=>x.cards)
}
export function hint(hand,prev){
  return hints(hand,prev)[0]??[]
}
export function bot(g){
  const hand=g.hands[g.turn]
  if(g.phase==='bid'){
    const bins=groups(hand)
    const bombs=bins.filter(b=>b.length===4).length
    const hasRocket=bins[13].length&&bins[14].length
    const power=bins[14].length*4+bins[13].length*3+bins[12].length*2+bins[11].length*.8+bombs*5+(hasRocket?2:0)
    const value=power>=11?3:power>=8?2:power>=5.5?1:0
    return {rev:g.rev,type:'bid',value:value>g.bid?value:0}
  }
  const options=hints(hand,g.table?.hand)
  const isFarmer=g.turn!==g.landlord
  const landlordCards=g.hands[g.landlord].length
  const partner=g.table && isFarmer && g.table.who!==g.landlord
  // 自由领出：优先非炸弹组合；下家是报单队友时尝试送最小单牌。
  if(!g.table){
    const next=(g.turn+1)%3
    if(isFarmer&&next!==g.landlord&&g.hands[next].length===1){
      const single=options.find(c=>c.length===1)
      if(single)return {rev:g.rev,type:'play',cards:single}
    }
    const pick=options.find(c=>{
      const p=pattern(c)
      return c.length===hand.length||(p.kind!=='炸弹'&&p.kind!=='王炸')
    })||options[0]
    return {rev:g.rev,type:'play',cards:pick}
  }
  if(!options.length)return {rev:g.rev,type:'pass'}
  const best=options[0],p=pattern(best,g.table.hand)
  if(best.length===hand.length)return {rev:g.rev,type:'play',cards:best}
  if(partner){
    const allyCards=g.hands[g.table.who].length
    // 队友剩牌很少或已出较大牌型，放行让队友走。
    if(allyCards<=2||g.table.hand.kind==='炸弹'||g.table.hand.kind==='王炸')return {rev:g.rev,type:'pass'}
    if(landlordCards>2&&(g.table.hand.value>=10||p.kind==='炸弹'||p.kind==='王炸'))return {rev:g.rev,type:'pass'}
    // 队友出小单/小对且地主未报警时，也优先过牌，除非用顺手的中牌控场。
    if(landlordCards>3&&p.value>=11)return {rev:g.rev,type:'pass'}
  }else if((p.kind==='炸弹'||p.kind==='王炸')&&landlordCards>6&&hand.length>6){
    // 地主牌还多时，不轻易交炸弹压小单牌。
    if(g.table.hand.kind==='单张'&&g.table.hand.value<12)return {rev:g.rev,type:'pass'}
  }
  return {rev:g.rev,type:'play',cards:best}
}

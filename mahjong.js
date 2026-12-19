import {record,remove,shuffled,sorted} from './cards.js?v=6'
export const tile=t=>t<27?'一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)]:'东南西北中发白'[t-27]
export const wind=(g,i)=>'东南西北'[(i-(g.dealer||0)+4)%4]
function counts(hand){
  const a=Array(34).fill(0)
  for(const t of hand)a[t]++
  return a
}
function sets(a){
  const i=a.findIndex(n=>n)
  if(i<0)return true
  if(a[i]>=3){
    a[i]-=3
    if(sets(a))return true
    a[i]+=3
  }
  if(i<27 && i%9<=6 && a[i+1] && a[i+2]){
    a[i]--;a[i+1]--;a[i+2]--
    if(sets(a))return true
    a[i]++;a[i+1]++;a[i+2]++
  }
  return false
}
export function wins(hand) {
  const a=counts(hand)
  if(hand.length===14 && a.every(n=>n%2===0))return true
  return a.some((n,i)=>{
    if(n<2)return false
    const copy=a.slice()
    copy[i]-=2
    return sets(copy)
  })
}
// 计算当前 1/4/7/10/13 张手牌的听牌列表。
export function waits(hand){
  if(hand.length%3!==1)return []
  const a=counts(hand),out=[]
  for(let t=0;t<34;t++){
    if(a[t]>=4)continue
    if(wins([...hand,t]))out.push(t)
  }
  return out
}
// 计算打出指定牌后的听牌列表。
export function waitsAfter(hand,discardTile){
  const idx=hand.indexOf(discardTile)
  if(idx<0)return []
  const next=hand.slice()
  next.splice(idx,1)
  return waits(next)
}
export function create(players,dealer=0){
  const wall=shuffled(136).map(n=>n>>2)
  const g={players,wall,phase:'play',rev:0,turn:dealer,dealer,winner:-1,from:-1,
    lastDiscard:null,winTile:null,
    log:[players[dealer].name+' 坐庄，先出牌。'],
    hands:players.map(()=>sorted(wall.splice(0,13))),melds:players.map(()=>[]),
    discards:players.map(()=>[]),options:[],queue:[],claim:null}
  draw(g,dealer)
  return g
}
// 自己回合可选的自摸、暗杠和补杠。
function selfOptions(g,i,drew){
  const h=g.hands[i]
  g.options=[]
  if(drew&&wins(h))g.options.push({kind:'自摸'})
  counts(h).forEach((n,t)=>{
    if(n===4)g.options.push({kind:'暗杠',tiles:[t,t,t,t]})
    if(n && g.melds[i].some(m=>m.kind==='碰'&&m.tiles[0]===t))g.options.push({kind:'补杠',tiles:[t]})
  })
}
function draw(g,i){
  g.turn=i
  g.claim=null
  g.options=[]
  if(!g.wall.length){g.phase='draw';g.drawn=null;return}
  const h=g.hands[i]
  g.drawn=g.wall.pop()
  h.push(g.drawn)
  sorted(h)
  selfOptions(g,i,true)
}
function reactions(g,from,t){
  const queue=[]
  for(let k=1;k<4;k++){
    const i=(from+k)%4,h=g.hands[i],a=counts(h),options=[]
    if(wins([...h,t]))options.push({kind:'胡'})
    if(a[t]>=3)options.push({kind:'杠',tiles:[t,t,t]})
    if(a[t]>=2)options.push({kind:'碰',tiles:[t,t]})
    if(k===1 && t<27){
      for(let s=t-2;s<=t;s++){
        if(s<0||Math.floor(s/9)!==Math.floor(t/9)||s%9>6)continue
        const tiles=[s,s+1,s+2].filter(x=>x!==t)
        if(tiles.every(x=>a[x]))options.push({kind:'吃',tiles})
      }
    }
    for(const o of options){
      const priority=o.kind==='胡'?0:o.kind==='吃'?2:1
      const row=queue.find(r=>r.i===i&&r.priority===priority)
      if(row)row.options.push(o)
      else queue.push({i,priority,options:[o]})
    }
  }
  g.claim={from,t}
  g.queue=queue.sort((a,b)=>a.priority-b.priority)
  respond(g)
}
function respond(g){
  const row=g.queue.shift()
  if(!row)return draw(g,(g.claim.from+1)%4)
  g.turn=row.i
  g.options=[...row.options,{kind:'过'}]
}
export function act(g,i,a){
  if(g.phase!=='play'||g.turn!==i||g.rev!==a?.rev)return false
  const h=g.hands[i],name=g.players[i].name
  if(a.type==='discard' && !g.claim && h.includes(a.tile)){
    remove(h,[a.tile])
    g.drawn=null
    g.discards[i].push(a.tile)
    g.lastDiscard={from:i,tile:a.tile}
    reactions(g,i,a.tile)
    return record(g,name+' 打出 '+tile(a.tile)+(g.phase==='draw'?'，牌墙已空，流局':''))
  }
  if(a.type!=='option'||!Number.isInteger(a.index))return false
  const option=g.options[a.index]
  if(!option)return false
  const {kind,tiles}=option
  if(kind==='过'){
    respond(g)
    return record(g,g.phase==='draw'?'牌墙已空，流局':name+' 过')
  }
  g.queue=[]
  g.options=[]
  if(kind==='胡'||kind==='自摸'){
    g.phase='won'
    g.winner=i
    g.from=g.claim?g.claim.from:-1
    g.winTile=g.claim?g.claim.t:g.drawn
    return record(g,name+' '+kind+' '+tile(g.winTile)+'，获胜！')
  }
  remove(h,tiles)
  if(kind==='补杠'){
    const meld=g.melds[i].find(m=>m.kind==='碰'&&m.tiles[0]===tiles[0])
    meld.kind=kind
    meld.tiles.push(tiles[0])
  }else{
    const all=tiles.slice()
    if(g.claim){
      all.push(g.discards[g.claim.from].pop())
      g.lastDiscard=null
    }
    g.melds[i].push({kind,tiles:sorted(all)})
  }
  const t=g.claim?.t??tiles[0]
  g.claim=null
  if(kind.endsWith('杠'))draw(g,i)
  else{g.drawn=null;selfOptions(g,i,false)}
  return record(g,name+' '+kind+' '+tile(t)+(g.phase==='draw'?'，流局':''))
}
// 自摸三家各付 1，胡者得 3；点炮由放炮者付 3。
export function score(g){
  if(g.phase!=='won')return null
  return g.players.map((_,i)=>i===g.winner?3:g.from<0?-1:i===g.from?-3:0)
}

// 向听数：按花色分组枚举面子、搭子和雀头，结果缓存。
const memo=new Map()
function pareto(list){
  return list.filter(x=>!list.some(y=>y!==x&&y[2]===x[2]&&y[0]>=x[0]&&y[1]>=x[1]&&(y[0]>x[0]||y[1]>x[1])))
    .filter((x,k,arr)=>arr.findIndex(y=>y[0]===x[0]&&y[1]===x[1]&&y[2]===x[2])===k)
}
function group(a,honor){
  const key=(honor?'h':'s')+a.join('')
  if(memo.has(key))return memo.get(key)
  const out=[]
  const go=(i,m,t,p,st=0)=>{
    while(i<a.length&&!a[i]){i++;st=0}
    if(i>=a.length){out.push([m,t,p]);return}
    if(st<=0&&a[i]>=3){a[i]-=3;go(i,m+1,t,p,0);a[i]+=3}
    if(st<=1&&!honor&&i<7&&a[i+1]&&a[i+2]){a[i]--;a[i+1]--;a[i+2]--;go(i,m+1,t,p,1);a[i]++;a[i+1]++;a[i+2]++}
    if(st<=2&&!p&&a[i]>=2){a[i]-=2;go(i,m,t,1,2);a[i]+=2}
    if(st<=3&&a[i]>=2){a[i]-=2;go(i,m,t+1,p,3);a[i]+=2}
    if(st<=4&&!honor&&i<8&&a[i+1]){a[i]--;a[i+1]--;go(i,m,t+1,p,4);a[i]++;a[i+1]++}
    if(st<=5&&!honor&&i<7&&a[i+2]){a[i]--;a[i+2]--;go(i,m,t+1,p,5);a[i]++;a[i+2]++}
    go(i+1,m,t,p,0)
  }
  go(0,0,0,0)
  const list=pareto(out)
  if(memo.size>20000)memo.clear()
  memo.set(key,list)
  return list
}
export function shanten(hand,melds=0){
  const a=counts(hand)
  let acc=[[0,0,0]]
  for(const [from,to,honor] of [[0,9],[9,18],[18,27],[27,34,true]]){
    const next=[]
    for(const x of acc)for(const y of group(a.slice(from,to),honor)){
      if(!(x[2]&&y[2]))next.push([x[0]+y[0],x[1]+y[1],x[2]|y[2]])
    }
    acc=pareto(next)
  }
  let best=8
  for(const [m,t,p] of acc){
    const total=Math.min(4,m+melds)
    best=Math.min(best,8-2*total-Math.min(t,4-total)-p)
  }
  // 与 wins() 规则保持一致：门清七对允许四张相同作两对。
  if(!melds){
    const pairs=a.reduce((s,n)=>s+(n>>1),0)
    best=Math.min(best,6-pairs)
  }
  return best
}
function bestDiscard(h,melds){
  const a=counts(h)
  const loose=t=>{
    const near=d=>t<27&&Math.floor(t/9)===Math.floor((t+d)/9)?a[t+d]||0:0
    return a[t]*5+2*(near(-1)+near(1))+near(-2)+near(2)+(t>=27?0:1)
  }
  let pick=null,low=Infinity,best=Infinity
  for(const t of new Set(h)){
    const rest=h.slice()
    remove(rest,[t])
    const s=shanten(rest,melds),cost=s*1000+loose(t)
    if(cost<low){low=cost;pick=t;best=s}
  }
  return {tile:pick,shanten:best}
}
export function bot(g){
  const i=g.turn,h=g.hands[i],melds=g.melds[i].length,options=g.options
  const option=index=>({type:'option',index,rev:g.rev})
  const win=options.findIndex(o=>o.kind==='胡'||o.kind==='自摸')
  if(win>=0)return option(win)
  if(g.claim){
    let pick=options.findIndex(o=>o.kind==='过'),target=shanten(h,melds)
    options.forEach((o,k)=>{
      if(!o.tiles)return
      const rest=h.slice()
      remove(rest,o.tiles)
      const s=o.kind==='杠'?shanten(rest,melds+1):bestDiscard(rest,melds+1).shanten
      if(o.kind==='杠'?s<=target:s<target){pick=k;target=s}
    })
    return option(pick)
  }
  const discard=bestDiscard(h,melds)
  const kong=options.findIndex(o=>{
    if(!o.tiles)return false
    const rest=h.slice()
    remove(rest,o.tiles)
    return shanten(rest,o.kind==='补杠'?melds:melds+1)<=discard.shanten
  })
  if(kong>=0)return option(kong)
  return {type:'discard',tile:discard.tile,rev:g.rev}
}

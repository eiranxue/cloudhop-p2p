import {record,remove,shuffled,sorted} from './cards.js'
export const tile=t=>t<27?'一二三四五六七八九'[t%9]+'万筒条'[Math.floor(t/9)]:'东南西北中发白'[t-27]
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
export function create(players){
  const wall=shuffled(136).map(n=>n>>2)
  const g={players,wall,phase:'play',rev:0,turn:0,log:['东家先出牌。'],
    hands:players.map(()=>sorted(wall.splice(0,13))),melds:players.map(()=>[]),
    discards:players.map(()=>[]),options:[],queue:[],claim:null}
  draw(g,0)
  return g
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
  if(wins(h))g.options.push({kind:'自摸'})
  counts(h).forEach((n,t)=>{
    if(n===4)g.options.push({kind:'暗杠',tiles:[t,t,t,t]})
    if(n && g.melds[i].some(m=>m.kind==='碰'&&m.tiles[0]===t))g.options.push({kind:'补杠',tiles:[t]})
  })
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
    return record(g,name+' '+kind+' '+tile(g.claim?.t??g.drawn)+'，获胜！')
  }
  remove(h,tiles)
  if(kind==='补杠'){
    const meld=g.melds[i].find(m=>m.kind==='碰'&&m.tiles[0]===tiles[0])
    meld.kind=kind
    meld.tiles.push(tiles[0])
  }else{
    const all=tiles.slice()
    if(g.claim)all.push(g.discards[g.claim.from].pop())
    g.melds[i].push({kind,tiles:sorted(all)})
  }
  const t=g.claim?.t??tiles[0]
  g.claim=null
  if(kind.endsWith('杠'))draw(g,i)
  return record(g,name+' '+kind+' '+tile(t)+(g.phase==='draw'?'，流局':''))
}
export function bot(g){
  const index=g.options.findIndex(o=>o.kind!=='过')
  if(index>=0)return {type:'option',index,rev:g.rev}
  const h=g.hands[g.turn],a=counts(h)
  const score=t=>{
    const neighbor=d=>t<27&&Math.floor(t/9)===Math.floor((t+d)/9)?a[t+d]:0
    return a[t]*5+2*(neighbor(-1)+neighbor(1))+neighbor(-2)+neighbor(2)
  }
  return {type:'discard',tile:h.reduce((x,y)=>score(x)<=score(y)?x:y),rev:g.rev}
}

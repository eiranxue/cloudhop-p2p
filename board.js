import {colors, teams, FINISH, position, choices, destination, victims, flightPath} from './game.js?v=5'
export const jet='<svg aria-hidden="true"><use href="#jet"/></svg>'
const board=document.querySelector('#board')
const quarter=[[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0]]
function rotate(x,y,n) {
  while(n-- > 0) [x,y]=[14-y,x]
  return [x,y]
}
function route(p){return rotate(...quarter[p%13],Math.floor(p/13))}
function home(i,j){return rotate(1.6+1.8*(j%2),1.6+1.8*Math.floor(j/2),i)}
function pointAt(i,j,d){return d<0?home(i,j):d>=51?rotate(d-50,7,i):route(position(i,d))}
function xy(el,[x,y]){
  el.style.left=(x+.5)*100/15+'%'
  el.style.top=(y+.5)*100/15+'%'
}
function tile(coords,c,icon='',kind=''){
  const el=document.createElement('div')
  el.className='tile '+kind
  el.style.translate='-50% -50%'
  xy(el,coords)
  el.style.setProperty('--c',colors[c])
  el.textContent=icon
  board.append(el)
}
const counters=[]
let currentState=null,currentMe=-1,marker=null
export function previewMove(g,me,j){
  marker?.remove()
  marker=null
  if(!g||g.phase!=='play'||g.turn!==me||!g.die||j==null)return
  const from=g.planes[me]?.[j]
  if(from===undefined)return
  const to=destination(from,g.die)
  if(to<0)return
  const hit=victims(g,to).length>0
  const leap=from>=0&&to>from+g.die
  marker=document.createElement('span')
  marker.className='target'+(hit?' hit':leap?' leap':'')
  marker.style.setProperty('--c',colors[me])
  marker.textContent=hit?'✕':to===FINISH?'★':leap?'✦':''
  xy(marker,pointAt(me,j,to))
  board.append(marker)
}
export function initBoard(move) {
  board.innerHTML='<div class="hub"><span>★</span></div>'
  for(let i=0;i<4;i++){
    const base=document.createElement('div')
    base.className='airport'
    base.style.setProperty('--c',colors[i])
    base.style.left=[.7,60.9,60.9,.7][i]+'%'
    base.style.top=[.7,.7,60.9,60.9][i]+'%'
    board.append(base)
    for(let j=0;j<4;j++){
      const pad=document.createElement('div')
      pad.className='pad'
      pad.style.left=(21.4+31.2*(j%2))+'%'
      pad.style.top=(21.4+31.2*Math.floor(j/2))+'%'
      base.append(pad)
      const b=document.createElement('button')
      b.style.setProperty('--c',colors[i])
      b.onclick=()=>{previewMove(null,-1,null);move(j)}
      b.onpointerenter=()=>previewMove(currentState,currentMe,j)
      b.onpointerleave=()=>previewMove(null,-1,null)
      b.onfocus=()=>previewMove(currentState,currentMe,j)
      b.onblur=()=>previewMove(null,-1,null)
      b.setAttribute('aria-label',teams[i]+' '+(j+1)+' 号机')
      counters.push(b)
      board.append(b)
    }
    for(let j=0;j<6;j++)tile(rotate(1+j,7,i),i,j===5?'★':j===0?['→','↓','←','↑'][i]:'','lane')
  }
  for(let p=0;p<52;p++) {
    const start=p%13===0
    tile(route(p),p%4,start?['→','↓','←','↑'][p/13]:p%13===3?'✦':'',start?'start':'')
  }
  drawBoard(null,-1)
}
export function drawBoard(g,me) {
  currentState=g;currentMe=me
  previewMove(null,-1,null)
  const legal=g?.turn===me ? choices(g) : []
  const groups=new Map()
  counters.forEach((b,k)=>{
    const i=k>>2,j=k%4
    const d=g?g.planes[i]?.[j]:-1
    b.hidden=d===undefined || d===FINISH
    if(b.hidden)return
    const enabled=me===i && legal.includes(j)
    b.className='counter'+(d<0?' base':'')+(enabled?' pick':'')
    b.disabled=!enabled
    b.innerHTML=jet+(enabled?'<b>'+(j+1)+'</b>':'')
    const point=pointAt(i,j,d)
    const after=d<0?rotate(3,3,i):d>=50?rotate(d-49,7,i):route(position(i,d+1))
    const angle=d<0?135+90*i:Math.atan2(after[1]-point[1],after[0]-point[0])*180/Math.PI+90
    b.firstChild.style.transform='rotate('+angle+'deg)'
    const key=point.join(':')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push({b,point})
  })
  for(const list of groups.values()) list.forEach(({b,point:[x,y]},k)=>{
    const n=list.length
    b.style.width=b.style.height=n===1?'':(n===2?'4.2%':'3.5%')
    if(n>1){x+=(k%2-.5)*.48;y+=(n===2?0:(Math.floor(k/2)-.5)*.48)}
    xy(b,[x,y])
  })
}

// Animate the previous layout until touchdown, then let drawBoard arrange any stacks.
export function fly({who,j,from,die,hit}) {
  previewMove(null,-1,null)
  const plane=counters[who*4+j],path=flightPath(from,die)
  const animations=[]
  const run=(el,frames,duration,delay=0)=>{
    const a=el.animate(frames,{duration,delay,fill:'forwards'})
    animations.push(a)
    return a
  }
  const frame=([x,y],scale=1,lift=0)=>({
    left:(x+.5)*100/15+'%',top:(y+.5-lift)*100/15+'%',transform:'scale('+scale+')'
  })
  function origin(el){return [el.style.left,el.style.top].map(v=>parseFloat(v)*.15-.5)}
  const frames=[],angles=[]
  let time=0,prev=origin(plane),last=from
  plane.style.zIndex='7'
  for(const d of path){
    const p=pointAt(who,j,d)
    const leap=last<0||d-last>1
    const dt=leap?410:130
    const angle=Math.atan2(p[1]-prev[1],p[0]-prev[0])*180/Math.PI+90
    angles.push({transform:'rotate('+angle+'deg)',offset:time,easing:'steps(1,end)'})
    frames.push({...frame(prev),offset:time},
      {...frame([(prev[0]+p[0])/2,(prev[1]+p[1])/2],leap?1.32:1.1,leap?1.45:.25),offset:time+dt/2})
    prev=p;last=d;time+=dt
  }
  angles.push({...angles.at(-1),offset:time})
  frames.push({...frame(prev),offset:time})
  if(last===FINISH)frames.push({...frame(prev,1.45),offset:time+110},{...frame(prev,0),offset:time+260})
  for(const list of [frames,angles]){
    const duration=list.at(-1).offset
    for(const f of list)f.offset/=duration
    run(list===frames?plane:plane.firstChild,list,duration)
  }
  for(const [i,k] of hit){
    const b=counters[i*4+k],end=home(i,k)
    run(b,[frame(origin(b)),frame([(prev[0]+end[0])/2,(prev[1]+end[1])/2],1.3,1.7),frame(end)],380,time)
    run(b.firstChild,[{rotate:'0deg'},{rotate:'360deg'}],380,time)
  }
  const ring=document.createElement('span')
  ring.className='landing'
  ring.style.setProperty('--c',colors[who])
  xy(ring,prev)
  board.append(ring)
  run(ring,[{opacity:1,scale:.45},{opacity:0,scale:last===FINISH?3:1.85}],250,time)
  return {
    finished:Promise.all(animations.map(a=>a.finished.catch(()=>{}))),
    cancel(){for(const a of animations)a.cancel();ring.remove();plane.style.zIndex=''}
  }
}

import {colors, teams, FINISH, position, choices} from './game.js'
export const jet='<svg aria-hidden="true"><use href="#jet"/></svg>'
const board=document.querySelector('#board')
const quarter=[[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0]]
function rotate(x,y,n) {
  while(n-- > 0) [x,y]=[14-y,x]
  return [x,y]
}
function route(p){return rotate(...quarter[p%13],Math.floor(p/13))}
function home(i,j){return rotate(1.6+1.8*(j%2),1.6+1.8*Math.floor(j/2),i)}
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
      b.onclick=()=>move(j)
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
    const point=d<0?home(i,j):d>=51?rotate(d-50,7,i):route(position(i,d))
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

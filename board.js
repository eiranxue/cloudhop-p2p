import {colors, teams, FINISH, position, choices, destination, victims, flightPath} from './game.js?v=6'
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
const toSvg=([x,y])=>[(x+.5)*100,(y+.5)*100]

// 棋盘格精致矢量图标（零依赖内联 SVG）
function arrowSvg(deg,double=false){
  const body=double
    ?'<path d="M5 7L12 12L5 17M12 7L19 12L12 17" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
    :'<path d="M9 6.5L15.5 12L9 17.5" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>'
  return '<svg class="t-ico" viewBox="0 0 24 24" style="transform:rotate('+deg+'deg)" aria-hidden="true">'+body+'</svg>'
}
const jumpStarSvg='<svg class="t-ico star-ico" viewBox="0 0 24 24" aria-hidden="true">'+
  '<path d="M12 2.2L14.6 9.4L21.8 12L14.6 14.6L12 21.8L9.4 14.6L2.2 12L9.4 9.4Z" fill="currentColor"/>'+
  '<path d="M12 6.2L13.3 10.7L17.8 12L13.3 13.3L12 17.8L10.7 13.3L6.2 12L10.7 10.7Z" fill="#ffffff" opacity=".55"/>'+
  '</svg>'
const miniStarSvg='<svg class="t-ico hub-mini-star" viewBox="0 0 24 24" aria-hidden="true">'+
  '<path d="M12 3.2L14.6 8.6L20.5 9.4L16.2 13.5L17.3 19.4L12 16.6L6.7 19.4L7.8 13.5L3.5 9.4L9.4 8.6Z" fill="#ffffff" opacity=".95"/>'+
  '</svg>'

// 中央胜利塔台精绘矢量枢纽
const hubSvg='<svg class="hub-svg" viewBox="0 0 200 200" aria-hidden="true">'+
  '<polygon points="0,0 200,0 100,100" fill="#318af1"/>'+
  '<polygon points="200,0 200,200 100,100" fill="#10ae88"/>'+
  '<polygon points="200,200 0,200 100,100" fill="#f6ad23"/>'+
  '<polygon points="0,200 0,0 100,100" fill="#ef554b"/>'+
  // 四象限柔和微光切面
  '<polygon points="0,0 200,0 100,100" fill="#ffffff" opacity=".10"/>'+
  '<polygon points="200,200 0,200 100,100" fill="#000000" opacity=".06"/>'+
  // 精致象牙金对角分割线
  '<line x1="0" y1="0" x2="200" y2="200" stroke="#ffffff" stroke-width="4" opacity=".68"/>'+
  '<line x1="200" y1="0" x2="0" y2="200" stroke="#ffffff" stroke-width="4" opacity=".68"/>'+
  // 中心鎏金罗盘奖章
  '<circle cx="100" cy="100" r="56" fill="#0f2847" opacity=".16" transform="translate(0 5)"/>'+
  '<circle cx="100" cy="100" r="55" fill="#fffdf8"/>'+
  '<circle cx="100" cy="100" r="47.5" fill="none" stroke="#f0be4d" stroke-width="2.6" stroke-dasharray="6 4"/>'+
  '<circle cx="100" cy="100" r="41" fill="#fff8e6"/>'+
  // 多切面立体胜利五角金星
  '<path d="M100 63L110.2 84.8L134 88L116.5 104.6L121 128.2L100 116.8L79 128.2L83.5 104.6L66 88L89.8 84.8Z" fill="#e58c17" transform="translate(0 3)"/>'+
  '<path d="M100 63L110.2 84.8L134 88L116.5 104.6L121 128.2L100 116.8L79 128.2L83.5 104.6L66 88L89.8 84.8Z" fill="#ffb82b"/>'+
  '<path d="M100 63L110.2 84.8L134 88L100 99.5Z" fill="#ffe484" opacity=".72"/>'+
  '<path d="M100 63L89.8 84.8L66 88L100 99.5Z" fill="#ffd257" opacity=".52"/>'+
  '<circle cx="100" cy="99.5" r="4.5" fill="#fff9e2"/>'+
  '</svg>'

// 底层云上航图（外圈跑道轨迹 + 起飞引航道 + 经纬装饰）
function buildMapSvg(){
  const pts=Array.from({length:52},(_,p)=>toSvg(route(p)))
  const trackD='M '+pts.map(([x,y])=>x+' '+y).join(' L ')+' Z'
  const spurs=[]
  for(let i=0;i<4;i++){
    const [x1,y1]=toSvg(rotate(1,5.42,i))
    const [x2,y2]=toSvg(route(i*13))
    spurs.push('<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+colors[i]+'" stroke-width="11" stroke-dasharray="10 9" stroke-linecap="round" opacity=".55"/>')
  }
  return '<svg class="board-map" viewBox="0 0 1500 1500" aria-hidden="true">'+
    // 淡淡的云海航图罗盘同心线
    '<g fill="none" stroke="#9ab5d1" opacity=".22">'+
    '<circle cx="750" cy="750" r="265" stroke-width="2" stroke-dasharray="8 10"/>'+
    '<circle cx="750" cy="750" r="475" stroke-width="2" stroke-dasharray="10 12"/>'+
    '<circle cx="750" cy="750" r="675" stroke-width="2"/>'+
    '<line x1="750" y1="40" x2="750" y2="1460" stroke-width="1.8" stroke-dasharray="6 10"/>'+
    '<line x1="40" y1="750" x2="1460" y2="750" stroke-width="1.8" stroke-dasharray="6 10"/>'+
    '</g>'+
    // 外圈立体航道轨基
    '<path d="'+trackD+'" fill="none" stroke="#d5e2f0" stroke-width="34" stroke-linejoin="round"/>'+
    '<path d="'+trackD+'" fill="none" stroke="#ffffff" stroke-width="4" stroke-dasharray="12 12" stroke-linejoin="round" opacity=".88"/>'+
    spurs.join('')+
    '</svg>'
}

// 4 条精准超级航线（从各队 ✦ 大跳点穿行航图底层直通对岸 12 格落点，箭头落在弯角空隙不遮挡格子）
function buildShortcutsSvg(){
  const lines=[]
  for(let i=0;i<4;i++){
    const [x1,y1]=toSvg(route((i*13+16)%52))
    const [x2,y2]=toSvg(route((i*13+28)%52))
    const dx=x2-x1,dy=y2-y1,dist=Math.hypot(dx,dy)
    const ux=dx/dist,uy=dy/dist
    const sx=(x1+ux*36).toFixed(1),sy=(y1+uy*36).toFixed(1)
    const ex=(x2-ux*36).toFixed(1),ey=(y2-uy*36).toFixed(1)
    // t=0.31 恰好位于机场圆角与跑道之间的洁净三角空隙，绝不遮挡任何格子
    const mx=(x1+dx*0.31).toFixed(1),my=(y1+dy*0.31).toFixed(1)
    const deg=(Math.atan2(dy,dx)*180/Math.PI).toFixed(1)
    const c=colors[i]
    lines.push('<g class="shortcut-arc">'+
      '<line x1="'+sx+'" y1="'+sy+'" x2="'+ex+'" y2="'+ey+'" stroke="#ffffff" stroke-width="18" stroke-linecap="round" opacity=".9"/>'+
      '<line x1="'+sx+'" y1="'+sy+'" x2="'+ex+'" y2="'+ey+'" stroke="'+c+'" stroke-width="8.5" stroke-dasharray="15 11" stroke-linecap="round" opacity=".82"/>'+
      '<g transform="translate('+mx+' '+my+') rotate('+deg+')">'+
      '<circle r="21" fill="#ffffff" stroke="'+c+'" stroke-width="3.6"/>'+
      '<path d="M-5.5 -7.5L5.5 0L-5.5 7.5" fill="none" stroke="'+c+'" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'+
      '</g>'+
      '</g>')
  }
  return '<svg class="board-routes" viewBox="0 0 1500 1500" aria-hidden="true">'+lines.join('')+'</svg>'
}

function tile(coords,c,html='',kind=''){
  const el=document.createElement('div')
  el.className='tile '+kind
  el.style.translate='-50% -50%'
  xy(el,coords)
  el.style.setProperty('--c',colors[c])
  if(html)el.innerHTML=html
  board.append(el)
}
const counters=[],airports=[]
let currentState=null,currentMe=-1,marker=null,previewLayer=null

export function previewMove(g,me,j){
  marker?.remove()
  marker=null
  if(previewLayer)previewLayer.innerHTML=''
  if(!g||g.phase!=='play'||g.turn!==me||!g.die||j==null)return
  const from=g.planes[me]?.[j]
  if(from===undefined)return
  const to=destination(from,g.die)
  if(to<0)return
  const hit=victims(g,to).length>0
  const leap=from>=0&&to>from+g.die
  const fromPt=pointAt(me,j,from)
  const toPt=pointAt(me,j,to)
  // 动态悬停航迹预览弧
  if(previewLayer){
    const [x1,y1]=toSvg(fromPt),[x2,y2]=toSvg(toPt)
    const mx=(x1+x2)/2,my=(y1+y2)/2
    const dx=x2-x1,dy=y2-y1,dist=Math.hypot(dx,dy)||1
    const bend=Math.min(180,Math.max(46,dist*0.26))
    const cx=(mx-dy/dist*bend).toFixed(1),cy=(my+dx/dist*bend).toFixed(1)
    const stroke=hit?'#dc2626':leap?'#f59e0b':colors[me]
    previewLayer.innerHTML=
      '<path d="M '+x1+' '+y1+' Q '+cx+' '+cy+' '+x2+' '+y2+'" fill="none" stroke="#ffffff" stroke-width="14" stroke-linecap="round" opacity=".82"/>'+
      '<path class="preview-dash" d="M '+x1+' '+y1+' Q '+cx+' '+cy+' '+x2+' '+y2+'" fill="none" stroke="'+stroke+'" stroke-width="7.5" stroke-dasharray="16 12" stroke-linecap="round"/>'
  }
  marker=document.createElement('span')
  marker.className='target'+(hit?' hit':leap?' leap':'')
  marker.style.setProperty('--c',colors[me])
  marker.textContent=hit?'✕':to===FINISH?'★':leap?'✦':''
  xy(marker,toPt)
  board.append(marker)
}

export function initBoard(move) {
  counters.length=0
  airports.length=0
  board.innerHTML=buildMapSvg()+buildShortcutsSvg()+
    '<svg class="board-preview" viewBox="0 0 1500 1500" aria-hidden="true"></svg>'+
    '<div class="hub">'+hubSvg+'</div>'
  previewLayer=board.querySelector('.board-preview')

  for(let i=0;i<4;i++){
    const base=document.createElement('div')
    base.className='airport'
    base.dataset.team=String(i)
    base.style.setProperty('--c',colors[i])
    base.style.left=[.7,60.9,60.9,.7][i]+'%'
    base.style.top=[.7,.7,60.9,60.9][i]+'%'
    board.append(base)
    airports.push(base)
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
    const laneDeg=[0,90,180,270][i]
    for(let j=0;j<6;j++){
      const isFinish=j===5
      const icon=isFinish?miniStarSvg:arrowSvg(laneDeg,j===0)
      tile(rotate(1+j,7,i),i,icon,isFinish?'lane finish-cell':'lane')
    }
  }
  const jumpTargets=new Set([28,41,2,15])
  for(let p=0;p<52;p++) {
    const start=p%13===0
    const isJump=p%13===3
    const startDeg=[0,90,180,270][Math.floor(p/13)]
    const html=start?arrowSvg(startDeg,true):isJump?jumpStarSvg:''
    const kind=start?'start':isJump?'jump':jumpTargets.has(p)?'jump-dest':''
    tile(route(p),p%4,html,kind)
  }
  drawBoard(null,-1)
}

export function drawBoard(g,me) {
  currentState=g;currentMe=me
  previewMove(null,-1,null)
  airports.forEach((base,i)=>{
    base.classList.toggle('active-turn',!!g&&g.phase==='play'&&g.turn===i)
  })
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

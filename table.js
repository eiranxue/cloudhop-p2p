import {ranks,rank,hints,pattern,beats} from './poker.js?v=6'
import {tile,wind,waits,waitsAfter} from './mahjong.js?v=6'
import {colors as unoColors,colorNames as unoColorNames,cardInfo as unoInfo,playable as unoPlayable} from './uno.js?v=6'
import {playSound} from './sound.js?v=6'
import {renderCardFace} from './art.js?v=6'

const felt=document.getElementById('felt')
const tableEl=document.getElementById('table')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

let pokerDesc=true
try{if(localStorage.pokerSort==='asc')pokerDesc=false}catch{}
let mjAutoSort=true
try{if(localStorage.mjAutoSort==='drawRight')mjAutoSort=false}catch{}
let selected=new Set()
let lastMode='',lastRev=-1,lastSession=''
let hintIndex=-1,lastHintRev=-1
let pendingWild=null
let isMuted=false
const bubbles=new Map()

export function setTableMuted(v){isMuted=!!v}
export function resetTableSelection(){
  selected.clear()
  pendingWild=null
  hintIndex=-1
}
export function showTableBubble(seatIndex,text){
  const prev=bubbles.get(seatIndex)
  if(prev)clearTimeout(prev.timer)
  const entry={text,timer:setTimeout(()=>{bubbles.delete(seatIndex);paintBubbles()},3200)}
  bubbles.set(seatIndex,entry)
  paintBubbles()
}
function paintBubbles(){
  for(const el of felt.querySelectorAll('.table-bubble'))el.remove()
  for(const [seat,entry] of bubbles){
    const host=felt.querySelector('[data-seat="'+seat+'"]')
    if(!host)continue
    const b=document.createElement('span')
    b.className='table-bubble'
    b.textContent=entry.text
    host.append(b)
  }
}

const face=(n,mode)=>renderCardFace(n,mode)
const strip=(cards,mode)=>cards.map(c=>face(c,mode)).join('')
const labels=(g,i,mode)=>{
  if(mode==='mahjong')return wind(g,i)+'家'+(i===g.dealer?' · 庄':'')
  if(mode==='uno')return g.counts[i]===1&&g.phase==='play'?'UNO!':'玩家 '+(i+1)
  return g.landlord===-1?'待叫分':g.landlord===i?'地主':'农民'
}
function melds(g,i){
  return '<div class="melds">'+g.melds[i].map(m=>'<span>'+strip(m.tiles,'mahjong')+'</span>').join('')+'</div>'
}
function mjBacks(count,orientation='horizontal',hasDrawn=false){
  if(count<=0)return ''
  const tiles=Array.from({length:count},(_,k)=>{
    const drawn=hasDrawn&&k===count-1?' is-drawn':''
    return '<i class="mj-back'+drawn+'" aria-hidden="true"></i>'
  }).join('')
  return '<div class="mj-backs '+orientation+'" aria-hidden="true">'+tiles+'</div>'
}
function cardsRow(arr,mode,fresh=false){
  return '<div class="played'+(fresh?' fresh':'')+(arr.length>=7?' crowded':'')+'" style="--n:'+arr.length+'">'+strip(arr,mode)+'</div>'
}
function orderPoker(cards){
  const list=cards.slice().sort((a,b)=>a-b)
  return pokerDesc?list.reverse():list
}
// 统计当前牌桌上所有已公开的麻将牌张数，用来估算听牌剩余枚数。
function visibleMahjongCounts(g){
  const seen=Array(34).fill(0)
  for(const t of g.hand||[])seen[t]++
  for(const list of g.discards||[])for(const t of list)seen[t]++
  for(const list of g.melds||[])for(const m of list)for(const t of m.tiles)seen[t]++
  return seen
}
function renderWaits(list,seen,prefix){
  if(!list.length)return ''
  const items=list.slice(0,8).map(t=>{
    const left=Math.max(0,4-seen[t])
    return '<span>'+tile(t)+'<small>剩'+left+'</small></span>'
  }).join('')
  const more=list.length>8?'<em>等'+list.length+'种</em>':''
  return '<div class="wait-hint"><b>'+prefix+'</b>'+items+more+'</div>'
}

export function preview(mode){
  felt.hidden=mode==='flight'
  document.getElementById('board').hidden=!felt.hidden
  tableEl.classList.toggle('cardtable',!felt.hidden)
  document.body.classList.remove('mj-play')
  if(felt.hidden){
    delete tableEl.dataset.mode
    return
  }
  tableEl.dataset.mode=mode
  felt.className='preview '+mode
  const meta={
    mahjong:{
      badge:'国风玉牌 · 实时直连',
      title:'四人麻将',
      sub:'吃 · 碰 · 杠 · 胡 · 听牌提示',
      cards:[0,9,18,30,31,32,33]
    },
    poker:{
      badge:'经典牌局 · 实时直连',
      title:'斗地主',
      sub:'三人对局 · 滑动连选 · 叫分抢地主',
      cards:[41,44,51,52,53]
    },
    uno:{
      badge:'派对纸牌 · 实时直连',
      title:'UNO 纸牌',
      sub:'2–6 人 · 反转 · 跳过 · +2 / +4',
      cards:[7,45,71,98,104]
    }
  }[mode]
  felt.innerHTML='<div class="felt-ornament" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+
    '<div class="preview-art">'+
    '<div class="preview-kicker"><span></span><small>CLOUD HOP</small><span></span></div>'+
    '<h2>'+meta.title+'</h2>'+
    '<p class="preview-sub">'+meta.sub+'</p>'+
    '<div class="fan">'+meta.cards.map((n,i)=>
      '<div style="--i:'+(i-(meta.cards.length-1)/2)+';--z:'+(i+1)+'">'+face(n,mode)+'</div>').join('')+
    '</div>'+
    '<div class="preview-foot">'+meta.badge+'</div>'+
    '</div>'
}

export function drawTable(mode,g,players,me,paused,send) {
  const mj=mode==='mahjong',uno=mode==='uno',pk=mode==='poker'
  const end=['won','draw'].includes(g.phase)
  const spectating=me<0
  const active=!spectating&&!paused&&!end&&g.turn===me
  const who=i=>i===me?'你':esc(players[i]?.name||'玩家'+(i+1))
  const session=mode+':'+players.length+':'+(g.dealer??g.first??0)
  const isFresh=mode===lastMode&&g.rev!==lastRev
  if(mode!==lastMode||session!==lastSession||g.rev===0||end){
    selected.clear()
    pendingWild=null
    hintIndex=-1
  }
  if(g.rev!==lastHintRev){hintIndex=-1;lastHintRev=g.rev}
  lastMode=mode;lastRev=g.rev;lastSession=session

  tableEl.classList.add('cardtable')
  tableEl.dataset.mode=mode
  document.body.classList.toggle('mj-play',mj)

  // 对手区按真实牌桌视角排布：从左到右为 上家 → 对家 → 下家；观战者展示全部玩家。
  const n=players.length
  const order=spectating
    ?Array.from({length:n},(_,i)=>i)
    :Array.from({length:n-1},(_,k)=>(me-1-k+n*2)%n)
  const renderOpponent=(i,extraCls='',orientation='horizontal')=>{
    const cnt=g.counts[i]
    const alertBadge=!end&&cnt>0&&(pk&&cnt<=2?'<b class="alert">'+(cnt===1?'报单':'报双')+'</b>':
      uno&&cnt===1?'<b class="alert uno-alert">UNO!</b>':'')
    const backCount=Math.min(6,cnt)
    const hasDrawn=mj&&!end&&!g.claim&&i===g.turn&&cnt%3===2
    const roleCls=(mj&&i===g.dealer?' is-vip':'')+(pk&&i===g.landlord?' is-vip':'')
    const tilesHtml=mj
      ?'<div class="mj-opp-tiles '+orientation+'">'+(end?'':mjBacks(cnt,orientation,hasDrawn))+melds(g,i)+'</div>'
      :'<div class="backs">'+'<i></i>'.repeat(backCount)+'</div>'
    return '<div class="opponent '+(i===g.turn&&!end?'current':'')+roleCls+(extraCls?' '+extraCls:'')+'" data-seat="'+i+'">'+
      '<div class="opp-meta"><strong>'+who(i)+alertBadge+'</strong><small>'+labels(g,i,mode)+' · '+cnt+' 张</small></div>'+
      tilesHtml+'</div>'
  }
  const opponents=order.map(i=>renderOpponent(i)).join('')

  const title=paused?'对局暂停':g.phase==='draw'?'流局':end?(
    mj?who(g.winner)+(g.from<0?' 自摸':' 胡牌'):
    uno?who(g.winner)+' 清空手牌':
    g.winner+(g.spring?(g.winner==='地主'?' 春天':' 反春'):'')
  )+'获胜！':who(g.turn)+(g.phase==='bid'?'叫分':g.claim?'选择操作':'出牌')

  let center=''
  if(mj){
    center='<div class="river">'+g.discards.map((a,i)=>{
      const cells=a.map((t,idx)=>{
        const latest=g.lastDiscard&&g.lastDiscard.from===i&&idx===a.length-1
        const cls=latest?(isFresh?'latest fresh':'latest'):''
        return '<span class="river-tile '+cls+'">'+face(t,'mahjong')+'</span>'
      }).join('')
      const isDealer=i===g.dealer
      return '<div><b class="wind-seal'+(isDealer?' dealer':'')+'">'+wind(g,i)+'</b><span>'+cells+'</span></div>'
    }).join('')+'</div>'
    if(g.claim&&!end)center+='<div class="claim">'+who(g.claim.from)+' 打出 '+tile(g.claim.t)+'</div>'
  }else if(uno){
    const dirLabel=g.dir>0?'顺时针 ↻':'逆时针 ↺'
    center='<div class="uno-status"><span class="color-pill uno-'+unoColors[g.color]+'">当前：'+unoColorNames[g.color]+'色</span>'+
      '<span class="stake">'+dirLabel+' · 余 '+g.left+' 张</span></div>'+
      '<div class="uno-pile"><div class="uno-top'+(isFresh?' fresh':'')+'">'+face(g.top,'uno')+'</div>'+
      (active&&g.drawn==null?'<button type="button" class="uno-deck" id="unoDeck" aria-label="摸一张牌"><span class="uno-back-badge">UNO</span><small>摸牌</small></button>':
      '<div class="uno-deck idle"><span class="uno-back-badge">UNO</span><small>'+g.left+'</small></div>')+'</div>'
    if(end)center+='<div class="combo">'+who(g.winner)+' 获胜 · 本局 +'+g.points+' 分</div>'
  }else{
    const multiple=g.bombs?' ×'+2**g.bombs:''
    center='<div class="kitty"><span class="kitty-label">底牌</span>'+(g.kitty.length?strip(g.kitty,'poker'):'<i></i>'.repeat(3))+
      '<span class="stake">'+(g.bid?g.bid+' 分'+multiple:'未叫分')+'</span></div>'
    if(end)center+='<div class="combo">本局 '+g.points+' 分 · 地主'+(g.winner==='地主'?'赢':'输')+' '+2*g.points+'</div>'
    if(g.table)center+='<div class="combo">'+who(g.table.who)+' · '+g.table.hand.kind+
      (g.passes?'　下家不出':'')+'</div>'+cardsRow(g.table.cards,'poker',isFresh)
    else center+='<div class="watermark">'+(g.phase==='bid'?'叫分定地主':'自由出牌')+'</div>'
  }

  // 对局结束时亮出各家剩余手牌 / 胡牌牌型以便复盘。
  if(end&&Array.isArray(g.reveal)){
    const rows=g.reveal.map((cards,i)=>{
      if(i===me&&!mj)return ''
      const list=pk?orderPoker(cards):cards.slice()
      const badge=mj&&i===g.winner?' 🏆':uno&&i===g.winner?' 🏆':''
      const winExtra=mj&&i===g.winner&&g.from>=0&&g.winTile!=null?[g.winTile]:[]
      const body=list.length||winExtra.length
        ?strip(list,mode)+(winExtra.length?'<span class="win-extra">'+face(winExtra[0],'mahjong')+'</span>':'')
        :'<em class="empty-hand">已出完 🏆</em>'
      return '<div class="reveal-row"><b>'+who(i)+badge+'</b><div class="reveal-cards">'+body+'</div></div>'
    }).filter(Boolean).join('')
    if(rows)center+='<div class="reveal-box"><div class="reveal-title">摊牌复盘</div>'+rows+'</div>'
  }

  const headLeft=mj?'四人麻将 · 余 '+g.left+' 张':uno?'UNO · 余 '+g.left+' 张':'斗地主'
  const roleHeader=spectating
    ?'<div class="myrole">👀 观战中 · 下局自动轮换上桌</div>'
    :'<div class="myrole" data-seat="'+me+'"><span class="myrole-tag">'+labels(g,me,mode)+' · 我的手牌</span>'+
      (mj?melds(g,me):'')+
      (mj?'<button type="button" class="sort-btn" id="sortMj" title="切换新摸牌是否自动插入排序">'+(mjAutoSort?'自动理牌':'摸牌靠右')+'</button>':'')+
      (pk?'<button type="button" class="sort-btn" id="sortPoker" title="切换手牌顺序">'+(pokerDesc?'大→小':'小→大')+'</button>':'')+
      '</div>'

  const mjFourSide=mj&&!spectating&&order.length===3
  felt.className=mode+(spectating?' spectating':'')+(mjFourSide?' mj-quad':'')
  if(mjFourSide){
    const oppLeft=renderOpponent(order[0],'mj-side mj-left','vertical')
    const oppTop=renderOpponent(order[1],'mj-top','horizontal')
    const oppRight=renderOpponent(order[2],'mj-side mj-right','vertical')
    felt.innerHTML='<div class="felt-ornament" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+
      '<div class="desk-title"><span>'+headLeft+'</span><strong>'+title+'</strong></div>'+
      '<div class="mj-arena">'+oppTop+oppLeft+'<div class="center">'+center+'</div>'+oppRight+'</div>'+
      '<div class="personal">'+roleHeader+'<div class="wait-slot"></div><div class="hand"></div><div class="controls"></div></div>'
  }else{
    felt.innerHTML='<div class="felt-ornament" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+
      '<div class="desk-title"><span>'+headLeft+'</span><strong>'+title+'</strong></div>'+
      '<div class="opponents">'+opponents+'</div>'+
      '<div class="center">'+center+'</div>'+
      '<div class="personal">'+roleHeader+'<div class="wait-slot"></div><div class="hand"></div><div class="controls"></div></div>'
  }

  paintBubbles()

  if(mj){
    const sortMjBtn=felt.querySelector('#sortMj')
    if(sortMjBtn)sortMjBtn.onclick=()=>{
      mjAutoSort=!mjAutoSort
      try{localStorage.mjAutoSort=mjAutoSort?'auto':'drawRight'}catch{}
      drawTable(mode,g,players,me,paused,send)
    }
  }
  if(pk){
    const sortBtn=felt.querySelector('#sortPoker')
    if(sortBtn)sortBtn.onclick=()=>{
      pokerDesc=!pokerDesc
      try{localStorage.pokerSort=pokerDesc?'desc':'asc'}catch{}
      drawTable(mode,g,players,me,paused,send)
    }
  }
  if(uno){
    const deckBtn=felt.querySelector('#unoDeck')
    if(deckBtn)deckBtn.onclick=()=>send({type:'draw'})
  }

  const hand=felt.querySelector('.hand'),controls=felt.querySelector('.controls'),waitSlot=felt.querySelector('.wait-slot')
  function button(parent,text,fn,primary=false,extraClass=''){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=text
    b.onclick=fn
    const cls=[primary?'go':'',extraClass].filter(Boolean).join(' ')
    if(cls)b.className=cls
    parent.append(b)
    return b
  }

  if(spectating){
    controls.textContent=paused||end?title:'观战中 · 等待'+title
    return
  }

  // 整理我的手牌并清理已经打出的旧选中项。
  let cards=g.hand.slice()
  if(pk)cards=orderPoker(cards)
  let mjDrawnPos=-1
  if(mj){
    cards.sort((a,b)=>a-b)
    if(g.drawn!=null){
      if(mjAutoSort){
        mjDrawnPos=cards.lastIndexOf(g.drawn)
      }else{
        const idx=cards.indexOf(g.drawn)
        if(idx>=0){
          cards.push(...cards.splice(idx,1))
          mjDrawnPos=cards.length-1
        }
      }
    }
  }
  const seenOcc=new Map()
  const keyOf=(n)=>{
    if(!mj)return String(n)
    const c=(seenOcc.get(n)||0)+1
    seenOcc.set(n,c)
    return n+'#'+c
  }
  const keyedCards=cards.map((n,idx)=>({n,id:keyOf(n),idx}))
  const validIds=new Set(keyedCards.map(x=>x.id))
  for(const id of [...selected])if(!validIds.has(id))selected.delete(id)
  if(pendingWild!=null&&(!active||!g.hand.includes(pendingWild)))pendingWild=null

  let playBtn=null,clearBtn=null
  const mjSeen=mj&&!end?visibleMahjongCounts(g):null

  function refreshWaitHint(){
    if(!mj||end){waitSlot.innerHTML='';return}
    if(active&&!g.claim&&selected.size===1){
      const picked=keyedCards.find(x=>selected.has(x.id))
      if(picked){
        const list=waitsAfter(g.hand,picked.n)
        waitSlot.innerHTML=renderWaits(list,mjSeen,'打出「'+tile(picked.n)+'」后听：')
        return
      }
    }
    if(g.hand.length%3===1){
      const list=waits(g.hand)
      waitSlot.innerHTML=renderWaits(list,mjSeen,'已听牌：')
      return
    }
    waitSlot.innerHTML=''
  }

  function update(){
    const pickedItems=keyedCards.filter(x=>selected.has(x.id))
    for(const b of hand.querySelectorAll('button')){
      b.setAttribute('aria-pressed',String(selected.has(b.dataset.id)))
    }
    if(clearBtn)clearBtn.disabled=!pickedItems.length
    refreshWaitHint()
    if(!playBtn)return
    if(mj){
      playBtn.disabled=!pickedItems.length
      return
    }
    if(uno){
      const item=pickedItems[0]
      const ok=!!item&&unoPlayable(item.n,g.top,g.color)&&(g.drawn==null||item.n===g.drawn)
      playBtn.disabled=!ok
      return
    }
    const pickedCards=pickedItems.map(x=>x.n)
    const p=pattern(pickedCards,g.table?.hand)
    playBtn.disabled=!beats(p,g.table?.hand)
    playBtn.textContent=pickedCards.length?(p?playBtn.disabled?'压不过':'出'+p.kind:'牌型不符'):'出牌'
  }

  // 非当前回合在 play 阶段仍允许点选理牌/预选（麻将响应 claim、斗地主叫分、结束或暂停时禁用）。
  const canSelect=!end&&!paused&&!(mj&&g.claim)&&!(pk&&g.phase==='bid')
  const rowSize=mj?Math.max(1,keyedCards.length):uno?9:10
  let pointerDrag=null

  const toggleCard=(item,forceMode=null)=>{
    if(!canSelect)return
    const id=item.id
    if(mj){
      // 麻将轮到自己出牌时，再次点击已选中的同一张牌直接打出。
      if(active&&!g.claim&&!forceMode&&selected.has(id)){
        selected.clear()
        send({type:'discard',tile:item.n})
        return
      }
      if(selected.has(id))selected.delete(id)
      else{selected.clear();selected.add(id)}
      playSound('click',isMuted)
      update()
      return
    }
    if(uno){
      const legal=!active||(unoPlayable(item.n,g.top,g.color)&&(g.drawn==null||item.n===g.drawn))
      if(!legal)return
      const info=unoInfo(item.n)
      if(active&&selected.has(id)){
        if(info.wild){
          pendingWild=item.n
          renderControls()
          return
        }
        selected.clear()
        send({type:'play',card:item.n,color:info.color})
        return
      }
      selected.clear()
      selected.add(id)
      pendingWild=active&&info.wild?item.n:null
      playSound('click',isMuted)
      renderControls()
      update()
      return
    }
    if(forceMode==='add')selected.add(id)
    else if(forceMode==='remove')selected.delete(id)
    else if(selected.has(id))selected.delete(id)
    else selected.add(id)
    playSound('click',isMuted)
    update()
  }

  // 斗地主支持鼠标拖动 / 触屏横向滑动连选。
  if(pk&&canSelect){
    hand.onpointerdown=e=>{
      const btn=e.target.closest('button')
      if(!btn||btn.disabled)return
      const item=keyedCards.find(x=>x.id===btn.dataset.id)
      if(!item)return
      const modeDrag=selected.has(item.id)?'remove':'add'
      pointerDrag={mode:modeDrag,visited:new Set([item.id])}
      btn.dataset.pdrag='1'
      toggleCard(item,modeDrag)
    }
    hand.onpointermove=e=>{
      if(!pointerDrag)return
      const el=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('.hand button')
      if(!el||el.disabled)return
      const id=el.dataset.id
      if(pointerDrag.visited.has(id))return
      pointerDrag.visited.add(id)
      const item=keyedCards.find(x=>x.id===id)
      if(item)toggleCard(item,pointerDrag.mode)
    }
    const endDrag=()=>{
      if(!pointerDrag)return
      const targets=[...hand.querySelectorAll('button[data-pdrag]')]
      pointerDrag=null
      setTimeout(()=>{for(const b of targets)delete b.dataset.pdrag},0)
    }
    hand.onpointerup=endDrag
    hand.onpointercancel=endDrag
  }

  for(let start=0;start<keyedCards.length;start+=rowSize){
    const row=document.createElement('div')
    const chunk=keyedCards.slice(start,start+rowSize)
    row.className='handrow'+(mj?' mj-single':'')+(pk&&chunk.length>=7?' overlap':'')+(uno&&chunk.length>=7?' uno-tight':'')
    hand.append(row)
    chunk.forEach((item,k)=>{
      const n=item.n
      const b=button(row,'',()=>{
        if(b.dataset.pdrag){delete b.dataset.pdrag;return}
        toggleCard(item)
      })
      const unoDim=uno&&active&&(!unoPlayable(n,g.top,g.color)||(g.drawn!=null&&n!==g.drawn))
      b.disabled=!canSelect||unoDim
      b.dataset.id=item.id
      b.innerHTML=face(n,mode)
      if(mj&&g.drawn!=null&&start+k===mjDrawnPos){
        b.classList.add('drawn')
        if(!mjAutoSort)b.classList.add('drawn-gap')
      }
      if(uno&&g.drawn!=null&&n===g.drawn)b.classList.add('drawn')
      if(unoDim)b.classList.add('dim')
      b.setAttribute('aria-label',mj?tile(n):uno?(unoInfo(n).wild?unoInfo(n).label:unoColorNames[unoInfo(n).color]+unoInfo(n).label):
        n>=52?ranks[rank(n)]:'黑红梅方'[n%4]+ranks[rank(n)])
    })
  }

  function renderControls(){
    controls.replaceChildren()
    playBtn=null;clearBtn=null
    if(!active){
      controls.textContent=paused||end?title:'等待'+title
      return
    }
    if(mj){
      g.options.forEach(({kind,tiles},index)=>{
        let text=kind
        if(kind==='吃')text+=' '+tiles.map(t=>tile(t)[0]).join('')
        else if(tiles&&!g.claim)text+=' '+tile(tiles[0])
        const isWin=['胡','自摸'].includes(kind)
        const extra=isWin?'win-go':kind==='过'?'ghost-btn':'meld-btn'
        button(controls,text,()=>send({type:'option',index}),isWin,extra)
      })
      if(!g.claim)playBtn=button(controls,'打出',()=>{
        const picked=keyedCards.find(x=>selected.has(x.id))
        if(picked){selected.clear();send({type:'discard',tile:picked.n})}
      },true)
      return
    }
    if(uno){
      if(pendingWild!=null){
        const tip=document.createElement('span')
        tip.className='pick-label'
        tip.textContent='选择颜色：'
        controls.append(tip)
        unoColors.forEach((c,ci)=>{
          const b=button(controls,unoColorNames[ci],()=>{
            const card=pendingWild
            pendingWild=null;selected.clear()
            send({type:'play',card,color:ci})
          })
          b.className='color-pick uno-'+c
        })
        button(controls,'取消',()=>{pendingWild=null;selected.clear();renderControls();update()},false,'ghost-btn')
        return
      }
      if(g.drawn!=null){
        button(controls,'过（保留）',()=>{selected.clear();send({type:'pass'})},false,'ghost-btn')
        playBtn=button(controls,'打出摸到的牌',()=>{
          const info=unoInfo(g.drawn)
          if(info.wild){pendingWild=g.drawn;renderControls();return}
          selected.clear()
          send({type:'play',card:g.drawn,color:info.color})
        },true)
      }else{
        button(controls,'摸牌',()=>{selected.clear();send({type:'draw'})},false,'ghost-btn')
        playBtn=button(controls,'出牌',()=>{
          const picked=keyedCards.find(x=>selected.has(x.id))
          if(!picked)return
          const info=unoInfo(picked.n)
          if(info.wild){pendingWild=picked.n;renderControls();return}
          selected.clear()
          send({type:'play',card:picked.n,color:info.color})
        },true)
      }
      return
    }
    if(g.phase==='bid'){
      for(const value of [0,1,2,3])if(!value||value>g.bid)
        button(controls,value?value+' 分':'不叫',()=>send({type:'bid',value}),!!value,value?'':'ghost-btn')
      return
    }
    if(g.table)button(controls,'不出',()=>{selected.clear();send({type:'pass'})},false,'ghost-btn')
    clearBtn=button(controls,'重选',()=>{selected.clear();hintIndex=-1;update()},false,'ghost-btn')
    const allHints=hints(g.hand,g.table?.hand)
    const hintBtn=button(controls,allHints.length?'提示':'要不起',()=>{
      hintIndex=(hintIndex+1)%allHints.length
      selected.clear()
      allHints[hintIndex].forEach(c=>selected.add(String(c)))
      if(allHints.length>1)hintBtn.textContent='换一组 ('+(hintIndex+1)+'/'+allHints.length+')'
      playSound('click',isMuted)
      update()
    },false,'hint-btn')
    hintBtn.disabled=!allHints.length
    hintBtn.dataset.role='hint'
    playBtn=button(controls,'出牌',()=>{
      const picked=keyedCards.filter(x=>selected.has(x.id)).map(x=>x.n)
      selected.clear()
      send({type:'play',cards:picked})
    },true)
  }

  renderControls()
  update()
}

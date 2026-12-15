import {ranks,rank,hint,pattern,beats} from './poker.js?v=4'
import {tile,wind} from './mahjong.js?v=4'

const felt=document.getElementById('felt')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function face(n,mj){
  if(mj){
    const label=tile(n)
    return '<span class="face suit'+Math.floor(n/9)+'">'+label[0]+(label[1]?'<em>'+label[1]+'</em>':'')+'</span>'
  }
  const symbol='♠♥♣♦'[n%4]
  const red=n>=52?n===53:n%2
  const label=n>=52?'<span class="joker">'+ranks[rank(n)]+'</span>':ranks[rank(n)]
  return '<span class="face '+(red?'red':'')+'">'+label+'<em>'+(n>=52?'★':symbol)+'</em></span>'
}
const strip=(cards,mj)=>cards.map(c=>face(c,mj)).join('')
const labels=(g,i,mj)=>mj?wind(g,i)+'家'+(i===g.dealer?' · 庄':''):g.landlord===-1?'待叫分':g.landlord===i?'地主':'农民'
function melds(g,i){
  return '<div class="melds">'+g.melds[i].map(m=>'<span>'+strip(m.tiles,true)+'</span>').join('')+'</div>'
}
function cardsRow(arr,mj){
  return '<div class="played" style="--n:'+arr.length+'">'+strip(arr,mj)+'</div>'
}
export function preview(mode){
  const mj=mode==='mahjong'
  felt.hidden=mode==='flight'
  document.getElementById('board').hidden=!felt.hidden
  document.getElementById('table').classList.toggle('cardtable',!felt.hidden)
  if(felt.hidden)return
  felt.className='preview '+mode
  const cards=mj?[0,1,2,30,31,32,33]:[40,44,48,52,53]
  felt.innerHTML='<div class="preview-art"><small>C L O U D　 H O P</small><h2>'+(mj?'四人麻将':'斗地主')+'</h2><p>'+
    (mj?'吃 · 碰 · 杠 · 胡':'三人对局 · 叫分抢地主')+'</p><div class="fan">'+cards.map((n,i)=>
    '<div style="--i:'+(i-(cards.length-1)/2)+'">'+face(n,mj)+'</div>').join('')+'</div></div>'
}

export function drawTable(mode,g,players,me,paused,send) {
  const mj=mode==='mahjong',end=['won','draw'].includes(g.phase)
  const active=!paused&&!end&&g.turn===me
  const who=i=>i===me?'你':esc(players[i].name)
  const opponents=players.map((_,k)=>{
    const i=(me+k)%players.length
    if(i===me)return ''
    return '<div class="opponent '+(i===g.turn?'current':'')+'"><strong>'+who(i)+'</strong><small>'+
      labels(g,i,mj)+' · '+g.counts[i]+' 张</small>'+(mj?melds(g,i):'<div class="backs">'+
      '<i></i>'.repeat(Math.min(6,g.counts[i]))+'</div>')+'</div>'
  }).join('')
  const title=paused?'对局暂停':g.phase==='draw'?'流局':end?(mj?who(g.winner)+(g.from<0?' 自摸':' 胡牌'):g.winner+(g.spring?(g.winner==='地主'?' 春天':' 反春'):''))+'获胜！':
    who(g.turn)+(g.phase==='bid'?'叫分':g.claim?'选择操作':'出牌')
  let center
  if(mj){
    center='<div class="river">'+g.discards.map((a,i)=>'<div><b>'+wind(g,i)+'</b><span>'+
      strip(a,true)+'</span></div>').join('')+'</div>'
    if(g.claim)center+='<div class="claim">'+who(g.claim.from)+' 打出 '+tile(g.claim.t)+'</div>'
  }else{
    const multiple=g.bombs?' ×'+2**g.bombs:''
    center='<div class="kitty">底牌 '+(g.kitty.length?strip(g.kitty,false):'<i></i>'.repeat(3))+
      '<span class="stake">'+(g.bid?g.bid+' 分'+multiple:'未叫分')+'</span></div>'
    if(end)center+='<div class="combo">本局 '+g.points+' 分 · 地主'+(g.winner==='地主'?'赢':'输')+' '+2*g.points+'</div>'
    if(g.table)center+='<div class="combo">'+who(g.table.who)+' · '+g.table.hand.kind+
      (g.passes?'　下家不出':'')+'</div>'+cardsRow(g.table.cards,false)
    else center+='<div class="watermark">'+(g.phase==='bid'?'叫分定地主':'自由出牌')+'</div>'
  }
  felt.className=mode
  felt.innerHTML='<div class="desk-title"><span>'+(mj?'四人麻将 · 余 '+g.left+' 张':'斗地主')+
    '</span><strong>'+title+'</strong></div><div class="opponents">'+opponents+'</div>'+
    '<div class="center">'+center+'</div><div class="personal"><div class="myrole">'+
    labels(g,me,mj)+' · 我的手牌'+(mj?melds(g,me):'')+'</div><div class="hand"></div>'+
    '<div class="controls"></div></div>'
  const hand=felt.querySelector('.hand'),controls=felt.querySelector('.controls')
  function button(parent,text,fn,primary=false){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=text
    b.onclick=fn
    if(primary)b.className='go'
    parent.append(b)
    return b
  }
  const selected=new Set()
  let play,clear
  function update(){
    const cards=[...selected]
    for(const b of hand.querySelectorAll('button'))b.setAttribute('aria-pressed',String(selected.has(+b.dataset.id)))
    if(clear)clear.disabled=!cards.length
    if(!play)return
    if(mj){play.disabled=!cards.length;return}
    const p=pattern(cards)
    play.disabled=!beats(p,g.table?.hand)
    play.textContent=cards.length?(p?play.disabled?'压不过':'出'+p.kind:'牌型不符'):'出牌'
  }
  const cards=g.hand.slice()
  if(mj&&g.drawn!=null)cards.push(...cards.splice(cards.indexOf(g.drawn),1))
  const rowSize=mj?7:10
  for(let start=0;start<cards.length;start+=rowSize){
    const row=document.createElement('div')
    row.className='handrow'
    hand.append(row)
    cards.slice(start,start+rowSize).forEach((n,k)=>{
      const id=mj?start+k:n
      const b=button(row,'',()=>{
        if(selected.has(id))selected.delete(id)
        else {if(mj)selected.clear();selected.add(id)}
        update()
      })
      b.disabled=!active||!!g.claim||g.phase==='bid'
      b.dataset.id=id
      b.innerHTML=face(n,mj)
      if(mj&&g.drawn!=null&&start+k===cards.length-1)b.classList.add('drawn')
      b.setAttribute('aria-label',mj?tile(n):n>=52?ranks[rank(n)]:'黑红梅方'[n%4]+ranks[rank(n)])
    })
  }
  if(!active){
    controls.textContent=paused||end?title:'等待'+title
    return
  }
  if(mj){
    g.options.forEach(({kind,tiles},index)=>{
      let text=kind
      if(kind==='吃')text+=' '+tiles.map(t=>tile(t)[0]).join('')
      else if(tiles&&!g.claim)text+=' '+tile(tiles[0])
      button(controls,text,()=>send({type:'option',index}),['胡','自摸'].includes(kind))
    })
    if(!g.claim)play=button(controls,'打出',()=>send({type:'discard',tile:cards[[...selected][0]]}),true)
  }else if(g.phase==='bid'){
    for(const value of [0,1,2,3])if(!value||value>g.bid)
      button(controls,value?value+' 分':'不叫',()=>send({type:'bid',value}),!!value)
  }else{
    if(g.table)button(controls,'不出',()=>send({type:'pass'}))
    clear=button(controls,'重选',()=>{selected.clear();update()})
    const suggestion=hint(g.hand,g.table?.hand)
    button(controls,suggestion.length?'提示':'要不起',()=>{
      selected.clear()
      suggestion.forEach(c=>selected.add(c))
      update()
    }).disabled=!suggestion.length
    play=button(controls,'出牌',()=>send({type:'play',cards:[...selected]}),true)
  }
  update()
}

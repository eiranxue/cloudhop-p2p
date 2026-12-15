// Only the host holds the deck and all hands.
export function shuffled(size) {
  const deck=Array.from({length:size},(_,i)=>i)
  const buf=new Uint32Array(1)
  for(let i=size-1;i>0;i--){
    const j=Math.floor(crypto.getRandomValues(buf)[0]/2**32*(i+1))
    ;[deck[i],deck[j]]=[deck[j],deck[i]]
  }
  return deck
}
export const sorted=cards=>cards.sort((a,b)=>a-b)
export function record(g,text){
  g.rev++
  g.log=[text,...g.log].slice(0,8)
  return true
}
export function view(g,i){
  const {phase,turn,rev,log,hands}=g
  const common={phase,turn,rev,log,hand:hands[i],counts:hands.map(h=>h.length)}
  if(g.wall)return {...common,left:g.wall.length,melds:g.melds,discards:g.discards,dealer:g.dealer,
    winner:g.winner,from:g.from,claim:g.claim,options:g.turn===i?g.options:[],drawn:g.turn===i?g.drawn:null}
  return {...common,landlord:g.landlord,bid:g.bid,kitty:g.landlord===-1?[]:g.kitty,first:g.first,
    table:g.table,passes:g.passes,winner:g.winner,bombs:g.bombs,points:g.points,spring:g.spring}
}
export function remove(hand,cards) {
  for(const c of cards)hand.splice(hand.indexOf(c),1)
}

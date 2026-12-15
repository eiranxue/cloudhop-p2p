// 每架飞机的里程独立计数，公共航线按座位旋转。
export const FINISH = 56
export const teams = ['珊瑚红', '晴空蓝', '薄荷绿', '向日黄']
export const colors = ['#ef554b','#318af1','#10ae88','#f6ad23']
export function create(players,first=0) {
  return { players, phase:'play', planes:players.map(() => [-1,-1,-1,-1]),
    turn:first, die:0, last:0, streak:0, rev:0, log:['全部就位，'+teams[first]+'队先掷骰子。'] }
}
// 胜者从每位对手处各得 1 分。
export function score(g) {
  if (g.phase !== 'won') return null
  const n = g.players.length
  return g.players.map((_,i) => i === g.turn ? n-1 : -1)
}

export function position(i, d) {
  return (i * 13 + d) % 52
}
export function destination(step, die) {
  if (step < 0) return die >= 5 ? 0 : -1
  let to = step + die
  if (to > FINISH) to = FINISH * 2 - to
  else if (to === 16) to += 12
  else if (to <= 44 && to % 4 === 0) to += 4
  return to
}
export function flightPath(from,die) {
  if(from<0)return [0]
  const path=Array.from({length:die},(_,k)=>FINISH-Math.abs(FINISH-from-k-1))
  const to=destination(from,die)
  if(path.at(-1)!==to)path.push(to)
  return path
}
export function choices(g) {
  if (g.phase !== 'play' || !g.die) return []
  return g.planes[g.turn].flatMap((d,j) =>
    d < FINISH && destination(d,g.die) >= 0 ? [j] : [])
}
export function victims(g, to) {
  const hit = []
  if (to < 51) g.planes.forEach((planes,i) => {
    if (i === g.turn) return
    planes.forEach((d,j) => {
      if (d >= 0 && d < 51 && position(i,d) === position(g.turn,to)) hit.push([i,j])
    })
  })
  return hit
}
function next(g) {
  if (g.die !== 6 || g.streak === 3) {
    g.turn = (g.turn+1) % g.players.length
    g.streak = 0
  }
  g.die = 0
}
export function dice() {
  let n
  do { n = crypto.getRandomValues(new Uint8Array(1))[0] } while (n >= 252)
  return n % 6 + 1
}
// Only the host executes a command. Clients send intent plus the revision they saw.
export function act(g, who, a, roll=dice) {
  if (g.phase !== 'play' || g.turn !== who || a?.rev !== g.rev) return false
  const fleet = g.planes[who]
  let text = g.players[who].name
  if (a.type === 'roll' && !g.die) {
    g.die = g.last = roll()
    g.motion={type:'roll'}
    g.streak = g.die === 6 ? g.streak+1 : 0
    text += ' 掷出了 ' + g.die
    if (g.streak === 3 || !choices(g).length) {
      text += g.streak === 3 ? '，连续三次 6，换人' : '，没有可走的飞机'
      next(g)
    }
  } else if (a.type === 'move' && choices(g).includes(a.index)) {
    const j = a.index, from = fleet[j], to = destination(from,g.die)
    const hit = victims(g,to)
    g.motion={type:'move',who,j,from,die:g.die,hit}
    for (const [i,k] of hit) g.planes[i][k] = -1
    fleet[j] = to
    text += ' 的 ' + (j+1) + ' 号机'
    if (from < 0) text += ' 起飞了'
    else if (to === FINISH) text += ' 抵达终点'
    else if (to > from + g.die) text += ' 额外飞了 ' + (to-from-g.die) + ' 格'
    else text += ' 前进 ' + g.die + ' 格'
    if (hit.length) text += '，击回 ' + hit.length + ' 架'
    if (fleet.every(d => d === FINISH)) {
      g.phase = 'won'
      text += '，全队获胜！'
      g.die = 0
    } else next(g)
  } else return false
  g.log = [text,...g.log].slice(0,8)
  g.rev++
  return true
}
export function bot(g) {
  const score = j => {
    const from = g.planes[g.turn][j], to = destination(from,g.die)
    return (to===FINISH ? 500 : 0) + victims(g,to).length*200 +
      (from < 0 ? 60 : 0) + (to-from)*3 + to/3
  }
  const index = choices(g).sort((a,b) => score(b)-score(a))[0]
  return {type:g.die?'move':'roll', rev:g.rev, index}
}

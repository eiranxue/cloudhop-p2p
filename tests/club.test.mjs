import test from 'node:test'
import assert from 'node:assert/strict'
import {routeStats,compactSdp} from '../network.js'
import {flightPath} from '../game.js'
import {view} from '../cards.js'
import * as mj from '../mahjong.js'
import * as poker from '../poker.js'
import * as uno from '../uno.js'

const people=n=>Array.from({length:n},(_,i)=>({name:'玩家'+i}))

test('only report the selected pair, account for redaction and convert seconds to ms',()=>{
  const stats=new Map([
    ['other',{type:'candidate-pair',state:'succeeded',nominated:true,localCandidateId:'v4'}],
    ['ice',{type:'transport',selectedCandidatePairId:'chosen'}],
    ['chosen',{type:'candidate-pair',localCandidateId:'v6',remoteCandidateId:'hidden',currentRoundTripTime:.052}],
    ['v4',{address:'192.0.2.1'}],['v6',{address:'2001:db8::1'}],['hidden',{address:'abc.local'}]
  ])
  assert.deepEqual(routeStats(stats),{family:'IPv6',rtt:52})
  stats.delete('v6')
  assert.equal(routeStats(stats).family,'IP 隐藏')
  assert.equal(routeStats(stats,{remote:{address:'192.0.2.1'}}).family,'IPv4')
  assert.equal(routeStats(stats,{remote:{ip:'::ffff:192.0.2.1'}}).family,'IPv4')
  assert.equal(routeStats(stats,{local:{candidate:'candidate:123 1 udp 123 2001:db8::2 123 typ host'}}).family,'IPv6')
})

test('compactSdp drops duplicate candidates, mDNS when public exists and caps excess hosts',()=>{
  const lines=[
    'v=0',
    'a=candidate:1 1 udp 100 abc.local 5000 typ host',
    'a=candidate:2 1 udp 100 198.51.100.1 6000 typ srflx',
    'a=candidate:2 1 udp 100 198.51.100.1 6000 typ srflx',
    ...Array.from({length:9},(_,i)=>`a=candidate:${i+3} 1 udp 100 192.168.1.${i+1} 500${i} typ host`)
  ].join('\r\n')
  const out=compactSdp(lines).split('\r\n')
  assert.ok(!out.some(l=>l.includes('.local')))
  assert.equal(out.filter(l=>l.includes('typ srflx')).length,1)
  assert.equal(out.filter(l=>l.includes('typ host')).length,6)
})

test('flight keyframes cover launch, regular jump, shortcut and bounce',()=>{
  assert.deepEqual(flightPath(-1,5),[0])
  assert.deepEqual(flightPath(2,2),[3,4,8])
  assert.deepEqual(flightPath(14,2),[15,16,28])
  assert.deepEqual(flightPath(54,4),[55,56,55,54])
})

test('mahjong wins, honors, seven pairs, waits and long-qi-dui shanten consistency',()=>{
  assert.ok(mj.wins([0,1,2,3,4,5,6,7,8,28,28,28,33,33]))
  assert.ok(mj.wins([0,0,1,1,2,2,8,8,10,10,11,11,29,29]))
  assert.ok(!mj.wins([27,28,29,32,32]))
  assert.ok(!mj.wins([7,8,9,30,30]))
  // 龙七对：四张相同作两对，wins 与 shanten 保持一致
  const longQiDui=[0,0,0,0,1,1,2,2,3,3,4,4,5,5]
  assert.ok(mj.wins(longQiDui))
  assert.equal(mj.shanten(longQiDui),-1)
  assert.equal(mj.shanten([0,0,0,0,1,1,2,2,3,3,4,4,5]),0)
  assert.deepEqual(mj.waits([0,0,0,0,1,1,2,2,3,3,4,4,5]),[1,2,4,5])
  assert.deepEqual(mj.waits([0,0,0,0,9,9,18,18,27,27,28,28,33]),[33])
  assert.deepEqual(mj.waitsAfter([0,1,2,3,4,5,6,7,8,28,28,28,33,27],27),[33])
})

const choose=(g,kind)=>mj.act(g,g.turn,{rev:g.rev,type:'option',index:g.options.findIndex(o=>o.kind===kind)})
test('mahjong reaction priority, pass, chow, pong, exposed kong and lastDiscard tracking',()=>{
  function setup(){
    const g=mj.create(people(4))
    g.hands=[[2,7],[0,1,7,8],[2,2,2,9],[3,4,29,29]]
    g.wall=[18,19,20]
    assert.ok(mj.act(g,0,{type:'discard',tile:2,rev:0}))
    assert.deepEqual(g.lastDiscard,{from:0,tile:2})
    assert.equal(g.turn,3)
    assert.equal(g.options[0].kind,'胡')
    assert.equal(view(g,1).options.length,0)
    assert.ok(choose(g,'过'))
    assert.equal(g.turn,2)
    return g
  }
  const a=setup()
  assert.ok(choose(a,'过'))
  assert.equal(a.turn,1)
  assert.ok(choose(a,'吃'))
  assert.deepEqual(a.melds[1][0].tiles,[0,1,2])
  assert.deepEqual(a.discards[0],[])
  assert.equal(a.lastDiscard,null)
  const b=setup()
  assert.ok(choose(b,'碰'))
  assert.deepEqual(b.hands[2],[2,9])
  const c=setup()
  assert.ok(choose(c,'杠'))
  assert.deepEqual(c.hands[2],[9,20])
})

test('poker classification, dual-quad high rank and ambiguous pattern matching',()=>{
  const {pattern,patterns,beats,hints}=poker
  // 飞机可以拆炸弹：333 4444 + 5 → 飞机带单
  assert.equal(pattern([0,1,2,4,5,6,7,8]).kind,'飞机带单')
  assert.equal(pattern([0,1,2,3,4,5,6,7]).kind,'四带两对')
  assert.equal(pattern([0,1,2,4,5,6,8,9,10,11]).kind,'飞机带对')
  assert.equal(pattern([0,4,8,12,16]).kind,'顺子')
  assert.equal(pattern([32,36,40,44,48]),null)
  assert.equal(pattern([0,1,4,5,8,9]).kind,'连对')
  assert.equal(pattern([0,1,2,4,5,6,9,13]).kind,'飞机带单')
  assert.equal(pattern([0,1,2,4,5,6,8,9,12,13]).kind,'飞机带对')
  assert.equal(pattern([0,1,2,3,7,10]).kind,'四带二')
  // 双四张 AAAA + 3333 作四带两对时主牌取 A(11) 而非 3(0)，可压过 KKKK + 两对4
  const aaaa3333=pattern([0,1,2,3,44,45,46,47])
  const kkkk4455=pattern([40,41,42,43,4,5,8,9])
  assert.equal(aaaa3333.kind,'四带两对')
  assert.equal(aaaa3333.value,11)
  assert.ok(beats(aaaa3333,kkkk4455))
  // 多义牌型：5555+6666 既可是四带两对，也能当飞机带单压过 333444+56
  const prevPlane=pattern([0,1,2,4,5,6,8,12])
  const fivesSixes=[8,9,10,11,12,13,14,15]
  assert.ok(patterns(fivesSixes).some(p=>p.kind==='飞机带单'))
  assert.ok(beats(pattern(fivesSixes,prevPlane),prevPlane))
  // 多义牌型：555666777888 既可是4连纯飞机，也能当3连飞机带3单压过 333444555+789
  const prevPlane3=pattern([0,1,2,4,5,6,8,9,10,16,20,24])
  const fourTriples=[8,9,10,12,13,14,16,17,18,20,21,22]
  assert.ok(beats(pattern(fourTriples,prevPlane3),prevPlane3))
  // hints 返回多个方案且三带一不优先拆王炸当翅膀
  const handWithRocket=[0,1,2,8,52,53]
  const list=hints(handWithRocket,null)
  assert.ok(list.length>=2)
  const threeOne=list.find(c=>c.length===4&&pattern(c).kind==='三带一')
  assert.ok(threeOne&&!threeOne.includes(52)&&!threeOne.includes(53))
  assert.ok(beats(pattern([52,53]),pattern([48,49,50,51])))
  assert.ok(!beats(pattern([40,41]),pattern([0])))
  assert.ok(beats(pattern([0,1,2,3]),pattern([53])))
})

test('private cards, spectator view, reveal on end, invalid plays and passing back to leader',()=>{
  const g=poker.create(people(3))
  assert.deepEqual(view(g,1).kitty,[])
  assert.deepEqual(view(g,-1).hand,[])
  assert.equal('reveal' in view(g,1),false)
  assert.ok(poker.act(g,0,{rev:0,type:'bid',value:3}))
  assert.equal(view(g,1).kitty.length,3)
  const c=g.hands[0][0]
  for(const cards of [[c,c],[g.hands[1][0]],[]]){
    assert.ok(!poker.act(g,0,{rev:1,type:'play',cards}))
  }
  assert.ok(poker.act(g,0,{rev:1,type:'play',cards:[c]}))
  for(const i of [1,2])assert.ok(poker.act(g,i,{rev:g.rev,type:'pass'}))
  assert.equal(g.turn,0)
  assert.equal(g.table,null)
  assert.ok(!poker.act(g,0,{rev:g.rev,type:'pass'}))
})

test('poker rotates the first bidder, doubles for bombs, spring and reveals hands at finish',()=>{
  const g=poker.create(people(3),2)
  assert.equal(g.turn,2)
  assert.ok(poker.act(g,2,{rev:0,type:'bid',value:0}))
  assert.ok(poker.act(g,0,{rev:1,type:'bid',value:0}))
  assert.ok(poker.act(g,1,{rev:2,type:'bid',value:0}))
  assert.equal(g.turn,0)
  assert.equal(g.first,0)
  assert.ok(poker.act(g,0,{rev:g.rev,type:'bid',value:2}))
  assert.ok(poker.act(g,1,{rev:g.rev,type:'bid',value:0}))
  assert.ok(poker.act(g,2,{rev:g.rev,type:'bid',value:0}))
  assert.equal(g.landlord,0)
  g.hands[0]=[0,1,2,3]
  assert.ok(poker.act(g,0,{rev:g.rev,type:'play',cards:[0,1,2,3]}))
  assert.equal(g.points,2*2*2)
  assert.ok(g.spring)
  assert.deepEqual(poker.score(g),[16,-8,-8])
  const endView=view(g,1)
  assert.equal('hands' in endView,false)
  assert.equal(endView.reveal.length,3)
})

test('mahjong shanten, dealer rotation, kong after pong and scoring',()=>{
  assert.equal(mj.shanten([0,1,2,3,4,5,6,7,8,28,28,28,33,33]),-1)
  assert.equal(mj.shanten([0,1,2,3,4,5,6,7,8,28,28,28,33]),0)
  assert.equal(mj.shanten([0,0,1,1,2,2,8,8,10,10,11,11,29]),0)
  const g=mj.create(people(4),1)
  assert.equal(g.turn,1)
  assert.equal(mj.wind(g,1),'东')
  assert.equal(mj.wind(g,0),'北')
  g.turn=0;g.options=[];g.claim=null
  g.hands=[[5],[5,5,5,9,20],[1],[2]]
  g.wall=[30,31,32]
  assert.ok(mj.act(g,0,{type:'discard',tile:5,rev:g.rev}))
  assert.equal(g.turn,1)
  assert.ok(mj.act(g,1,{type:'option',index:g.options.findIndex(o=>o.kind==='碰'),rev:g.rev}))
  assert.deepEqual(g.options.map(o=>o.kind),['补杠'])
  assert.equal(g.claim,null)
  g.phase='won';g.winner=2;g.from=-1
  assert.deepEqual(mj.score(g),[-1,-1,3,-1])
  g.from=1
  assert.deepEqual(mj.score(g),[0,-3,3,0])
})

test('uno rules: two-player reverse acts as skip, draw playable then pass, wild+4 and scoring',()=>{
  // 2 人局反转等同跳过
  const g2=uno.create(people(2),0)
  g2.discard=[0];g2.color=0 // 红 0
  g2.hands=[[21,1],[2,3]] // 21 = 红反转
  assert.ok(uno.act(g2,0,{rev:g2.rev,type:'play',card:21,color:0}))
  assert.equal(g2.turn,0)
  // 摸到可出的牌进入 drawn 状态，可选择保留过牌
  g2.hands=[[26,27],[2,3]] // 黄 1, 黄 2 不能打在红反转上
  g2.deck=[2] // 红 2 可打
  assert.ok(uno.act(g2,0,{rev:g2.rev,type:'draw'}))
  assert.equal(g2.turn,0)
  assert.equal(g2.drawn,2)
  assert.ok(uno.act(g2,0,{rev:g2.rev,type:'pass'}))
  assert.equal(g2.turn,1)
  assert.equal(g2.drawn,null)
  // 3 人局 +4 罚摸并跳过下家，最后 1 张打完计分（剩 ≥7 张付 2 分，否则 1 分）
  const g3=uno.create(people(3),0)
  g3.discard=[0];g3.color=0
  g3.hands=[[104,76],[1,2],[3,4,5,6,7,8,9]]
  g3.deck=[10,11,12,13,14,15]
  assert.ok(uno.act(g3,0,{rev:g3.rev,type:'play',card:104,color:3})) // +4 选蓝色(3)
  assert.equal(g3.color,3)
  assert.equal(g3.hands[1].length,6)
  assert.equal(g3.turn,2)
  // 轮到 0 打完最后一张蓝 1(76)
  g3.turn=0
  assert.ok(uno.act(g3,0,{rev:g3.rev,type:'play',card:76,color:3}))
  assert.equal(g3.phase,'won')
  assert.deepEqual(uno.score(g3),[3,-1,-2])
})

test('every local import uses the same cache version',async()=>{
  const {readFile,readdir}=await import('node:fs/promises')
  const files=(await readdir(new URL('..',import.meta.url))).filter(f=>f.endsWith('.js')&&f!=='local.js')
  const versions=new Set()
  for(const f of [...files,'index.html']){
    const text=await readFile(new URL('../'+f,import.meta.url),'utf8')
    for(const m of text.matchAll(/(?:from\s+|src=|href=)['"]\.?\/?([\w-]+\.(?:js|css))(\?v=\d+)?['"]/g)){
      if(m[1]==='local.js')continue
      versions.add(m[2]||'none:'+f+':'+m[1])
    }
  }
  assert.equal(versions.size,1,[...versions].join(' '))
})

for(const rules of [mj,poker,uno]){
  const label=rules===mj?'mahjong':rules===poker?'poker':'uno'
  test(label+' bots finish, private information stays on host, stale commands rejected',()=>{
    for(let i=0;i<36;i++){
      const count=rules===mj?4:rules===poker?3:(2+(i%5))
      const g=rules.create(people(count),i%count)
      while(!['won','draw'].includes(g.phase)){
        const cmd=rules.bot(g),who=g.turn
        const state=view(g,(who+1)%g.players.length)
        for(const key of ['hands','wall','deck','queue','best'])assert.ok(!(key in state))
        assert.equal('reveal' in state,false)
        if(rules===mj){
          assert.equal(state.drawn,null)
          assert.equal(g.hands.flat().length+g.discards.flat().length+g.wall.length+
            g.melds.flat().reduce((n,m)=>n+m.tiles.length,0),136)
        }
        if(rules===uno){
          assert.equal(g.hands.flat().length+g.deck.length+g.discard.length,108)
        }
        assert.ok(rules.act(g,who,cmd))
        assert.ok(!rules.act(g,who,cmd))
        assert.ok(g.rev<600)
      }
      assert.equal(view(g,0).reveal.length,count)
    }
  })
}

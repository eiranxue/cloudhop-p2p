import test from 'node:test'
import assert from 'node:assert/strict'
import {routeStats} from '../network.js'
import {flightPath} from '../game.js'
import {view} from '../cards.js'
import * as mj from '../mahjong.js'
import * as poker from '../poker.js'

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
test('flight keyframes cover launch, regular jump, shortcut and bounce',()=>{
  assert.deepEqual(flightPath(-1,5),[0])
  assert.deepEqual(flightPath(2,2),[3,4,8])
  assert.deepEqual(flightPath(14,2),[15,16,28])
  assert.deepEqual(flightPath(54,4),[55,56,55,54])
})
test('mahjong wins, honors and seven pairs',()=>{
  assert.ok(mj.wins([0,1,2,3,4,5,6,7,8,28,28,28,33,33]))
  assert.ok(mj.wins([0,0,1,1,2,2,8,8,10,10,11,11,29,29]))
  assert.ok(!mj.wins([27,28,29,32,32]))
  assert.ok(!mj.wins([7,8,9,30,30]))
})
const choose=(g,kind)=>mj.act(g,g.turn,{rev:g.rev,type:'option',index:g.options.findIndex(o=>o.kind===kind)})
test('mahjong reaction priority, pass, chow, pong and exposed kong',()=>{
  function setup(){
    const g=mj.create(people(4))
    g.hands=[[2,7],[0,1,7,8],[2,2,2,9],[3,4,29,29]]
    g.wall=[18,19,20]
    assert.ok(mj.act(g,0,{type:'discard',tile:2,rev:0}))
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
  const b=setup()
  assert.ok(choose(b,'碰'))
  assert.deepEqual(b.hands[2],[2,9])
  const c=setup()
  assert.ok(choose(c,'杠'))
  assert.deepEqual(c.hands[2],[9,20])
})
test('poker classification and comparisons',()=>{
  const {pattern,beats}=poker
  assert.equal(pattern([0,4,8,12,16]).kind,'顺子')
  assert.equal(pattern([32,36,40,44,48]),null)
  assert.equal(pattern([0,1,4,5,8,9]).kind,'连对')
  assert.equal(pattern([0,1,2,4,5,6,9,13]).kind,'飞机带单')
  assert.equal(pattern([0,1,2,4,5,6,8,9,12,13]).kind,'飞机带对')
  assert.equal(pattern([0,1,2,3,7,10]).kind,'四带二')
  assert.ok(beats(pattern([52,53]),pattern([48,49,50,51])))
  assert.ok(!beats(pattern([40,41]),pattern([0])))
  assert.ok(beats(pattern([0,1,2,3]),pattern([53])))
})
test('private cards, invalid plays and passing back to the leader',()=>{
  const g=poker.create(people(3))
  assert.deepEqual(view(g,1).kitty,[])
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
for(const rules of [mj,poker]){
  test((rules===mj?'mahjong':'poker')+' bots finish, private information stays on host, stale commands rejected',()=>{
    for(let i=0;i<40;i++){
      const g=rules.create(people(rules===mj?4:3))
      while(!['won','draw'].includes(g.phase)){
        const cmd=rules.bot(g),who=g.turn
        const state=view(g,(who+1)%g.players.length)
        for(const key of ['hands','wall','queue','best'])assert.ok(!(key in state))
        if(rules===mj){
          assert.equal(state.drawn,null)
          assert.equal(g.hands.flat().length+g.discards.flat().length+g.wall.length+
            g.melds.flat().reduce((n,m)=>n+m.tiles.length,0),136)
        }
        assert.ok(rules.act(g,who,cmd))
        assert.ok(!rules.act(g,who,cmd))
        assert.ok(g.rev<500)
      }
    }
  })
}

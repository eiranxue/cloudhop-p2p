import test from 'node:test'
import assert from 'node:assert/strict'
import {create,act,bot,choices,destination,FINISH} from '../game.js'
const fresh=(n=2)=>create(Array.from({length:n},(_,i)=>({name:String(i)})))
const roll=(g,n)=>act(g,g.turn,{rev:g.rev,type:'roll'},()=>n)
const move=(g,index)=>act(g,g.turn,{rev:g.rev,type:'move',index})

test('host rejects invalid, replayed, and out-of-turn commands',()=>{
  const g=fresh()
  assert.equal(act(g,1,{rev:0,type:'roll'}),false)
  assert.equal(move(g,0),false)
  assert.ok(roll(g,5))
  assert.equal(roll(g,1),false)
  assert.equal(move(g,-1),false)
  assert.equal(act(g,0,{rev:0,type:'move',index:0}),false)
  assert.ok(move(g,0))
  assert.deepEqual(g.planes[0],[0,-1,-1,-1])
  assert.equal(g.turn,1)
})
test('launch, third six, jumps, finish and bounce',()=>{
  const g=fresh()
  roll(g,3);assert.equal(g.turn,1)
  roll(g,6);move(g,0);roll(g,6);move(g,1);roll(g,6)
  assert.equal(g.turn,0);assert.equal(g.die,0)
  assert.equal(destination(3,1),8)
  assert.equal(destination(11,5),28)
  assert.equal(destination(55,4),53)
  g.planes[0]=[56,56,56,55]
  roll(g,1)
  assert.deepEqual(choices(g),[3])
  move(g,3)
  assert.equal(g.phase,'won')
  assert.equal(roll(g,1),false)
})
test('capture a stack on shared path, never hit a private lane',()=>{
  const g=fresh()
  g.planes[0][0]=17
  g.planes[1]=[5,5,51,56]
  roll(g,1);move(g,0)
  assert.deepEqual(g.planes[1],[-1,-1,51,56])
})
test('deterministic simulated games reach a legal win',()=>{
  let seed=32345
  const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return 1+seed%6}
  for(let i=0;i<120;i++){
    const g=fresh(2+i%3)
    while(g.phase==='play'&&g.rev<3000) {
      assert.ok(act(g,g.turn,bot(g),rand))
      assert.ok(g.planes.flat().every(d=>d>=-1&&d<=FINISH))
    }
    assert.ok(g.planes[g.turn].every(d=>d===FINISH))
  }
})

const {test}=require('node:test')
const assert=require('node:assert/strict')
const {machine,drop,advance,capacity,release,strain}=require('../minigame/crush')
const {solve}=require('../minigame/contacts')
const seeded=n=>()=>(n=n*16807%2147483647)/2147483647

test('contact exchanges momentum, damps approach and spins an off-centre phone',()=>{
  const m=machine(),r=seeded(260)
  const phone=drop(m,310,260,r,2),ball=drop(m,629,210,r,5)
  Object.assign(phone,{x:350,y:271,angle:0,spin:0,vx:110,vy:0})
  Object.assign(ball,{x:580,y:223,angle:0,spin:0,vx:-330,vy:0})
  const momentum=()=>phone.profile.mass*phone.vx+ball.profile.mass*ball.vx
  const before=momentum()
  let n=0
  solve(m,1/120,()=>n++)
  assert.equal(n,1)
  assert.ok(Math.abs(momentum()-before)<1e-6)
  assert.ok(Math.abs(phone.spin)>0.1 && phone.vx<0 && ball.vx>-330)
  assert.ok(phone.x<350 && ball.x>580)
})

test('sustained steel weight compresses leather more than a tube and the shell recovers',()=>{
  function measure(item) {
    const m=machine(),r=seeded(807)
    const ball=drop(m,470,390,r,3),upper=drop(m,470,150,r,item)
    Object.assign(ball,{angle:0,x:470,y:500,stage:'grip',spin:0})
    const bottom=upper.hull.reduce((a,b)=>a[1]>b[1]?a:b)
    Object.assign(upper,{angle:0,x:ball.x-bottom[0],spin:0,vx:0})
    upper.y=ball.y-ball.r-bottom[1]+2
    solve(m,1/120,()=>{})
    const amount=ball.squeezeDepth
    assert.ok(amount>0)
    assert.ok(strain(ball)[2]<1)
    m.bodies.pop()
    ball.stage='fall'
    ball.y=155
    advance(m,0.2)
    assert.ok(ball.squeezeDepth<amount*0.25)
    return amount
  }
  assert.ok(measure(5)>measure(4))
})

test('four mixed bodies coexist, share contact and enter the rollers together',()=>{
  const m=machine(),rnd=seeded(573175)
  drop(m,312,324,rnd)
  drop(m,628,220,rnd,3)
  let maxGrip=0,maxSqueeze=0,peak=0
  for(let tick=0;tick<1200;tick++) {
    if(tick===32)drop(m,629,244,rnd,2)
    if(tick===60) {
      drop(m,312,244,rnd,4)
      const existing=m.bodies.slice()
      assert.equal(m.bodies.length,capacity)
      assert.equal(drop(m,400,180,rnd,5),null)
      assert.deepEqual(m.bodies,existing)
    }
    advance(m,1/60)
    peak=Math.max(peak,m.load)
    maxGrip=Math.max(maxGrip,m.bodies.filter(f=>f.stage==='grip').length)
    for(const f of m.bodies) {
      assert.ok(Number.isFinite(f.x+f.y+f.spin))
      maxSqueeze=Math.max(maxSqueeze,f.squeezeDepth||0)
    }
  }
  assert.ok(m.collisions>0 && maxGrip>=2 && maxSqueeze>0.1)
  assert.ok(peak>80 && peak<=100)
  assert.ok(!m.fruit && !m.effects.length && !m.pieces.length)
  assert.ok(m.tray.length>0 && m.tray.length<=36)
})

test('a jam stalls the shared shaft and reverse clears steel without losing its neighbour',()=>{
  const m=machine()
  const steel=drop(m,310,285,seeded(15273),5)
  const melon=drop(m,629,240,seeded(9))
  assert.equal(steel.event,'jam')
  let stalled=false,reversed=false
  for(let i=0;i<1400;i++){
    const before=m.angle
    advance(m,1/60)
    if(m.drive>=0 && m.drive<0.001 && !steel.release){
      assert.ok(Math.abs(m.angle-before)<0.0001)
      assert.ok(m.bodies.includes(melon))
      stalled=true
    }
    reversed ||= m.drive<0
  }
  assert.ok(stalled && reversed && m.drive>0.99)
  assert.equal(m.bodies.length,0)
  assert.ok(melon.teeth>0)
})

test('dragging and cancelling one object does not interrupt another or consume an event',()=>{
  const m=machine(),r=seeded(1683)
  const moving=drop(m,310,170,r)
  const held=drop(m,629,205,r,2,true)
  const y=held.y
  advance(m,0.5)
  assert.equal(held.y,y)
  assert.ok(moving.y>300)
  release(m,held,true)
  assert.equal(m.history[2],undefined)
  assert.equal(m.bodies.length,1)
  assert.equal(m.fruit,moving)
  const heldA=drop(m,312,180,r,1,true),heldB=drop(m,628,180,r,1,true)
  release(m,heldA)
  release(m,heldB)
  assert.notEqual(heldA.event,heldB.event)
  m.speed=0
  const before=JSON.stringify(m)
  advance(m,2)
  assert.equal(JSON.stringify(m),before)
})

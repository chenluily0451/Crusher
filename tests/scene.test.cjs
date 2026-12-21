const { test } = require('node:test')
const assert = require('node:assert/strict')
const { change, layout, initialState, actionAt } = require('../minigame/scene')

const { machine, drop, advance, toothAt } = require('../minigame/crush')

function seeded(value) {
  return () => (value = value * 16807 % 2147483647) / 2147483647
}

function crush(x, seed, initialAngle = 0) {
  const m = machine()
  m.angle = initialAngle
  const events = []
  drop(m, x, 230, seeded(seed))
  let impact
  for (let i=0;i<420;i++) {
    advance(m,1/60, name => {
      events.push(name)
      if(name==='crack' && !impact) {
        impact = {
          contact: m.fruit.contact,
          blade: m.fruit.blade,
          cracks: m.fruit.bites.map(b=>b.tear),
          velocity: m.pieces.map(p=>p.vx)
        }
      }
    })
    assert.ok(m.load >= 0 && m.load <= 100)
    assert.ok(m.pieces.length < 300)
    assert.ok(m.pieces.every(p=>Number.isFinite(p.x+p.y)))
  }
  assert.deepEqual(events.slice(0,2), ['thump','crack'])
  assert.ok(events.filter(e=>e==='chew').length>=3)
  assert.ok(events.filter(e=>e==='crack').length>=3)
  assert.equal(m.fruit,null)
  assert.equal(m.pieces.length,0)
  assert.ok(m.tray.length > 0 && m.tray.length<=36)
  return impact
}

test('two centered drops vary in fracture and velocity, seeded runs replay', () => {
  const a=crush(470,251)
  const b=crush(470,897)
  assert.notDeepEqual(a.cracks,b.cracks)
  assert.notDeepEqual(a.velocity,b.velocity)
  assert.deepEqual(a,crush(470,251))
})

test('the point of release and rotor phase influence contact', () => {
  const left=crush(312,157)
  const right=crush(629,157)
  assert.ok(left.blade < right.blade)
  assert.ok(left.contact < 400 && right.contact > 540)
  assert.notEqual(left.contact,crush(312,157,0.6).contact)
})

test('slow motion, reset and static inventory items', () => {
  const s=initialState()
  change(s,'cycle')
  change(s,'next')
  assert.equal(s.machine.speed,0.42)
  change(s,'pause')
  assert.equal(s.paused,true)
  change(s,'back')
  assert.deepEqual(s,initialState())
  for (let i=1;i<6;i++) {
    change(s,i)
    assert.equal(s.item,i)
    assert.equal(s.machine.fruit,null)
  }
})

test('many consecutive drops do not accumulate debris indefinitely', () => {
  const m=machine()
  const rnd=seeded(518)
  for(let i=0;i<40;i++) {
    drop(m,150+rnd()*600,120+rnd()*300,rnd)
    advance(m,7)
    assert.equal(m.fruit,null)
    assert.equal(m.pieces.length,0)
    assert.ok(m.tray.length<=36)
  }
})

for (const size of [[375,667,0,0], [390,844,47,34], [430,932,59,34], [320,568,20,0], [1280,800,0,0]]) {
  test('touch targets and safe area ' + size.join('/'), () => {
    const [w,h,t,b] = size
    const l = layout(...size)
    const at = (x, y) => actionAt(l, l.left + x*l.scale, l.top + y*l.scale, false)
    assert.ok(l.left >= -0.01)
    assert.ok(t + (l.tray + 184)*l.scale <= h-b)
    assert.ok(l.tray > l.y + 1382)
    assert.equal(at(470, l.y + 720), 'cycle')
    for (let i = 0; i < 6; i++) assert.equal(at(91 + i*152, l.tray + 107), i)
    for (let i = 0; i < 3; i++) assert.equal(at(599 + i*115, l.y + 1316), ['back', 'pause', 'next'][i])
    assert.equal(at(800,58), null)
  })
}

test('rind recedes at the actual tip before flesh tears, leaving untouched areas intact', () => {
  const m=machine()
  drop(m,470,260,seeded(251))
  const f=m.fruit
  let firstPeel, firstPulp, prior
  const hits=new Set()
  const blades=new Set()
  let attached=false
  for (let tick=0; tick<840 && m.fruit; tick++) {
    advance(m,1/120)
    if (!f.columns) continue
    for (const b of f.bites) {
      if (hits.has(b)) continue
      const tip=toothAt(b.blade,b.angle)
      assert.ok(Math.abs(tip.x-(f.x+b.x))<0.01)
      assert.ok(Math.abs(tip.y-(f.y+b.y))<=8)
      hits.add(b)
      blades.add(b.blade)
    }
    const skinLoss=f.columns.filter(c=>c.skin<c.rim)
    if (skinLoss.length && !firstPeel) {
      firstPeel=tick
      assert.ok(skinLoss.length<f.columns.length/2)
      assert.ok(skinLoss.every(c=>f.bites.some(b=>Math.abs(c.x-b.x)<b.width)))
      assert.ok(f.columns.every(c=>c.pulp===c.rim))
    }
    if (!firstPulp && f.columns.some(c=>c.pulp<c.rim)) firstPulp=tick
    if (prior) {
      for(let i=0;i<f.columns.length;i++) {
        const c=f.columns[i]
        assert.ok(c.skin<=prior[i].skin && c.pulp<=prior[i].pulp)
        assert.ok(c.skin<=c.pulp && c.skin>=-c.rim)
        if(c.skin<prior[i].skin || c.pulp<prior[i].pulp) {
          assert.ok(f.bites.some(b=>Math.abs(b.x-c.x)<b.width))
        }
      }
    }
    prior=f.columns.map(c=>({skin:c.skin,pulp:c.pulp}))
    if (m.pieces.some(p=>p.track && p.track.strand)) attached=true
  }
  assert.ok(firstPulp>firstPeel+5)
  assert.ok(blades.size>=3 && hits.size>=6)
  assert.ok(attached)
  assert.ok(f.remaining<0.028)
  assert.equal(m.fruit,null)
})

test('a stopped shaft cannot cut deeper and slow motion preserves the same bite', () => {
  const normal=machine(), slow=machine()
  for (const m of [normal,slow]) drop(m,340,255,seeded(611))
  slow.speed=0.42
  advance(normal,2.1)
  advance(slow,5)
  assert.ok(normal.fruit.teeth>1)
  assert.deepEqual(normal.fruit.columns,slow.fruit.columns)
  const snapshot=JSON.stringify(normal.fruit)
  normal.speed=0
  advance(normal,2)
  assert.equal(JSON.stringify(normal.fruit),snapshot)
})

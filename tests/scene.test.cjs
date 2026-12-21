const { test } = require('node:test')
const assert = require('node:assert/strict')
const { change, layout, initialState, actionAt } = require('../minigame/scene')

const { machine, drop, advance } = require('../minigame/crush')

function seeded(value) {
  return () => (value = value * 16807 % 2147483647) / 2147483647
}

function crush(x, seed, initialAngle = 0) {
  const m = machine()
  m.angle = initialAngle
  const events = []
  drop(m, x, 230, seeded(seed))
  let impact
  for (let i=0;i<330;i++) {
    advance(m,1/60, name => {
      events.push(name)
      if(name==='burst') {
        impact = {
          contact: m.fruit.contact,
          blade: m.fruit.blade,
          cracks: m.fruit.cracks,
          velocity: m.pieces.map(p=>p.vx)
        }
      }
    })
    assert.ok(m.load >= 0 && m.load <= 100)
    assert.ok(m.pieces.length < 300)
    assert.ok(m.pieces.every(p=>Number.isFinite(p.x+p.y)))
  }
  assert.deepEqual(events.slice(0,3), ['thump','crack','burst'])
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
    advance(m,5.5)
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

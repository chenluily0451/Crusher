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
  for (let i=0;i<540;i++) {
    advance(m,1/60, name => {
      events.push(name)
      if(name==='crack' && !impact) {
        impact = {
          contact: m.fruit.contact,
          blade: m.fruit.blade,
          center: m.fruit.x,
          radius: m.fruit.r,
          bite: m.fruit.bites[0],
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
  assert.ok(left.center < 400 && right.center > 540)
  for(const impact of [left,right]) {
    const {blade,angle,x,y}=impact.bite
    assert.equal(impact.contact,toothAt(blade,angle).x)
    assert.ok(Math.hypot(x,y)<=impact.radius+1)
  }
  assert.notEqual(left.contact,crush(312,157,0.6).contact)
})

test('all six slots support mixing, replay, slow motion and reset', () => {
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
    const body=s.machine.fruit
    assert.equal(body.item,i)
    change(s,'cycle')
    assert.equal(s.machine.bodies.length,2)
    assert.equal(s.machine.bodies[1].item,i)
    assert.equal(s.machine.fruit,body)
    change(s,'next')
    assert.equal(s.machine.speed,0.42)
    change(s,'back')
    assert.deepEqual(s.machine,machine())
    change(s,'cycle')
    assert.equal(s.machine.fruit.item,i)
    change(s,'back')
  }
})

test('many consecutive drops do not accumulate debris indefinitely', () => {
  const m=machine()
  const rnd=seeded(518)
  const seen=new Set()
  for(let i=0;i<40;i++) {
    const previous=m.lastEvent
    drop(m,150+rnd()*600,120+rnd()*300,rnd)
    assert.notEqual(m.fruit.event,previous)
    seen.add(m.fruit.event)
    advance(m,9)
    assert.equal(m.fruit,null)
    assert.equal(m.pieces.length,0)
    assert.ok(m.tray.length<=36)
    assert.ok(m.coating.length>0 && m.coating.length<=56)
  }
  assert.deepEqual(seen,new Set(['nibble','slip','burst','split']))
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
  drop(m,470,260,seeded(9))
  const f=m.fruit
  assert.equal(f.event,'nibble')
  let firstPeel, firstPulp, prior
  const hits=new Set()
  const blades=new Set()
  let attached=false
  for (let tick=0; tick<1080 && m.fruit; tick++) {
    advance(m,1/120)
    if (!f.columns) continue
    for (const b of f.bites) {
      assert.ok(b.width<66 && b.depth<86)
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

test('a growing seam separates into two pieces that land and feed independently', () => {
  const m=machine(), cues=[]
  drop(m,470,260,seeded(2))
  const f=m.fruit
  let cracked=false, airborne=false, offset=false, alone=false
  for(let i=0;i<1080 && m.fruit;i++) {
    advance(m,1/120,name=>cues.push(name))
    if(f.crack>0 && !f.halves) cracked=true
    if(!f.halves) continue
    const [left,right]=f.halves
    assert.ok(cracked && f.teeth>0)
    assert.notEqual(left.columns[56],right.columns[56])
    airborne ||= left.y<f.y && right.y<f.y && right.x-left.x>60
    offset ||= left.stage!==right.stage && [left.stage,right.stage].includes('opening')
    alone ||= (left.stage==='gone')!==(right.stage==='gone')
  }
  assert.equal(cues.filter(name=>name==='split').length,1)
  assert.ok(airborne && offset && alone)
  assert.ok(f.halves.every(h=>h.teeth>0 && h.stage==='gone'))
  assert.equal(m.fruit,null)
})

test('a slipped melon travels sideways without new cuts until it lands', () => {
  const m=machine()
  drop(m,470,260,seeded(8))
  const f=m.fruit
  let teeth, lift=0
  for(let i=0;i<1080 && m.fruit;i++) {
    advance(m,1/120)
    if(!f.flight || f.done) continue
    teeth ??= f.teeth
    assert.equal(f.teeth,teeth)
    lift=Math.max(lift,f.launchY-f.y)
  }
  assert.ok(f.done && lift>35 && Math.abs(f.startX-f.launchX)>75)
  assert.ok(f.teeth>teeth)
  assert.equal(m.fruit,null)
})

test('a pressure burst follows a heavy load, opens the rind and sends jets both ways', () => {
  const m=machine(), cues=[]
  drop(m,470,260,seeded(251))
  const f=m.fruit
  let peak=0, squeezed=false, sprayed=false
  for(let i=0;i<1080 && m.fruit;i++) {
    advance(m,1/120,name=>cues.push(name))
    if(f.squeeze>0.8 && !f.done) squeezed=true
    peak=Math.max(peak,m.load)
    if(f.done && !sprayed) {
      const jets=m.pieces.filter(p=>p.jet && p.age<0.01)
      assert.ok(jets.some(p=>p.vx<0) && jets.some(p=>p.vx>0))
      assert.ok(f.columns.some(c=>c.skin<-100 && c.pulp>0))
      sprayed=true
    }
  }
  assert.ok(peak>90 && squeezed && sprayed)
  assert.equal(cues.filter(n=>n==='burst').length,1)
  assert.equal(m.fruit,null)
})

test('a stopped shaft cannot cut deeper and slow motion preserves the same bite', () => {
  const normal=machine(), slow=machine()
  for (const m of [normal,slow]) drop(m,340,255,seeded(611))
  slow.speed=0.42
  advance(normal,3.15)
  advance(slow,7.5)
  assert.ok(normal.fruit.teeth>1)
  assert.deepEqual(normal.fruit.columns,slow.fruit.columns)
  const snapshot=JSON.stringify(normal.fruit)
  normal.speed=0
  advance(normal,2)
  assert.equal(JSON.stringify(normal.fruit),snapshot)
})

test('roller support turns and rocks the melon before the first puncture', () => {
  const m=machine()
  drop(m,350,260,seeded(125))
  const f=m.fruit
  const start=f.roll
  const heights=[]
  for(let i=0;i<400 && !f.teeth;i++) {
    advance(m,1/120)
    if(f.stage==='roll') {
      assert.equal(f.teeth,0)
      heights.push(f.y)
    }
  }
  assert.ok(heights.length>60)
  assert.ok(Math.max(...heights)-Math.min(...heights)>8)
  assert.ok(f.roll-start>Math.PI/2)
  assert.ok(f.teeth>0)
  advance(m,0.6)
  assert.ok(f.omega<0.01)
})

test('pulp compresses into the throat, both shafts retain material and reset cleans it', () => {
  const state=initialState()
  const m=state.machine
  drop(m,470,200,seeded(519))
  let compressed=false, wet=false
  for(let i=0;i<840;i++) {
    advance(m,1/120)
    compressed ||= m.pieces.some(p=>p.track?.strand && p.compression<0.5)
    wet ||= m.pieces.some(p=>p.jet && p.previous && Number.isFinite(p.floor))
  }
  assert.ok(compressed && wet)
  assert.equal(m.fruit,null)
  assert.equal(m.pieces.length,0)
  assert.ok(m.coating.some(mark=>mark.liquid))
  assert.ok(m.coating.some(mark=>!mark.liquid && mark.front))
  assert.ok(m.coating.some(mark=>!mark.liquid && !mark.front))
  const retained=m.coating.map(mark=>[mark.blade,mark.front,mark.local])
  const a=m.angle
  advance(m,6)
  assert.ok(m.angle>a+Math.PI*2)
  assert.deepEqual(m.coating.map(mark=>[mark.blade,mark.front,mark.local]),retained)
  change(state,'back')
  assert.equal(state.machine.coating.length,0)
})

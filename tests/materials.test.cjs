const {test} = require('node:test')
const assert = require('node:assert/strict')
const {drop,advance,machine,toothAt}=require('../minigame/crush')
const {profiles}=require('../minigame/materials')
const sound=require('../minigame/sound')

function seeded(value) {
  return () => (value = value*16807%2147483647)/2147483647
}

function trial(item,seed,x=470) {
  const m=machine()
  drop(m,x,244,seeded(seed),item)
  const f=m.fruit
  let dent=0,peak=0,drive=1,contact,preCut=false,carried=false
  const cues=[],particles=new Set()
  for(let i=0;i<960 && (m.fruit||m.effects.length);i++) {
    advance(m,1/120,name=>cues.push(name))
    if(!f.tip) {
      assert.equal(f.loose,0)
      assert.equal(f.work,0)
    } else if(!contact) {
      contact={...f.tip}
      const tip=toothAt(contact.blade,m.angle)
      assert.ok(Math.abs(tip.x-contact.at)<=28.01)
      assert.equal(tip.y,contact.y)
    }
    if(f.shell) dent=Math.max(dent,...f.shell.map(n=>n.depth))
    assert.ok(Number.isFinite(f.angle+f.x+f.y+m.load+m.drive))
    assert.ok(m.effects.length<=168 && m.load<=100 && m.load>=0)
    preCut ||= f.loose>0&&f.loose<f.cells.length
    peak=Math.max(peak,m.load)
    drive=Math.min(drive,m.drive)
    for(const p of m.effects) {
      assert.ok(Number.isFinite(p.x+p.y+p.angle))
      particles.add(p.kind)
      carried ||= !!p.hook && p.squeeze<0.8
    }
  }
  assert.ok(contact)
  assert.equal(m.fruit,null)
  assert.equal(m.effects.length,0)
  assert.equal(f.loose,f.cells.length)
  if(item!==5) assert.ok(m.tray.length>0)
  return {m,f,peak,drive,particles,cues,dent,preCut,carried,contact}
}

const seeds=[15273,62583,102211]
for(let item=1;item<=5;item++) {
  profiles[item].events.forEach((event,i)=>{
    test('physical response: '+event,()=>{
      const {m,f,peak,drive,particles,cues,dent,preCut,carried}=trial(item,seeds[i])
      assert.equal(f.event,event)
      assert.ok(f.hits>=1)
      if(item===1) {
        assert.ok(f.scars.length>0 && particles.has('ice'))
        if(event==='cleave') assert.ok(f.cleft)
        if(event==='flake') assert.ok(preCut && carried)
        if(event==='shatter') assert.ok(f.broken)
      } else if(item===2) {
        assert.ok(f.scars.length>0 && particles.has('glass') && particles.has('board'))
        assert.ok(f.fault && preCut)
        if(event==='fold') assert.ok(f.bend < -0.65)
        if(event==='short') assert.ok(cues.includes('electric'))
        if(event==='eject') assert.ok(cues.includes('snap'))
      } else if(item===3) {
        assert.ok(dent>2 && f.compression>0.25 && cues.includes('pop'))
        if(event==='rebound') assert.equal(f.bounces,3)
        if(event==='leak') assert.ok(cues.includes('hiss') && f.compression>0.68)
      } else if(item===4) {
        assert.ok(particles.has('paste') && f.fluid<1)
        assert.equal(particles.has('cap'),event!=='side')
        assert.ok(m.coating.some(mark=>mark.paste))
      } else {
        assert.ok(peak>75 && drive<0 && f.release && particles.has('spark'))
        assert.equal(m.tray.length,0)
        if(event==='jam') assert.ok(peak>98 && particles.has('smoke'))
        if(event==='ricochet') assert.equal(f.bounces,3)
        advance(m,1)
        assert.ok(m.drive>0.99 && m.load<1)
      }
    })
  })
}

test('the initial impact changes with release position and a fixed seed replays',()=>{
  for(let item=1;item<=5;item++) {
    const left=trial(item,56010,315),right=trial(item,56010,625)
    assert.ok(left.contact.blade<right.contact.blade)
    assert.deepEqual(left.contact,trial(item,56010,315).contact)
  }
})

test('repeating the same material excludes its previous event even across other drops',()=>{
  const m=machine(),random=seeded(8642)
  for(let i=0;i<45;i++) {
    const item=1+i%5
    const last=m.history[item]
    drop(m,310+random()*320,250,random,item)
    assert.notEqual(m.fruit.event,last)
    const saved=m.fruit.event
    advance(m,8)
    assert.equal(m.history[item],saved)
    assert.ok(!m.fruit && !m.effects.length && m.tray.length<=36 && m.coating.length<=56)
  }
})

test('slow motion and normal speed resolve identical material states, including a stopped motor',()=>{
  for(let item=1;item<=5;item++){
    const a=machine(),b=machine()
    for(const m of [a,b])drop(m,460,235,seeded(15273),item)
    b.speed=0.42
    advance(a,2.1)
    advance(b,5)
    assert.equal(JSON.stringify(a.fruit),JSON.stringify(b.fruit))
    assert.equal(a.angle,b.angle)
    const before=JSON.stringify(a.effects)
    a.speed=0
    advance(a,1)
    assert.equal(JSON.stringify(a.effects),before)
  }
})

test('every material cue can synthesize a finite audio buffer',()=>{
  let played=0
  const player=sound(()=>({
    sampleRate:8000,createBuffer:(_,length)=>{
      const samples=new Float32Array(length)
      return {getChannelData:()=>samples}
    },
    createBufferSource:()=>({connect(){},start(){
      assert.ok(this.buffer.getChannelData(0).every(Number.isFinite))
      played++
    }})
  }))
  player.unlock()
  const names=new Set()
  for(let item=1;item<=5;item++)for(const seed of seeds) {
    for(const name of trial(item,seed).cues) names.add(name)
  }
  for(const name of names)player.cue(name)
  assert.equal(played,names.size)
})

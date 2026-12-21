// Coordinates are in the machine's native 941 × 1672 space. The two shafts
// share an angle, with opposite winding. Positive depth faces the player.
const Crusher = (() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
  const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
  const gravity = 2380
  const pitch = Math.PI / 2
  const hubs = [119, 218, 317, 416, 515, 614, 713, 812]
  const phase = (a, i) => a + i * 0.46
  // The physics and the renderer use the same projected tooth tips.
  const skew = x => (470 - x) * 0.00060 + (x < 470 ? 0.09 : -0.09)
  const rearY = 749
  const tipRadius = 138
  function toothAt(i, angle) {
    const a = phase(angle, i)
    const pass = Math.round(a / pitch)
    const theta = a - pass * pitch
    return {
      x: hubs[i] + skew(hubs[i]) * tipRadius * Math.cos(theta),
      y: rearY + tipRadius * Math.sin(theta), pass, theta
    }
  }

  function machine() {
    return { angle: 0, load: 0, pieces: [], tray: [], shake: 0, fruit: null, speed: 1 }
  }

  function drop(m, x, y = 265, random = Math.random) {
    const r = 186 + random() * 29
    m.fruit = {
      x: clamp(x, 312, 629), y: clamp(y, 120, 600 - r), r,
      vx: (random() - 0.5) * 110, vy: 0, spin: random() * 0.64 - 0.32,
      roll: random() * 0.46 - 0.23, stage: 'fall', bounced: false,
      random, bites: [], passes: [], teeth: 0, remaining: 1
    }
    m.tray = m.tray.slice(-18)
  }

  // In the fruit's frame of reference, keep two independent lower contours.
  // Skin tears ahead of the soft interior. Removed material cannot grow back.
  function grip(f) {
    f.stage = 'grip'
    f.columns = Array.from({length: 113}, (_, i) => {
      const x = f.r * (i / 56 - 1)
      const rim = Math.sqrt(Math.max(0, f.r*f.r - x*x))
      return {x, rim, skin:rim, pulp:rim, grain:(f.random()-0.5)*10}
    })
    f.feed = 0
    f.tug = 0
    f.resistance = 0
    f.startY = f.y
    f.startX = f.x
  }

  function catchTooth(f, angle, i, tip) {
    if (f.passes[i] === tip.pass || tip.theta < -0.39 || tip.theta > 0.36) return
    const x = tip.x - f.x
    if (Math.abs(x) >= f.r) return
    const edge = f.columns[Math.round((x/f.r+1)*56)]
    const bottom = f.y + edge.pulp
    if (bottom < tip.y-8 || f.y-edge.rim > tip.y || edge.pulp<=-edge.rim) return
    f.passes[i] = tip.pass
    const y = Math.min(tip.y, bottom)
    const rnd = f.random
    const bite = {
      blade:i, angle, theta:tip.theta, x, y:y-f.y, width:67+rnd()*28, depth:78+rnd()*60,
      slope:(rnd()-0.5)*0.72, emitted:0, cuts:[],
      tear:Array.from({length:11},()=>rnd()-0.5)
    }
    // Capture the intact material under this particular hook, including
    // the edge of any older notch. A passing tooth cannot undo an earlier cut.
    for (const col of f.columns) {
      const dx = col.x - x
      const u = dx / bite.width
      if (Math.abs(u)>=1) continue
      const shape = (1-u*u) ** 0.76
      const fibre = bite.tear[Math.round(5+u*5)] * 27 + col.grain
      const depth = (bite.depth - dx*bite.slope + fibre)*shape
      const skin = Math.max(-col.rim, bite.y - depth + 47*(1-shape))
      const pulp = Math.max(-col.rim, bite.y - depth*0.32 + 44*(1-shape))
      const weight = clamp((1-Math.abs(u))*4)
      bite.cuts.push({col, skin:col.skin, pulp:col.pulp,
        peel:Math.max(0,col.skin-skin)*weight, scoop:Math.max(0,col.pulp-pulp)*weight})
    }
    f.teeth++
    f.bites.push(bite)
    f.contact = tip.x
    f.blade = i
    f.tug = clamp(x*0.055,-6,6)
    f.resistance = 1
  }

  function eject(m, f, bite, x, y, layer, cue) {
    const rnd = f.random
    const rind = layer === 0
    const dir = x < f.x ? -1 : 1
    const wet = layer === 1
    const count = rind ? 3 : wet ? 16 : 7
    for (let i=0; i<count; i++) {
      // The first torn strip rides the cutting face toward the throat.
      const attached = i === 0
      const type = attached ? (rind ? 2 : 3) :
        rind ? 1 : i % 6 === 3 ? 3 : i === 5 ? 4 : 0
      const size = attached ? (rind ? 52 : 37) + rnd()*23 :
        type === 0 ? 3+rnd()*8 : type === 4 ? 12 : 9+rnd()*18
      const side = rnd()<0.82 ? dir : -dir
      const speed = type === 0 ? 1 : 0.44
      m.pieces.push({
        x:x+(rnd()-0.5)*19, y:y+(rnd()-0.5)*12, size, type,
        vx:side*(110+rnd()*680)*speed, vy:-(170+rnd()*750)*speed,
        spin:(rnd()-0.5)*13, angle:attached ? -0.3+side*0.65 : rnd()*6,
        age:0, bounces:0, floor:802+rnd()*45,
        out:attached || rnd()<0.48, life:0.25+rnd()*0.47,
        track:attached ? {blade:bite.blade, start:m.angle, theta:bite.theta+m.angle-bite.angle,
          x,y, strand:wet, offset:bite.x} : null
      })
    }
    if (rind) {
      m.shake=Math.max(m.shake,2.7)
      cue('crack')
    } else if (wet) {
      m.shake=Math.max(m.shake,1.6)
      cue('chew')
    }
  }

  function tear(m, f, bite, cue) {
    const travel = m.angle - bite.angle
    const peel = smooth((travel-0.025)/0.29)
    const scoop = smooth((travel-0.16)/0.32)
    let skinLoss=0, pulpLoss=0, edgeY=Infinity
    for (const cut of bite.cuts) {
      const col = cut.col
      const oldSkin = col.skin, oldPulp = col.pulp
      col.pulp = Math.max(-col.rim, Math.min(oldPulp, cut.pulp-cut.scoop*scoop))
      col.skin = Math.max(-col.rim, Math.min(oldSkin, cut.skin-cut.peel*peel, col.pulp))
      skinLoss += oldSkin-col.skin
      pulpLoss += oldPulp-col.pulp
      if (Math.abs(col.x-bite.x)<18 && col.pulp > -col.rim) edgeY=Math.min(edgeY,col.pulp)
    }
    if (!Number.isFinite(edgeY)) return
    const x=f.x+bite.x
    const y=f.y+edgeY
    if (!bite.emitted && skinLoss>0.1 && travel>=0.105) {
      bite.emitted=1
      eject(m,f,bite,x,Math.min(y,f.y+bite.y),0,cue)
    }
    if (pulpLoss>0.1 && travel>=0.26 && bite.emitted<2) {
      bite.emitted=2
      eject(m,f,bite,x,y,1,cue)
    }
    if (pulpLoss>0.1 && travel>=0.39 && bite.emitted===2) {
      bite.emitted=3
      eject(m,f,bite,x,y,2,cue)
    }
  }

  function feed(m, f, dt, rotation, cue) {
    f.roll *= Math.exp(-dt*6)
    f.resistance *= Math.exp(-dt*5)
    f.tug *= Math.exp(-dt*4)
    // Feed is coupled to shaft travel, with a short pull after each catch.
    const pull = 0.5 + f.resistance*1.16
    f.feed += rotation * (f.teeth ? 117*pull : 48)
    f.y = f.startY + f.feed
    f.x += dt * (f.tug*7 + (f.startX-f.x)*1.5)
    for (let i=0; i<hubs.length; i++) catchTooth(f,m.angle,i,toothAt(i,m.angle))
    for (const bite of f.bites) tear(m,f,bite,cue)
    f.bites = f.bites.filter(b=>m.angle-b.angle<0.5)
    let area = 0
    for (const c of f.columns) area += Math.max(0,Math.min(c.pulp,844-f.y)+c.rim)
    f.remaining=clamp(area * (f.r/56) / (Math.PI*f.r*f.r))
    const load = (33 + 30*Math.sin(Math.PI*f.remaining) + 23*f.resistance) * smooth(f.remaining*8)
    if (f.remaining<0.028) {
      // Once the last narrow bridges give way, release the remaining cap
      // as loose rind instead of leaving disconnected slivers suspended.
      for (let i=4;i<f.columns.length;i+=9) {
        const col=f.columns[i]
        const h=Math.min(col.pulp,844-f.y)+col.rim
        if (h<5) continue
        m.pieces.push({type:1,x:f.x+col.x,y:f.y-col.rim+h/2,
          size:clamp(h+12,19,53),vx:(f.random()-0.5)*95,vy:110,
          angle:f.random()*6,spin:f.random()*7-3,age:0,bounces:0,floor:841,out:true})
      }
      m.fruit=null
    }
    return load
  }

  function debris(m, dt) {
    let n = 0
    for (const p of m.pieces) {
      p.age += dt
      if (p.track) {
        const guide=p.track
        const arc=m.angle-guide.start
        const a=guide.theta+arc
        const u=smooth(arc/0.22)
        const x=hubs[guide.blade]
        const tx=x+skew(x)*tipRadius*Math.cos(a)
        const ty=rearY+tipRadius*Math.sin(a)
        p.x=guide.x+(tx-guide.x)*u
        p.y=guide.y+(ty-guide.y)*u
        p.angle+=dt*1.9
        if (ty>=870 && u===1) {
          p.track=null
          p.vx*=0.12
          p.vy=135
          p.bounces=1
        }
        m.pieces[n++]=p
        continue
      }
      p.vy += gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.angle += p.spin * dt
      if (p.type && (p.x < 99 || p.x > 842)) {
        p.x = clamp(p.x, 99, 842)
        p.vx *= -0.53
        p.spin *= -0.67
      }
      if (p.type && p.y >= p.floor && p.vy > 0 && !p.bounces) {
        p.y = p.floor
        p.vy *= -0.28
        p.vx *= 0.47
        p.bounces++
      }
      if (!p.type && (p.age > p.life || p.y > 1120)) continue
      if (p.type && p.bounces && p.y > 866) {
        if (!p.out || p.type === 4) continue
        p.y = 1100
        p.vy = 135
        p.vx *= 0.25
        p.size *= 0.7
        p.bounces = 0
        p.floor = 1600
        p.out = false
      }
      if (p.y > 1180) {
        p.y = 1180 + (p.x % 32)
        p.x = clamp(p.x, 175, 766)
        m.tray.push(p)
        if (m.tray.length > 36) m.tray.shift()
        continue
      }
      m.pieces[n++] = p
    }
    m.pieces.length = n
  }

  function step(m, dt, cue) {
    const f = m.fruit
    const rotation = dt * (1.63 - m.load * 0.0094)
    m.angle += rotation
    m.shake *= Math.exp(-12 * dt)
    let load = 0
    if (f) {
      if (f.stage === 'fall') {
        f.vy += gravity * dt
        f.y += f.vy * dt
        f.x = clamp(f.x + f.vx * dt, 289, 652)
        f.roll += f.spin * dt
        if (f.y + f.r >= 710) {
          f.y = 710 - f.r
          if (!f.bounced) {
            f.bounced = true
            f.vy *= -0.34
            f.vx *= -0.58
            f.spin *= -1.6
            m.shake = 4
            cue('thump')
          } else grip(f)
        }
        if (f.bounced) load = 19
      } else load = feed(m, f, dt, rotation, cue)
    }
    m.load += (load - m.load) * (1 - Math.exp(-dt * 7))
    debris(m, dt)
  }

  function advance(m, dt, cue = () => {}) {
    if (!m.speed) return
    const steps = Math.ceil(dt * m.speed * 120)
    for (let i = 0; i < steps; i++) step(m, dt * m.speed / steps, cue)
  }
  return { machine, drop, advance, hubs, phase, clamp, smooth, toothAt, skew, tipRadius, rearY }
})()
if (typeof module !== 'undefined') module.exports = Crusher

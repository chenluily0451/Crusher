// Coordinates are in the machine's native 941 × 1672 space. The two shafts
// share an angle, with opposite winding. Positive depth faces the player.
const Crusher = (() => {
  const media=typeof Materials!=='undefined'?Materials:require('./materials.js')
  const contacts=typeof Contacts!=='undefined'?Contacts:require('./contacts.js')
  const capacity=4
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
  const events = ['split', 'slip', 'burst', 'nibble']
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
    return { angle: 0, load: 0, pieces: [], tray: [], coating: [], shake: 0, bodies: [], speed: 1,
      get fruit() { return this.bodies[0]||null },
      collisions:0,full:0,
      history:[], drive:1, effects:[] }
  }

  function drop(m, x, y = 265, random = Math.random, item=0, held=false) {
    if(m.bodies.length>=capacity) {
      m.full=0.9
      return null
    }
    const f=item ? media.drop(m,item,x,y,random) : melon(m,x,y,random)
    f.held=held
    m.bodies.push(f)
    if(!held) release(m,f)
    return f
  }

  function release(m,f,cancel=false) {
    const index=m.bodies.indexOf(f)
    if(index===-1) return
    if(cancel) {
      m.bodies.splice(index,1)
      return
    }
    f.held=false
    const item=f.item||0
    const options=item?f.profile.events:events
    const last=item?m.history[item]:m.lastEvent
    if(f.event===last) {
      const choices=options.filter(e=>e!==last)
      f.event=choices[Math.floor((f.rnd||f.random)()*choices.length)]
    }
    if(item) m.history[item]=f.event
    else m.lastEvent=f.event
    if(m.bodies.length===1) m.tray=m.tray.slice(-18)
    contacts.place(m,f)
  }

  function melon(m,x,y,random) {
    const r = 186 + random() * 29
    const f = {
      x: clamp(x, 312, 629), y: clamp(y, 120, 600 - r), r,
      vx: (random() - 0.5) * 110, vy: 0, spin: random() * 0.64 - 0.32,
      tilt: random() * 0.46 - 0.23, roll: 0.23, tumble: 0, omega: 0, stage: 'fall', bounced: false,
      random, bites: [], passes: [], teeth: 0, remaining: 1
    }
    // Draw once per melon, not per frame. A cancelled drag doesn't consume a turn.
    const choices = events.filter(name => name !== m.lastEvent)
    f.event = choices[Math.floor(random()*choices.length)]
    f.trigger = 0.36 + random()*0.54
    f.pace = 0.9 + random()*0.2
    return f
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
    if (f.event==='nibble') {
      bite.width*=0.69
      bite.depth*=0.62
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
    if (!f.teeth) f.firstCatch = angle
    f.teeth++
    f.bites.push(bite)
    f.contact = tip.x
    f.blade = i
    f.tug = clamp(x*0.055,-6,6)
    f.resistance = 1
  }

  // The blade index and local rim angle survive crossings of the throat.
  // A coating wears each turn; a few fibres remain in the grooves until reset.
  function stain(m, f, blade, front, theta, amount, liquid=false) {
    const rnd=f.random
    const cluster = {
      blade, front, local:theta-m.angle, born:m.angle,
      across:(rnd()-0.5)*25, radius:amount, tilt:rnd()*1.7-0.85,
      wet:0.65+rnd()*0.35, liquid, flecks:[], stretch:0.5+rnd()*0.87
    }
    for (let i=0;i<5;i++) {
      cluster.flecks.push({x:rnd()*44-22,y:rnd()*88-48,size:2+rnd()*6})
    }
    m.coating.push(cluster)
    if (m.coating.length>56) m.coating.shift()
  }

  function spray(m,f,x,y,dir) {
    const rnd=f.random
    const speed=450+rnd()*390
    const upward=460+rnd()*390
    let previous=null
    // Droplets from one jet initially share direction; the tail is slower.
    for (let i=0;i<15;i++) {
      const flow=1-i*0.044+(rnd()-0.5)*0.07
      const drop={x,y,type:0,age:0,life:0.45+rnd()*0.46,
        vx:dir*(speed*flow+64*(rnd()-0.5)),vy:-upward*flow+87*(rnd()-0.5),
        size:2.5+rnd()**2*11+4*(1-flow),spin:0,angle:0, jet:true, floor:860,previous,
        // Most spray is lost to the housing. Larger drops land on the front drum.
        splash:i%5===2 ? {fruit:f, y:883+i*11+rnd()*28} : null}
      m.pieces.push(drop)
      previous=drop
    }
  }

  function eject(m, f, bite, x, y, layer, cue) {
    const rnd = f.random
    const rind = layer === 0
    const dir = x < f.x ? -1 : 1
    const wet = layer === 1
    if (wet) {
      stain(m, f, bite.blade, false, bite.theta+m.angle-bite.angle-0.08, 16+rnd()*15)
      spray(m,f,x,y,dir)
    }
    const count = rind ? 3 : wet ? 11 : 6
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
          x,y, strand:wet, offset:bite.x, fruit:f, turn:pitch*rnd()} : null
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

  function scatter(m,f,x,y,force) {
    for (let i=0;i<16;i++) {
      const rnd=f.random
      const type=i%4===0 ? 4 : i%3===0 ? 1 : 3
      m.pieces.push({x,y,type,size:type===4 ? 13 : 13+rnd()*30,
        vx:(rnd()-0.5)*880*force,vy:-(240+rnd()*640)*force,
        spin:rnd()*16-8,angle:rnd()*6,age:0,bounces:0,floor:810+rnd()*35,out:rnd()<0.55})
    }
  }

  function finishCuts(m,f,cue) {
    for (const bite of f.bites) tear(m,f,bite,cue)
    f.bites = f.bites.filter(b=>m.angle-b.angle<0.5)
  }

  function split(m,f,cue) {
    const lead=f.random()<0.5 ? -1 : 1
    const span=f.r*(0.42+0.16*f.random())
    const center=clamp(f.x,108+f.r+span,833-f.r-span)
    f.halves=[-1,1].map(side=>{
      // The outer half keeps its existing bites. The inner half projects the
      // newly exposed cut face as it tips toward the camera.
      const width=span*(0.74+f.random()*0.18)
      const columns=f.columns.map(col=>{
        if (col.x*side>=0) return {...col}
        const rim=f.r*Math.sqrt(Math.max(0,1-(col.x/width)**2))
        const edge=f.columns[56+side*Math.round(Math.abs(col.x)*0.08)]
        return {...col,rim,skin:-rim,pulp:clamp(edge.pulp,-rim,rim)}
      })
      return {side,columns,width,x:f.x,y:f.y,r:f.r,tilt:f.tilt,roll:f.roll,spin:f.spin,
        random:f.random,stage:'opening',bites:[],passes:[...f.passes],teeth:0,
        remaining:0.5,feed:0,omega:0,resistance:0,tug:0,age:0,open:0,
        startX:center+side*span,startY:f.y+(side===lead?24:0),
        flight:side===lead?0.32:0.49+f.random()*0.14,pace:side===lead?1.37:1.06}
    })
    f.bites=[]
    m.shake=9
    cue('split')
    scatter(m,f,f.x,f.y-0.42*f.r,0.91)
    for (const side of [-1,1]) spray(m,f,f.x,f.y-f.r*0.5,side*0.55)
  }

  function feedHalves(m,f,dt,rotation,cue) {
    let load=0
    for(const h of f.halves) {
      if(h.stage==='gone') continue
      if(h.stage==='opening') {
        h.age+=dt
        const u=clamp(h.age/h.flight)
        h.open=smooth(u*1.55)
        h.x=f.x+(h.startX-f.x)*h.open
        h.y=f.y+(h.startY-f.y)*u-0.5*gravity*h.flight*h.flight*u*(1-u)
        if(u===1) {
          h.stage='grip'
          m.shake=3
          cue('thump')
        }
        load+=10
      } else load+=feed(m,h,dt,rotation,cue)*0.52
    }
    f.remaining=f.halves[0].remaining+f.halves[1].remaining
    if(f.halves.every(h=>h.stage==='gone')) f.stage='gone'
    return load
  }

  // Only a hook under load can start a surprise. Its clock advances with
  // the shafts, so pauses and slow motion preserve the fracture sequence.
  function surprise(m,f,dt,cue) {
    const elapsed=m.angle-f.firstCatch
    if(f.event==='split') {
      if(!f.seam) {
        const base=clamp(f.contact-f.x,-65,65)
        f.seam=Array.from({length:23},(_,i)=>
          base*(1-smooth(i/11))+Math.sin(i*0.74)*7+(f.random()-0.5)*22)
      }
      f.crack=smooth((elapsed-f.trigger)/0.145)
      if(f.crack>=1) split(m,f,cue)
      return
    }
    if(f.event==='slip') {
      if(!f.flight) {
        f.flight=0.39+f.random()*0.15
        const dir=f.x<365 ? 1 : f.x>576 ? -1 : f.contact<f.x ? 1 : -1
        f.shift=clamp(f.x+dir*(85+f.random()*75),302,639)-f.x
        f.launchX=f.x
        f.launchY=f.y
        f.age=0
        f.bites=[]
        cue('crack')
      }
      f.age+=dt
      const u=clamp(f.age/f.flight)
      f.x=f.launchX+f.shift*u
      f.y=f.launchY-0.5*gravity*f.flight*f.flight*u*(1-u)
      f.tilt+=f.shift*dt/(f.flight*f.r)
      if(u===1) {
        f.startX=f.x
        f.done=true
        m.shake=6
        cue('thump')
      }
      return 12
    }
    if(f.event==='burst') {
      const u=(elapsed-f.trigger)/0.42
      f.squeeze=smooth(u)
      // The shafts slow down but still finish the cuts already in progress.
      finishCuts(m,f,cue)
      if(u<1) return 98
      f.done=true
      f.surge=1
      m.shake=10
      cue('burst')
      // Rip the skin open above the hook. This vent stays torn after the jet.
      const offset=clamp(f.contact-f.x,-52,52)
      for(const col of f.columns) {
        const u=(col.x-offset)/76
        if(Math.abs(u)>1) continue
        const notch=f.r*(0.74-1.43*(1-u*u))+col.grain*4
        col.skin=Math.max(-col.rim,Math.min(col.skin,notch))
      }
      const x=f.x+offset, y=f.y-f.r*0.21
      scatter(m,f,x,y,1.12)
      for(const dir of [-1,-0.36,0.36,1]) spray(m,f,x+dir*28,y,dir)
    }
  }

  function feed(m, f, dt, rotation, cue) {
    if(f.halves) return feedHalves(m,f,dt,rotation,cue)
    if(!f.side && f.event!=='nibble' && !f.done && f.teeth && m.angle-f.firstCatch>=f.trigger) {
      const load=surprise(m,f,dt,cue)
      if(load!=null) return load
      if(f.halves) return 21
    }
    // After the first puncture, the rind is pinned to the cutting face.
    f.omega *= Math.exp(-dt*(f.teeth ? 11 : 3.2))
    f.roll += f.omega*dt
    f.resistance *= Math.exp(-dt*5)
    f.tug *= Math.exp(-dt*4)
    // Feed is coupled to shaft travel, with a short pull after each catch.
    let pull = (0.5 + f.resistance*1.16)*f.pace
    if(f.event==='nibble') pull=f.pace*(0.38+1.07*f.resistance)
    if(f.surge) {
      pull+=3.3*f.surge
      f.surge*=Math.exp(-dt*5)
      f.squeeze*=Math.exp(-dt*15)
    }
    f.feed += rotation * (f.teeth ? 117*pull : 48)*(1+0.3*(f.press||0))
    f.y = f.startY + f.feed
    f.x += dt * (f.tug*7 + (f.startX-f.x)*1.5)
    for (let i=0; i<hubs.length; i++) catchTooth(f,m.angle,i,toothAt(i,m.angle))
    finishCuts(m,f,cue)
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
      f.stage='gone'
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
        p.angle=guide.turn+arc*1.8
        p.compression=1-0.72*smooth((a-0.55)/0.54)
        if (guide.strand && !guide.transferred && a>0.91) {
          guide.transferred=true
          // Press some of the pulp into the opposing rotor at the pinch.
          stain(m,guide.fruit,guide.blade,true,1.08,16+guide.fruit.random()*11)
        }
        if (ty>=870 && u===1) {
          p.track=null
          p.compression=1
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
      if (!p.type) {
        if (p.splash && p.y>=p.splash.y && p.vy>0) {
          const theta=Math.asin((963-p.splash.y)/121)
          const blade=Math.round((p.x-skew(p.x)*121*Math.cos(theta)-80.5)/110)
          if (blade>=0 && blade<hubs.length) {
            stain(m,p.splash.fruit,blade,true,theta,p.size*1.45,true)
          }
          continue
        }
        if (p.age > p.life || (!p.splash && p.y > 850) || p.x<12 || p.x>929) continue
      }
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

  function advanceBody(m,f,dt,rotation,cue) {
    if(f.item) return media.step(m,f,dt,rotation,cue,Crusher)
    let load=0
    if (f.stage === 'fall') {
      f.vy += gravity * dt
      f.y += f.vy * dt
      f.x = clamp(f.x + f.vx * dt, 64+f.r, 877-f.r)
      f.tilt += f.spin * dt
      f.roll += f.omega * dt
      if (f.y + f.r >= 710) {
        f.y = 710 - f.r
        if (!f.bounced) {
          f.bounced = true
          f.vy *= -0.34
          f.vx *= -0.58
          const side=f.x<470 ? 1 : -1
          f.spin=side*(0.6+f.random()*0.52)
          f.omega=1.7+f.random()*0.55
          f.vx=side*(60+f.random()*58)
          m.shake = 4
          cue('thump')
        } else {
          f.stage='roll'
          f.vy=0
          f.seat=710-f.r
          f.axleStart=m.angle
          f.contactX=f.x
        }
      }
      if (f.bounced) load = 19
    } else if (f.stage==='roll') {
      // Different tips support the surface as the roller turns. The
      // changing contact normal rocks the melon and applies sideways torque.
      let support=-Infinity, lever=0
      for(let i=0;i<hubs.length;i++) {
        const tip=toothAt(i,m.angle)
        const dx=tip.x-f.x
        if(Math.abs(dx)>f.r*0.84) continue
        const lift=33*Math.cos(4*tip.theta)-dx*dx/(2*f.r)
        if(lift>support) {support=lift;lever=dx}
      }
      f.tumble=m.angle-f.axleStart
      f.omega+=(1.56+support*0.019-f.omega)*dt*10
      f.roll+=f.omega*dt
      f.vx+=(-lever*3.6-f.vx*4-(f.x-f.contactX)*3)*dt
      f.x=clamp(f.x+f.vx*dt,64+f.r,877-f.r)
      f.spin+=(-lever*0.035-f.spin*4)*dt
      f.tilt+=dt*(f.spin+f.vx/f.r)
      f.y+=(f.seat-0.48*support+8-f.y)*dt*20
      load=22+Math.max(0,support)*0.36
      if(f.tumble>1.27) grip(f)
    } else load = feed(m, f, dt, rotation, cue)
    return load
  }

  function step(m,dt,cue) {
    let drive=1
    for(const f of m.bodies) {
      if(f.item===5 && f.stage==='grip') {
        const target=f.release?-1.1:f.event==='jam'?0:f.event==='grind'?0.36:0.13
        drive=Math.min(drive,target)
      }
    }
    m.drive+=(drive-m.drive)*dt*(drive>=0&&drive<1?6:9)
    const rotation=dt*(1.63-m.load*0.0094)*m.drive
    m.angle+=rotation
    m.shake*=Math.exp(-12*dt)
    m.full=Math.max(0,m.full-dt)
    let spare=1,active=0
    for(const f of m.bodies) {
      if(!f.held) {
        // The shaft is shared. Reverse clears steel without cutting fresh
        // notches into neighbours or undoing material already removed.
        const stopped=rotation<=0 && f.item!==5 && f.stage!=='fall'
        const resistance=stopped?0:advanceBody(m,f,dt,Math.max(0,rotation),cue)
        spare*=1-clamp((resistance+8*(f.press||0))/100)
        for(const part of f.halves||[f]) {
          if(part.press) part.press*=Math.exp(-dt*9)
          if(part.squeezeDepth) part.squeezeDepth*=Math.exp(-dt*8)
          if(part.cooldown>0) part.cooldown-=dt
        }
      }
      if(f.stage!=='gone') m.bodies[active++]=f
    }
    m.bodies.length=active
    if(active>1) contacts.solve(m,dt,(a,b,hit,speed)=>{
      m.collisions++
      m.shake=Math.max(m.shake,Math.min(6,speed/175))
      media.impact(m,a,b,hit,speed,cue)
    })
    const load=100*(1-spare)
    m.load += (load - m.load) * (1 - Math.exp(-dt * 7))
    debris(m, dt)
    if(m.effects.length) media.debris(m,dt,Crusher)
  }

  function advance(m, dt, cue = () => {}) {
    if (!m.speed) return
    const steps = Math.ceil(dt * m.speed * 120)
    for (let i = 0; i < steps; i++) step(m, dt * m.speed / steps, cue)
  }
  return { machine, drop, release, capacity, strain:contacts.strain, advance, hubs, phase, clamp, smooth, toothAt, skew, tipRadius, rearY }
})()
if (typeof module !== 'undefined') module.exports = Crusher

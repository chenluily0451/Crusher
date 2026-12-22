// Material coordinates use the 512 px cells of items.png. Distances in the
// simulation use the same 941 px wide projection as the two steel shafts.
const Materials = (() => {
  const gravity=2380
  const profiles=[
    null,
    {size:444, mass:1.6, restitution:0.27, cells:34, events:['flake','cleave','shatter']},
    {size:467, mass:1, restitution:0.23, cells:28, events:['fold','short','eject']},
    {size:466, mass:0.64, restitution:0.65, cells:18, events:['pop','leak','rebound']},
    {size:461, mass:0.31, restitution:0.16, cells:22, events:['jet','side','pulses']},
    {size:434, mass:12, restitution:0.31, cells:0, events:['jam','grind','ricochet']}
  ]
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
  const outlines=[
    null,
    [[44,250],[151,107],[255,78],[344,89],[438,238],[438,360],[350,404],[120,399],[42,360]],
    [[61,388],[247,67],[276,48],[419,66],[443,94],[439,117],[279,437],[248,465],[91,431],[62,410]],
    null,
    [[50,408],[344,37],[465,116],[114,459],[76,447]]
  ]
  function shape(item,size) {
    const outline=outlines[item]
    if(outline) return outline.map(([x,y])=>[(x-256)*size/512,(y-256)*size/512])
    return Array.from({length:32},(_,i)=>{
      const a=i*Math.PI/16
      return [Math.cos(a)*size*0.39,Math.sin(a)*size*0.4]
    })
  }

  // Clip each seed's convex region by the perpendicular bisectors between
  // seeds. Adjacent fragments share an edge, including after a partial break.
  function partition(hull,count,rnd) {
    const seeds=[]
    const [minX,maxX,minY,maxY]=bounds(hull)
    for(let i=0;i<count;i++) {
      const x=minX+rnd()*(maxX-minX),y=minY+rnd()*(maxY-minY)
      seeds.push([x,y])
    }
    const cells=[]
    for(const a of seeds) {
      let poly=hull
      for(const b of seeds) {
        if(a===b||!poly.length) continue
        const dx=b[0]-a[0],dy=b[1]-a[1]
        const mid=dx*(a[0]+b[0])/2+dy*(a[1]+b[1])/2
        const next=[]
        let p=poly[poly.length-1],u=p[0]*dx+p[1]*dy-mid
        for(const q of poly) {
          const v=q[0]*dx+q[1]*dy-mid
          if((u>0)!==(v>0)) next.push([p[0]+(q[0]-p[0])*u/(u-v),p[1]+(q[1]-p[1])*u/(u-v)])
          if(v<=0) next.push(q)
          p=q;u=v
        }
        poly=next
      }
      if(poly.length<3) continue
      let area=0,x=0,y=0
      for(let i=0;i<poly.length;i++) {
        const p=poly[i],q=poly[(i+1)%poly.length]
        const cross=p[0]*q[1]-p[1]*q[0]
        area+=cross
        x+=(p[0]+q[0])*cross
        y+=(p[1]+q[1])*cross
      }
      if(Math.abs(area)>0.01) cells.push({poly,x:x/(3*area),y:y/(3*area),area:Math.abs(area)/2,
        strength:0.75+rnd()*0.5,stress:0})
    }
    return cells
  }
  function bounds(poly) {
    const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1])
    return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]
  }

  function drop(m,item,x,y,rnd) {
    const profile=profiles[item]
    const choices=profile.events.filter(e=>e!==m.history[item])
    const event=choices[Math.floor(rnd()*choices.length)]
    const size=profile.size*(0.94+rnd()*0.1)
    const hull=shape(item,size)
    const angle=(item===4 ? Math.PI+0.24 : item===2 ? -0.18 : 0)+(rnd()-0.5)*0.32
    const cells=partition(hull,profile.cells,rnd)
    const area=cells.reduce((sum,c)=>sum+c.area,0)
    return {item,event,profile,rnd,size,hull,cells,area,r:size*0.4,
      x:clamp(x,310,630),y:clamp(y,155,395),vx:(rnd()-0.5)*130,vy:0,
      spin:(rnd()-0.5)*0.88,angle,sx:1,sy:1,stage:'fall',bounces:0,
      hits:0,work:0,feed:0,pressure:0,compression:0,elastic:0,tip:null,
      threshold:0.84+rnd()*0.32,bites:[],scars:[],debt:0,fluid:1,flash:0,
      loose:0,gripTime:0,release:0,rumble:0,bend:0,
      shell:item===3?hull.map(()=>({depth:0,speed:0})):null}
  }

  function transform(f,x,y,angle=f.angle) {
    const c=Math.cos(angle),s=Math.sin(angle)
    return [f.x+(x*c-y*s)*f.sx,f.y+(x*s+y*c)*f.sy]
  }
  function local(f,x,y) {
    const u=(x-f.x)/f.sx,v=(y-f.y)/f.sy
    return [u*Math.cos(f.angle)+v*Math.sin(f.angle),v*Math.cos(f.angle)-u*Math.sin(f.angle)]
  }

  // Sample the lower silhouette across the width of each moving hook.
  function contact(m,f,engine) {
    const points=f.hull.map(p=>transform(f,p[0],p[1]))
    let hit=null
    for(let i=0;i<engine.hubs.length;i++) {
      const tip=engine.toothAt(i,m.angle)
      let bottom=-Infinity,at=tip.x
      for(let k=0;k<points.length;k++) {
        const [x,y]=points[k],[u,v]=points[(k+1)%points.length]
        const left=Math.max(Math.min(x,u),tip.x-28)
        const right=Math.min(Math.max(x,u),tip.x+28)
        if(left>right) continue
        const px=(u-x)*(v-y)>0?right:left
        const py=u===x?Math.max(y,v):y+(v-y)*(px-x)/(u-x)
        if(py>bottom){ bottom=py; at=px }
      }
      if(!Number.isFinite(bottom)) continue
      const depth=bottom-tip.y
      if(!hit||depth>hit.depth) hit={...tip,blade:i,at,depth}
    }
    return hit
  }

  // Radial springs connected around the leather shell. Tooth penetration
  // pushes nodes inwards, neighbouring springs spread the local dent.
  function shell(m,f,dt,engine) {
    const n=f.shell.length
    for(let i=0;i<n;i++) {
      const node=f.shell[i]
      const [x,y]=transform(f,...f.hull[i])
      const blade=clamp(Math.round((x-119)/99),0,7)
      const tip=engine.toothAt(blade,m.angle)
      const overlap=clamp(1-Math.abs(x-tip.x)/62)
      const depth=clamp((y-tip.y+19)*overlap,0,f.r*0.46)
      const neighbors=f.shell[(i+1)%n].depth+f.shell[(i+n-1)%n].depth-2*node.depth
      const stiffness=f.open?82:248
      node.speed+=dt*(525*Math.max(0,depth-node.depth)+190*neighbors-stiffness*node.depth-18*node.speed)
    }
    for(const node of f.shell) node.depth=clamp(node.depth+dt*node.speed,-6,0.47*f.r)
  }

  function fx(m,kind,x,y,vx,vy,rnd,size) {
    const p={kind,x,y,vx,vy,size,angle:rnd()*6.28,spin:rnd()*14-7,age:0,life:0.4+rnd()*0.38,
      bounce:0,tint:rnd(),floor:795+rnd()*52}
    m.effects.push(p)
    if(m.effects.length>168) m.effects.shift()
    return p
  }
  function shower(m,f,kind,x,y,n,speed) {
    const rnd=f.rnd
    for(let j=0;j<n;j++) {
      const v=speed*(0.28+rnd()*0.85),a=(rnd()-0.5)*2.75
      fx(m,kind,x,y,Math.sin(a)*v,-Math.cos(a)*v,rnd,4+rnd()*17)
    }
  }

  function scar(f,hit) {
    const [x,y]=local(f,hit.at,hit.y)
    const rnd=f.rnd
    const rays=[]
    const count=f.item===2?12:7
    for(let i=0;i<count;i++) {
      const points=[]
      const a=i*2*Math.PI/count+rnd()*0.18
      for(let k=1;k<=7;k++) {
        const d=k*(15+rnd()*7)
        points.push([x+Math.cos(a)*d+rnd()*15-8,y+Math.sin(a)*d+rnd()*15-8])
      }
      rays.push(points)
    }
    f.scars.push({x,y,rays,age:0})
    if(f.scars.length>4) f.scars.shift()
  }

  // Fracture conserves the velocity of the parent at each piece's centroid.
  // Its extra impulse is larger for small fragments and high stored stress.
  function separate(m,f,cell,energy,dir=0) {
    const a=f.angle+(cell.y>0?f.bend:0)
    const [x,y]=transform(f,cell.x,cell.y,a)
    const rnd=f.rnd
    const mass=Math.max(0.018,cell.area/Math.max(1,f.area)*f.profile.mass)
    const kick=Math.min(930,energy/Math.sqrt(mass))
    const p=fx(m,'fragment',x,y,f.vx-(y-f.y)*f.spin+kick*(dir+(rnd()-0.5)*1.52),
      Math.min(120,f.vy)+(x-f.x)*f.spin-kick*(0.25+rnd()*0.82),rnd,Math.sqrt(cell.area))
    Object.assign(p,{item:f.item,cell,angle:a,sx:f.sx,sy:f.sy,sheetSize:f.size,
      spin:f.spin+(rnd()-0.5)*kick/31,flip:2+rnd()*6})
    cell.free=true
    f.loose++
  }

  function rupture(m,f,cue) {
    f.broken=true
    const h=f.tip
    m.shake=8
    cue(f.item===1?'ice':f.item===3?'pop':'snap')
    const energy=f.item===1?156:f.item===3?113:51
    for(const c of f.cells) {
      if(c.free) continue
      const dir=f.item===3?c.x/f.r:0
      separate(m,f,c,energy*f.threshold,dir)
    }
    if(f.item===1) shower(m,f,'ice',h.at,h.y,40,1050)
    if(f.item===3) shower(m,f,'dust',f.x,f.y,24,790)
  }

  function hitBlade(m,f,h,cue) {
    f.hits++
    f.bites.push({...h,angle:m.angle})
    m.shake=Math.max(m.shake,2.8)
    if(f.item===1||f.item===2) {
      scar(f,h)
      cue(f.item===1?'ice':'glass')
      shower(m,f,f.item===1?'ice':'glass',h.at,h.y,9,540)
    } else if(f.item===3) cue('rub')
    else if(f.item===4) cue('squeeze')
    else cue('clang')
  }

  function impact(m,a,b,h,speed,cue) {
    const pair=[a,b]
    for(const f of pair) {
      if((f.item===1||f.item===2) && speed>360) {
        scar(f,{at:h.x,y:h.y})
        shower(m,f,f.item===1?'ice':'glass',h.x,h.y,5,Math.min(590,speed*0.53))
        for(const cell of f.cells) {
          if(cell.free) continue
          const [x,y]=transform(f,cell.x,cell.y)
          cell.stress+=clamp(1-Math.hypot(x-h.x,y-h.y)/116)*speed/1200
        }
      }
      if(f.item===3) f.elastic+=clamp(speed/700,0,1.5)
    }
    const has=item=>a.item===item||b.item===item
    cue(has(5)?'clang':has(1)?'ice':has(2)?'glass':has(3)?'bounce':'thump')
  }

  function flight(m,f,dt,cue,engine) {
    const p=f.profile
    f.vy+=gravity*dt
    f.y+=f.vy*dt
    f.x+=f.vx*dt
    if(f.x<64+f.r||f.x>877-f.r) {
      f.x=clamp(f.x,64+f.r,877-f.r)
      f.vx*=-0.5
    }
    f.angle+=f.spin*dt
    const hit=contact(m,f,engine)
    if(!hit||hit.depth<0||f.vy<=0) return 0
    f.y-=hit.depth
    f.tip=hit
    const arm=hit.at-f.x
    const inertia=p.mass*f.r*f.r*0.55
    const velocity=Math.max(0,f.vy+f.spin*arm)
    const impulse=(1+p.restitution)*velocity/(1/p.mass+arm*arm/inertia)
    f.vy-=impulse/p.mass
    f.spin=clamp(f.spin-impulse*arm/inertia,-2.2,2.2)
    f.vx=clamp(f.vx*0.66-arm*0.6,-170,170)
    const bounce=f.event==='rebound'||f.event==='ricochet'
    const limit=bounce?3:f.item===3?2:1
    if(f.bounces<limit && (f.bounces===0||bounce||f.vy<-185)) {
      f.bounces++
      const dir=f.x<470?1:-1
      if(bounce){
        f.vx=dir*(170+f.rnd()*200)
        f.vy=-Math.max(410,Math.abs(f.vy)*0.9)
      }
      if(f.item===3) f.elastic=clamp(velocity/410,0,3)
      if(f.item===5) shower(m,f,'spark',hit.at,hit.y,12,840)
      cue(f.item===5?'clang':f.item===3?'bounce':'thump')
      m.shake=Math.min(8,impulse*0.004)
      return 17
    }
    f.stage='grip'
    f.anchor=f.y
    f.vy=0
    f.spin*=0.25
    f.startAngle=m.angle
    f.lastAngle=m.angle
    f.initial=f.angle
    hitBlade(m,f,hit,cue)
    return 40
  }

  function steel(m,f,dt,cue) {
    const h=f.tip, rnd=f.rnd
    const grind=f.event==='grind'
    const jam=f.event==='jam'
    const end=(jam?3.3:grind?2.7:1.35)*f.threshold
    f.rumble+=dt*80
    if(f.gripTime>end) {
      if(!f.release) {
        cue('clang')
        f.release=1
        f.vy=-1930
        f.vx=(f.x>470?-1:1)*135
        f.spin=-2.9
        shower(m,f,'spark',h.at,h.y,22,1100)
      }
      f.vy+=gravity*dt
      f.y+=f.vy*dt
      f.x+=f.vx*dt
      f.angle+=f.spin*dt
      if(f.y+f.r<0||f.vy>=0) f.stage='gone'
      return 8
    }
    f.spin+=(m.drive*4-f.spin)*dt*8
    f.angle+=f.spin*dt
    f.y=f.anchor+Math.sin(f.rumble)*3
    f.x+=Math.sin(f.rumble*0.67)*dt*94
    m.shake=jam?5:3
    f.debt+=dt*(grind?100:29)
    while(f.debt>=1) {
      f.debt--
      const x=f.x+(rnd()-0.5)*f.r
      shower(m,f,'spark',x,f.y+f.r*0.88,1,grind?1160:860)
      if(jam&&f.gripTime>0.55) {
        const side=rnd()<0.5?1:-1
        fx(m,'smoke',470+side*334,764,-side*90,-190-rnd()*145,rnd,45+rnd()*70)
      }
    }
    if(f.gripTime>f.releaseAt||!f.releaseAt) {
      cue(jam?'stall':'grind')
      f.releaseAt=f.gripTime+0.29
    }
    return jam?100:grind?91:82
  }

  function paste(m,f,dt,cue) {
    const side=f.event==='side'
    const pulses=f.event==='pulses'
    const rnd=f.rnd
    if(!f.open && f.pressure>0.25*f.threshold) {
      f.open=true
      cue('pop')
      if(!side) {
        const [x,y]=transform(f,-154*f.size/512,173*f.size/512)
        const cap=fx(m,'cap',x,y,365,-920,rnd,72)
        cap.angle=f.angle
      }
    }
    if(!f.open || f.fluid<=0) return
    const active=!pulses||Math.sin(f.gripTime*13)>-0.28
    if(!active){ f.previous=null;return }
    const [x,y]=side ? transform(f,34,-100) : transform(f,-123*f.size/512,119*f.size/512)
    if(y>789 || f.loose>f.cells.length*0.76) return
    const power=clamp(f.pressure*1.5,0.25,1)
    const flow=power*dt*(pulses?0.86:0.59)
    f.fluid=Math.max(0,f.fluid-flow)
    f.debt+=flow*144
    while(f.debt>=1) {
      f.debt--
      const a=(side?-2.55:-1.12)+Math.sin(f.gripTime*5)*0.24
      const speed=530+power*310
      const p=fx(m,'paste',x,y,Math.cos(a)*speed,Math.sin(a)*speed,rnd,19)
      p.previous=f.previous
      f.previous=p
    }
  }

  function wear(m,f,rotation,cue,engine) {
    const h=f.tip
    const ice=f.item===1, phone=f.item===2
    for(const cell of f.cells) {
      if(cell.free) continue
      const [x,y]=transform(f,cell.x,cell.y,f.angle+(cell.y>0?f.bend:0))
      const a=f.angle+(cell.y>0?f.bend:0)
      const vertices=cell.poly.map(p=>transform(f,p[0],p[1],a))
      const [left,right]=bounds(vertices)
      let load=0
      for(let i=0;i<engine.hubs.length;i++) {
        if(engine.hubs[i]<left-77||engine.hubs[i]>right+77) continue
        const tip=engine.toothAt(i,m.angle)
        for(let k=0;k<vertices.length;k++) {
          const [u,v]=vertices[k], [s,t]=vertices[(k+1)%vertices.length]
          const dx=s-u
          const progress=dx===0?0:clamp((tip.x-u)/dx)
          const near=clamp(1-Math.abs(u+progress*dx-tip.x)/44)
          load=Math.max(load,(v+progress*(t-v)-tip.y)*near)
        }
      }
      cell.stress+=rotation*(0.4+f.pressure+0.7*(f.press||0))*load/21
      if(f.item===4 && !f.open) continue
      if(cell.stress>cell.strength||y>825) {
        separate(m,f,cell,ice?63:phone?42:19)
        if(phone && f.loose%2===0) {
          fx(m,'board',x,Math.min(y,775),f.rnd()*360-180,-340-f.rnd()*230,f.rnd,28+f.rnd()*42)
          shower(m,f,'spark',x,y,4,580)
        }
      }
    }
    if(ice && f.event==='cleave' && !f.cleft && f.work>0.55*f.threshold) {
      f.cleft=true
      cue('split')
      const side=h.at>f.x?-1:1
      for(const c of f.cells) if(!c.free && (c.x+0.36*c.y)*side>0) separate(m,f,c,92,side)
    }
    if(phone && !f.fault && f.work>0.52*f.threshold) {
      f.fault=true
      const [x,y]=transform(f,0,-30)
      if(f.event==='short') {
        f.flash=1
        cue('electric')
        shower(m,f,'spark',x,y,34,1180)
      } else if(f.event==='eject') {
        cue('snap')
        const part=fx(m,'board',x,y,320*(f.x>470?-1:1),-785,f.rnd,132)
        part.spin=7
        shower(m,f,'glass',x,y,12,730)
      } else cue('snap')
    }
  }

  function grip(m,f,dt,rotation,cue,engine) {
    f.gripTime+=dt
    if(f.item===5) return steel(m,f,dt,cue)
    const ball=f.item===3, tube=f.item===4
    const leak=f.event==='leak'
    const force=clamp((m.angle-f.startAngle)*1.25+0.65*(f.press||0))
    f.pressure+=(force-f.pressure)*dt*8
    f.work+=rotation*(0.24+f.pressure)*f.threshold
    f.spin*=Math.exp(-dt*4)
    f.angle+=f.spin*dt
    f.vx+=(clamp((f.tip.at-f.x)*0.23,-45,45)-f.vx)*dt*6
    f.x=clamp(f.x+f.vx*dt,64+f.r,877-f.r)
    if(ball) {
      if(leak && !f.open && f.pressure>0.52) {
        f.open=true
        cue('hiss')
      }
      const target=f.pressure*(leak?0.77:0.48)
      f.elastic+=dt*(105*(target-f.compression)-14*f.elastic)
      f.compression=clamp(f.compression+f.elastic*dt,0,0.8)
      f.sx=1+f.compression*(leak?0.14:0.45)
      f.sy=1-f.compression
      if(f.open && f.rnd()<dt*46) shower(m,f,'dust',f.tip.at,f.tip.y,1,490)
    }
    if(tube) {
      f.sy=1-f.pressure*0.44
      f.sx=1+f.pressure*0.08
    }
    if(f.fault&&f.event==='fold') f.bend+=(-0.98-f.bend)*dt*4
    const feed=ball?(leak?78:64):tube?85:f.item===2?124:f.event==='flake'?105:139
    f.feed+=rotation*feed*(0.78+0.22*Math.cos(4*m.angle))
    const goal=f.anchor+f.feed+f.r*(1-f.sy)
    f.vy+=dt*(230*(goal-f.y)-24*f.vy)
    f.y+=dt*f.vy
    const h=contact(m,f,engine)
    if(h&&h.depth>=0 && m.angle-f.lastAngle>0.38 && (f.tip.blade!==h.blade||f.tip.pass!==h.pass)) {
      f.tip=h
      f.lastAngle=m.angle
      hitBlade(m,f,h,cue)
    }
    if(tube) paste(m,f,dt,cue)
    if(!ball) wear(m,f,rotation,cue,engine)
    const limit=f.event==='shatter'?0.51:f.event==='cleave'?1.38:f.event==='flake'?2.74:
      ball?(leak?2.03:f.event==='rebound'?0.95:0.72):tube?3.03:2.84
    if(f.work>limit*f.threshold*f.threshold||f.loose===f.cells.length) {
      if(f.loose<f.cells.length) rupture(m,f,cue)
      f.stage='gone'
    }
    return 29+f.pressure*(ball?54:tube?25:42)+12*Math.cos(m.angle*4)
  }

  function step(m,f,dt,rotation,cue,engine) {
    if(f.shell) shell(m,f,dt,engine)
    for(const scar of f.scars) scar.age+=dt
    f.bites=f.bites.filter(b=>m.angle-b.angle<0.5)
    f.flash*=Math.exp(-dt*7)
    if(f.stage==='grip') return grip(m,f,dt,rotation,cue,engine)
    if(f.item===3) {
      f.elastic+=(-160*f.compression-9*f.elastic)*dt
      f.compression+=f.elastic*dt
      f.sy=1-f.compression
      f.sx=1+0.64*f.compression
    }
    return flight(m,f,dt,cue,engine)
  }

  function debris(m,dt,engine) {
    let kept=0
    for(const p of m.effects) {
      p.age+=dt
      if(p.hook) {
        const hook=p.hook
        const travel=m.angle-hook.angle
        const theta=hook.theta+travel
        const blend=engine.smooth(travel/0.27)
        const hub=engine.hubs[hook.i]
        const x=hub+engine.skew(hub)*engine.tipRadius*Math.cos(theta)
        const y=engine.rearY+engine.tipRadius*Math.sin(theta)
        p.x=hook.x+(x-hook.x)*blend
        p.y=hook.y+(y-hook.y)*blend
        p.angle=hook.tilt+travel*1.42
        p.squeeze=1-0.7*engine.smooth((theta-0.3)/0.6)
        if(p.y<854 && theta<1.3 && p.age<2.1) {
          m.effects[kept++]=p
          continue
        }
        p.hook=null
        p.vy=170
        p.vx*=0.2
        p.squeeze=1
      }
      const mist=p.kind==='smoke'||p.kind==='dust'
      const spark=p.kind==='spark', paste=p.kind==='paste'
      if((spark||mist)&&p.age>p.life) continue
      const drag=mist?0.81:paste?1.13:0.2
      p.vx*=Math.exp(-dt*drag)
      p.vy+=(mist?-100:gravity)*dt
      if(paste) {
        p.vy*=Math.exp(-dt*0.43)
        // A short, viscous connection damps separation until the strand tears.
        const q=p.previous
        if(q) {
          const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)
          if(d>44||q.stuck) p.previous=null
          else if(d>12) {
            const tension=dt*170*(d-12)/d
            p.vx+=dx*tension
            p.vy+=dy*tension
          }
        }
      }
      p.x+=p.vx*dt
      p.y+=p.vy*dt
      p.angle+=p.spin*dt
      if(p.x<86||p.x>855) {
        p.x=clamp(p.x,86,855)
        p.vx*=-0.47
        p.spin*=-0.75
      }
      if(!mist&&!spark && !p.bounce && p.vy>0) {
        const i=clamp(Math.round((p.x-119)/99),0,7)
        const tip=engine.toothAt(i,m.angle)
        if(p.y>=Math.min(p.floor,tip.y) && Math.abs(p.x-tip.x)<62) {
          if(paste) {
            if(p.tint<0.17) {
              m.coating.push({blade:i,front:p.tint<0.09,local:tip.theta-m.angle,born:m.angle,
                paste:true,radius:p.size,across:p.tint*100-8,stretch:1.4,wet:0.94})
              if(m.coating.length>56) m.coating.shift()
            }
            p.stuck=true
            p.previous=null
            continue
          }
          p.bounce=1
          if(p.kind==='fragment' && p.tint<0.71 && p.y<838) {
            p.hook={i,theta:tip.theta,angle:m.angle,x:p.x,y:p.y,tilt:p.angle}
          }
          p.vy*=-0.24
          p.vx*=0.41
          p.spin*=0.48
        }
      }
      if(p.y>856 || p.age>2.3) {
        if(mist||spark||paste) continue
        if(p.y>856 && p.y<1100) {
          p.y=1100;p.vy=140;p.vx*=0.28;p.bounce=1
          p.scale=clamp(44/p.size,0.22,0.67)
        }
        if(p.y>=1180||p.age>2.3) {
          p.x=clamp(p.x,175,766)
          p.y=1188+19*p.tint
          m.tray.push(p)
          if(m.tray.length>36) m.tray.shift()
          continue
        }
      }
      m.effects[kept++]=p
    }
    m.effects.length=kept
  }
  return {profiles,drop,step,debris,transform,impact}
})()
if(typeof module!=='undefined') module.exports=Materials

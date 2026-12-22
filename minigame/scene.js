// An in-app browser can inject its own require(). Prefer the loaded game scripts.
const physics = typeof Crusher !== 'undefined' ? Crusher : require('./crush.js')
const rollers = typeof Rollers !== 'undefined' ? Rollers : require('./rollers.js')
// Logical units match the 941-pixel-wide plate. Both hosts render the same scene.
const WIDTH = 941
const ASSETS = { machine: 'machine.jpg', pulp: 'pulp.png', items: 'items.png' }
const surfaces = typeof Surfaces !== 'undefined' ? Surfaces : require('./surfaces.js')
const names = ['西瓜','冰块','手机','篮球','牙膏','钢球']
const SLOT = 152
const BUTTONS = [599, 714, 829]

function layout(width, height, top = 0, bottom = 0) {
  // Keep the cutter geometry at a uniform scale. Extend only the top wall
  // and the steel below the controls on taller, edge-to-edge phones.
  const scale = Math.min(width / WIDTH, (height - top - bottom) / 1650)
  const h = (height - top - bottom) / scale
  const extra = Math.max(0, h - 1672)
  const y = extra * 0.36
  return { scale, left: (width - WIDTH * scale) / 2, top, h, y,
    tray: 1443 + extra * 0.74, bottom: bottom / scale }
}

function box(c, x, y, w, h, r, fill, stroke, line = 2) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = line
    c.stroke()
  }
}

function gradient(c, y, height, colors) {
  const g = c.createLinearGradient(0, y, 0, y + height)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function coin(c) {
  c.save()
  box(c, 24, 26, 213, 65, 33, 'rgba(10,12,16,.68)', '#76787c')
  c.translate(69, 58)
  const gold = gradient(c, -25, 50, ['#fff9bc','#ffbc22','#a75405','#ffd958'])
  box(c, -24, -24, 48, 48, 24, gold, '#ffeca4', 2)
  box(c, -19, -19, 38, 38, 19, null, '#b9780f')
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, r = i % 2 ? 8 : 16
    c.lineTo(Math.sin(a) * r, -Math.cos(a) * r)
  }
  c.closePath()
  c.fillStyle = '#fff4ac'
  c.fill()
  c.fillStyle = 'white'
  c.font = 'bold 40px sans-serif'
  c.fillText('1280', 44, 15)
  c.restore()
}

function meter(c, percent) {
  c.save()
  c.shadowBlur = 12
  c.shadowColor = '#ff7a04'
  c.fillStyle = '#ffeb95'
  c.font = 'bold 30px sans-serif'
  c.fillText('负载 ' + percent + '%', 108, 1328)
  c.translate(273, 1304)
  c.transform(1, 0, -0.38, 1, 0, 0)
  for (let i = 0; i < 9; i++) {
    box(c, 24 * i, 0, 21, 26, 2, i < Math.round(percent * 9 / 100)
      ? '#fff29a' : '#332215', '#ba762f', 1)
  }
  c.restore()
}

function sprite(c, sheet, item, x, y, size) {
  const cell = sheet.width / 3
  c.drawImage(sheet, item % 3 * cell, Math.floor(item / 3) * cell,
    cell, cell, x - size / 2, y - size / 2, size, size)
}

function inventory(c, sheet, selected, l) {
  c.save()
  c.translate(0, l.tray)
  c.fillStyle = gradient(c, 0, 240, ['#1d1f23','#090a0c','#15171a'])
  c.fillRect(0, 0, WIDTH, l.h + l.bottom - l.tray + 1)
  const fill = gradient(c, 30, 154, ['#36383d','#1c1e22','#101115'])
  for (let i = 0; i < 6; i++) {
    const x = 91 + i * SLOT
    const active = selected === i
    c.save()
    if (active) {
      c.shadowColor = '#ffaf00'
      c.shadowBlur = 14
    }
    box(c, x - 72, 30, 144, 154, 23, fill, active ? '#ffdf57' : '#46474b', 4)
    if (active) box(c, x - 70, 32, 140, 150, 22, null, '#fff7a0', 2)
    c.shadowColor = 'rgba(0,0,0,.9)'
    c.shadowOffsetY = 6
    c.shadowBlur = 6
    sprite(c, sheet, i, x, 107, 149)
    c.restore()
  }
  c.restore()
}

function chunk(c, img, n, x, y, size, angle) {
  const cell = img.width / 2
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.drawImage(img, cell*(n%2), cell*Math.floor(n/2),cell,cell,-size/2,-size/2,size,size)
  c.restore()
}

// Contours use local coordinates so successive bites stay on the melon as it moves.
function contour(c, columns, layer, inset = 0) {
  c.beginPath()
  c.moveTo(-300,-310)
  for (const col of columns) {
    const y=layer==='pith' ? col.skin+Math.min(inset+col.grain,(col.rim-col.skin)*0.5) : col[layer]
    c.lineTo(col.x, Math.min(col.pulp,y))
  }
  c.lineTo(300,-310)
  c.closePath()
}

function scar(c, f, bite, angle) {
  const progress=physics.smooth((angle-bite.angle)/0.19)
  const start=bite.y
  const length=bite.depth*progress*1.31
  if(length<1) return
  for(const side of [-1,1]) {
    c.beginPath()
    c.moveTo(bite.x,start)
    for(let i=1;i<bite.tear.length;i++) {
      const d=i*length/10
      const u=bite.x+d*(bite.slope+side*0.41)+bite.tear[i]*13
      const v=start-d
      if(u*u+v*v>f.r*f.r*0.91) break
      c.lineTo(u,v)
    }
    c.strokeStyle='rgba(240,218,145,.58)'
    c.lineWidth=4
    c.stroke()
    c.strokeStyle='#352314'
    c.lineWidth=2
    c.stroke()
  }
}

// Orthographic sphere. The surface map is indexed by axial position and
// longitude around the horizontal roller axis. Light stays in camera space.
function makeRind(browser) {
  const n=320, turns=1024
  let canvas, ctx, frame
  try {
    canvas=!browser && typeof wx!=='undefined' && wx.createOffscreenCanvas ?
      wx.createOffscreenCanvas({type:'2d',width:n,height:n}) :
      typeof document!=='undefined' ? document.createElement('canvas') : null
    if (!canvas) return null
    canvas.width=canvas.height=n
    ctx=canvas.getContext('2d')
    if (!ctx || !ctx.createImageData || !ctx.putImageData) return null
    frame=ctx.createImageData(n,n)
  } catch (_) {
    // Some mini-game runtimes expose an offscreen canvas without 2D support.
    return null
  }
  const noise=new Float32Array(256*256)
  let seed=127
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<noise.length;i++) noise[i]=random()-0.5
  function field(x,y) {
    const a=Math.floor(x), b=Math.floor(y)
    const f=x-a, g=y-b, i=(a&255)*256, j=((a+1)&255)*256
    const u=b&255, v=(b+1)&255
    return (1-f)*((1-g)*noise[i+u]+g*noise[i+v])+f*((1-g)*noise[j+u]+g*noise[j+v])
  }
  const skin=new Uint8ClampedArray(n*turns*3)
  const angle=new Int32Array(n*n), diffuse=new Float32Array(n*n), shine=new Float32Array(n*n)
  for(let i=0;i<n;i++) {
    const x=(2*i+1)/n-1, radius=Math.sqrt(1-x*x)
    for(let k=0;k<turns;k++) {
      const phi=k*2*Math.PI/turns
      const z=radius*Math.cos(phi)
      const grain=field(i*0.49,k*0.25)+0.65*field(i,k*0.5)
      const moss=field(i*0.13,k/16)+0.58*field(i/4,k/8)+grain*0.47
      const wave=field(i/23,k/64)+0.53*field(i/9,k/16)
      const bands=Math.cos(11*Math.atan2(x,z)+wave*1.6+grain*0.46+0.29)
      const stripe=physics.smooth((bands+0.24+moss*0.68)*2.9)
      const luma=moss*54+grain*27+wave*20
      const index=(i*turns+k)*3
      skin[index]=27+stripe*127+luma*(0.37+stripe*0.9)
      skin[index+1]=60+stripe*128+luma*(0.6+stripe*0.55)
      skin[index+2]=24+stripe*29+luma*0.45
    }
    for(let j=0;j<n;j++) {
      const y=(2*j+1)/n-1, idx=j*n+i
      if(Math.abs(y)>radius) {angle[idx]=-1;continue}
      const z=Math.sqrt(radius*radius-y*y)
      angle[idx]=Math.round(Math.atan2(y,z)*turns/(2*Math.PI))
      const key=Math.max(0,0.78*z-0.56*y-0.21*x)
      diffuse[idx]=0.27+key*0.81
      const highlight=Math.max(0,-0.21*x-0.48*y+0.85*z)
      shine[idx]=Math.pow(highlight,82)*0.69+Math.pow(highlight,11)*0.24+
        Math.pow(1-z,3)*0.4+Math.pow(Math.max(0,0.8*x-0.37*y+0.47*z),28)*0.47
      frame.data[4*idx+3]=255
    }
  }
  const dew=Array.from({length:170},()=>({u:random()*1.94-0.97, phi:random()*6.28,r:0.004+random()**3*0.024}))
  let last
  return function drawSkin(c,f) {
    const shift=Math.round(f.roll*turns/(2*Math.PI))
    if(last!==shift) {
      last=shift
      const data=frame.data
      for(let i=0;i<angle.length;i++) {
        if(!data[4*i+3]) continue
        const j=((i%n)*turns+((angle[i]-shift)&(turns-1)))*3
        const glint=shine[i]*(0.7+skin[j+1]/510)
        const light=diffuse[i]*(1-glint)
        data[4*i]=skin[j]*light+glint*244
        data[4*i+1]=skin[j+1]*light+glint*250
        data[4*i+2]=skin[j+2]*light+glint*255
      }
      ctx.putImageData(frame,0,0)
    }
    const r=f.r
    c.rotate(f.tilt)
    c.drawImage(canvas,-r,-r,r*2,r*2)
    c.save()
    c.scale(r,r)
    for(const d of dew) {
      const radius=Math.sqrt(1-d.u*d.u)
      const depth=Math.cos(d.phi+f.roll)*radius
      if(depth<0.16) continue
      const y=Math.sin(d.phi+f.roll)*radius
      c.beginPath()
      c.arc(d.u,y,d.r,0,Math.PI*2)
      c.fillStyle='rgba(15,30,5,.37)'
      c.fill()
      c.beginPath()
      c.arc(d.u-d.r*0.26,y-d.r*0.45,d.r*0.34,0,Math.PI*2)
      c.fillStyle='rgba(255,255,236,.87)'
      c.fill()
    }
    // The stem moves across the visible hemisphere before going underneath.
    if(Math.sin(f.roll)>0) {
      const y=-Math.cos(f.roll)
      for (const [w,color] of [[0.043,'#513913'],[0.022,'#b5964e']]) {
        c.beginPath()
        c.moveTo(0,y)
        c.quadraticCurveTo(0.018,y*1.105,0.075,y*1.104+0.019)
        c.lineWidth=w
        c.strokeStyle=color
        c.stroke()
      }
    }
    c.restore()
  }
}

function fracture(c,f) {
  const r=f.r
  c.beginPath()
  for(let i=0;i<f.seam.length*f.crack;i++) {
    const y=r*(0.83-1.82*i/(f.seam.length-1))
    const x=f.seam[i]
    c.lineTo(x,y)
    if(i===10 || i===16) {
      const dir=i===10?1:-1
      c.lineTo(x+dir*19,y-8)
      c.lineTo(x+dir*32,y-32)
      c.moveTo(x,y)
    }
  }
  for(const [w,color] of [[9,'#e9ce8b'],[6,'#421b11'],[3,'#cf2923']]) {
    c.lineWidth=w*f.crack
    c.strokeStyle=color
    c.stroke()
  }
}

function splitFace(c,images,f) {
  if(f.open<=0) return
  c.save()
  contour(c,f.columns,'pulp')
  c.clip()
  c.scale(f.side*f.width*f.open/f.r,1)
  // A wet, oblique cross section. Mirror the seed pattern on opposite sides.
  chunk(c,images.pulp,0,0,0,f.r*2.02,f.tilt)
  const shade=c.createLinearGradient(-f.r,0,f.r,0)
  shade.addColorStop(0,'rgba(58,2,3,.48)')
  shade.addColorStop(0.55,'rgba(255,95,62,.03)')
  shade.addColorStop(1,'rgba(255,192,141,.24)')
  c.beginPath()
  c.arc(0,0,f.r*0.98,0,Math.PI*2)
  c.fillStyle=shade
  c.fill()
  c.restore()
}

function melon(c, images, f, angle) {
  const {x,y,r,columns}=f
  c.save()
  c.translate(x,y)
  if(f.squeeze) {
    c.translate(0,r*0.18*f.squeeze)
    c.scale(1+f.squeeze*0.095,1-f.squeeze*0.18)
  }
  if(f.side) {
    c.transform(1,0,-f.side*0.16*Math.sin(Math.PI*f.age/f.flight),1,0,0)
    c.save()
    c.beginPath()
    c.rect(f.side===1 ? 0 : -r-10,-r-10,r+10,2*r+20)
    c.clip()
  }
  const skin=()=>{
    c.save()
    if (images.rind) images.rind(c,f)
    else {
      c.rotate(f.roll+f.tilt)
      sprite(c, images.items, 0, -r*0.03, -r*0.035, r*2.5)
    }
    c.restore()
  }
  if (!columns || (!f.teeth && !f.side)) {
    skin()
    c.restore()
    return
  }
  // Clip the exposed flesh at the torn edge, then layer the pale pith and
  // unbroken skin over it. Avoid drawing a full red disk outside the skin.
  c.save()
  contour(c,columns,'pulp')
  c.clip()
  c.beginPath()
  c.arc(0,0,r*0.972,0,Math.PI*2)
  c.clip()
  chunk(c,images.pulp,0,0,0,r*2.24,f.spin)
  contour(c,columns,'pulp')
  c.lineWidth=13
  c.strokeStyle='rgba(80,6,3,.4)'
  c.stroke()
  contour(c,columns,'pith',12)
  c.shadowColor='rgba(57,5,1,.82)'
  c.shadowBlur=7
  c.shadowOffsetY=4
  c.fillStyle='#ebd6a3'
  c.fill()
  c.shadowBlur=0
  c.shadowOffsetY=0
  c.lineWidth=4
  c.strokeStyle='rgba(242,155,115,.85)'
  c.stroke()
  c.restore()

  // The outside silhouette is provided by the skin sprite until it is cut.
  c.beginPath()
  c.moveTo(-300,-310)
  c.lineTo(-300,310)
  for (const col of columns) {
    const intact=col.skin>=col.rim
    const stripped = col.skin <= -col.rim+0.1
    c.lineTo(col.x,intact ? col.rim+10 : stripped ? -r*1.3 : col.skin)
  }
  c.lineTo(300,310)
  c.lineTo(300,-310)
  c.closePath()
  c.clip()
  skin()
  for(const bite of f.bites) scar(c,f,bite,angle)
  if(f.crack) fracture(c,f)
  if(f.side) {
    c.restore()
    splitFace(c,images,f)
  }
  c.restore()
}

function particle(c,img,p) {
  if (p.type>0 && p.type<4) {
    if (!p.track) return chunk(c,img,p.type,p.x,p.y,p.size,p.angle)
    c.save()
    c.translate(p.x,p.y)
    c.scale(1+0.15*(1-p.compression),p.compression)
    c.globalAlpha=0.54+0.46*p.compression
    chunk(c,img,p.type,0,0,p.size,p.angle)
    c.restore()
    return
  }
  const r = p.size*0.48
  c.save()
  if (p.previous && p.age<0.32) {
    const q=p.previous
    const distance=Math.hypot(q.x-p.x,q.y-p.y)
    const thickness=physics.smooth(1-distance/37)*physics.smooth(1-p.age/0.32)
    if (thickness>0.04) {
      c.lineCap='round'
      c.beginPath()
      c.moveTo(p.x,p.y)
      c.quadraticCurveTo((p.x+q.x)/2,(p.y+q.y)/2+2,q.x,q.y)
      c.lineWidth=thickness*(p.size+q.size)*0.62
      c.strokeStyle='rgba(223,61,48,.71)'
      c.stroke()
      c.lineWidth=thickness*2
      c.strokeStyle='rgba(255,208,177,.79)'
      c.stroke()
    }
  }
  c.translate(p.x,p.y)
  c.rotate(p.type ? p.angle : Math.atan2(p.vy,p.vx))
  if (!p.type) {
    c.globalAlpha=physics.smooth((p.life-p.age)*8)
    if (p.jet) {
      const tail=Math.min(0.035,p.age)*physics.smooth(1-p.age/0.36)
      const length=Math.hypot(p.vx,p.vy)*tail
      c.beginPath()
      c.moveTo(0,-r*0.84)
      c.quadraticCurveTo(-length*0.46,-r*0.43,-length,0)
      c.quadraticCurveTo(-length*0.31,r*0.38,0,r*0.84)
      c.fillStyle='rgba(237,71,66,.61)'
      c.fill()
      c.strokeStyle='rgba(255,217,181,.72)'
      c.lineWidth=0.85
      c.stroke()
    }
  }
  c.scale(p.type?1.4:1+Math.hypot(p.vx,p.vy)/1250,0.95)
  c.beginPath()
  c.arc(0,0,r,0,Math.PI*2)
  c.fillStyle = p.type ? '#231410' : 'rgba(209,42,39,.69)'
  c.fill()
  c.strokeStyle = p.type ? '#4a241f' : '#ffa590'
  c.lineWidth=0.8
  c.stroke()
  c.fillStyle='rgba(255,244,219,.86)'
  c.beginPath()
  c.arc(-r*0.28,-r*0.47,r*0.28,0,Math.PI*2)
  c.fill()
  c.restore()
}

// Pulp clings to the torn edge briefly before the cutter pulls it free.
function fibres(c, f, p) {
  const col=f.columns[Math.round((p.track.offset/f.r+1)*56)]
  const x=f.x+col.x, y=f.y+col.pulp-9
  const distance=p.y-y
  if (distance<0 || distance>83 || col.pulp<=-col.rim || p.age>0.44) return
  const tension=Math.max(distance/83,p.age/0.44)
  c.save()
  c.lineCap='round'
  for (let i=-1;i<=1;i++) {
    const start=x+i*14
    const end=p.x+i*6
    c.beginPath()
    c.moveTo(start,y)
    c.quadraticCurveTo(start-i*3,y+distance*0.64,end,p.y)
    c.lineWidth=1+(1-tension)*(i===0?20:9)
    c.strokeStyle=i===0?'#b71d18':'#eb4638'
    c.stroke()
    c.lineWidth=1.4
    c.strokeStyle='rgba(255,191,151,.66)'
    c.stroke()
  }
  c.restore()
}

function cutterScene(c, images, state) {
  const m = state.machine
  const t = m.angle
  rollers.draw(c,images.machine,m,false,physics,images.pulp)
  const bodies=[]
  for(const f of m.bodies) bodies.push(...(f.halves||[f]))
  bodies.sort((a,b)=>Number(a.held||0)-Number(b.held||0)||a.y-b.y)
  for (const f of bodies) {
    if(f.stage==='gone') continue
    c.save()
    c.globalAlpha=(f.item?1:physics.smooth(f.remaining*5))*physics.smooth((f.y+f.r-460)/235)
    c.translate(f.x,745)
    c.scale(1,0.39)
    const shade=c.createRadialGradient(0,0,10,0,0,f.r*1.42)
    shade.addColorStop(0,'rgba(0,0,0,.85)')
    shade.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle=shade
    c.fillRect(-320,-320,640,640)
    c.restore()
    c.save()
    c.beginPath()
    c.moveTo(0,0)
    c.lineTo(941,0)
    for(let i=48;i>=0;i--) c.lineTo(i*20,844+11*Math.sin(i*17+t*15))
    c.closePath()
    c.clip()
    if(f.squeezeDepth>0.001) {
      const [a,b,d]=physics.strain(f)
      c.transform(a,b,b,d,(1-a)*f.x-b*f.y,(1-d)*f.y-b*f.x)
    }
    if(f.item) surfaces.body(c,images.items,f,sprite)
    else melon(c,images,f,t)
    c.restore()
    for (const bite of f.bites) rollers.lip(c,images.machine,m,physics,bite)
    if(!f.flight || f.age>=f.flight) for (const p of m.pieces) {
      if (p.track && p.track.strand && p.track.fruit===f && f.columns && p.age<0.44) fibres(c,f,p)
    }
  }
  for(const p of m.effects) {
    if(p.y>790 && p.y<1100 && p.kind!=='spark' && p.kind!=='smoke') surfaces.effect(c,images.items,p,sprite)
  }
  for (const p of m.pieces) if ((p.bounces || p.track) && p.y>790) particle(c,images.pulp,p)
  rollers.draw(c,images.machine,m,true,physics,images.pulp)
  surfaces.strands(c,m.effects)
  for (const p of m.pieces) {
    if (p.floor<1500 && !((p.bounces || p.track) && p.y>790)) particle(c,images.pulp,p)
  }
  for(const p of m.effects) {
    if(p.y<=790 || p.y>1117 || p.kind==='spark' || p.kind==='smoke') surfaces.effect(c,images.items,p,sprite)
  }
  for(const p of m.tray) {
    if(p.kind) surfaces.effect(c,images.items,p,sprite)
    else particle(c,images.pulp,p)
  }
  for (const p of m.pieces) if (p.floor>=1500 && p.y>1117) particle(c,images.pulp,p)
}

function render(canvas, images, state, l, dpr, browser) {
  const c = canvas.getContext('2d')
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, canvas.width, canvas.height)
  const s = l.scale * dpr
  c.setTransform(s, 0, 0, s, l.left * dpr, l.top * dpr)
  c.imageSmoothingEnabled = true
  c.save()
  const m=state.machine
  const shakePhase=m.bodies.reduce((peak,f)=>Math.max(peak,f.rumble||0),0)
  c.translate(m.shake*Math.sin(m.angle*92+shakePhase), l.y+m.shake*Math.sin(m.angle*130+shakePhase))
  const head = l.y + l.top / l.scale
  if (head > 0) {
    c.save()
    c.scale(1, -1)
    c.drawImage(images.machine, 0, 37, WIDTH, 64, 0, -1, WIDTH, head + 1)
    c.fillStyle = gradient(c, 0, head, ['rgba(10,12,16,0)', 'rgba(10,12,16,.75)'])
    c.fillRect(0, 0, WIDTH, head)
    c.restore()
  }
  c.drawImage(images.machine, 0, 0, WIDTH, 1672)
  if (l.h + l.bottom > l.y + 1672) {
    c.drawImage(images.machine, 0, 1460, WIDTH, 212, 0, 1671, WIDTH, l.h + l.bottom - l.y - 1670)
  }
  cutterScene(c,images,state)
  meter(c,Math.round(state.machine.load))
  if (state.paused) {
    box(c,682,1284,64,64,32,'#302927')
    c.fillStyle='white'
    c.beginPath()
    c.moveTo(703,1298)
    c.lineTo(733,1316)
    c.lineTo(703,1334)
    c.fill()
  }
  if (state.machine.speed!==1) {
    box(c,796,1284,65,64,32,'#302927')
    c.fillStyle='#ffdc65'
    c.font='bold 24px sans-serif'
    c.fillText('慢放',805,1325)
  }
  if (!state.clean && !m.fruit && !m.pieces.length && !m.effects.length) {
    const text=(m.tray.length?'再次投放':'点击或拖动投放')+names[state.item]
    const w=m.tray.length?248:336
    box(c,470-w/2,420,w,66,33,'rgba(15,13,12,.78)','#92764a')
    c.save()
    c.fillStyle='#ffe3a1'
    c.font='bold 30px sans-serif'
    c.textAlign='center'
    c.fillText(text,470,463)
    c.restore()
  }
  c.restore()
  if (!state.clean) {
    coin(c)
    c.save()
    const count=m.bodies.length
    const full=count===physics.capacity
    const label=!count?'可混投 '+physics.capacity+' 件':full&&m.full>0?'料斗已满':'投料  '+count+' / '+physics.capacity
    box(c,376,30,189,56,28,'rgba(12,13,15,.82)',full?'#ffb747':'#797877',2)
    c.fillStyle=full?'#ffc466':'#ffebc3'
    c.font='bold 27px sans-serif'
    c.textAlign='center'
    c.fillText(label,470,68)
    c.restore()
    inventory(c, images.items, state.item, l)
    if (browser) {
      // Web preview only. WeChat draws its own capsule.
      box(c, 729, 26, 189, 65, 33, 'rgba(14,17,20,.6)', '#74767a')
      for (const x of [755, 776, 797]) box(c, x, 54, 9, 9, 4.5, '#fff')
      box(c, 834, 42, 2, 32, 1, '#62656a')
      box(c, 861, 43, 31, 31, 15.5, null, '#fff', 5)
      box(c, 871, 53, 11, 11, 5.5, '#fff')
    }
  }
}

function initialState() {
  return { item: 0, clean: false, paused: false, machine: physics.machine() }
}

function change(state, action, x=470, y=244) {
  if (action==='clean') {
    state.clean=!state.clean
  } else if (action==='pause') {
    state.paused=!state.paused
  } else if (action==='back') {
    state.machine=physics.machine()
    state.paused=false
  } else if (action==='next' && state.machine.fruit) {
    state.machine.speed=state.machine.speed===1 ? 0.42 : 1
    state.paused=false
  } else {
    if (typeof action==='number') state.item=action
    state.paused=false
    physics.drop(state.machine,x,y,Math.random,state.item)
  }
}

function actionAt(l, x, y, browser) {
  x = (x - l.left) / l.scale
  y = (y - l.top) / l.scale
  if (x < 0 || x > WIDTH) return null
  if (browser && x > 720 && y >= 0 && y < 110) return 'clean'
  if (y >= l.tray + 10 && y <= l.tray + 203) {
    const i = Math.floor((x - 15) / SLOT)
    if (i >= 0 && i < 6) return i
  }
  y -= l.y
  if (y > 1250 && y < 1382) {
    const button = BUTTONS.findIndex(cx => Math.abs(x - cx) < 57)
    return ['back', 'pause', 'next'][button] || null
  }
  if (y > 242 && y < 1228) return 'cycle'
  return null
}

function mount(canvas, createImage, prefix, browser = false, cue = () => {}, packed = {}) {
  const state=initialState()
  const images={rind:makeRind(browser)}
  let l,dpr,ready=false,previous,hidden=false
  const drags=new Map()
  function draw() {
    if (l && ready) render(canvas, images, state, l, dpr, browser)
  }
  let raf
  function frame(now) {
    if (hidden) return
    const dt=previous==null ? 0 : Math.min(0.065, (now-previous)/1000)
    previous=now
    if (!state.paused) {
      physics.advance(state.machine,dt,cue)
      draw()
    }
    raf=requestAnimationFrame(frame)
  }
  function resize(width,height,ratio,top,bottom) {
    l=layout(width,height,top,bottom)
    dpr=Math.min(ratio||1,3,1.25/l.scale)
    canvas.width=Math.round(width*dpr)
    canvas.height=Math.round(height*dpr)
    draw()
  }
  function activate(action,x,y) {
    if (!ready || action==null) return
    if(action==='back') drags.clear()
    change(state,action,x,y)
    draw()
  }
  function point(x,y) {
    return [(x-l.left)/l.scale,(y-l.top)/l.scale-l.y]
  }
  function down(x,y,id=0) {
    if (!ready || drags.has(id)) return
    const action=actionAt(l,x,y,browser)
    const slot=typeof action==='number'
    if(action!=='cycle' && !slot) return activate(action)
    const m=state.machine
    const item=slot?action:state.item
    const f=physics.drop(m,470,265,Math.random,item,true)
    if(!f) {draw();return}
    state.item=item
    const peers=m.bodies.filter(p=>p!==f)
    const center=peers.reduce((total,p)=>total+p.x,0)/Math.max(1,peers.length)
    const lane=!peers.length?470:center<470?646:295
    drags.set(id,{f,x,y,slot,lane})
    move(x,y,id)
  }
  function move(x,y,id=0) {
    const drag=drags.get(id)
    if(!drag) return
    const [px,py]=point(x,y)
    const tap=drag.slot && Math.hypot(x-drag.x,y-drag.y)<10
    const f=drag.f
    f.x=tap?drag.lane:physics.clamp(px,64+f.r,877-f.r)
    f.y=tap?244:physics.clamp(py,120,600-f.r)
    draw()
  }
  function up(cancel=false,id=0) {
    const drag=drags.get(id)
    if(!drag) return
    drags.delete(id)
    physics.release(state.machine,drag.f,cancel)
    if(!cancel) state.paused=false
    draw()
  }
  function cancelAll() {
    for(const id of drags.keys()) up(true,id)
  }
  const loaded = Promise.all(Object.keys(ASSETS).map(key => new Promise((resolve, reject) => {
    const image = images[key] = createImage()
    image.onload = resolve
    const original=prefix+ASSETS[key]
    const fail=()=>reject(new Error('无法加载 ' + ASSETS[key]))
    // Older WebViews may not decode WebP. Retain the PNG/JPEG source.
    image.onerror = packed[key] ? () => {
      image.onerror=fail
      image.src=original
    } : fail
    image.src = packed[key] || original
  }))).then(() => { ready=true;draw();if (!hidden) raf=requestAnimationFrame(frame) })
  return { resize, loaded, activate, down, move, up, cancelAll,
    visibility(visible) {
      if (visible === !hidden) return
      hidden=!visible
      previous=null
      if (hidden) {
        cancelAnimationFrame(raf)
        cancelAll()
      } else if (ready) raf=requestAnimationFrame(frame)
    }
  }
}

if (typeof module !== 'undefined') module.exports = { mount, change, actionAt, initialState, layout }

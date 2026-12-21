const physics = typeof require === 'function' ? require('./crush.js') : Crusher
const rollers = typeof require === 'function' ? require('./rollers.js') : Rollers
// Logical units match the 941-pixel-wide plate. Both hosts render the same scene.
const WIDTH = 941
const ASSETS = { machine: 'machine.jpg', pulp: 'pulp.png', items: 'items.png' }
const SIZES = [585, 436, 449, 556, 452, 495]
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

function waitingItem(c, sheet, item) {
  const size = SIZES[item]
  const y = 742 - size * 0.404
  c.save()
  c.translate(470, 719)
  c.scale(1, 0.32)
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, size / 2)
  shade.addColorStop(0, 'rgba(0,0,0,.95)')
  shade.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = shade
  c.fillRect(-size / 2, -size / 2, size, size)
  c.restore()
  // The protruding tips of the rear rotor pass in front of the item.
  c.save()
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(941, 0)
  c.lineTo(941, 820)
  for (const [x, top] of [[680,654],[555,630],[459,654],[370,630],[284,654],[180,630]]) {
    c.lineTo(x + 77, 820)
    c.lineTo(x + 77, top + 16)
    c.lineTo(x + 67, top)
    c.lineTo(x + 20, top)
    c.quadraticCurveTo(x - 1, top + 38, x, top + 92)
    c.lineTo(x, 820)
  }
  c.lineTo(0, 820)
  c.closePath()
  c.clip()
  sprite(c, sheet, item, 470, y, size)
  c.restore()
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

function melon(c, images, f) {
  const { x, y, r, stress, split, cracks } = f
  c.save()
  c.translate(x, y)
  c.rotate(f.roll)
  const radius = r * (1 + stress * 0.055)
  const height = r * (1 - stress * 0.14)
  const spread = radius * (0.03 * physics.smooth((stress - 0.57) / 0.4) + split * 0.47)
  const skin = () => sprite(c, images.items, 0, -radius*0.03, -height*0.035, r*2.5)
  if (stress < 0.01) skin()
  else {
    c.scale(radius/r,height/r)
    const open = physics.smooth((stress-0.42)*2)
    if (open > 0) chunk(c,images.pulp,0,0,0,r*2.04, f.spin)
    for (const sign of [-1,1]) {
      c.save()
      c.translate((sign+f.bias)*spread,split*r*(0.36+sign*f.bias))
      c.rotate((sign+f.bias)*split*0.48)
      c.beginPath()
      for (const [u,v] of cracks) c.lineTo(u*r,v*r)
      c.lineTo(sign*r*1.4,-r*1.5)
      c.lineTo(sign*r*1.4,r*1.5)
      c.closePath()
      c.clip()
      skin()
      if (open>0) {
        c.beginPath()
        for (let i=0;i<Math.floor(open*cracks.length);i++) {
          const [u,v]=cracks[i]
          if (u*u+v*v<0.93) c.lineTo(u*r,v*r)
        }
        c.lineWidth = 4+spread*0.27
        c.strokeStyle='#efe4ac'
        c.stroke()
        c.lineWidth = 2+spread*0.14
        c.strokeStyle=split > 0 ? '#ae3020' : '#441913'
        c.stroke()
        if (split < 0.15) {
          c.lineWidth = 1.9
          for (let i=5; i<open*19;i+=5) {
            const [a,b]=cracks[i]
            c.beginPath()
            c.moveTo(a*r,b*r)
            for(let j=1;j<=5;j++) {
              const u=a+sign*j*0.084, v=b+cracks[i+j][0]*0.22-j*0.026
              if(u*u+v*v < 0.86) c.lineTo(u*r,v*r)
            }
            c.stroke()
          }
        }
      }
      c.restore()
    }
  }
  c.restore()
}

function particle(c,img,p) {
  if (p.type>0 && p.type<4) return chunk(c,img,p.type,p.x,p.y,p.size,p.angle)
  const r = p.size*0.48
  c.save()
  c.translate(p.x,p.y)
  c.rotate(p.type ? p.angle : Math.atan2(p.vy,p.vx))
  c.scale(p.type?1.4:1+Math.hypot(p.vx,p.vy)/640,0.8)
  c.beginPath()
  c.arc(0,0,r,0,Math.PI*2)
  c.fillStyle = p.type ? '#231410' : 'rgba(218,40,39,.84)'
  c.fill()
  c.strokeStyle = p.type ? '#4a241f' : '#ffa590'
  c.lineWidth=0.8
  c.stroke()
  c.fillStyle='rgba(255,244,219,.86)'
  c.fillRect(-r*0.56,-r*0.64,r*0.55,r*0.31)
  c.restore()
}

// Narrow streams of juice break into drops as their parabolic arcs spread.
function juice(c,f) {
  const t=f.t
  if (t>0.55) return
  c.save()
  c.globalAlpha=0.83*(1-physics.smooth((t-0.2)/0.35))
  c.lineCap='round'
  for (let k=0;k<6;k++) {
    const dir=k%2?-1:1
    const vx=dir*(850+f.cracks[k][0]*320+k*65)
    const vy=-1150+132*k
    for (let i=0;i<17;i++) {
      const age=t-i*0.011
      if (age<0) break
      const x=f.contact+vx*age, y=641+vy*age+1050*age*age
      const r=3+5*(1-age)+3*Math.sin(k+age*58)
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(x-vx*0.013,y-(vy+2100*age)*0.013)
      c.strokeStyle='#f25a50'
      c.lineWidth=r
      c.stroke()
      c.lineWidth=1.6
      c.strokeStyle='#ffd0bc'
      c.stroke()
    }
  }
  c.restore()
}

function cutterScene(c, images, state) {
  const m = state.machine
  const f = m.fruit
  const t = m.angle
  rollers.draw(c,images.machine,m,false,physics)
  if (f) {
    c.save()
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
    melon(c,images,f)
    c.restore()
    if (f.stage==='rip') juice(c,f)
  }
  if (state.item && state.showItem) waitingItem(c,images.items,state.item)
  for (const p of m.pieces) if (p.bounces && p.y>790) particle(c,images.pulp,p)
  rollers.draw(c,images.machine,m,true,physics)
  for (const p of m.pieces) {
    if (p.floor<1500 && !(p.bounces && p.y>790)) particle(c,images.pulp,p)
  }
  for (const p of m.tray) particle(c,images.pulp,p)
  for (const p of m.pieces) if (p.floor>=1500 && p.y>1117) particle(c,images.pulp,p)
  if (f && f.stage==='rip') {
    for (let i=0;i<14;i++) {
      const y = 754 + ((t*190+i*31)%122)
      chunk(c,images.pulp,3,f.contact+Math.sin(i*8.37)*166,y,(20+i*2)*Math.min(1,(1.32-f.t)*5),t*4+i)
    }
  }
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
  c.translate(m.shake*Math.sin(m.angle*92), l.y+m.shake*Math.sin(m.angle*130))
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
  if (!state.clean && !state.item && !m.fruit && !m.pieces.length) {
    const text=m.tray.length?'再投一个西瓜':'点击或拖动投放西瓜'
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
  return { item: 0, clean: false, showItem: false, paused: false, machine: physics.machine() }
}

function change(state, action, x=470, y=244) {
  if (action==='clean') {
    state.clean=!state.clean
  } else if (action==='pause') {
    state.paused=!state.paused
  } else if (action==='back') {
    state.machine=physics.machine()
    state.paused=false
    state.showItem=false
  } else if (action==='next' && state.machine.fruit) {
    state.machine.speed=state.machine.speed===1 ? 0.42 : 1
    state.paused=false
  } else {
    if (typeof action==='number') state.item=action
    state.paused=false
    if (state.item) {
      state.machine.fruit=null
      state.showItem=true
    } else if (!state.machine.fruit) {
      physics.drop(state.machine,x,y)
      state.showItem=false
    }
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

function mount(canvas, createImage, prefix, browser = false, cue = () => {}) {
  const state=initialState()
  const images={}
  let l,dpr,ready=false,previous,drag,hidden=false
  function draw() {
    if (l && ready) render(canvas, images, state, l, dpr, browser)
  }
  let raf
  function frame(now) {
    if (hidden) return
    const dt=previous==null ? 0 : Math.min(0.065, (now-previous)/1000)
    previous=now
    if (!state.paused && !drag) {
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
    if (!ready || action==null || drag) return
    change(state,action,x,y)
    draw()
  }
  function point(x,y) {
    return [(x-l.left)/l.scale,(y-l.top)/l.scale-l.y]
  }
  function down(x,y) {
    if (!ready || drag) return
    const action=actionAt(l,x,y,browser)
    if ((action==='cycle' && !state.item || action===0) && !state.machine.fruit) {
      drag={x,y,slot:action===0}
      state.item=0
      state.showItem=false
      move(x,y)
    } else activate(action)
  }
  function move(x,y) {
    if (!drag) return
    const [px,py]=point(x,y)
    const tap=drag.slot && Math.hypot(x-drag.x,y-drag.y)<10
    if (!state.machine.fruit) physics.drop(state.machine,470)
    const f=state.machine.fruit
    f.x=tap?470:physics.clamp(px,312,629)
    f.y=tap?244:physics.clamp(py,120,600-f.r)
    draw()
  }
  function up(cancel=false) {
    if (!drag) return
    if (cancel) state.machine.fruit=null
    drag=null
    state.paused=false
    previous=null
    draw()
  }
  const loaded = Promise.all(Object.keys(ASSETS).map(key => new Promise((resolve, reject) => {
    const image = images[key] = createImage()
    image.onload = resolve
    image.onerror = () => reject(new Error('无法加载 ' + ASSETS[key]))
    image.src = prefix + ASSETS[key]
  }))).then(() => { ready=true;draw();if (!hidden) raf=requestAnimationFrame(frame) })
  return { resize, loaded, activate, down, move, up,
    visibility(visible) {
      if (visible === !hidden) return
      hidden=!visible
      previous=null
      if (hidden) {
        cancelAnimationFrame(raf)
        up(true)
      } else if (ready) raf=requestAnimationFrame(frame)
    }
  }
}

if (typeof module !== 'undefined') module.exports = { mount, change, actionAt, initialState, layout }

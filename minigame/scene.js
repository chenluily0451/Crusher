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

function melon(c, images, f, angle) {
  const {x,y,r,columns}=f
  c.save()
  c.translate(x,y)
  const skin=()=>{
    c.save()
    c.rotate(f.roll)
    sprite(c, images.items, 0, -r*0.03, -r*0.035, r*2.5)
    c.restore()
  }
  if (!columns || !f.teeth) {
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
  const f = m.fruit
  const t = m.angle
  rollers.draw(c,images.machine,m,false,physics)
  if (f) {
    c.save()
    c.globalAlpha=physics.smooth(f.remaining*5)*physics.smooth((f.y+f.r-460)/235)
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
    melon(c,images,f,t)
    c.restore()
    for (const bite of f.bites) rollers.lip(c,images.machine,m,physics,bite)
    for (const p of m.pieces) {
      if (p.track && p.track.strand && f.columns && p.age<0.44) fibres(c,f,p)
    }
  }
  if (state.item && state.showItem) waitingItem(c,images.items,state.item)
  for (const p of m.pieces) if ((p.bounces || p.track) && p.y>790) particle(c,images.pulp,p)
  rollers.draw(c,images.machine,m,true,physics)
  for (const p of m.pieces) {
    if (p.floor<1500 && !((p.bounces || p.track) && p.y>790)) particle(c,images.pulp,p)
  }
  for (const p of m.tray) particle(c,images.pulp,p)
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

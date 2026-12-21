// Logical units match the 941-pixel-wide plate. Both hosts render the same scene.
const WIDTH = 941
const ASSETS = { machine: 'machine.jpg', bite: 'bite.jpg', items: 'items.png' }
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

function render(canvas, images, state, l, dpr, browser) {
  const c = canvas.getContext('2d')
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, canvas.width, canvas.height)
  const s = l.scale * dpr
  c.setTransform(s, 0, 0, s, l.left * dpr, l.top * dpr)
  c.imageSmoothingEnabled = true
  c.save()
  c.translate(0, l.y)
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
  if (state.frame === 2) {
    // Only the contact area is pre-rendered. No HUD or controls from the concept.
    c.drawImage(images.bite, 0, 250, WIDTH, 978, 0, 250, WIDTH, 978)
  } else if (state.frame === 1) {
    waitingItem(c, images.items, state.item)
  }
  meter(c, [0, 12, 87][state.frame])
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
  return { frame: 2, item: 0, clean: false }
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
    return ['back', 'clean', 'next'][button] || null
  }
  if (y > 242 && y < 1228) return 'cycle'
  return null
}

function change(state, action) {
  if (state.clean || action === 'clean') {
    state.clean = !state.clean
  } else if (typeof action === 'number') {
    state.item = action
    state.frame = 1
  } else if (action === 'back') {
    state.frame = 0
  } else if (action === 'next') {
    state.frame = state.item === 0 ? 2 : 1
  } else if (action === 'cycle') {
    state.frame = (state.frame + 1) % (state.item === 0 ? 3 : 2)
  }
}

function mount(canvas, createImage, prefix, browser = false) {
  const state = initialState()
  const images = {}
  let l, dpr, ready = false
  function draw() {
    if (l && ready) render(canvas, images, state, l, dpr, browser)
  }
  function resize(width, height, ratio, top, bottom) {
    l = layout(width, height, top, bottom)
    dpr = Math.min(ratio || 1, 3, 1.25 / l.scale)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    draw()
  }
  function activate(action) {
    if (!ready || (action == null && !state.clean)) return
    change(state, action)
    draw()
  }
  const loaded = Promise.all(Object.keys(ASSETS).map(key => new Promise((resolve, reject) => {
    const image = images[key] = createImage()
    image.onload = resolve
    image.onerror = () => reject(new Error('无法加载 ' + ASSETS[key]))
    image.src = prefix + ASSETS[key]
  }))).then(() => { ready = true; draw() })
  return { resize, loaded, activate, tap(x, y) { activate(actionAt(l, x, y, browser)) } }
}

if (typeof module !== 'undefined') module.exports = { mount, change, actionAt, initialState, layout }

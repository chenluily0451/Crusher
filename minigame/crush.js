// Coordinates are in the machine's native 941 × 1672 space. The two shafts
// share an angle, with opposite winding. Positive depth faces the player.
const Crusher = (() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
  const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
  const gravity = 2380
  const pitch = Math.PI / 2
  const hubs = [119, 218, 317, 416, 515, 614, 713, 812]
  const phase = (a, i) => a + i * 0.46
  const tooth = (a, i) => Math.round(phase(a, i) / pitch) * pitch - phase(a, i)
  const tipX = (i, a) => hubs[i] + (470 - hubs[i]) * 0.09 * Math.cos(tooth(a,i))

  function machine() {
    return { angle: 0, load: 0, pieces: [], tray: [], shake: 0, fruit: null, speed: 1 }
  }

  function drop(m, x, y = 265, random = Math.random) {
    const r = 186 + random() * 29
    m.fruit = {
      x: clamp(x, 312, 629), y: clamp(y, 120, 600 - r), r,
      vx: (random() - 0.5) * 110, vy: 0, spin: random() * 0.64 - 0.32,
      roll: random() * 0.46 - 0.23, stage: 'fall', bounced: false,
      t: 0, stress: 0, split: 0, random, cracks: []
    }
    m.tray = m.tray.slice(-18)
  }

  function grip(f, a) {
    // Score the actual tips under the lower arc. Their rotation changes
    // which one catches first even for two drops at the same x.
    let best = Infinity
    for (let i = 0; i < hubs.length; i++) {
      const dx = tipX(i, a) - f.x
      const score = dx * dx / (2 * f.r) + 76 * (1 - Math.cos(tooth(a, i)))
      if (score < best) {
        best = score
        f.blade = i
        f.contact = tipX(i, a)
      }
    }
    f.stage = 'grip'
    f.startX = f.x
    f.startY = f.y
    f.t = 0
    f.burstTime = 0.89 + f.random() * 0.39
    f.cracks = []
    const offset = (f.contact - f.x) / f.r
    const lean = -offset * 0.7 + f.random() * 0.74 - 0.37
    const bend = f.random() * 0.55 - 0.275
    f.bias = f.random() * 0.8 - 0.4
    for (let i = 0; i < 26; i++) {
      const u = i / 25
      const v = offset + lean * u * 2 + bend * Math.sin(Math.PI*u) + (f.random() - 0.5) * 0.18
      f.cracks.push([v, 1.03 - 2.1 * u])
    }
  }

  function emit(m, f, count, big) {
    const rnd = f.random
    for (let i = 0; i < count; i++) {
      const side = rnd() < 0.5 ? -1 : 1
      const type = i % 13 === 0 ? 1 : i % 11 === 3 ? 2 : i % 5 === 2 ? 3 : i % 7 === 4 ? 4 : 0
      const size = type === 0 ? 3 + rnd() * 10 : type === 4 ? 9 + rnd() * 7 :
        (type === 3 ? 16 + rnd() * 39 : 42 + rnd() * 56) * (big ? 1 : 0.65)
      const speed = (big ? 1 : 0.6) * (type === 1 || type === 2 ? 0.65 : 1)
      m.pieces.push({
        x: f.contact + (rnd() - 0.5) * f.r * (big ? 0.55 : 1.3),
        y: big ? f.y + rnd() * 68 : 720 + rnd() * 100,
        vx: side * (120 + rnd() * 750) * speed + (f.x - f.contact) * 2,
        vy: -(250 + rnd() * 1100) * speed, size, type,
        spin: (rnd() - 0.5) * 17, angle: rnd() * 6, age: 0, bounces: 0,
        floor: 764 + rnd() * 95, out: rnd() < 0.42, life: 0.47 + rnd() * 0.52
      })
    }
  }

  function debris(m, dt) {
    let n = 0
    for (const p of m.pieces) {
      p.age += dt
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
    m.angle += dt * (1.63 - m.load * 0.012)
    m.shake *= Math.exp(-12 * dt)
    let load = 0
    if (f) {
      f.t += dt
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
          } else grip(f, m.angle)
        }
        if (f.bounced) load = 19
      } else if (f.stage === 'grip') {
        const u = f.t / f.burstTime
        f.stress = smooth(u)
        f.x = f.startX + (f.contact - f.startX) * f.stress * 0.48
        f.y = f.startY + 118 * f.stress + 3 * Math.sin(34 * f.t)
        f.roll *= Math.exp(-5 * dt)
        load = 24 + f.stress * 72
        if (u > 0.48 && !f.cracked) {
          f.cracked = true
          cue('crack')
          m.shake = 2
        }
        if (u >= 1) {
          f.stage = 'rip'
          f.t = 0
          f.release = 0
          m.shake = 10
          emit(m, f, 117, true)
          cue('burst')
        }
      } else {
        f.split = smooth(f.t / 0.92)
        f.y = f.startY + 118 + 424 * (f.t / 1.31) ** 1.6
        load = 84 - 51 * f.split + 7 * Math.sin(f.t * 23)
        if (f.t >= f.release && f.t < 1.14) {
          f.release += 0.11 + 0.09 * f.random()
          emit(m, f, 15, false)
          cue('chew')
        }
        if (f.t >= 1.32) m.fruit = null
      }
    }
    m.load += (load - m.load) * (1 - Math.exp(-dt * 7))
    debris(m, dt)
  }

  function advance(m, dt, cue = () => {}) {
    if (!m.speed) return
    const steps = Math.ceil(dt * m.speed * 120)
    for (let i = 0; i < steps; i++) step(m, dt * m.speed / steps, cue)
  }
  return { machine, drop, advance, hubs, phase, clamp, smooth }
})()
if (typeof module !== 'undefined') module.exports = Crusher

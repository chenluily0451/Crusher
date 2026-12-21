const { test } = require('node:test')
const assert = require('node:assert/strict')
const { change, layout, initialState, actionAt } = require('../minigame/scene')

test('initial bite, empty hopper, staged watermelon, then bite again', () => {
  const s = initialState()
  assert.equal(s.frame, 2)
  for (const next of [0, 1, 2]) {
    change(s, 'cycle')
    assert.equal(s.frame, next)
  }
  change(s, 'clean')
  change(s, 'back')
  assert.deepEqual(s, initialState())
})

test('only watermelon has a crushed frame', () => {
  const s = initialState()
  for (let n = 0; n < 6; n++) {
    change(s, n)
    assert.equal(s.frame, 1)
    change(s, 'back')
    assert.equal(s.frame, 0)
    change(s, 'next')
    assert.equal(s.frame, n === 0 ? 2 : 1)
    assert.equal(s.item, n)
  }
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
    for (let i = 0; i < 3; i++) assert.equal(at(599 + i*115, l.y + 1316), ['back', 'clean', 'next'][i])
    assert.equal(at(800,58), null)
  })
}

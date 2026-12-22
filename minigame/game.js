const { mount } = require('./scene.js')
const screen = wx.createCanvas()
const sound = require('./sound.js')(() => wx.createWebAudioContext && wx.createWebAudioContext())
const preview = mount(screen, () => wx.createImage(), 'assets/', false, sound.cue)

function resize() {
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const { windowWidth, windowHeight, pixelRatio, safeArea } = info
  const menu = wx.getMenuButtonBoundingClientRect()
  const inset = Math.max(safeArea ? safeArea.top : 0, menu.top - windowWidth * 26 / 941)
  preview.resize(windowWidth, windowHeight, pixelRatio, inset,
    safeArea ? Math.max(0, windowHeight - safeArea.bottom) : 0)
}
resize()
wx.onWindowResize(resize)
function positions(event,action) {
  for(const t of event.changedTouches||event.touches||[]) action(t.clientX,t.clientY,t.identifier)
}
function release(event,cancel) {
  if(!event || !event.changedTouches) return cancel?preview.cancelAll():preview.up()
  for(const t of event.changedTouches) preview.up(cancel,t.identifier)
}
wx.onTouchStart(event => {
  sound.unlock()
  positions(event,preview.down)
})
wx.onTouchMove(event => positions(event,preview.move))
wx.onTouchEnd(event => release(event,false))
wx.onTouchCancel(event => release(event,true))
wx.onHide(() => preview.visibility(false))
wx.onShow(() => preview.visibility(true))
preview.loaded.catch(error => wx.showModal({ title: '加载失败', content: error.message, showCancel: false }))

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
wx.onTouchStart(({ touches }) => {
  sound.unlock()
  if (touches.length) preview.down(touches[0].clientX, touches[0].clientY)
})
wx.onTouchMove(({ touches }) => {
  if (touches.length) preview.move(touches[0].clientX, touches[0].clientY)
})
wx.onTouchEnd(() => preview.up())
wx.onTouchCancel(() => preview.up(true))
wx.onHide(() => preview.visibility(false))
wx.onShow(() => preview.visibility(true))
preview.loaded.catch(error => wx.showModal({ title: '加载失败', content: error.message, showCancel: false }))

// Project a four-lobed steel cutter around the x axis. The rim is built
// from front-facing facets, with a short bevel ahead of every hooked lip.
const Rollers = (() => {
  const profile = [[0,null],[0.07,139],[0.18,135],[0.35,128],[0.55,121],
    [0.76,116],[0.98,111],[1.2,106],[1.42,101],[1.62,100],[1.55,135]]
  function grad(c, y, h, colors) {
    const g = c.createLinearGradient(0,y,0,y+h)
    colors.forEach((s,i) => g.addColorStop(i/(colors.length-1),s))
    return g
  }
  function wheel(c, image, x, a, sign, engine) {
    const points = []
    const skew = engine.skew(x)
    for (let i = 0; i < 4; i++) {
      for (const [t, radius] of profile) {
        const r = radius ?? engine.tipRadius
        const angle = a - i * Math.PI / 2 - t
        const z = r * Math.cos(angle)
        points.push({x: x + skew * z, y: sign * r * Math.sin(angle), z})
      }
    }
    const half = 30
    const side = skew > 0 ? -half : half
    c.beginPath()
    for (const p of points) c.lineTo(p.x+side,p.y)
    c.closePath()
    c.fillStyle = grad(c,-138,276,['#7d7068','#322b29','#120f10','#413634','#100c0a'])
    c.fill()
    c.save()
    c.clip()
    c.globalAlpha=0.36
    c.drawImage(image,185,650,57,197,x+side-48,-139,96,278)
    c.globalAlpha=1
    c.translate(x+side,0)
    c.scale(skew,sign)
    for (const radius of [69,76,94]) {
      c.beginPath()
      c.arc(0,0,radius,0,Math.PI*2)
      c.strokeStyle=radius===76?'#8e8073':'#241c17'
      c.lineWidth=3
      c.stroke()
    }
    for (let j=0;j<8;j++) {
      const angle=a+j*Math.PI/4
      c.beginPath()
      c.arc(Math.cos(angle)*86,Math.sin(angle)*86,6,0,Math.PI*2)
      c.fillStyle='#150f0d'
      c.fill()
      c.strokeStyle='#a29284'
      c.lineWidth=1.5
      c.stroke()
    }
    c.restore()
    c.strokeStyle = '#a28d78'
    c.lineWidth = 1
    c.stroke()
    // Back to front to resolve the small undercut on each hook.
    const bands = []
    for (let j=0; j<points.length; j++) {
      const p=points[j], q=points[(j+1)%points.length]
      const dy=(p.y-q.y)*sign, dz=p.z-q.z
      if (dy <= 0) continue
      const len=Math.hypot(dy,dz)
      const light = (dy*0.87 + dz*0.49*sign)/len
      bands.push({p,q,depth:p.z+q.z,light,lip:j%profile.length===0,uv:j%profile.length})
    }
    bands.sort((a,b)=>a.depth-b.depth)
    for (const {p,q,light,lip,uv} of bands) {
      const high = sign > 0 ? q : p, low = sign > 0 ? p : q
      const h=low.y-high.y
      const spec=Math.pow(Math.max(0,light),18)
      const luminance = 0.14 + Math.max(0,light)*0.54 + spec*0.53
      c.save()
      c.transform(1,0,(low.x-high.x)/h,1,high.x-half,high.y)
      // Use the existing machined steel as albedo, with lighting driven by surface normals.
      c.drawImage(image, 85, 864 + (sign>0 ? 10-uv : uv)*9, 39, 10, 0,0,60,h+0.8)
      c.fillStyle = luminance > 1 ? 'rgba(255,251,245,'+(luminance-1)+')' :
        'rgba(16,13,12,'+(1-luminance)+')'
      c.fillRect(0,0,60,h+0.7)
      c.fillStyle = 'rgba(255,235,215,.55)'
      c.fillRect(1,0,1.8,h+0.6)
      c.fillRect(58,0,1,h+0.6)
      if (lip) c.fillRect(0,0,60,3)
      c.restore()
    }
  }
  function draw(c, img, m, front, engine) {
    c.save()
    c.beginPath()
    c.moveTo(89,602)
    c.lineTo(853,602)
    c.lineTo(920,1031)
    c.lineTo(828,1031)
    c.lineTo(790,1115)
    c.lineTo(151,1115)
    c.lineTo(107,1031)
    c.lineTo(22,1031)
    c.closePath()
    c.clip()
    if (!front) {
      c.fillStyle = '#0d0908'
      c.fillRect(20,644,901,471)
      c.drawImage(img, 0,599,941,25,0,624,941,21)
    }
    c.translate(0,front?963:engine.rearY)
    c.fillStyle = grad(c,-72,144,['#120e0e','#41342d','#aa9c94','#514440','#231915','#110e0c','#0a0908'])
    c.fillRect(20,-72,901,144)
    for(let i=0;i<9;i++) {
      const x=68+99*i+(front?(i-4)*11:0)
      c.drawImage(img,151,704,22,122,x-12,-61,26,122)
      c.fillStyle='rgba(10,6,4,.32)'
      c.fillRect(x-12,-61,26,122)
    }
    const order=[3,4,2,5,1,6,0,7]
    for (const i of order) {
      const x=engine.hubs[i]+(front ? (i-3.5)*11 : 0)
      wheel(c,img,x,engine.phase(m.angle,i)+(front?0.86:0),front?-1:1,engine)
    }
    c.restore()
  }
  // Only the biting lip crosses the near surface of the melon. Render the
  // same wheel through this narrow opening so its highlight stays aligned.
  function lip(c, img, m, engine, bite) {
    const progress = m.angle - bite.angle
    const depth = 43 * engine.smooth(progress / 0.12) * engine.smooth((0.5-progress)/0.12)
    if (depth < 0.5) return
    const i = bite.blade
    const a = bite.theta + progress
    const x = engine.hubs[i]
    const tx = x + engine.skew(x)*engine.tipRadius*Math.cos(a)
    const ty = engine.rearY + engine.tipRadius*Math.sin(a)
    c.save()
    c.beginPath()
    // The lip must remain connected to its shank below the opening.
    const width = 29 * engine.smooth(progress / 0.1) * engine.smooth((0.5-progress)/0.12)
    c.moveTo(tx-width,ty-depth+5)
    c.lineTo(tx-width*0.8,ty-depth)
    c.lineTo(tx+width,ty-depth+2)
    c.lineTo(tx+width,ty)
    c.lineTo(x+width,engine.rearY+108)
    c.lineTo(x-width,engine.rearY+108)
    c.lineTo(tx-width,ty)
    c.closePath()
    c.clip()
    c.translate(0,engine.rearY)
    wheel(c,img,x,engine.phase(m.angle,i),1,engine)
    c.restore()
  }
  return {draw,lip}
})()
if (typeof module !== 'undefined') module.exports = Rollers

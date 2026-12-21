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
        const r = radius == null ? engine.tipRadius : radius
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
    return points
  }
  // Wet material is bound to a rim facet. Interpolate the very same mesh
  // vertices as the steel, so marks foreshorten and disappear behind the axle.
  function coating(c, pulp, m, front, i, phase, vertices) {
    const sign = front ? -1 : 1
    const pitch = Math.PI/2
    for (const mark of m.coating) {
      if(mark.blade!==i || mark.front!==front) continue
      const a = m.angle+mark.local
      const facing=Math.cos(a)
      if (facing<=0) continue
      const turn = ((phase-mark.local) % (Math.PI*2) + Math.PI*2) % (Math.PI*2)
      const index = Math.floor(turn/pitch)*profile.length
      const t=turn%pitch
      let j=0
      while (j<profile.length-3 && profile[j+1][0]<t) j++
      const p=vertices[index+j], q=vertices[index+j+1]
      const u=(t-profile[j][0])/(profile[j+1][0]-profile[j][0])
      const x=p.x+(q.x-p.x)*u, y=p.y+(q.y-p.y)*u
      const travel=m.angle-mark.born
      const body=0.44+0.56*Math.exp(-travel*0.14)
      const r=mark.radius*body
      c.save()
      c.translate(x,y)
      const slope=(q.x-p.x)/(q.y-p.y||1)
      c.transform(1,0,Math.max(-0.5,Math.min(0.5,slope))*sign*facing,sign*facing,0,0)
      c.globalAlpha=Math.min(1,facing*4)*Math.min(1,travel*8)*mark.wet
      c.beginPath()
      c.rect(-29,-65,58,130)
      c.clip()
      c.translate(mark.across,0)
      c.scale(1,mark.stretch)
      if(mark.paste) {
        c.lineCap='round'
        c.beginPath()
        c.moveTo(-r*0.4,-r*1.9)
        c.bezierCurveTo(r*1.3,-r,-r,0,r*0.23,r)
        for(const [width,color] of [[1.45,'#7596a2'],[1.3,'#fcfffe'],[0.45,'#33b7d8']]) {
          c.lineWidth=r*width
          c.strokeStyle=color
          c.stroke()
        }
        c.restore()
        continue
      }
      // Translucent film dragged in the direction of travel, with ragged margins.
      c.beginPath()
      c.moveTo(-r*0.93,0)
      c.quadraticCurveTo(-r*1.3,-r*1.4,-r*0.25,-r*2.6)
      c.lineTo(r*0.24,-r*1.48)
      c.quadraticCurveTo(r*1.22,-r*1.7,r,0)
      c.quadraticCurveTo(r*0.22,r*1.7,-r*0.93,0)
      c.fillStyle=mark.liquid?'rgba(175,32,27,.56)':'rgba(127,10,12,.78)'
      c.fill()
      c.beginPath()
      c.moveTo(r*0.54,0)
      c.quadraticCurveTo(r*0.62,-r,r*mark.tilt,-r*3.7)
      c.lineWidth=Math.max(1,r*0.25)
      c.strokeStyle='rgba(157,24,21,.47)'
      c.stroke()
      c.beginPath()
      c.moveTo(-r*0.87,0)
      c.quadraticCurveTo(-r,-r*1.25,-r*0.37,-r*2.18)
      c.strokeStyle='rgba(255,182,143,.58)'
      c.lineWidth=1.6
      c.stroke()
      if (!mark.liquid) {
        const cell=pulp.width/2
        c.save()
        c.rotate(mark.tilt)
        c.drawImage(pulp,cell,cell,cell,cell,-r,-r*1.75,r*2,r*2.65)
        c.drawImage(pulp,cell,cell,cell,cell,r*0.06,-r*2.1,r*0.84,r*1.3)
        c.restore()
      }
      for(const speck of mark.flecks){
        const s=speck.size*body
        c.beginPath()
        c.arc(speck.x,speck.y,s,0,Math.PI*2)
        c.fillStyle='rgba(189,37,28,.85)'
        c.fill()
        c.fillStyle='#ffc4a9'
        c.fillRect(speck.x-s*0.5,speck.y-sign*s*0.53,s*0.66,1.5)
      }
      c.restore()
    }
  }

  function draw(c, img, m, front, engine, pulp) {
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
      const phase=engine.phase(0,i)+(front?0.86:0)
      const mesh=wheel(c,img,x,m.angle+phase,front?-1:1,engine)
      coating(c,pulp,m,front,i,phase,mesh)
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

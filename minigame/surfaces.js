// Draw the undamaged surface and released pieces in the same material
// coordinates. All reflections and sparks are evaluated in screen space.
const Surfaces = (() => {
  const edges=['','#e2f7ff','#c5c9cd','#f59b55','#d6e4ec']
  const backs=['','#77a9cb','#222633','#30221e','#adb6c2']
  function polygon(c,points) {
    c.moveTo(points[0][0],points[0][1])
    for(let k=1;k<points.length;k++) c.lineTo(points[k][0],points[k][1])
    c.closePath()
  }
  function line(c,color,w) {
    c.strokeStyle=color
    c.lineWidth=w
    c.stroke()
  }
  function disc(c,x,y,r,color) {
    c.beginPath()
    c.arc(x,y,r,0,Math.PI*2)
    c.fillStyle=color
    c.fill()
  }
  function cracks(c,f) {
    c.save()
    c.beginPath()
    polygon(c,f.hull)
    c.clip()
    for(const scar of f.scars) {
      const {x,y,rays}=scar
      const extent=Math.min(7,1+Math.floor(scar.age*33))
      c.beginPath()
      for(let i=0;i<rays.length;i++) {
        c.moveTo(x,y)
        for(let k=0;k<extent;k++) {
          const [u,v]=rays[i][k]
          c.lineTo(u,v)
          if(k===2||k===4) {
            const b=rays[(i+1)%rays.length][k-1]
            c.lineTo((u+b[0])*0.5+3,(v+b[1])*0.5-3)
            if(f.item===2) c.lineTo(b[0],b[1])
            c.moveTo(u,v)
          }
        }
      }
      line(c,'rgba(15,47,62,.58)',3.3)
      line(c,'rgba(228,251,255,.92)',1.55)
      disc(c,x,y,8,'rgba(214,247,255,.79)')
      disc(c,x,y,4,'#323a45')
    }
    c.restore()
  }

  function board(c,w) {
    c.save()
    c.scale(w/64,w/64)
    c.fillStyle='#122524'
    c.fillRect(-31,-18,63,39)
    c.fillStyle='#27695c'
    c.fillRect(-31,-19,62,37)
    c.fillStyle='#e1bf69'
    for(let i=0;i<10;i++) c.fillRect(-26+i*5.6,13,3,5)
    for(let i=0;i<5;i++) {
      c.fillRect(-29,-14+i*5,23,1)
      c.fillRect(12,-16+i*5,13,1)
    }
    for(const [x,y,z] of [[-13,-12,21],[12,-4,11],[-26,-8,8]]) {
      c.fillStyle='#091219'
      c.fillRect(x,y,z,z)
      c.fillStyle='#4e5457'
      c.fillRect(x+1,y,z-1,1.5)
    }
    disc(c,25,-13,3,'#edddad')
    disc(c,25,-13,1.7,'#132024')
    c.restore()
  }

  function detail(c,f) {
    if(f.item===1||f.item===2) cracks(c,f)
    if(f.item===2 && f.fault) {
      c.save()
      c.scale(f.size/512,f.size/512)
      c.rotate(0.44)
      c.beginPath()
      polygon(c,[[-72,-20],[-50,-54],[6,-26],[40,-56],[89,-6],[62,52],[20,73],[-40,49],[-78,90]])
      c.fillStyle='#090e15'
      c.fill()
      line(c,'#b3c1c4',4)
      c.clip()
      c.fillStyle='#83532b'
      c.fillRect(-63,-70,14,164)
      board(c,126)
      if(f.flash>0.025) {
        c.globalAlpha=f.flash
        const g=c.createRadialGradient(16,-8,2,16,-8,116)
        g.addColorStop(0,'#fff')
        g.addColorStop(0.3,'#7fffff')
        g.addColorStop(1,'rgba(0,98,255,0)')
        c.fillStyle=g
        c.fillRect(-115,-115,230,230)
      }
      c.restore()
    }
    if(f.item===3 && f.compression>0.12) {
      c.save()
      c.globalAlpha=Math.min(0.82,f.compression)
      for(let i=0;i<f.shell.length;i++) {
        const depth=f.shell[i].depth
        if(depth<5) continue
        const [x,y]=f.hull[i]
        const u=x*(1-depth/f.r),v=y*(1-depth/f.r)
        const shade=c.createRadialGradient(u,v,0,u,v,depth+15)
        shade.addColorStop(0,'#120803')
        shade.addColorStop(1,'rgba(46,18,4,0)')
        disc(c,u,v,depth+15,shade)
      }
      c.restore()
    }
    if(f.item===4) {
      c.save()
      c.scale(f.size/512,f.size/512)
      c.rotate(0.77)
      c.globalAlpha=f.pressure*0.63
      for(let j=0;j<7;j++) {
        const y=-217+41*j
        c.beginPath()
        c.moveTo(-65,y)
        c.quadraticCurveTo(0,y+26*Math.sin(4*j),67,y-8)
        line(c,'rgba(24,42,63,.69)',7)
        line(c,'#fcffff',2.4)
      }
      c.restore()
      if(f.open && f.event==='side') {
        disc(c,34,-100,17,'#4b5c6d')
        disc(c,34,-100,12,'#d5f8ff')
      }
    }
  }

  function body(c,sheet,f,sprite) {
    c.save()
    c.translate(f.x,f.y)
    c.scale(f.sx,f.sy)
    c.rotate(f.angle)
    if(f.shell) {
      c.beginPath()
      polygon(c,f.hull.map(([x,y],i)=>{
        const scale=1-f.shell[i].depth/f.r
        return [x*scale,y*scale]
      }))
      c.clip()
    }
    if(f.item===1) {
      // Exclude the puddle printed underneath the ice in the inventory sheet.
      c.beginPath()
      polygon(c,f.hull)
      c.clip()
    }
    if(!f.loose && !f.bend && !(f.open && f.item===4)) {
      sprite(c,sheet,f.item,0,0,f.size)
      detail(c,f)
    } else {
      // Draw one clipped batch per rigid section instead of re-drawing
      // the entire atlas for every cell. A snapped phone has two frames.
      const sections=f.bend ? [0,1] : [0]
      for(const section of sections) {
        c.save()
        if(section) c.rotate(f.bend)
        c.beginPath()
        for(const cell of f.cells) {
          if(cell.free|| (f.bend && Number(cell.y>0)!==section)) continue
          polygon(c,cell.poly)
        }
        c.clip()
        if(f.open && f.item===4 && f.event!=='side') {
          c.save()
          c.rotate(0.77)
          c.beginPath()
          c.rect(-300,-300,600,300+179*f.size/512)
          c.restore()
          c.clip()
        }
        sprite(c,sheet,f.item,0,0,f.size)
        detail(c,f)
        for(const cell of f.cells) {
          if(cell.free||cell.stress<0.18) continue
          c.beginPath()
          polygon(c,cell.poly)
          c.globalAlpha=Math.min(1,cell.stress)
          line(c,edges[f.item],2.7)
        }
        c.restore()
      }
    }
    c.restore()
  }

  function strands(c,effects) {
    if(!effects.some(p=>p.kind==='paste')) return
    c.save()
    c.beginPath()
    c.lineCap='round'
    for(const p of effects) {
      if(p.kind!=='paste') continue
      const q=p.previous
      c.moveTo(p.x,p.y)
      c.lineTo(q?q.x:p.x+0.1,q?q.y:p.y)
    }
    line(c,'rgba(24,65,85,.56)',23)
    line(c,'#afcccf',21)
    line(c,'#f6ffff',17)
    line(c,'#19a9ca',7)
    line(c,'#79deeb',2)
    c.restore()
  }

  function effect(c,sheet,p,sprite) {
    if(p.kind==='paste') return
    c.save()
    c.translate(p.x,p.y)
    if(p.scale) c.scale(p.scale,p.scale)
    if(p.squeeze) c.scale(1,p.squeeze)
    const r=p.size
    if(p.kind==='spark') {
      c.globalAlpha=Math.max(0,1-p.age/p.life)
      c.beginPath()
      c.moveTo(0,0)
      c.lineTo(-p.vx*0.046,-p.vy*0.046)
      line(c,'rgba(255,92,12,.79)',5)
      line(c,'#ffdc62',2)
      disc(c,0,0,2.6,'#fffac6')
    } else if(p.kind==='smoke'||p.kind==='dust') {
      const radius=r*(0.42+1.65*p.age)
      const g=c.createRadialGradient(0,0,0,0,0,radius)
      g.addColorStop(0,p.kind==='dust'?'rgba(232,213,187,.58)':'rgba(186,192,196,.53)')
      g.addColorStop(1,'rgba(104,105,116,0)')
      c.globalAlpha=Math.max(0,1-p.age/p.life)
      c.fillStyle=g
      c.fillRect(-radius,-radius,2*radius,2*radius)
    } else {
      c.rotate(p.angle)
      if(p.kind==='fragment') {
        const face=Math.cos(p.flip*p.age)
        c.scale(p.sx,p.sy*Math.max(0.13,Math.abs(face)))
        c.translate(-p.cell.x,-p.cell.y)
        c.beginPath()
        polygon(c,p.cell.poly)
        c.fillStyle=backs[p.item]
        c.fill()
        line(c,edges[p.item],3.4)
        c.clip()
        if(face>0||p.item===1) sprite(c,sheet,p.item,0,0,p.sheetSize)
        else if(p.item===2) {
          c.translate(p.cell.x,p.cell.y)
          board(c,p.size*1.25)
        }
      } else if(p.kind==='board') board(c,r)
      else if(p.kind==='cap') {
        c.fillStyle='#d6d9e3'
        c.fillRect(-r/2,-r*0.33,r,r*0.7)
        c.fillStyle='#fff'
        for(let i=1;i<12;i++) c.fillRect(-r/2+i*r/12,-r*0.33,2,r*0.65)
      } else {
        c.beginPath()
        polygon(c,[[-r*0.6,-r*0.25],[r*0.8,-r*0.43],[r*0.25,r*0.49],[-r*0.44,r*0.28]])
        c.fillStyle=p.kind==='ice'?'rgba(151,211,255,.71)':'rgba(57,76,95,.93)'
        c.fill()
        line(c,'rgba(235,252,255,.94)',1.7)
        c.beginPath()
        c.moveTo(-r*0.55,-r*0.25)
        c.lineTo(r*0.25,r*0.49)
        line(c,'#fff',1.5)
      }
    }
    c.restore()
  }
  return {body,effect,strands}
})()
if(typeof module!=='undefined') module.exports=Surfaces

// Contact solver in the same screen-space plane as the cutters. One proxy
// per intact body, or per surviving melon half. Debris is handled separately.
const Contacts = (() => {
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
  const softness=[0.11,0,0,0.36,0.31,0]
  const ring=Array.from({length:20},(_,i)=>[Math.cos(i*Math.PI/10),Math.sin(i*Math.PI/10)])

  function convex(points) {
    points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    const hull=[]
    function add(p,base) {
      while(hull.length>base+1) {
        const a=hull[hull.length-2],b=hull[hull.length-1]
        if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0])) break
        hull.pop()
      }
      hull.push(p)
    }
    for(const p of points) add(p,0)
    const base=hull.length-1
    for(let i=points.length-2;i>=0;i--) add(points[i],base)
    hull.pop()
    return hull
  }

  function outline(f) {
    if(!f.item) {
      if(!f.columns) return ring.map(([x,y])=>[x*f.r,y*f.r])
      const points=[]
      for(let i=0;i<f.columns.length;i+=4) {
        const {x,rim,pulp}=f.columns[i]
        if(pulp<=-rim || f.y-rim>844) continue
        const u=f.side*x<0?x*f.open:x
        points.push([u,-rim],[u,Math.min(pulp,844-f.y)])
      }
      return convex(points)
    }
    function project([x,y],a) {
      const c=Math.cos(a),s=Math.sin(a)
      return [(x*c-y*s)*f.sx,(x*s+y*c)*f.sy]
    }
    if(!f.loose && !f.bend) return f.hull.map(p=>project(p,f.angle))
    const points=[]
    for(const cell of f.cells) {
      if(cell.free) continue
      const angle=f.angle+(cell.y>0?f.bend:0)
      for(const p of cell.poly) points.push(project(p,angle))
    }
    return convex(points)
  }

  // Normal compression with a smaller expansion across the contact plane.
  function strain(f) {
    const d=f.squeezeDepth||0,x=f.normalX||0,y=f.normalY||0
    return [1+d*(0.32-1.32*x*x),-1.32*d*x*y,1+d*(0.32-1.32*y*y)]
  }

  function proxy(f,owner) {
    const [a,b,c]=strain(f)
    const points=outline(f).map(([x,y])=>[a*x+b*y,b*x+c*y])
    if(points.length<3) return null
    const mass=f.profile?f.profile.mass:f.side?1.45:3.1
    const free=f.stage==='fall'&&!f.release
    const inv=1/mass
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    return {f,owner,points,free,inv,rot:free?inv/(0.55*f.r*f.r):0,
      left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)}
  }
  function proxies(m) {
    const all=[]
    for(const owner of m.bodies) {
      if(owner.held || (owner.release && owner.y<320)) continue
      for(const f of owner.halves||[owner]) {
        if(f.stage==='gone') continue
        const body=proxy(f,owner)
        if(body) all.push(body)
      }
    }
    return all
  }

  // Separating axis test. Keep the smallest translation and the contact
  // tangent interval so off-centre impacts apply angular impulse.
  function collision(a,b) {
    const dx=b.f.x-a.f.x,dy=b.f.y-a.f.y
    if(dx+b.left>=a.right||dx+b.right<=a.left||dy+b.top>=a.bottom||dy+b.bottom<=a.top) return
    let depth=Infinity,nx,ny
    for(const {points} of [a,b]) {
      let prev=points[points.length-1]
      for(const p of points) {
        const u=p[1]-prev[1],v=prev[0]-p[0]
        prev=p
        const len=Math.hypot(u,v)
        if(len<0.001) continue
        const x=u/len,y=v/len
        let lo=Infinity,hi=-Infinity,min=Infinity,max=-Infinity
        for(const q of a.points) {
          const d=q[0]*x+q[1]*y
          lo=Math.min(lo,d);hi=Math.max(hi,d)
        }
        const offset=dx*x+dy*y
        for(const q of b.points) {
          const d=q[0]*x+q[1]*y+offset
          min=Math.min(min,d);max=Math.max(max,d)
        }
        if(hi<=min||max<=lo) return
        if(hi-min<depth) {depth=hi-min;nx=x;ny=y}
        if(max-lo<depth) {depth=max-lo;nx=-x;ny=-y}
      }
    }
    if(!Number.isFinite(depth)) return
    function support(body,sign) {
      let best=-Infinity,x=0,y=0,count=0
      for(const p of body.points) {
        const d=sign*(nx*p[0]+ny*p[1])
        if(d>best+1) {best=d;x=0;y=0;count=0}
        if(d>=best-1) {x+=p[0];y+=p[1];count++}
      }
      return [body.f.x+x/count,body.f.y+y/count]
    }
    const pa=support(a,1),pb=support(b,-1)
    return {depth,nx,ny,x:(pa[0]+pb[0])/2,y:(pa[1]+pb[1])/2}
  }

  function walls(p) {
    const f=p.f
    const x=clamp(f.x,64-p.left,877-p.right)
    if((x-f.x)*f.vx<0) f.vx*=-0.35
    f.x=x
  }

  function place(m,f) {
    if(m.bodies.length===1) return
    const bodies=proxies(m),target=bodies.find(p=>p.f===f)
    if(!target) return
    // Place at the nearest open point above the requested drop, with a small
    // sideways bias to prevent perfectly vertical stacks balancing forever.
    const x=f.x,y=f.y
    let score=Infinity,bestX=x,bestY=y
    for(const shift of [0,-72,72,-144,144,-228,228,-330,330,-440,440]) {
      f.x=x+shift
      walls(target)
      f.y=y
      // Sweep upwards in small steps. A tilted phone can occupy gaps
      // that would look full if we only used its axis-aligned bounds.
      while(f.y>10 && bodies.some(other=>other!==target && collision(target,other))) f.y-=16
      const overlap=bodies.reduce((sum,other)=>{
        if(other===target) return sum
        const h=collision(target,other)
        return sum+(h?h.depth:0)
      },0)
      const cost=Math.abs(f.x-x)*0.55+y-f.y+overlap*3+Math.max(0,130-f.y)*2
      if(cost<score) {score=cost;bestX=f.x;bestY=f.y}
      if(!score) break
    }
    f.x=bestX; f.y=bestY
    if(bestY<y) f.vx+=bestX<470?55:-55
  }

  function press(p,nx,ny,strength) {
    const f=p.f
    f.press=Math.max(f.press||0,strength)
    if(!softness[f.item||0]) return
    if((f.squeezeDepth||0)<softness[f.item||0]*strength) {
      f.normalX=nx; f.normalY=ny
    }
    f.squeezeDepth=Math.max(f.squeezeDepth||0,softness[f.item||0]*strength)
  }

  function resolve(a,b,h,dt,impact) {
    const {nx,ny,x,y,depth}=h
    const fa=a.f,fb=b.f
    // A blade can hold an item vertically, but it can still slide along the axle.
    const ax=a.inv*(a.free?1:0.22),bx=b.inv*(b.free?1:0.22)
    const ay=a.free?a.inv:0,by=b.free?b.inv:0
    const mobility=(ax+bx)*nx*nx+(ay+by)*ny*ny
    const correction=Math.max(0,depth-0.6)*0.81/Math.max(0.15*(ax+bx),mobility)
    fa.x-=nx*correction*ax; fa.y-=ny*correction*ay
    fb.x+=nx*correction*bx; fb.y+=ny*correction*by
    const ra=x-fa.x,sa=y-fa.y,rb=x-fb.x,sb=y-fb.y
    const va=a.free?fa.spin:0,vb=b.free?fb.spin:0
    const vx=(fb.vx||0)-vb*sb-(fa.vx||0)+va*sa
    const vy=(fb.vy||0)+vb*rb-(fa.vy||0)-va*ra
    const speed=-(vx*nx+vy*ny)
    // For persistent stacks, approximate the normal load of the upper body.
    // A steel ball maintains a deeper indentation than an empty tube.
    const upper=ny>0?a:b
    const load=upper.free?Math.abs(ny)*0.045/upper.inv:0
    const weight=clamp(depth/32+Math.max(0,speed)/1030+load,0.05,1)
    press(a,nx,ny,weight)
    press(b,-nx,-ny,weight)
    if(speed<=0 || !mobility) return
    const ca=ra*ny-sa*nx,cb=rb*ny-sb*nx
    const restitution=speed<85?0:Math.min(0.75,((fa.profile?fa.profile.restitution:0.28)+(fb.profile?fb.profile.restitution:0.28))*0.5)
    const impulse=(1+restitution)*speed/(mobility+ca*ca*a.rot+cb*cb*b.rot)
    const ta=ra*nx+sa*ny,tb=rb*nx+sb*ny
    const friction=clamp((vx*ny-vy*nx)/(ax+bx+ta*ta*a.rot+tb*tb*b.rot),-0.38*impulse,0.38*impulse)
    const ix=nx*impulse-ny*friction,iy=ny*impulse+nx*friction
    if(a.free) {
      fa.vx=clamp(fa.vx-ix*ax,-950,950)
      fa.vy=clamp(fa.vy-iy*ay,-1050,1700)
      fa.spin=clamp(fa.spin-(ra*iy-sa*ix)*a.rot,-5,5)
    } else if(!fa.release) {
      fa.x-=clamp(ix*ax*dt,-3,3)
    }
    if(b.free) {
      fb.vx=clamp(fb.vx+ix*bx,-950,950)
      fb.vy=clamp(fb.vy+iy*by,-1050,1700)
      fb.spin=clamp(fb.spin+(rb*iy-sb*ix)*b.rot,-5,5)
    } else if(!fb.release) {
      fb.x+=clamp(ix*bx*dt,-3,3)
    }
    if(speed>180 && !(fa.cooldown>0||fb.cooldown>0)) {
      fa.cooldown=fb.cooldown=0.12
      impact(fa,fb,h,speed)
    }
  }

  function solve(m,dt,impact) {
    const bodies=proxies(m)
    for(let k=0;k<4;k++) {
      let touched=false
      for(let i=0;i<bodies.length;i++) {
        const a=bodies[i]
        walls(a)
        for(let j=i+1;j<bodies.length;j++) {
          const b=bodies[j]
          if(a.owner===b.owner) continue
          const hit=collision(a,b)
          if(!hit) continue
          touched=true
          resolve(a,b,hit,dt,impact)
          walls(a);walls(b)
        }
      }
      if(!touched) break
    }
  }
  return {place,solve,strain}
})()
if(typeof module!=='undefined') module.exports=Contacts

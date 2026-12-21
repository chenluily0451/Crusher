// Short synthesized cues. No downloads and no audio until the first gesture.
function crusherSound(create) {
  let ctx
  function unlock() {
    if (!ctx) {
      try { ctx=create() } catch (_) { return }
    }
    if (ctx && ctx.state==='suspended') ctx.resume()
  }
  function cue(name) {
    if (!ctx || !ctx.createBuffer) return
    const [length, bass, volume, grit] = {
      thump:[0.23,146,0.48,0.12], crack:[0.14,280,0.26,0.82],
      burst:[0.42,131,0.55,0.62], chew:[0.115,98,0.16,0.49]
    }[name]
    const hz=ctx.sampleRate
    const buf=ctx.createBuffer(1,Math.floor(hz*length),hz)
    const samples=buf.getChannelData(0)
    let low=0
    for (let i=0;i<samples.length;i++) {
      const t=i/hz,u=t/length
      const noise=Math.random()*2-1
      low=0.83*low+0.17*noise
      const click=(Math.sin(t*211)+Math.sin(t*87)>1.2 ? 1:0.13)*noise
      const pitch=Math.sin(2*Math.PI*bass*t*(1-0.4*u))
      samples[i]=volume*Math.exp(-u*5)*((1-grit)*pitch+grit*(click+low*2))
    }
    const src=ctx.createBufferSource()
    src.buffer=buf
    src.connect(ctx.destination)
    src.start()
  }
  return {unlock,cue}
}
if (typeof module !== 'undefined') module.exports=crusherSound

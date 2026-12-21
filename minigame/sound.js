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
      thump:[0.23,146,0.48,0.12], crack:[0.105,230,0.23,0.82],
      chew:[0.21,115,0.31,0.68], split:[0.29,174,0.55,0.69],
      burst:[0.42,93,0.46,0.5],
      ice:[0.19,1240,0.33,0.55], glass:[0.24,1980,0.29,0.63],
      snap:[0.16,380,0.39,0.81], electric:[0.35,72,0.31,0.76],
      bounce:[0.29,138,0.57,0.09], rub:[0.105,342,0.17,0.38],
      pop:[0.32,86,0.66,0.49], hiss:[0.94,330,0.31,1],
      squeeze:[0.24,276,0.14,0.61], clang:[0.48,609,0.46,0.27],
      stall:[0.39,59,0.38,0.32], grind:[0.33,518,0.32,0.86]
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
      const ring=name==='clang'||name==='glass'||name==='ice'
      const pitch=ring ? (Math.sin(6.28*bass*t)+0.55*Math.sin(6.28*bass*2.41*t))*0.72
        : Math.sin(2*Math.PI*bass*t*(1-0.4*u))
      samples[i]=volume*Math.exp(-u*5)*((1-grit)*pitch+grit*(click+low*2))
    }
    const src=ctx.createBufferSource()
    src.buffer=buf
    if (src.playbackRate) src.playbackRate.value=0.89+Math.random()*0.23
    src.connect(ctx.destination)
    src.start()
  }
  return {unlock,cue}
}
if (typeof module !== 'undefined') module.exports=crusherSound

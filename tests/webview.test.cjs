const {test} = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8')

test('web preview starts with injected require, no ResizeObserver and touch-only input', async () => {
  const listeners = {}
  const listen = (type, fn) => { listeners[type] = fn }
  const canvas = {clientWidth:390,clientHeight:792,addEventListener:listen,
    getBoundingClientRect:()=>({left:0,top:0})}
  let ready=false
  const output = {remove(){ready=true}}
  const context=vm.createContext({
    document:{
      querySelector:selector=>selector==='canvas'?canvas:output,
      createElement:()=>({getContext:()=>null}),
      addEventListener:listen
    },
    require:()=>assert.fail('browser must not use injected require'),
    Image:class {set src(url){this.onload()}},
    addEventListener:listen, removeEventListener(){},
    requestAnimationFrame(){}, setTimeout(){}, clearTimeout(){}, devicePixelRatio:2
  })
  context.window=context
  for (const [,src,body] of read('index.html').matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
    vm.runInContext(src ? read(src) : body, context)
  }
  vm.runInContext('render=(c,images,state)=>{window.machine=state.machine}',context)
  await vm.runInContext('preview.loaded',context)
  assert.ok(ready)
  assert.equal(canvas.width,780)
  listeners.resize()
  listeners.touchstart({type:'touchstart',preventDefault(){},touches:[{clientX:190,clientY:260}]})
  listeners.touchend()
  assert.equal(context.machine.fruit.stage,'fall')
  const fingers=[
    {identifier:17,clientX:100,clientY:718},
    {identifier:32,clientX:225,clientY:718}
  ]
  listeners.touchstart({type:'touchstart',preventDefault(){},changedTouches:fingers})
  const bodies=context.machine.bodies
  assert.equal(bodies.length,3)
  listeners.touchend({type:'touchend',changedTouches:[fingers[1]]})
  assert.ok(bodies[1].held && !bodies[2].held)
  listeners.touchcancel({type:'touchcancel',changedTouches:[fingers[0]]})
  assert.equal(bodies.length,2)
  assert.equal(bodies[1].item,3)
})

test('a failed packed texture falls back once and reports the missing original', async () => {
  const {mount}=require('../minigame/scene')
  const requests=[]
  const image=()=>({
    set src(url) {
      requests.push(url)
      if(url==='packed'||url.endsWith('pulp.png')) this.onerror()
      else this.onload()
    }
  })
  const preview=mount({},image,'assets/',true,()=>{},{pulp:'packed'})
  await assert.rejects(preview.loaded,/pulp.png/)
  assert.deepEqual(requests,['assets/machine.jpg','packed','assets/pulp.png','assets/items.png'])
})

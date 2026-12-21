// Bundle the web preview only. The mini-game still uses its original assets.
const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')

async function build() {
  const out = path.join(__dirname, 'dist')
  fs.mkdirSync(path.join(out, 'minigame/assets'), { recursive: true })
  const packed = {}
  for (const [key, file, width, quality] of [
    ['machine','machine.jpg',941,87],
    ['pulp','pulp.png',912,83],
    ['items','items.png',960,85]
  ]) {
    const name = 'minigame/assets/' + file
    const source = path.join(__dirname, name)
    const data = await sharp(source).resize(width).webp({quality,effort:5}).toBuffer()
    packed[key] = 'data:image/webp;base64,' + data.toString('base64')
    fs.copyFileSync(source, path.join(out, name))
  }
  // Keep individual scripts available for older, cached HTML pages.
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')
    .replace(/<script src="(minigame\/\w+\.js)"><\/script>/g, (_, name) => {
      const source = path.join(__dirname, name)
      fs.copyFileSync(source, path.join(out, name))
      return '<script>\n' + fs.readFileSync(source, 'utf8') + '\n</script>'
    })
    .replace('const packedAssets = {}', () => 'const packedAssets = ' + JSON.stringify(packed))
  if (!html.includes('data:image/webp') || html.includes('<script src=')) throw Error('Incomplete Pages build')
  fs.writeFileSync(path.join(out, 'index.html'), html)
  console.log('dist/index.html', Buffer.byteLength(html), 'bytes')
}

build().catch(error => { console.error(error); process.exitCode = 1 })

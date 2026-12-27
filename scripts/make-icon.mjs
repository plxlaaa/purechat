import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import fs from 'node:fs'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect x="16" y="16" width="480" height="480" rx="112" fill="#2563EB"/>
  <path d="M136 172c0-24.3 19.7-44 44-44h152c24.3 0 44 19.7 44 44v104c0 24.3-19.7 44-44 44h-84l-60 50c-10.2 8.5-28 1.3-28-11.8V320h-24c-24.3 0-44-19.7-44-44V172z" fill="#FFFFFF"/>
  <path d="M256 164l17 41 41 17-41 17-17 41-17-41-41-17 41-17z" fill="#2563EB"/>
  <circle cx="318" cy="266" r="11" fill="#93C5FD"/>
</svg>`

fs.mkdirSync('build', { recursive: true })
const sizes = [16, 24, 32, 48, 64, 128, 256]
const buffers = []
for (const s of sizes) {
  buffers.push(await sharp(Buffer.from(svg)).resize(s, s).png().toBuffer())
}
fs.writeFileSync('build/icon.png', await sharp(Buffer.from(svg)).resize(512, 512).png().toBuffer())
fs.writeFileSync('build/icon.ico', await pngToIco(buffers))
console.log('icon generated: build/icon.ico + build/icon.png')

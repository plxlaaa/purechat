import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import fs from 'node:fs'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7B61FF"/>
      <stop offset="0.55" stop-color="#3D8BFF"/>
      <stop offset="1" stop-color="#1FB89A"/>
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="480" height="480" rx="120" fill="url(#g)"/>
  <path d="M136 176c0-26.5 21.5-48 48-48h144c26.5 0 48 21.5 48 48v96c0 26.5-21.5 48-48 48h-88l-62 52c-10.4 8.7-26 1.3-26-12.3V320h-16c-26.5 0-48-21.5-48-48v-96z" fill="#FFFFFF" fill-opacity="0.96"/>
  <path d="M256 168l14.7 37.3L308 220l-37.3 14.7L256 272l-14.7-37.3L204 220l37.3-14.7z" fill="url(#g)"/>
  <circle cx="316" cy="268" r="10" fill="#3D8BFF"/>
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

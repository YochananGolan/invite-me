import fs from 'node:fs/promises'
import { chromium } from '@playwright/test'

// Original Figma image rectangles, mask bounds and normalized crop transforms.
const photos = [
  {
    directory: '1498-1388',
    width: 375.5555419921875,
    height: 373.20831298828125,
    x: 104.44444274902344 - 112.22222137451172,
    y: 178.3291015625 - 232.97906494140625,
    imageWidth: 390,
    imageHeight: 584.9285888671875,
    crop: [1, 1, 0, 0],
  },
  {
    directory: '1618-5452',
    width: 600,
    height: 600,
    x: -0.6840968728065491 + 1.0000073909759521,
    y: 0.0004665674932766706,
    imageWidth: Number('600.6841430664062'),
    imageHeight: 600,
    crop: [0.999880313873291, 0.6661596894264221, 0.000059856003645109, 0],
  },
]

const origin = new URL(process.argv[2] ?? 'http://localhost:3000')
if (!['localhost', '127.0.0.1'].includes(origin.hostname))
  throw new Error('Use the local app server')
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  await page.goto(origin.origin)
  for (const photo of photos) {
    const data = await page.evaluate(async (frame) => {
      const load = async (file) => {
        const image = new Image()
        image.src = `/templates/final-2026-11/${frame.directory}/${file}`
        await image.decode()
        return image
      }
      const [image, mask] = await Promise.all([load('photo-source.png'), load('photo-mask.svg')])
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(frame.width)
      canvas.height = Math.ceil(frame.height)
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas context is unavailable')
      context.scale(canvas.width / frame.width, canvas.height / frame.height)
      const [scaleX, scaleY, offsetX, offsetY] = frame.crop
      const width = frame.imageWidth / scaleX
      const height = frame.imageHeight / scaleY
      context.drawImage(image, frame.x - offsetX * width, frame.y - offsetY * height, width, height)
      context.globalCompositeOperation = 'destination-in'
      context.drawImage(mask, 0, 0, frame.width, frame.height)
      const alpha = context.getImageData(0, 0, 1, 1).data[3]
      if (alpha === 255) throw new Error('Mask export has an opaque corner')
      return canvas.toDataURL('image/png').split(',')[1]
    }, photo)
    await fs.writeFile(
      `public/templates/final-2026-11/${photo.directory}/photo.png`,
      Buffer.from(data, 'base64'),
    )
    console.log(`Prepared exact alpha-masked photo ${photo.directory}`)
  }
} finally {
  await browser.close()
}

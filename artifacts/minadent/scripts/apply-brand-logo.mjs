import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const uploadedImage = 'C:/Users/mosta/.gemini/antigravity-ide/brain/ad493922-68b6-4d31-afb9-0c55bac1ee3f/.user_uploaded/media_1791130560809.jpg'

async function generateBrandIcons() {
  if (!fs.existsSync(uploadedImage)) {
    console.log('[brand-logo] Uploaded image not found, skipping.')
    return
  }
  const { default: sharp } = await import('sharp')

  console.log('[brand-logo] Generating brand icons with enlarged tooth for iOS / Android Home Screen...')
  const inputBuffer = await fs.promises.readFile(uploadedImage)
  const meta = await sharp(inputBuffer).metadata()

  // Zoom into the tooth: Crop center ~83% so margins are trimmed and the tooth is significantly larger and bolder
  const cropRatio = 0.83
  const cropWidth = Math.round(meta.width * cropRatio)
  const cropHeight = Math.round(meta.height * cropRatio)
  const left = Math.round((meta.width - cropWidth) / 2)
  const top = Math.round((meta.height - cropHeight) / 2)

  const enlargedToothBuffer = await sharp(inputBuffer)
    .extract({ left, top, width: cropWidth, height: cropHeight })
    .toBuffer()

  const targets = [
    { file: 'public/icon-512.png', size: 512 },
    { file: 'public/icon-192.png', size: 192 },
    { file: 'public/icon-maskable-512.png', size: 512 },
    { file: 'public/icon-maskable-192.png', size: 192 },
    { file: 'public/apple-touch-icon.png', size: 180 },
    { file: 'public/logo-256.png', size: 256 },
    { file: 'public/logo-256-crisp.png', size: 256 },
    { file: 'public/favicon-32.png', size: 32 },
  ]

  for (const t of targets) {
    const outPath = path.join(root, t.file)
    await sharp(enlargedToothBuffer)
      .resize(t.size, t.size, { fit: 'cover' })
      .png({ quality: 95 })
      .toFile(outPath)
    console.log(`[brand-logo] Generated: ${t.file} (${t.size}x${t.size})`)
  }

  // Also copy to dist if dist exists
  const distPublic = path.join(root, 'dist/public')
  if (fs.existsSync(distPublic)) {
    for (const t of targets) {
      const distPath = path.join(root, 'dist', t.file)
      if (fs.existsSync(path.dirname(distPath))) {
        await sharp(enlargedToothBuffer)
          .resize(t.size, t.size, { fit: 'cover' })
          .png({ quality: 95 })
          .toFile(distPath)
      }
    }
    console.log('[brand-logo] Mirrored enlarged icons to dist/public')
  }

  console.log('[brand-logo] All brand icons with enlarged 3D tooth generated successfully!')
}

generateBrandIcons().catch(console.error)

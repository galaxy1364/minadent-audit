import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const uploadedImage = 'C:/Users/mosta/.gemini/antigravity-ide/brain/ad493922-68b6-4d31-afb9-0c55bac1ee3f/.user_uploaded/media_1791130560809.jpg'
const fallbackIcon = path.join(root, 'public/icon-512.png')

async function generateBrandIcons() {
  const sourceFile = fs.existsSync(uploadedImage) ? uploadedImage : (fs.existsSync(fallbackIcon) ? fallbackIcon : null)
  if (!sourceFile) {
    console.log('[brand-logo] No source image found, skipping.')
    return
  }
  const { default: sharp } = await import('sharp')

  console.log('[brand-logo] Generating brand icons with enlarged tooth for iOS / Android...')
  const inputBuffer = await fs.promises.readFile(sourceFile)
  const meta = await sharp(inputBuffer).metadata()

  let enlargedToothBuffer = inputBuffer
  // Only crop if it's the raw rectangular photo
  if (sourceFile === uploadedImage) {
    const cropRatio = 0.83
    const cropWidth = Math.round(meta.width * cropRatio)
    const cropHeight = Math.round(meta.height * cropRatio)
    const left = Math.round((meta.width - cropWidth) / 2)
    const top = Math.round((meta.height - cropHeight) / 2)
    enlargedToothBuffer = await sharp(inputBuffer)
      .extract({ left, top, width: cropWidth, height: cropHeight })
      .toBuffer()
  }

  const targets = [
    { file: 'public/icon-512.png', size: 512 },
    { file: 'public/icon-192.png', size: 192 },
    { file: 'public/icon-maskable-512.png', size: 512 },
    { file: 'public/icon-maskable-192.png', size: 192 },
    { file: 'public/apple-touch-icon.png', size: 180 },
    { file: 'public/logo-256.png', size: 256 },
    { file: 'public/logo-256-crisp.png', size: 256 },
    { file: 'public/favicon-32.png', size: 32 },
    // Android Mipmaps
    { file: '../../android/app/src/main/res/mipmap-mdpi/ic_launcher.png', size: 48 },
    { file: '../../android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png', size: 48 },
    { file: '../../android/app/src/main/res/mipmap-hdpi/ic_launcher.png', size: 72 },
    { file: '../../android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png', size: 72 },
    { file: '../../android/app/src/main/res/mipmap-xhdpi/ic_launcher.png', size: 96 },
    { file: '../../android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png', size: 96 },
    { file: '../../android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png', size: 144 },
    { file: '../../android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png', size: 144 },
    { file: '../../android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', size: 192 },
    { file: '../../android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png', size: 192 },
  ]

  for (const t of targets) {
    const outPath = path.join(root, t.file)
    fs.mkdirSync(path.dirname(outPath), { recursive: true })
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
      if (t.file.startsWith('public/')) {
        const distPath = path.join(root, 'dist', t.file)
        if (fs.existsSync(path.dirname(distPath))) {
          await sharp(enlargedToothBuffer)
            .resize(t.size, t.size, { fit: 'cover' })
            .png({ quality: 95 })
            .toFile(distPath)
        }
      }
    }
  }

  console.log('[brand-logo] All brand icons generated successfully!')
}

generateBrandIcons().catch(console.error)

/**
 * Makes the app icons from the colours in app.settings.ts.
 * Run with: npm run icons
 */
import { mkdir, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { appSettings } from '../app.settings'

const bg = appSettings.colours.dark.background
const brand = appSettings.colours.brand
const ink = appSettings.colours.dark.text

/** `inset` shrinks the drawing so a round or squircle mask never cuts it off. */
function iconSvg(opts: { rounded: boolean; inset: number }): string {
  const s = 1 - opts.inset * 2
  const t = 512 * opts.inset
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${opts.rounded ? 112 : 0}" fill="${bg}"/>
  <g transform="translate(${t} ${t}) scale(${s})">
    <circle cx="256" cy="256" r="150" fill="none" stroke="${brand}" stroke-width="34"/>
    <path d="M146 256h52l30-58 36 116 30-78 16 20h56" fill="none" stroke="${ink}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`
}

async function main() {
  const out = new URL('../public/icons/', import.meta.url)
  await mkdir(out, { recursive: true })
  const standard = iconSvg({ rounded: true, inset: 0 })
  const maskable = iconSvg({ rounded: false, inset: 0.12 })
  await writeFile(new URL('favicon.svg', out), standard)
  await sharp(Buffer.from(standard)).resize(192, 192).png().toFile(new URL('icon-192.png', out).pathname)
  await sharp(Buffer.from(standard)).resize(512, 512).png().toFile(new URL('icon-512.png', out).pathname)
  await sharp(Buffer.from(maskable)).resize(512, 512).png().toFile(new URL('icon-maskable-512.png', out).pathname)
  await sharp(Buffer.from(iconSvg({ rounded: false, inset: 0.06 }))).resize(180, 180).png().toFile(new URL('apple-touch-icon.png', out).pathname)
  console.log('Icons written to public/icons/')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

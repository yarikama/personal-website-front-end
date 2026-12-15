// npm run check:layout
//
// Opens the home page at phone sizes, and a desktop or two for control, and
// fails when the hero's "Scroll to explore" hint touches the photo or the
// cards behind it, wraps onto a second line, or runs off the screen.
//
// The hint used to sit at a fixed distance from the bottom of the hero. On a
// phone the text and photo stack and run past the screen, and the hint, only
// half the screen wide there, wrapped onto three lines and grew up into the
// photo. Nothing in the unit tests sees a layout, so this opens a browser.

import { launch, startServer, stop } from './dev-server.js'

const PORT = 5198
const BASE = `http://localhost:${PORT}`

// [width, height, phone]
const SIZES = [
  [280, 653, true], // a folding phone's cover screen
  [320, 568, true],
  [360, 740, true],
  [375, 667, true],
  [390, 844, true],
  [430, 932, true],
  [844, 390, true], // a phone on its side
  [1024, 768, false],
  [1440, 900, false],
]

const intersects = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

const show = ({ x, y, width, height }) => `${Math.round(width)}x${Math.round(height)} at (${Math.round(x)}, ${Math.round(y)})`

const browser = await launch()
const server = await startServer(PORT)
const failures = []
try {
  for (const [width, height, phone] of SIZES) {
    const size = `${width}x${height}`
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: phone,
      hasTouch: phone,
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    try {
      await page.goto(BASE + '/', { waitUntil: 'load' })
      await page.evaluate(() => document.fonts.ready)
      const label = page.getByText('Scroll to explore', { exact: true })
      // The label and the bars either side of it
      const hint = label.locator('..')
      const boxes = {
        photo: await page.locator('.hero-photo-container').boundingBox(),
        'card behind the photo': await page.locator('.hero-card').first().boundingBox(),
        'other card behind the photo': await page.locator('.hero-card').nth(1).boundingBox(),
      }
      const hintBox = await hint.boundingBox()
      if (!hintBox) {
        failures.push(`${size}: the hint is not drawn`)
        continue
      }
      for (const [name, box] of Object.entries(boxes)) {
        if (box && intersects(hintBox, box)) {
          failures.push(`${size}: the hint (${show(hintBox)}) overlaps the ${name} (${show(box)})`)
        }
      }
      const lines = await label.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
      if (lines > 1) failures.push(`${size}: the hint's label wraps onto ${lines} lines`)
      if (hintBox.x < 0 || hintBox.x + hintBox.width > width) {
        failures.push(`${size}: the hint (${show(hintBox)}) runs off the ${width}px screen`)
      }
      console.log(`${size}: hint ${show(hintBox)}, photo ${show(boxes.photo)}`)
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
  stop(server)
}
for (const failure of failures) console.log(failure)
console.log(failures.length ? `\n${failures.length} layout problems in the hero` : `\nThe hero's scroll hint is clear of the photo at all ${SIZES.length} sizes`)
process.exit(failures.length ? 1 : 0)

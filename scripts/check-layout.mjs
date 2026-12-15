// npm run check:layout
//
// Opens the home page at phone sizes, and a tablet and desktops for
// control, and fails when the hero's "Scroll to explore" hint touches the
// photo or the cards behind it, wraps onto a second line, or runs off the
// screen, when anything on the page makes it scroll sideways, or when a line
// of the skills table starts with a comma.
//
// The hint used to sit at a fixed distance from the bottom of the hero. On a
// phone the text and photo stack and run past the screen, and the hint, only
// half the screen wide there, wrapped onto three lines and grew up into the
// photo. Nothing in the unit tests sees a layout, so this opens a browser.
//
// The sideways check came next: from 768 to 1023px wide the contour field
// behind "Featured Projects" reached 40px into a container padded 32px, and
// the page scrolled 8px sideways; and at 280px the skills table, its longest
// category beside its longest item, was 1px wider than the screen. In that
// table a line could also break between an item and its comma, at every
// width, desktops included.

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
  [768, 1024, false], // a tablet, the narrowest md width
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
      // Below the fold too: the featured projects load from the API, but
      // the heading's decoration is there from the start
      const sideways = await page.evaluate(() => {
        const width = document.documentElement.clientWidth
        const past = [...document.querySelectorAll('body *')]
          .filter((el) => el.getBoundingClientRect().right > width + 0.5)
          .filter((el) => {
            for (let up = el.parentElement; up; up = up.parentElement) {
              // Inside something that clips or scrolls on its own: not the page
              if (getComputedStyle(up).overflowX !== 'visible') return false
            }
            return true
          })
          .map((el) => `<${el.tagName.toLowerCase()} class="${String(el.className).slice(0, 60)}"> to ${Math.round(el.getBoundingClientRect().right)}px`)
        return { scroll: document.documentElement.scrollWidth, width, past: past.slice(0, 3) }
      })
      if (sideways.scroll > sideways.width) {
        failures.push(`${size}: the page is ${sideways.scroll}px wide on a ${sideways.width}px screen: ${sideways.past.join('; ')}`)
      }
      // Each item is an inline-block with a negative margin, so its comma
      // overlaps it a little; a comma left of the item's start is on a new line
      const strandedCommas = await page.evaluate(() => {
        const after = []
        for (const cell of document.querySelectorAll('.tech-table td:last-child')) {
          const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
          for (let text = walker.nextNode(); text; text = walker.nextNode()) {
            const item = text.previousSibling
            if (!text.textContent.startsWith(',') || !(item instanceof Element)) continue
            const range = document.createRange()
            range.selectNodeContents(text)
            if (range.getBoundingClientRect().left < item.getBoundingClientRect().left) after.push(item.textContent)
          }
        }
        return after
      })
      if (strandedCommas.length) {
        failures.push(`${size}: in the skills table a line starts with the comma after ${strandedCommas.join(', ')}`)
      }
      console.log(`${size}: hint ${show(hintBox)}, photo ${show(boxes.photo)}, page ${sideways.scroll}px wide`)
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
  stop(server)
}
for (const failure of failures) console.log(failure)
console.log(failures.length ? `\n${failures.length} layout problems on the home page` : `\nThe scroll hint is clear of the photo, nothing scrolls sideways and no line starts with a comma at all ${SIZES.length} sizes`)
process.exit(failures.length ? 1 : 0)

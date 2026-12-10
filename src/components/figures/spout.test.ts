import { describe, expect, it } from 'vitest'
import type { Vec2 } from '../../lib/hairline'
import { ANGLES, EXTREMES, NAMES, P, pick, spout } from './spout'

const inFrame = ([x, y]: Vec2) => x >= 8 && x <= 392 && y >= 8 && y <= 312

describe('spout, the hybrid graph & vector RAG cover', () => {
  it('keeps every pose inside the 400 × 320 frame, the spout swung to either side included', () => {
    for (const [x, y, z] of EXTREMES) expect(inFrame(P(x, y, z))).toBe(true)
  })

  it('walks a lap of the three routes, then returns to rest', () => {
    const stops = spout.tour.filter((s): s is Vec2 => s !== null)
    for (const s of stops) expect(inFrame(s)).toBe(true)
    expect(stops.map((s) => NAMES[pick(s)])).toEqual(['graph', 'vector', 'hybrid'])
    expect(spout.tour.at(-1)).toBeNull()
  })

  it('picks a tray by its bearing from the pivot, never the spout or the empty frame', () => {
    expect(ANGLES.map((a) => pick(P(60 * Math.cos((a * Math.PI) / 180), 60 * Math.sin((a * Math.PI) / 180), 11)))).toEqual([0, 1, 2])
    expect(pick(P(0, 0, 22))).toBe(-1)
    expect(pick([200, 300])).toBe(-1)
    expect(pick([10, 10])).toBe(-1)
  })
})

import { describe, expect, it } from 'vitest'
import { EXTREMES, LAYERS, P, lifts, pick, platters } from './platters'

const inFrame = ([x, y]: [number, number]) => x >= 8 && x <= 392 && y >= 8 && y <= 312

describe('platters, the relational database engine cover', () => {
  it('keeps every pose inside the 400 × 320 frame, the stack at its widest opening included', () => {
    for (const [x, y, z] of EXTREMES) expect(inFrame(P(x, y, z))).toBe(true)
  })

  it('tours the index, the disk and the buffer pool, inside the frame, then returns to rest', () => {
    const stops = platters.tour.filter((s): s is [number, number] => s !== null)
    for (const s of stops) expect(inFrame(s)).toBe(true)
    expect(stops.map((s) => LAYERS[pick(s)])).toEqual(['index', 'disk', 'buffer'])
    expect(platters.tour.at(-1)).toBeNull()
  })

  it('picks nothing beside the stack', () => {
    expect(pick([20, 160])).toBe(-1)
    expect(pick([380, 160])).toBe(-1)
  })

  it('opens a layer by lifting every platter above it, and nothing under it', () => {
    expect(lifts(0, 40)).toEqual([0, 40, 40, 40])
    expect(lifts(2, 40)).toEqual([0, 0, 0, 40])
    expect(lifts(-1, 40)).toEqual([0, 0, 0, 0])
  })
})

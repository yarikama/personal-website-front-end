import { describe, expect, it } from 'vitest'
import { EXTREMES, FILLED, NC, P, best, drop, landing, pick, score } from './drop'

const inFrame = ([x, y]: [number, number]) => {
  expect(x).toBeGreaterThanOrEqual(8)
  expect(x).toBeLessThanOrEqual(392)
  expect(y).toBeGreaterThanOrEqual(8)
  expect(y).toBeLessThanOrEqual(312)
}

describe('drop, the falling-block arena cover', () => {
  it('keeps every pose inside the 400 × 320 frame, the piece at its highest hover included', () => {
    for (const [x, y, z] of EXTREMES) inFrame(P(x, y, z))
    // EXTREMES puts the piece's highest pose over the tallest column, where it lands on row 4.
    const cs = Array.from({ length: NC - 2 }, (_, c) => c)
    expect(Math.max(...cs.map((c) => landing(FILLED, c)))).toBe(4)
  })

  it('walks a lap of three different columns inside the frame, then returns to rest', () => {
    const stops = drop.tour.filter((s) => s !== null)
    stops.forEach(inFrame)
    expect(stops.map(pick)).toEqual([9, 2, 6])
    expect(drop.tour.at(-1)).toBeNull()
  })

  it('rests over the notch the piece fits, the move the agent scores best', () => {
    expect(best(FILLED)).toBe(3)
    expect(landing(FILLED, 3)).toBe(2)
    for (let c = 0; c <= NC - 3; c++) if (c !== 3) expect(score(FILLED, c)).toBeLessThan(score(FILLED, 3))
  })

  it('drops into the deep column low, and rides high on the tower', () => {
    expect(landing(FILLED, 7)).toBe(1)
    expect(landing(FILLED, 1)).toBe(4)
  })

  it('picks nothing off the well', () => {
    expect(pick([20, 20])).toBe(-1)
    expect(pick([390, 310])).toBe(-1)
    expect(pick([60, 300])).toBe(-1)
  })
})

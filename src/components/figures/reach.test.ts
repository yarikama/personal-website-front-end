import { describe, expect, it } from 'vitest'
import { BANK, EXTREMES, HOMES, P, over, reach, river, within } from './reach'
import type { Vec2 } from '../../lib/hairline'

const inFrame = ([x, y]: Vec2) => x >= 8 && x <= 392 && y >= 8 && y <= 312
const stops = reach.tour.filter((s): s is Vec2 => s !== null)

describe('reach, the Elderly Care Map cover', () => {
  it('keeps every pose inside the 400 × 320 frame, every home standing included', () => {
    for (const [x, y, z] of EXTREMES) expect(inFrame(P(x, y, z))).toBe(true)
  })

  it('tours points inside the frame, and ends by returning to rest', () => {
    for (const s of stops) expect(inFrame(s)).toBe(true)
    expect(reach.tour.at(-1)).toBeNull()
  })

  it('walks from the packed town to the looser one, then across the river: fewer homes in reach at each stop', () => {
    const counts = stops.map((s) => within(over(s)!, reach.value).length)
    expect(counts).toEqual([5, 4, 2])
  })

  it('lists the homes in reach nearest first, and none past the radius', () => {
    const hits = within([64, 84], reach.value)
    expect(hits.length).toBeGreaterThan(0)
    for (let k = 1; k < hits.length; k++) expect(hits[k].d).toBeGreaterThanOrEqual(hits[k - 1].d)
    expect(hits.every((h) => h.d <= reach.value)).toBe(true)
    expect(within([64, 84], 0)).toEqual([])
  })

  it('reads the pointer on the map plane, and nothing off the map', () => {
    expect(over(P(40, 100, 0))!.map(Math.round)).toEqual([40, 100])
    expect(over([20, 20])).toBeNull()
    expect(over([390, 310])).toBeNull()
  })

  it('builds no home in the river', () => {
    for (const [x, y, , d] of HOMES) expect(Math.abs(river(x) - y)).toBeGreaterThan(d / 2 + BANK)
  })
})

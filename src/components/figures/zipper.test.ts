import { describe, expect, it } from 'vitest'
import { EXTREMES, P, RUN_A, RUN_B, SMAX, SMIN, merge, merged, off, pull, zipper } from './zipper'

const inFrame = ([x, y]: [number, number]) => x >= 8 && x <= 392 && y >= 8 && y <= 312

describe('zipper, the relational database engine cover', () => {
  it('keeps every pose inside the 400 × 320 frame, the widest spread and the pull at either end included', () => {
    for (const [x, y, z] of EXTREMES) expect(inFrame(P(x, y, z))).toBe(true)
  })

  it('tours points inside the frame, each a different place for the pull, then returns to rest', () => {
    const stops = zipper.tour.filter((s): s is [number, number] => s !== null)
    for (const s of stops) expect(inFrame(s)).toBe(true)
    const counts = stops.map((s) => merged(pull(s)))
    expect(new Set(counts).size).toBe(stops.length)
    expect(zipper.tour.at(-1)).toBeNull()
  })

  it('lays the teeth out by a real merge: the two runs interleave by key, not one by one', () => {
    expect(merge([1, 4, 5], [2, 3, 6])).toEqual(['a', 'b', 'b', 'a', 'a', 'b'])
    const order = merge(RUN_A, RUN_B)
    const keys = order.map((r, k) => (r === 'a' ? RUN_A : RUN_B)[order.slice(0, k).filter((q) => q === r).length])
    expect(keys).toEqual([...RUN_A, ...RUN_B].sort((a, b) => a - b))
    expect(order.join('')).not.toBe('ab'.repeat(8))
  })

  it('meshes the teeth behind the pull and splays them ahead of it, wider for a wider spread', () => {
    expect(off(-5, 12)).toBe(0)
    expect(off(40, 12)).toBeGreaterThan(off(20, 12))
    expect(off(40, 16)).toBeGreaterThan(off(40, 12))
    expect(merged(SMIN)).toBe(0)
    expect(merged(SMAX)).toBe(16)
  })
})

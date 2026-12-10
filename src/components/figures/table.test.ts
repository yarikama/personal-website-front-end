import { describe, expect, it } from 'vitest'
import { EXTREMES, N, P, lifts, pick, ring, table } from './table'

describe('table, the Chat Bar cover', () => {
  it('keeps every pose inside the 400 × 320 frame, a pawn at full lift included', () => {
    for (const [x, y, z] of EXTREMES) {
      const [sx, sy] = P(x, y, z)
      expect(sx).toBeGreaterThanOrEqual(8)
      expect(sx).toBeLessThanOrEqual(392)
      expect(sy).toBeGreaterThanOrEqual(8)
      expect(sy).toBeLessThanOrEqual(312)
    }
  })

  it('walks a lap of three different players inside the frame, then returns to rest', () => {
    const stops = table.tour.filter((s) => s !== null)
    for (const [x, y] of stops) {
      expect(x).toBeGreaterThanOrEqual(8)
      expect(x).toBeLessThanOrEqual(392)
      expect(y).toBeGreaterThanOrEqual(8)
      expect(y).toBeLessThanOrEqual(312)
    }
    expect(stops.map(pick)).toEqual([4, 0, 3])
    expect(table.tour.at(-1)).toBeNull()
  })

  it('picks nobody over the hub or off the board', () => {
    expect(pick([200, 157])).toBe(-1)
    expect(pick([20, 20])).toBe(-1)
    expect(pick([380, 300])).toBe(-1)
  })

  it('counts seats the short way round the table', () => {
    expect(ring(0, 5)).toBe(1)
    expect(ring(1, 4)).toBe(3)
    expect(ring(2, 2)).toBe(0)
  })

  it('lifts the speaker highest and every other player the same, since the hub sends to all of them', () => {
    for (let a = 0; a < N; a++) {
      const h = lifts(a)
      expect(Math.max(...h)).toBe(h[a])
      expect(new Set(h.filter((_, i) => i !== a)).size).toBe(1)
    }
  })

  it('rests mid-message: the last speaker up, the word fading the farther it has to go', () => {
    const h = lifts(-1)
    const byRing = [0, 1, 2, 3].map((d) => h.find((_, i) => ring(i, h.indexOf(Math.max(...h))) === d)!)
    expect(byRing).toEqual([...byRing].sort((x, y) => y - x))
    expect(new Set(h).size).toBeGreaterThan(2)
  })
})

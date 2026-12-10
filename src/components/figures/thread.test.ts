import { describe, expect, it } from 'vitest'
import { EXTREMES, NP, P, REPLIES, REST_P, chipAt, pick, thread } from './thread'

describe('thread, the Ricebook cover', () => {
  it('keeps every pose inside the 400 × 320 frame, the tallest stack mid-deal included', () => {
    for (const [x, y, z] of EXTREMES) {
      const [sx, sy] = P(x, y, z)
      expect(sx).toBeGreaterThanOrEqual(8)
      expect(sx).toBeLessThanOrEqual(392)
      expect(sy).toBeGreaterThanOrEqual(8)
      expect(sy).toBeLessThanOrEqual(312)
    }
  })

  it('tours three posts other than the one open at rest, inside the frame, then returns to rest', () => {
    const stops = thread.tour.filter((s) => s !== null)
    for (const [x, y] of stops) {
      expect(x).toBeGreaterThanOrEqual(8)
      expect(x).toBeLessThanOrEqual(392)
      expect(y).toBeGreaterThanOrEqual(8)
      expect(y).toBeLessThanOrEqual(312)
    }
    const picked = stops.map(pick)
    expect(picked).toEqual([0, 1, 3])
    expect(picked).not.toContain(REST_P)
    expect(thread.tour.at(-1)).toBeNull()
  })

  it('picks nothing off the desk', () => {
    expect(pick([20, 20])).toBe(-1)
    expect(pick([380, 300])).toBe(-1)
  })

  it('deals each reply from the stack on its post to its own place in the thread, beside the post and inside its band', () => {
    const at = 34
    REPLIES.forEach((n) => {
      for (let k = 0; k < n; k++) {
        const [, , z0] = chipAt(at, k, 0)
        const [x1, y1, z1] = chipAt(at, k, 1)
        expect(z0).toBeCloseTo(3 + k * 2.9)
        expect(z1).toBeCloseTo(0)
        expect(x1).toBeGreaterThanOrEqual(74)
        expect(y1).toBeGreaterThanOrEqual(at)
        expect(y1 + 13).toBeLessThanOrEqual(at + 26)
        if (k > 0) expect(x1).toBeGreaterThan(chipAt(at, k - 1, 1)[0])
      }
    })
    expect(REPLIES).toHaveLength(NP)
  })
})

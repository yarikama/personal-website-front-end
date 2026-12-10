import { describe, expect, it } from 'vitest'
import { EXTREMES, K, NC, NR, P, catalog, front, openings, pick } from './catalog'

describe('catalog, the multi-agent RAG cover', () => {
  it('keeps every pose inside the 400 × 320 frame, the top and a fully open drawer included', () => {
    for (const [x, y, z] of EXTREMES) {
      const [sx, sy] = P(x, y, z)
      expect(sx).toBeGreaterThanOrEqual(8)
      expect(sx).toBeLessThanOrEqual(392)
      expect(sy).toBeGreaterThanOrEqual(8)
      expect(sy).toBeLessThanOrEqual(312)
    }
    for (const s of catalog.tour) if (s) {
      expect(s[0]).toBeGreaterThanOrEqual(8)
      expect(s[0]).toBeLessThanOrEqual(392)
      expect(s[1]).toBeGreaterThanOrEqual(8)
      expect(s[1]).toBeLessThanOrEqual(312)
    }
  })

  it('walks a lap of three different drawers, then returns to rest', () => {
    const stops = catalog.tour.filter((s) => s !== null)
    expect(stops.map(pick)).toEqual(['1·4', '4·3', '2·2'])
    expect(catalog.tour.at(-1)).toBeNull()
  })

  it('opens only the K nearest drawers, the nearest furthest, and keeps the rest shut', () => {
    const o = openings([1.5, 1.5], 1)
    const shut = Math.min(...o)
    expect(o.filter((v) => v > shut)).toHaveLength(K)
    expect(o.indexOf(Math.max(...o))).toBe(1 * NC + 1)
    // a wider reach opens the same drawers further, but never past the nearest
    const wide = openings([1.5, 1.5], 1.6)
    expect(Math.max(...wide)).toBe(Math.max(...o))
    expect(wide.reduce((a, b) => a + b)).toBeGreaterThan(o.reduce((a, b) => a + b))
  })

  it('reads the drawer under the pointer from its shut front, and nothing off the cabinet', () => {
    for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) expect(pick(front(i, j))).toBe(`${i + 1}·${j + 1}`)
    expect(pick([20, 20])).toBeNull()
    expect(pick([380, 300])).toBeNull()
  })
})

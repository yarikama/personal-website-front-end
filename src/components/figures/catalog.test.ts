import { describe, expect, it } from 'vitest'
import { EXTREMES, K, NC, NR, P, RX, catalog, front, lift, openings, pick, robotFor } from './catalog'

describe('catalog, the multi-agent RAG cover', () => {
  it('sends the robot standing nearest a drawer\'s column, and on the lap each robot answers once', () => {
    for (let j = 0; j < NR; j++) {
      expect([0, 1, 2, 3].map((i) => robotFor(j * NC + i))).toEqual([0, 1, 1, 2])
    }
    expect(RX).toHaveLength(3)
    const drawerOf = (name: string) => { const [i, j] = name.split('·').map(Number); return (j - 1) * NC + (i - 1) }
    const stops = catalog.tour.filter((s) => s !== null)
    expect(stops.map((s) => robotFor(drawerOf(pick(s)!)))).toEqual([0, 2, 1])
  })

  it('reaches higher for a higher drawer', () => {
    expect(lift(0)).toBeGreaterThan(lift(NC))
    expect(lift(NC)).toBeGreaterThan(lift((NR - 1) * NC))
    expect(lift(0)).toBeLessThanOrEqual(180)
  })

  it('keeps every pose inside the 400 × 320 frame: the top, the floor, a fully open drawer, a raised arm', () => {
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
    expect(stops.map(pick)).toEqual(['1·2', '4·3', '2·2'])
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

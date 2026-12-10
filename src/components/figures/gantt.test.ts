import { describe, expect, it } from 'vitest'
import { BEST, EXTREMES, GENS, JOBS, P, REST_G, band, decode, gantt } from './gantt'

const inFrame = ([x, y]: [number, number]) => x >= 8 && x <= 392 && y >= 8 && y <= 312
const stops = gantt.tour.filter((s) => s !== null)

describe('gantt, the GA job shop scheduling cover', () => {
  it('keeps every pose inside the 400 × 320 frame, a hopping bar and the stop included', () => {
    for (const [x, y, z] of EXTREMES) expect(inFrame(P(x, y, z))).toBe(true)
  })

  it('tours points inside the frame, and ends by returning to rest', () => {
    for (const s of stops) expect(inFrame(s)).toBe(true)
    expect(gantt.tour.at(-1)).toBeNull()
  })

  it('decodes a schedule that keeps each job in its route and never runs two jobs on one machine at once', () => {
    for (const ch of GENS) {
      const { start, makespan } = decode(ch)
      JOBS.forEach((route, j) => route.forEach(([, d], k) => {
        if (k > 0) expect(start[j][k]).toBeGreaterThanOrEqual(start[j][k - 1] + route[k - 1][1])
        expect(start[j][k] + d).toBeLessThanOrEqual(makespan)
      }))
      for (let m = 0; m < 3; m++) {
        const ops = JOBS.flatMap((route, j) => route.flatMap(([mm, d], k) => (mm === m ? [[start[j][k], start[j][k] + d]] : [])))
        ops.sort((a, b) => a[0] - b[0])
        for (let i = 1; i < ops.length; i++) expect(ops[i][0]).toBeGreaterThanOrEqual(ops[i - 1][1])
      }
    }
  })

  it('shortens the makespan every generation, down to the best there is, with rest in between', () => {
    const spans = GENS.map((ch) => decode(ch).makespan)
    expect(spans).toEqual([28, 24, 18, BEST])
    expect(REST_G).toBeGreaterThan(0)
    expect(REST_G).toBeLessThan(GENS.length - 1)
  })

  it('reads the generation from the pointer, left to right, and its lap visits three of them, ending on the best', () => {
    expect(band([0, 160])).toBe(0)
    expect(band([400, 160])).toBe(GENS.length - 1)
    const gens = stops.map(band)
    expect(new Set(gens).size).toBe(3)
    expect(gens).not.toContain(REST_G)
    expect(gens.at(-1)).toBe(GENS.length - 1)
  })
})

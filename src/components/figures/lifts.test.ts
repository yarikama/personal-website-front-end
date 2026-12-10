import { describe, expect, it } from 'vitest'
import { END, EXTREMES, LIFTS, P, REST, START, lifts, pick, progress } from './lifts'

const inFrame = ([x, y]: readonly number[]) => x >= 8 && x <= 392 && y >= 8 && y <= 312

describe('lifts, the fitness motion classification cover', () => {
  it('keeps every pose inside the 400 × 320 frame, each bar at both ends of its rep', () => {
    for (const [x, y, z] of EXTREMES) expect(inFrame(P(x, y, z))).toBe(true)
  })

  it('tours the squat, the bench and the deadlift inside the frame, then returns to rest', () => {
    const stops = lifts.tour.filter((s) => s !== null)
    for (const s of stops) expect(inFrame(s)).toBe(true)
    expect(stops.map((s) => LIFTS[pick(s)])).toEqual(['squat', 'bench', 'deadlift'])
    expect(lifts.tour.at(-1)).toBeNull()
  })

  it('picks nothing off the scene', () => {
    expect(pick([4, 4])).toBe(-1)
    expect(pick([396, 160])).toBe(-1)
    expect(pick([200, 316])).toBe(-1)
  })

  it('tells the lifts apart by their paths: the squat and bench go down, the deadlift up', () => {
    expect(END[0]).toBeLessThan(START[0])
    expect(END[1]).toBeLessThan(START[1])
    expect(END[2]).toBeGreaterThan(START[2])
    LIFTS.forEach((_, i) => {
      expect(progress(i, START[i])).toBeCloseTo(0)
      expect(progress(i, END[i])).toBeCloseTo(1)
    })
  })

  it('rests with the squat and bench racked and the deadlift partway up', () => {
    expect(progress(0, REST[0])).toBeCloseTo(0)
    expect(progress(1, REST[1])).toBeCloseTo(0)
    expect(progress(2, REST[2])).toBeGreaterThan(0.3)
    expect(progress(2, REST[2])).toBeLessThan(0.8)
  })
})

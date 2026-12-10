import {
  Cam, facing, fit, hull, poly, proj, prism, rings,
  tween, tset, tval, tdone, disposer, mk, place, pointer, put, register, solid,
  type FigureMount, type Solid, type Tween, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Lifts, the cover of fitness motion classification with MediaPipe: one gym
 * floor, three stations, the same loaded bar at each: a squat rack, a bench,
 * and a bar on the floor for the deadlift. Behind every bar stands a column
 * of dots, the frames of its path: the lift is told apart by how the bar moves
 * over time. The pointer picks a station; its bar runs its rep, lighting the
 * frames it passes, and the other bars settle back, staggered out from it. At
 * rest the deadlift is halfway up. Drawn to Hairline's ten rules.
 */

export const LIFTS = ['squat', 'bench', 'deadlift'] as const
// Each bar: its x on the floor, where it waits (racked, or on the floor), where its rep ends, and how far along it is at rest.
const BX = [2, 52, 110]
export const START = [52, 32, 7], END = [30, 17, 31], REST_F = [0, 0, 0.55]
export const REST = START.map((s, i) => s + (END[i] - s) * REST_F[i])
// The pointer picks by these: the middle of each station along the floor.
const SX = [0, 63, 110]
const R = 7, PT = 2.6, IN = 17, HALF = 27, BR = 0.9, SR = 1.4, NDOT = 6, STAGGER = 40
const FX0 = -20, FX1 = 130, FY = 34

export const EXTREMES: Vec3[] = [
  [FX0, -FY, -3], [FX1, FY, -3], [FX1, -FY, -3], [FX0, FY, -3],
  [-4.5, -14.5, 65], [-4.5, 14.5, 65],
  ...BX.flatMap((x, i): Vec3[] => [START[i], END[i]].flatMap((z): Vec3[] => [
    [x - R, -HALF, z + R], [x + R, HALF, z + R], [x - R, HALF, z - R], [x + R, -HALF, z - R],
  ])),
]
const C = Cam(45, 0.5, 2.25)
fit(C, EXTREMES, 200, 166)
export const P = proj(C)

/** Where the bar of lift i is along its rep, 0 waiting to 1 done, at height z. */
export const progress = (i: number, z: number) => (z - START[i]) / (END[i] - START[i])

// The station under a viewBox point, or -1. Tested against what never moves (rule 01): the frame of
// every pose says whether the point is over the scene, then the station whose resting middle is
// nearest on screen takes it, so a bar running out from under the pointer cannot change the choice.
const box = EXTREMES.map(([x, y, z]) => P(x, y, z))
const bx0 = Math.min(...box.map((q) => q[0])), bx1 = Math.max(...box.map((q) => q[0]))
const by0 = Math.min(...box.map((q) => q[1])), by1 = Math.max(...box.map((q) => q[1]))
const centres = SX.map((x) => P(x, 0, 0)[0])
export function pick(p: Vec2): number {
  if (p[0] < bx0 || p[0] > bx1 || p[1] < by0 || p[1] > by1) return -1
  let best = -1, bd = Infinity
  centres.forEach((c, i) => { const d = Math.abs(c - p[0]); if (d < bd) { bd = d; best = i } })
  return best
}

type Bar = { i: number; parts: Solid[]; dots: SVGCircleElement[]; lit: string[]; z: Tween; drawn: number }

/** A disc of radius r standing across the bar at y, centred on (x, z): the bar runs along y. */
const disc = (x: number, z: number, r: number, y: number, n = 28): Vec2[] =>
  Array.from({ length: n }, (_, k) => { const a = (2 * Math.PI * k) / n; return P(x + r * Math.cos(a), y, z + r * Math.sin(a)) })
const cyl = (x: number, z: number, r: number, y0: number, y1: number) => poly(hull(disc(x, z, r, y0).concat(disc(x, z, r, y1))))

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let stag = value
  const front = facing(C)
  const g = mk('g', {}, svg)
  const box3 = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, r = 1.2, b = 0.7) => {
    const [o, i] = rings(x0, y0, x1, y1, r, b)
    put(solid(g), prism(P, front, o, i, z0, z1))
  }

  // The floor, and on it the squat rack: a base, two uprights joined at the top, J-hooks, safety arms.
  box3(FX0, -FY, FX1, FY, -3, 0, 8, 2)
  box3(-13, -18, 13, 18, 0, 2, 3, 1)
  for (const s of [-1, 1]) {
    const y0 = s < 0 ? -14.5 : 11.5, y1 = y0 + 3
    box3(-4.5, y0, -1.5, y1, 2, 62, 0.8, 0.5)
    box3(-1.5, y0, 3.5, y1, START[0] - BR - 2.5, START[0] - BR, 0.8, 0.5)
    box3(-1.5, y0, 17, y1, 24, 26.5, 0.8, 0.5)
  }
  box3(-4.5, -14.5, -1.5, 14.5, 62, 65, 0.8, 0.5)

  // The bench: the far upright, two legs, the pad, then the near upright, each upright with its hook.
  const benchPost = (y0: number) => {
    box3(47, y0, 50, y0 + 3, 0, 34, 0.8, 0.5)
    box3(50, y0, 54.5, y0 + 3, START[1] - BR - 2.5, START[1] - BR, 0.8, 0.5)
  }
  benchPost(-13)
  box3(47, -5, 51, 5, 0, 11, 1, 0.6)
  box3(76, -5, 80, 5, 0, 11, 1, 0.6)
  box3(44, -6, 83, 6, 11, 14.5, 2.5, 1)
  benchPost(10)

  // The bars, far to near. Each has its column of frames behind it, then a far sleeve, a plate, the shaft, a plate, a sleeve.
  const bars: Bar[] = BX.map((x, i) => {
    const dots = Array.from({ length: NDOT }, (_, k) => {
      const el = mk('circle', { r: 1.5, class: 'dot off' }, g)
      place(el, P(x, 0, START[i] + ((END[i] - START[i]) * k) / (NDOT - 1)))
      return el
    })
    const parts = Array.from({ length: 5 }, () => solid(g))
    return { i, parts, dots, lit: dots.map(() => 'dot off'), z: tween(REST[i]), drawn: NaN }
  })

  let bright = 2
  function draw(b: Bar, z: number, force: boolean) {
    if (z === b.drawn && !force) return
    b.drawn = z
    const x = BX[b.i], [fs, fp, sh, np, ns] = b.parts
    fs.sil.setAttribute('d', cyl(x, z, SR, -HALF, -IN - PT))
    fp.sil.setAttribute('d', cyl(x, z, R, -IN - PT, -IN))
    fp.cr.setAttribute('d', poly(disc(x, z, R - 1.3, -IN)))
    sh.sil.setAttribute('d', cyl(x, z, BR, -IN, IN))
    np.sil.setAttribute('d', cyl(x, z, R, IN, IN + PT))
    np.cr.setAttribute('d', poly(disc(x, z, R - 1.3, IN + PT)))
    ns.sil.setAttribute('d', cyl(x, z, SR, IN + PT, HALF))
    // The frames the bar has passed light up, on the bright bar only.
    const f = progress(b.i, z)
    b.dots.forEach((el, k) => {
      const cls = b.i === bright && f >= k / (NDOT - 1) - 0.02 ? 'dot' : 'dot off'
      if (cls !== b.lit[k]) { b.lit[k] = cls; el.setAttribute('class', cls) }
    })
  }

  const B = register(stage, (_dt, now) => {
    let moving = false
    bars.forEach((b) => { draw(b, tval(b.z, now), false); if (!tdone(b.z, now)) moving = true })
    return moving
  })
  bag.add(B.unregister)

  let act = -2
  function setActive(a: number) {
    if (a === act) return
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : 2
    act = a
    bright = a < 0 ? 2 : a
    bars.forEach((b, i) => {
      tset(b.z, a < 0 ? REST[i] : i === a ? END[i] : START[i], now, Math.abs(i - from) * stag)
      b.parts.forEach((s) => s.sil.classList.toggle('hi', i === bright))
      draw(b, tval(b.z, now), true)
    })
    read.textContent = a < 0 ? 'rest' : LIFTS[a]
    B.wake()
  }
  setActive(-1)

  bag.add(pointer(stage, { move: (p) => setActive(pick(p)), leave: () => setActive(-1) }))
  bag.add(() => svg.replaceChildren())

  return { set: (v) => { stag = v }, destroy: bag.dispose }
}

export const lifts: FigureDef = {
  name: 'lifts',
  label: 'A squat rack, a bench and a bar on the floor, each bar with a column of frames along its path: the lift is told by how the bar moves.',
  value: STAGGER,
  tour: [[112, 100], [205, 165], [288, 215], null],
  mount,
}

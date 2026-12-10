import {
  Cam, clamp, facing, fit, proj, prism, rings, ringAt, poly, rrect, seg,
  tween, tset, tval, tdone, disposer, mk, pointer, put, register, solid,
  type FigureMount, type Projector, type Ring, type Sample, type Solid, type Tween, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Gantt, the cover of the genetic algorithm for job shop scheduling: a tray of
 * three machine lanes holding nine bars, one per operation, as tall as the job
 * they belong to. A stop stands where the last bar ends, the makespan, and a
 * pair of posts on the rim, a dashed line between them, mark the best there is. The pointer's x
 * picks a generation: bars hop past each other into the order that generation
 * evolved, and the stop slides toward the line. Drawn to Hairline's ten rules.
 */

/** Three jobs, each a route through the three machines: [machine, duration]. */
export const JOBS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[1, 4], [0, 4], [2, 3]],
  [[1, 2], [2, 2], [0, 4]],
  [[2, 5], [0, 4], [1, 2]],
]
/** The best chromosome of four generations, each an operation order (job ids, the k-th of a job its k-th step). */
export const GENS: ReadonlyArray<readonly number[]> = [
  [0, 0, 0, 1, 2, 1, 1, 2, 2],
  [0, 0, 0, 1, 1, 1, 2, 2, 2],
  [0, 0, 1, 2, 1, 0, 1, 2, 2],
  [0, 0, 1, 2, 1, 0, 2, 1, 2],
]
export const BEST = 16, REST_G = 1
const GEN_N = [0, 8, 30, 90]

/** Decodes a chromosome into a semi-active schedule: each operation starts as soon as its job and its machine are free. */
export function decode(ch: readonly number[]) {
  const next = [0, 0, 0], jobFree = [0, 0, 0], macFree = [0, 0, 0]
  const start = JOBS.map((j) => j.map(() => 0)), order: number[][] = [[], [], []]
  for (const j of ch) {
    const k = next[j]++, [m, d] = JOBS[j][k], s = Math.max(jobFree[j], macFree[m])
    start[j][k] = s
    jobFree[j] = macFree[m] = s + d
    order[m].push(j)
  }
  return { start, order, makespan: Math.max(...macFree) }
}
const PLANS = GENS.map(decode)

const U = 4.6, PITCH = 16, LW = 12, GAP = 1.2, HOP = 12, FH = 15, POST = 9, STAGGER = 40
const H = [5, 7.5, 10]
const END = 28 * U, Y1 = 2 * PITCH + LW
// The schedule is laid out in (time, lane): time runs away up the right of the frame, lanes stack toward the eye.
const world = ([t, l, z]: Vec3): Vec3 => [l, -t, z]
export const EXTREMES: Vec3[] = ([
  [-8, -8, -3], [END + 10, Y1 + 8, -3], [END + 10, -8, -3], [-8, Y1 + 8, -3],
  [0, 0, H[2] + HOP], [END, 0, H[2] + HOP], [END + 4, -4, FH], [END + 4, Y1 + 4, FH],
] as Vec3[]).map(world)
const C = Cam(45, 0.5, 1.95)
fit(C, EXTREMES, 200, 166)
export const P = proj(C)
const Q: Projector = (t, l, z) => P(l, -t, z)

/** The generation for a viewBox point: only its x, read across fixed bands of the frame (rule 01). */
export const band = (p: Vec2) => clamp(Math.round(((p[0] - 90) / 220) * (GENS.length - 1)), 0, GENS.length - 1)

type Bar = { j: number; k: number; m: number; ring: Ring; inner: Ring; el: Solid; x: Tween; gen: number; hop: boolean; dx: number; dz: number }

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let stag = value
  const fw = facing(C), front = (q: Sample) => fw({ u: q.v, v: -q.u, nu: q.nv, nv: -q.nu })
  const at = (dt: number, dz = 0): Projector => (t, l, z) => Q(t + dt, l, z + dz)
  const g = mk('g', {}, svg)

  // The tray, its three lanes, and the dashed line where the best schedule ends.
  const [tr, ti] = rings(-8, -8, END + 10, Y1 + 8, 7, 1.8)
  put(solid(g), prism(Q, front, tr, ti, -3, 0))
  for (let m = 0; m < 3; m++) mk('path', { d: poly(ringAt(Q, rrect(-3, m * PITCH - 1.5, END + 3, m * PITCH + LW + 1.5, 3, 4), 0)), class: 'nf lo' }, g)

  // Back to front: the far post, the stop, the line on the floor, the bars (each as tall as its job), the near post.
  const post = (l: number) => {
    const [r, i] = rings(BEST * U - 1.8, l, BEST * U + 1.8, l + 2.6, 1.1, 0.6)
    put(solid(g), prism(Q, front, r, i, 0, POST))
  }
  post(-7.6)
  const [sr, si] = rings(0, -4, 2.4, Y1 + 4, 1.1, 0.6)
  const stop = solid(g)
  stop.sil.classList.add('hi')
  mk('path', { d: seg(Q(BEST * U, -5, 0), Q(BEST * U, Y1 + 5, 0)), class: 'nf dash' }, g)
  const bg = mk('g', {}, g)
  post(Y1 + 5)
  const bars: Bar[] = []
  JOBS.forEach((route, j) => route.forEach(([m, d], k) => {
    const [ring, inner] = rings(GAP / 2, m * PITCH, d * U - GAP / 2, m * PITCH + LW, 1.6, 0.8)
    bars.push({ j, k, m, ring, inner, el: solid(bg), x: tween(PLANS[REST_G].start[j][k] * U), gen: REST_G, hop: false, dx: NaN, dz: NaN })
  }))
  let drawnStop = NaN, painted = ''

  const B = register(stage, (_dt, now) => {
    let moving = false, end = 0
    for (const b of bars) {
      const x = tval(b.x, now), d = JOBS[b.j][b.k][1]
      if (!tdone(b.x, now)) moving = true
      const span = b.x.to - b.x.from, e = span ? clamp((x - b.x.from) / span, 0, 1) : 1
      const z = b.hop ? HOP * Math.sin(Math.PI * e) : 0
      end = Math.max(end, x + d * U)
      if (x === b.dx && z === b.dz) continue
      b.dx = x; b.dz = z
      put(b.el, prism(at(x, z), front, b.ring, b.inner, 0, H[b.j]))
    }
    // Back to front: lane by lane from the far one, along each lane from the latest, a hopping bar over the rest (rule 06).
    const keyed = bars.map((b) => ({ b, o: b.m * 1e4 + (b.dz > 0.01 ? 5e3 : 0) - b.dx }))
    keyed.sort((p, q) => p.o - q.o)
    const order = keyed.map((p) => `${p.b.j}${p.b.k}`).join('')
    if (order !== painted) { painted = order; for (const p of keyed) bg.appendChild(p.b.el.g) }
    if (end !== drawnStop) { drawnStop = end; put(stop, prism(at(end + 1.2), front, sr, si, 0, FH)) }
    return moving
  })
  bag.add(B.unregister)

  let shown = -2
  function setGen(a: number, px: number) {
    if (a === shown) return
    const now = performance.now(), gen = a < 0 ? REST_G : a, plan = PLANS[gen]
    shown = a
    for (const b of bars) {
      const to = plan.start[b.j][b.k] * U, was = PLANS[b.gen]
      b.gen = gen
      if (to === b.x.to) continue
      const c = Q(tval(b.x, now) + (JOBS[b.j][b.k][1] * U) / 2, b.m * PITCH + LW / 2, 0)[0]
      b.hop = was.order[b.m].indexOf(b.j) !== plan.order[b.m].indexOf(b.j)
      tset(b.x, to, now, Math.round(Math.abs(c - px) / 32) * stag)
    }
    read.textContent = a < 0 ? 'rest' : `gen ${GEN_N[gen]} · ${plan.makespan}`
    B.wake()
  }
  setGen(-1, 200)

  bag.add(pointer(stage, { move: (p) => setGen(band(p), p[0]), leave: () => setGen(-1, 200) }))
  bag.add(() => svg.replaceChildren())

  return { set: (v) => { stag = v }, destroy: bag.dispose }
}

export const gantt: FigureDef = {
  name: 'gantt',
  label: 'A schedule of three machines evolving: jobs swap places generation by generation until the last one ends at the best time.',
  value: STAGGER,
  tour: [[110, 166], [237, 166], [300, 166], null],
  mount,
}

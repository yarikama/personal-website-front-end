import {
  Cam, clamp, facing, fillet, fit, poly, proj, prism, rings, ringAt, rrect,
  spring, stepS, disposer, mk, pointer, put, register, solid,
  type FigureMount, type Ring, type Solid, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Zipper, the cover of the relational database engine: its sort-merge join,
 * drawn as a zip. Each tape carries one sorted run as a row of teeth, spaced
 * by key, so each row has gaps where the other run's keys belong. The pull
 * is the merge cursor: behind it the two rows mesh into one evenly spaced,
 * sorted row; ahead of it they splay apart. The pointer moves the pull. At
 * rest it is a little under half closed, and the pull carries the bright edge.
 * Drawn to Hairline's ten rules.
 */

/** The two sorted runs. Each tooth's place on the zip is its key's rank in the merged run. */
export const RUN_A = [2, 3, 7, 11, 12, 13, 18, 22], RUN_B = [1, 5, 8, 9, 15, 16, 19, 24]

/** A two-pointer merge of two sorted runs: which run each place of the output comes from. */
export function merge(a: readonly number[], b: readonly number[]): ('a' | 'b')[] {
  const out: ('a' | 'b')[] = []
  let i = 0, j = 0
  while (i < a.length || j < b.length) out.push(j >= b.length || (i < a.length && a[i] <= b[j]) ? (i++, 'a') : (j++, 'b'))
  return out
}

const ORDER = merge(RUN_A, RUN_B), N = ORDER.length
const PITCH = 9, L = N * PITCH, TT = 1.2, TW = 11, EDGE = 2, C0 = 1.5, W0 = 4, U = 18
const TL = 3.6, TH = 6.5, TZ = 4, SL = 9, SH = 6, TOP = TT + SH, HIDE = SL + TL
const XA = -18, XB = L + 11, REST_S = 62, SPREAD = 12, THMAX = 16
export const SMIN = -2, SMAX = L - 8
const toothX = (i: number) => PITCH * (i + 0.5)

/** How far a row has moved off the zip's centre line, `u` past the pull, for a spread of `th` degrees. */
export function off(u: number, th: number): number {
  if (u <= 0) return 0
  const w = Math.min(u / SL, 1), t = Math.tan((th * Math.PI) / 180)
  return W0 * w * w * (3 - 2 * w) + t * (u < U ? (u * u) / (2 * U) : u - U / 2)
}
const slope = (u: number, th: number) => (u <= 0 ? 0 : Math.atan(Math.tan((th * Math.PI) / 180) * Math.min(u / U, 1)))

/** How many keys have been merged with the pull at `s`: the teeth already inside it or behind it. */
export const merged = (s: number) => ORDER.filter((_, i) => toothX(i) < s + TL + 1).length

// The camera, fitted to the widest pose (the pull all the way down, the spread at its far end) and the pull at
// either end, so no pose leaves the 400 × 320 frame. Those far points are exported for the frame test.
const YMAX = off(XB - SMIN, THMAX) + EDGE + TW
export const EXTREMES: Vec3[] = [
  [XA, -EDGE - TW, 0], [XA, EDGE + TW, 0], [XB, -YMAX, 0], [XB, YMAX, 0], [XB, -YMAX, TT + TZ],
  [SMIN - 21, 0, TOP + 1.2], [SMIN - SL, -SL, TOP + 1.2], [SMAX + SL, -12, TOP + 1.2], [SMAX + SL, 12, TT],
]
const C = Cam(45, 0.5, 2.15)
fit(C, EXTREMES, 200, 166)
export const P = proj(C)

// Where the pull goes for a viewBox point (rule 01): the pointer read along the zip's centre line, which never moves.
const A = P(0, 0, TT), D = ((q) => [q[0] - A[0], q[1] - A[1]])(P(1, 0, TT))
export const pull = (p: Vec2) => clamp(((p[0] - A[0]) * D[0] + (p[1] - A[1]) * D[1]) / (D[0] ** 2 + D[1] ** 2), SMIN, SMAX)

/** A ring turned by `a` radians and moved to (x, y), its normals turned with it. */
const moved = (ring: Ring, x: number, y: number, a: number): Ring => {
  const c = Math.cos(a), s = Math.sin(a)
  return ring.map((q) => ({ u: x + q.u * c - q.v * s, v: y + q.u * s + q.v * c, nu: q.nu * c - q.nv * s, nv: q.nu * s + q.nv * c }))
}
/** A closed outline, counter-clockwise, as a ring with outward normals. */
const ringOf = (pts: Vec2[]): Ring => pts.map((p, i) => {
  const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]
  const tx = b[0] - a[0], ty = b[1] - a[1], n = Math.hypot(tx, ty) || 1
  return { u: p[0], v: p[1], nu: ty / n, nv: -tx / n }
})
// The pull's body tapers: narrow where the meshed row leaves it, wide where the two rows go in.
const trapezoid = (b: number) => ringOf(fillet([[SL - b, -12 + b], [SL - b, 12 - b], [-SL + b, 9 - b], [-SL + b, -9 + b]], [3 - b, 3 - b, 3 - b, 3 - b]))

type Tooth = { i: number; side: number; el: Solid }

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let th = clamp(value, 4, THMAX)
  const front = facing(C)
  const g = mk('g', {}, svg)

  // The two tapes, far then near: a thickness line under each, then its top.
  const tapes = [-1, 1].map(() => [mk('path', { class: 'lo' }, g), mk('path', { class: 'sil' }, g)])
  // The bottom stop, below the first tooth.
  const [br, bi] = rings(-14, -7, -9, 7, 2, 0.8)
  put(solid(g), prism(P, front, br, bi, TT, TT + 3.5))

  // The teeth, the pull and the top stops share one layer, reordered by depth as the pull moves (rule 06).
  const layer = mk('g', {}, g)
  const [tr, ti] = rings(-TL, -TH, TL, TH, 1.6, 0.8)
  const teeth: Tooth[] = ORDER.map((r, i) => ({ i, side: r === 'a' ? -1 : 1, el: solid(layer) }))
  const slider = mk('g', {}, layer)
  const body = solid(slider), tab = solid(slider)
  const hole = mk('path', { class: 'nf lo' }, slider)
  body.sil.classList.add('hi')
  tab.sil.classList.add('hi')
  const ring0 = trapezoid(0), inner0 = trapezoid(1.2)
  const [sr, si] = rings(-2.2, -5, 2.2, 5, 1.4, 0.7)
  const stops = [-1, 1].map(() => solid(layer))

  const sp = spring(REST_S)
  let drawn = '', order = ''

  function tapeOutline(side: number, s: number): Vec2[] {
    const xs: number[] = []
    for (let x = XA; x < XB; x += 4) xs.push(x)
    xs.push(XB)
    const edge = (k: number) => xs.map((x): Vec2 => [x, side * (off(x - s, th) + k)])
    const pts = [...edge(EDGE), ...edge(EDGE + TW).reverse()]
    const corner = (k: number) => k === 0 || k === xs.length - 1 || k === xs.length || k === pts.length - 1
    return fillet(pts, pts.map((_, k) => (corner(k) ? 3 : 0)), 3)
  }

  function draw() {
    const s = sp.x, key = `${s.toFixed(3)},${th}`
    if (key === drawn) return
    drawn = key
    tapes.forEach(([base, top], k) => {
      const o = tapeOutline(k ? 1 : -1, s)
      base.setAttribute('d', poly(o.map((q) => P(q[0], q[1], 0))))
      top.setAttribute('d', poly(o.map((q) => P(q[0], q[1], TT))))
    })
    for (const t of teeth) {
      const x = toothX(t.i), u = x - s
      t.el.g.style.display = Math.abs(u) < HIDE ? 'none' : ''
      const y = t.side * (off(u, th) + C0), a = t.side * slope(u, th)
      put(t.el, prism(P, front, moved(tr, x, y, a), moved(ti, x, y, a), TT, TT + TZ))
    }
    put(body, prism(P, front, moved(ring0, s, 0, 0), moved(inner0, s, 0, 0), TT, TOP))
    const [tb, tbi] = rings(s - 21, -3.5, s + 1, 3.5, 3, 1)
    put(tab, prism(P, front, tb, tbi, TOP, TOP + 1.2))
    hole.setAttribute('d', poly(ringAt(P, rrect(s - 18.5, -1.6, s - 14.5, 1.6, 1.6, 4), TOP + 1.2)))
    stops.forEach((el, k) => {
      const side = k ? 1 : -1, x = L + 6, u = x - s, y = side * (off(u, th) + C0), a = side * slope(u, th)
      put(el, prism(P, front, moved(sr, x, y, a), moved(si, x, y, a), TT, TT + 3))
    })
    // Back to front: the teeth behind the pull by depth, the pull, then the teeth ahead of it, then the stops.
    const depth = (t: Tooth) => toothX(t.i) + t.side * (off(toothX(t.i) - s, th) + C0)
    const behind = teeth.filter((t) => toothX(t.i) < s).sort((p, q) => depth(p) - depth(q))
    const ahead = teeth.filter((t) => toothX(t.i) >= s).sort((p, q) => depth(p) - depth(q))
    const next = [...behind.map((t) => t.el.g), slider, ...ahead.map((t) => t.el.g), ...stops.map((e) => e.g)]
    const nkey = next.map((e) => (e === slider ? 's' : teeth.findIndex((t) => t.el.g === e))).join(',')
    if (nkey !== order) { order = nkey; for (const e of next) layer.appendChild(e) }
  }

  const B = register(stage, (dt) => {
    const moving = stepS(sp, dt)
    draw()
    return moving
  })
  bag.add(B.unregister)

  function aim(p: Vec2 | null) {
    sp.t = p ? pull(p) : REST_S
    read.textContent = p ? `${merged(sp.t)}/${N}` : 'rest'
    B.wake()
  }
  aim(null)

  bag.add(pointer(stage, { move: (p) => aim(p), leave: () => aim(null) }))
  bag.add(() => svg.replaceChildren())

  return { set: (v) => { th = clamp(v, 4, THMAX); B.wake() }, destroy: bag.dispose }
}

export const zipper: FigureDef = {
  name: 'zipper',
  label: 'A zip whose two rows of teeth are two sorted runs: the pull merges them into one sorted row, as a sort-merge join does.',
  value: SPREAD,
  tour: [[240, 189], [82, 109], [191, 164], null],
  mount,
}

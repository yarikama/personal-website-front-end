import {
  Cam, circ, clamp, facing, fit, poly, proj, prism, ringAt, rrect, seg,
  tween, tset, tval, tdone, disposer, flatDot, mk, place, pointer, put, register, solid,
  type FigureMount, type Solid, type Tween, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Platters, the cover of the relational database engine: the database
 * cylinder, built the way the engine was, from the storage layer up. Four
 * platters stand in a stack: the disk at the bottom (its tracks), the buffer
 * pool on it (a ring of page frames, the pinned ones dotted), the B+ tree
 * index above (root, inner nodes and a chain of leaves), and the query layer
 * as the lid. The pointer picks a layer and the platters above it lift,
 * staggered out from it, to open that layer. At rest the index is half open
 * and carries the bright edge. Drawn to Hairline's ten rules.
 */

const R = 34, T = 10, GAP = 2.5, STEP = T + GAP, NP = 4, LMAX = 46, LIFT = 40, REST_G = 2, REST_L = 24, STAG = 40
export const LAYERS = ['disk', 'buffer', 'index'] as const
const base = (j: number) => j * STEP
const H = base(NP - 1) + T

// The camera, fitted to the stack with its widest opening, so no pose leaves the 400 × 320 frame.
const rim = Array.from({ length: 16 }, (_, k): Vec2 => [R * Math.cos((k * Math.PI) / 8), R * Math.sin((k * Math.PI) / 8)])
export const EXTREMES: Vec3[] = [...rim.map(([x, y]): Vec3 => [x, y, 0]), ...rim.map(([x, y]): Vec3 => [x, y, H + LMAX])]
const C = Cam(45, 0.5, 2.45)
fit(C, EXTREMES, 200, 166)
export const P = proj(C)

// The layer under a viewBox point, or -1 (rule 01): read against the closed stack, which never moves. Each
// layer's band is where its top meets the front of the stack; the pointer takes the nearest band.
const front = facing(C), near = (z: number) => P(R * Math.SQRT1_2, R * Math.SQRT1_2, z)
const cx = near(0)[0], bands = LAYERS.map((_, g) => near(base(g) + T + GAP / 2)[1])
const top = P(-R * Math.SQRT1_2, -R * Math.SQRT1_2, H + LMAX)[1], bottom = near(0)[1]
export function pick(p: Vec2): number {
  if (Math.abs(p[0] - cx) > R * C.S + 6 || p[1] < top - 10 || p[1] > bottom + 10) return -1
  let best = 0
  bands.forEach((y, g) => { if (Math.abs(y - p[1]) < Math.abs(bands[best] - p[1])) best = g })
  return best
}

/** How far each platter is lifted when layer `g` is open by `lift` (none open for -1): every platter above it. */
export const lifts = (g: number, lift: number) => Array.from({ length: NP }, (_, j) => (g >= 0 && j > g ? lift : 0))

// A point on a platter's top, `a` across the screen and `d` toward the viewer, both in world units.
const on = (a: number, d: number, z: number) => P((a + d) * Math.SQRT1_2, (d - a) * Math.SQRT1_2, z)

/** What each layer shows on its top: tracks, page frames, the index's nodes. */
function marks(j: number, g: SVGGElement) {
  const z = base(j) + T
  if (j === 0) for (const r of [0.3, 0.55, 0.8]) mk('path', { d: poly(ringAt(P, circ(R * r, 48), z)), class: 'nf lo' }, g)
  if (j === 1) for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, u = 0.62 * R * Math.cos(a), v = 0.62 * R * Math.sin(a)
    mk('path', { d: poly(ringAt(P, rrect(u - 3.5, v - 3.5, u + 3.5, v + 3.5, 1.2, 3), z)), class: 'nf' }, g)
    if (k % 3 === 1) place(flatDot(g, C, 1.3, 'dot m'), P(u, v, z))
  }
  if (j === 2) {
    const root: Vec2 = [0, -20], inner: Vec2[] = [[-14, -6], [0, -6], [14, -6]]
    const leaves = Array.from({ length: 6 }, (_, k): Vec2 => [-20 + k * 8, 10])
    const at = (q: Vec2) => on(q[0], q[1], z)
    const lines = [
      ...inner.map((q) => seg(at(root), at(q))),
      ...leaves.map((q, k) => seg(at(inner[Math.floor(k / 2)]), at(q))),
      seg(at(leaves[0]), at(leaves[5])),
    ]
    mk('path', { d: lines.join(''), class: 'nf lo' }, g)
    for (const q of [root, ...inner]) place(flatDot(g, C, 1.4, 'dot m'), at(q))
    for (const q of leaves) mk('path', { d: poly(ringAt(P, rrect(-2, -2, 2, 2, 0.8, 2).map((s) => ({ ...s, u: s.u + (q[0] + q[1]) * Math.SQRT1_2, v: s.v + (q[1] - q[0]) * Math.SQRT1_2 })), z)), class: 'nf' }, g)
  }
}

type Platter = { g: SVGGElement; el: Solid; z: Tween; drawn: number }

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let lift = clamp(value, 16, LMAX)
  const root = mk('g', {}, svg)
  const ring = circ(R, 64), inner = circ(R - 1.6, 64)

  // Bottom to top, each with its marks, so a platter covers the one under it (rule 06). Each moves as one group.
  const platters: Platter[] = Array.from({ length: NP }, (_, j) => {
    const g = mk('g', {}, root), el = solid(g)
    put(el, prism(P, front, ring, inner, base(j), base(j) + T))
    marks(j, g)
    return { g, el, z: tween(lifts(REST_G, REST_L)[j]), drawn: NaN }
  })

  const B = register(stage, (_dt, now) => {
    let moving = false
    for (const p of platters) {
      const z = tval(p.z, now)
      if (!tdone(p.z, now)) moving = true
      if (z === p.drawn) continue
      p.drawn = z
      p.g.setAttribute('transform', `translate(0 ${(-z * C.S * Math.sqrt(1 - C.k * C.k)).toFixed(2)})`)
    }
    return moving
  })
  bag.add(B.unregister)

  let act = -2
  function open(g: number) {
    if (g === act) return
    const now = performance.now(), to = g < 0 ? lifts(REST_G, REST_L) : lifts(g, lift), from = g < 0 ? REST_G : g
    act = g
    platters.forEach((p, j) => {
      tset(p.z, to[j], now, Math.abs(j - from - 0.5) * STAG)
      p.el.sil.classList.toggle('hi', j === from)
    })
    read.textContent = g < 0 ? 'rest' : LAYERS[g]
    B.wake()
  }
  open(-1)

  bag.add(pointer(stage, { move: (p) => open(pick(p)), leave: () => open(-1) }))
  bag.add(() => svg.replaceChildren())

  return { set: (v) => { lift = clamp(v, 16, LMAX); if (act >= 0) { const g = act; act = -2; open(g) } }, destroy: bag.dispose }
}

export const platters: FigureDef = {
  name: 'platters',
  label: 'A database cylinder of four platters, from the disk up to the query layer: the pointer lifts the stack open at one layer.',
  value: LIFT,
  tour: [[214, 228], [188, 284], [206, 256], null],
  mount,
}

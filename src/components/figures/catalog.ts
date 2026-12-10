import {
  Cam, circ, facing, fit, hull, poly, proj, prism, rad, rings, ringAt, rrect, seg,
  spring, stepS, tween, tset, tval, tdone, disposer, mk, place, pointer, put, register, solid,
  type FigureMount, type Ring, type Solid, type Spring, type Tween, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Catalog, the cover of the multi-agent system with RAG: a card catalog, the
 * store the agents read from before they answer, and three small robots, the
 * agents, working it. The pointer is the question: the three drawers nearest
 * it slide out, the nearest furthest, and the robot nearest that drawer
 * reaches up to it. At rest the top corner drawer is out furthest, with the
 * bright edge, and the robot beside it reaches. Drawn to Hairline's ten rules.
 */

export const NC = 4, NR = 4, K = 3
const CW = 24, RH = 14, F = 4, G = 1.4, D = 24, SHUT = 1.4, OUT = 17, REACH = 1
const W = NC * CW + 2 * F, H = NR * RH + 2 * F, BASE = 7, TOP = 3
// Where the question is before anyone asks one, in drawer units (column, row from the top).
const REST_Q: Vec2 = [3.3, 0.9]
// The robots: where they stand on the floor in front of the drawers, and their body, head, arm and antenna.
export const RX = [16, 52, 88]
const RY = D + OUT + 10.5, Z0 = -BASE, BX = 5.2, BY = 4.4, BH = 12.5, HX = 6.2, HY = 5.4, HZ0 = Z0 + BH + 2.2, HZ1 = HZ0 + 8
const ARM = 10.5, AR = 1.5, HAND = 2.3, SZ = Z0 + BH - 1.5, ANT = 5.5, IDLE = 30, FLOOR = 3

export const EXTREMES: Vec3[] = [
  [-2, -2, H + TOP], [W + 2, -2, H + TOP], [W + 2, D + 2, H + TOP], [-2, D + 2, H + TOP],
  [-8, -8, Z0 - FLOOR], [W + 8, -8, Z0 - FLOOR], [W + 8, RY + 9, Z0 - FLOOR], [-8, RY + 9, Z0 - FLOOR],
  [F, D + OUT, F], [W - F, D + OUT, F], [F, D + OUT, H - F], [W - F, D + OUT, H - F],
  ...RX.map((x): Vec3 => [x, RY, HZ1 + ANT + 1]), ...RX.map((x): Vec3 => [x + BX + AR, RY, SZ + ARM + HAND]),
]
const C = Cam(45, 0.5, 2.1)
fit(C, EXTREMES, 200, 166)
export const P = proj(C)

/**
 * The point of the cabinet's front under a viewBox point, as [x, z] on the plane of the drawer fronts
 * when shut, which never moves (rule 01); null off the cabinet.
 */
export function face(p: Vec2): Vec2 | null {
  const c = Math.cos(C.az), s = Math.sin(C.az), zf = Math.sqrt(1 - C.k * C.k)
  const x = ((p[0] - C.ox) / C.S + D * s) / c
  const z = ((x * s + D * c) * C.k - (p[1] - C.oy) / C.S) / zf
  return x > -CW / 2 && x < W + CW / 2 && z > -RH / 2 && z < H + RH / 2 ? [x, z] : null
}

/** A question as drawer units, from a point on the front. */
const cell = (q: Vec2): Vec2 => [(q[0] - F) / CW, (H - F - q[1]) / RH]

/** How far each drawer stands out for a question at `q` (drawer units): the K nearest open, the nearest furthest; the rest stay shut. */
export function openings(q: Vec2, reach: number): number[] {
  const score: number[] = []
  for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++)
    score.push(Math.exp(-((i + 0.5 - q[0]) ** 2 + (j + 0.5 - q[1]) ** 2) / (2 * reach ** 2)))
  // Ranked, not cut at a score, so a question between drawers still opens exactly K.
  const kept = new Set(score.map((_, n) => n).sort((a, b) => score[b] - score[a]).slice(0, K)), top = Math.max(...score)
  return score.map((s, n) => (kept.has(n) ? SHUT + (OUT - SHUT) * (s / top) : SHUT))
}

/** The drawer at a point of the front, as `col·row`. */
const name = (f: Vec2) => {
  const [u, v] = cell(f)
  return `${Math.min(NC - 1, Math.max(0, Math.floor(u))) + 1}·${Math.min(NR - 1, Math.max(0, Math.floor(v))) + 1}`
}
/** The drawer a viewBox point is over, as `col·row`, or null off the cabinet. */
export function pick(p: Vec2): string | null {
  const f = face(p)
  return f && name(f)
}

/** The screen point of a drawer's shut front, its centre: where a hand would reach for it. */
export const front = (i: number, j: number): Vec2 => P(F + (i + 0.5) * CW, D, H - F - (j + 0.5) * RH)

/** The robot that answers a drawer (`j * NC + i`): the one standing nearest its column. */
export function robotFor(n: number): number {
  const x = F + ((n % NC) + 0.5) * CW
  return RX.reduce((b, r, k) => (Math.abs(r - x) < Math.abs(RX[b] - x) ? k : b), 0)
}
/** How far the answering robot lifts its arm for a drawer, in degrees from hanging: the higher the drawer, the higher the reach. */
export const lift = (n: number) => 100 + 18 * (NR - 1 - Math.floor(n / NC))

type Robot = { x: number; arm: SVGPathElement; a: Tween; drawn: number }

type Drawer = {
  n: number; x0: number; x1: number; z0: number; z1: number
  el: Solid; cards: SVGPathElement; label: SVGPathElement; pull: SVGEllipseElement; sp: Spring; drawn: number
}

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let reach = value, at: Vec2 | null = null
  const faces = facing(C)
  const g = mk('g', {}, svg)

  // The floor they all stand on.
  const [fr, fi] = rings(-8, -8, W + 8, RY + 9, 8, 2)
  put(solid(g), prism(P, faces, fr, fi, Z0 - FLOOR, Z0))

  // The plinth, then the carcass. Its top goes on last: it sits above every drawer.
  const [br, bi] = rings(2, 2, W - 2, D - 2, 3, 1)
  put(solid(g), prism(P, faces, br, bi, -BASE, 0))
  const [cr] = rings(0, 0, W, D, 4, 1.4)
  put(solid(g), prism(P, faces, cr, null, 0, H))

  // The drawers, column by column from the far end and each column from the floor up, so appending is
  // painting back to front: a nearer column, or a drawer above, covers.
  const drawers: Drawer[] = []
  for (let i = 0; i < NC; i++) for (let j = NR - 1; j >= 0; j--) {
    const x0 = F + i * CW + G, x1 = F + (i + 1) * CW - G, z1 = H - F - j * RH - G, z0 = H - F - (j + 1) * RH + G
    const el = solid(g)
    drawers.push({
      n: j * NC + i, x0, x1, z0, z1, el,
      cards: mk('path', { class: 'nf lo' }, el.g),
      label: mk('path', { class: 'nf lo' }, el.g),
      pull: mk('ellipse', { rx: 1.1 * C.S, ry: 1.1 * C.S, class: 'dot off' }, el.g),
      sp: spring(SHUT, { eps: 0.03 }), drawn: NaN,
    })
  }

  const [tr, ti] = rings(-2, -2, W + 2, D + 2, 5, 1.6)
  put(solid(g), prism(P, faces, tr, ti, H, H + TOP))

  // The robots, nearest the camera, so last; each from the floor up: body, neck, a head wider than the
  // body with its visor on the side we see (they face the drawers), antenna, and the arm on the near side.
  const robots: Robot[] = RX.map((x) => {
    const [r0, i0] = rings(x - BX, RY - BY, x + BX, RY + BY, 2.2, 0.9)
    put(solid(g), prism(P, faces, r0, i0, Z0, Z0 + BH))
    put(solid(g), prism(P, faces, rrect(x - 1.8, RY - 1.8, x + 1.8, RY + 1.8, 1.5), null, Z0 + BH, HZ0))
    const [r1, i1] = rings(x - HX, RY - HY, x + HX, RY + HY, 2, 0.9)
    put(solid(g), prism(P, faces, r1, i1, HZ0, HZ1))
    const zm = (HZ0 + HZ1) / 2
    mk('path', { d: poly(rrect(RY - HY + 1.1, zm - 1.4, RY + 0.5, zm + 2, 1.3).map((q) => P(x + HX, q.u, q.v))), class: 'nf' }, g)
    mk('path', { d: seg(P(x, RY, HZ1), P(x, RY, HZ1 + ANT)), class: 'nf sil' }, g)
    place(mk('ellipse', { rx: 1.3 * C.S, ry: 1.3 * C.S, class: 'dot m' }, g), P(x, RY, HZ1 + ANT))
    return { x, arm: mk('path', { class: 'sil' }, g), a: tween(IDLE), drawn: NaN }
  })
  const knob = circ(AR, 16), hand = circ(HAND, 16)
  function drawArm(r: Robot, now: number) {
    const a = tval(r.a, now)
    if (a === r.drawn) return
    r.drawn = a
    // From the shoulder, swung toward the cabinet: 0° hangs down, 180° points straight up.
    const sx = r.x + BX + AR, hy = RY - 0.5 - ARM * Math.sin(rad(a)), hz = SZ - ARM * Math.cos(rad(a))
    const ends = knob.map((q) => P(sx + q.u, RY - 0.5 + q.v, SZ)).concat(hand.map((q) => P(sx + q.u, hy + q.v, hz)))
    r.arm.setAttribute('d', poly(hull(ends)))
  }

  function draw(d: Drawer) {
    const out = Math.max(SHUT, d.sp.x)
    if (out === d.drawn) return
    d.drawn = out
    const y1 = D + out, cx = (d.x0 + d.x1) / 2
    const ring: Ring = rrect(d.x0, D, d.x1, y1, 2)
    // An open drawer is a box with no lid: its whole inner rim shows, and the cards stand in it.
    const open = out > 4
    d.el.sil.setAttribute('d', prism(P, faces, ring, null, d.z0, d.z1).sil)
    d.el.cr.setAttribute('d', open ? poly(ringAt(P, rrect(d.x0 + 1.2, D, d.x1 - 1.2, y1 - 1.2, 1), d.z1)) : '')
    let cards = ''
    for (let y = D + 3; y < y1 - 3; y += 3.5) cards += seg(P(d.x0 + 2.6, y, d.z1 - 1.2), P(d.x1 - 2.6, y, d.z1 - 1.2))
    d.cards.setAttribute('d', cards)
    // On the front: the frame a label slips into, and the pull under it.
    const zm = (d.z0 + d.z1) / 2
    d.label.setAttribute('d', poly(rrect(cx - 4, zm + 1, cx + 4, zm + 4.2, 0.8).map((q) => P(q.u, y1, q.v))))
    place(d.pull, P(cx, y1, zm - 2))
  }

  const B = register(stage, (dt, now) => {
    let moving = false
    for (const d of drawers) { if (stepS(d.sp, dt)) moving = true; draw(d) }
    for (const r of robots) { drawArm(r, now); if (!tdone(r.a, now)) moving = true }
    return moving
  })
  bag.add(B.unregister)

  // The drawer that stands out furthest takes the bright edge and the bright pull; every other pull is dim.
  // The robot nearest it reaches for it; the others let their arms hang.
  function retarget(first: boolean) {
    const o = openings(at ? cell(at) : REST_Q, reach), lead = o.indexOf(Math.max(...o)), who = robotFor(lead)
    const now = performance.now()
    robots.forEach((r, k) => {
      tset(r.a, k === who ? lift(lead) : IDLE, now, 0)
      if (first) r.a.t0 = -1e9
    })
    for (const d of drawers) {
      d.sp.t = o[d.n]
      if (first) d.sp.x = d.sp.t
      const on = d.n === lead
      d.el.sil.classList.toggle('hi', on)
      d.pull.setAttribute('class', on ? 'dot' : 'dot off')
    }
    read.textContent = at ? `drawer ${name(at)}` : 'rest'
    B.wake()
  }
  retarget(true)

  bag.add(pointer(stage, {
    move: (p) => { at = face(p); retarget(false) },
    leave: () => { at = null; retarget(false) },
  }))
  bag.add(() => svg.replaceChildren())

  return { set: (v) => { reach = v; if (at) retarget(false) }, destroy: bag.dispose }
}

export const catalog: FigureDef = {
  name: 'catalog',
  label: 'Small robots working a card catalog: the drawers nearest the question slide out, and the nearest robot reaches for the first.',
  value: REACH,
  tour: [[150, 114], [257, 193], [186, 132], null],
  mount,
}

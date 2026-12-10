import {
  Cam, circ, clamp, facing, fit, hull, open, poly, proj, prism, rad, rings, rrect, run, unproj,
  tween, tset, tval, tdone, disposer, mk, place, pointer, put, register, solid,
  type FigureMount, type Ring, type Sample, type Solid, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Spout, the cover of the agentic hybrid graph & vector RAG system: a board
 * with three trays and, in its near corner, a swivelling spout holding one
 * ball, the query. The left tray is a pegboard strung between its pegs (the
 * graph), the right a file of upright cards (the vectors), the far one holds
 * both (hybrid). The pointer picks a tray; the spout swings to it and tips:
 * the route the agent chooses for each query. At rest the spout is mid-swing
 * and the ball carries the bright edge. Drawn to Hairline's ten rules.
 */

const B0 = -86, B1 = 16, BT = 3, TH = 14, TT = 2.5, ZP = 22, CL = 40, CW = 9, CT = 3, BR = 3.4
const REST_A = 203, REST_TIP = 3, TIP = 14, TMAX = 22, ZT = BT + TT
export const NAMES = ['graph', 'hybrid', 'vector']
export const ANGLES = [180, 225, 270]
const CENTRES: Vec2[] = [[-66, 0], [-66, -66], [0, -66]]
// Pegs [x, y, height] and cards [x0, x1, y] about each tray's centre: graph, hybrid, vector.
const PEGS: Vec3[][] = [[[-8, -7, 12], [5, -9, 8], [-1, 0, 15], [8, 4, 10], [-7, 8, 7]], [[-8, -8, 11], [-3, 0, 8], [-9, 7, 6]], []]
const LOOP = [[4, 0, 1, 3, 2, 0], [0, 1, 2], []]
const CARDS: Vec3[][] = [[], [[1, 11, -9], [1, 11, -3.5], [1, 11, 2], [1, 11, 7.5]], [-9, -4.5, 0, 4.5, 9].map((y): Vec3 => [-10, 10, y])]
const CARD_H = 13

export const EXTREMES: Vec3[] = [
  [B0, B0, 0], [B1, B1, 0], [B0, B1, 0], [B1, B0, 0],
  ...ANGLES.map((a): Vec3 => [CL * Math.cos(rad(a)), CL * Math.sin(rad(a)), ZP + CT + 2 * BR + 1]),
  [-74, -74, ZT + 12],
]
const C = Cam(45, 0.5, 2.3)
fit(C, EXTREMES, 200, 166)
export const P = proj(C)

/**
 * The tray under a viewBox point, or -1. Tested against what never moves (Hairline's rule 01): the
 * point on the plane at the trays' middle height, then its bearing from the spout's pivot, so the
 * spout swinging under the pointer cannot change the choice.
 */
export function pick(p: Vec2): number {
  const [x, y] = unproj(C, p[0], p[1], ZT + 6)
  if (Math.hypot(x, y) < 46 || x > B1 + 6 || y > B1 + 6 || x < B0 - 14 || y < B0 - 14) return -1
  const a = (Math.atan2(y, x) * 180) / Math.PI
  const bear = a < 0 ? a + 360 : a
  let best = -1, bd = 30
  ANGLES.forEach((t, i) => { const d = Math.abs(bear - t); if (d < bd) { bd = d; best = i } })
  return best
}

const shift = (ring: Ring, x: number, y: number): Ring => ring.map((q) => ({ ...q, u: q.u + x, v: q.v + y }))
const turn = (ring: Ring, c: number, s: number): Ring =>
  ring.map((q) => ({ u: q.u * c - q.v * s, v: q.u * s + q.v * c, nu: q.nu * c - q.nv * s, nv: q.nu * s + q.nv * c }))

type Tray = { el: Solid }

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let tipTo = clamp(value, 0, TMAX)
  const front = facing(C)
  const g = mk('g', {}, svg)

  // The board, and on it the dashed arc the spout's mouth sweeps between the trays.
  const [br, bi] = rings(B0, B0, B1, B1, 10, 2)
  put(solid(g), prism(P, front, br, bi, 0, BT))
  const arc = Array.from({ length: 25 }, (_, k): Vec2 => { const a = rad(180 + (90 * k) / 24); return P(CL * Math.cos(a), CL * Math.sin(a), BT) })
  mk('path', { d: open(arc), class: 'nf dash' }, g)

  // The trays, far first: the hybrid tray, then the graph and the vector trays, each painted back to front.
  const peg = circ(2.2, 16)
  const trays: Tray[] = []
  for (const i of [1, 0, 2]) {
    const [cx, cy] = CENTRES[i]
    const [tr, ti] = rings(cx - TH, cy - TH, cx + TH, cy + TH, 5, 1.4)
    const el = solid(g)
    put(el, prism(P, front, tr, ti, BT, ZT))
    trays[i] = { el }
    const pegs = PEGS[i].slice().sort((a, b) => a[0] + a[1] - b[0] - b[1])
    for (const [x, y, h] of pegs) put(solid(g), prism(P, front, shift(peg, cx + x, cy + y), null, ZT, ZT + h))
    // The string runs from peg top to peg top.
    if (LOOP[i].length) mk('path', { d: open(LOOP[i].map((k) => { const [x, y, h] = PEGS[i][k]; return P(cx + x, cy + y, ZT + h) })), class: 'nf lo' }, g)
    for (const [x0, x1, y] of CARDS[i]) put(solid(g), prism(P, front, rrect(cx + x0, cy + y, cx + x1, cy + y + 1.4, 0.7), null, ZT, ZT + CARD_H))
  }

  // The spout: a post at the pivot, a trough that swings and tips, the ball at its mouth.
  const [pr, pi] = rings(-5, -5, 5, 5, 4, 1)
  put(solid(g), prism(P, front, pr, pi, BT, ZP))
  const [cr, ci] = rings(-6, -CW / 2, CL + 3, CW / 2, 4, 1.4)
  const chute = solid(g)
  const ball = mk('ellipse', { rx: (BR * C.S).toFixed(2), ry: (BR * C.S).toFixed(2) }, g)

  const yaw = tween(REST_A), tip = tween(REST_TIP)
  let drawn = ''
  function draw(a: number, t: number) {
    const key = `${a.toFixed(2)},${t.toFixed(2)}`
    if (key === drawn) return
    drawn = key
    const c = Math.cos(rad(a)), s = Math.sin(rad(a)), tt = Math.tan(rad(t))
    // Down the trough by its own length, the mouth lower than the pivot.
    const at = (q: Sample | { u: number; v: number }, z: number) => P(q.u, q.v, z - (q.u * c + q.v * s) * tt)
    const R = turn(cr, c, s), Ri = turn(ci, c, s)
    chute.sil.setAttribute('d', poly(hull(R.map((q) => at(q, ZP)).concat(R.map((q) => at(q, ZP + CT))))))
    chute.cr.setAttribute('d', open(run(Ri, front).map((q) => at(q, ZP + CT))))
    place(ball, at({ u: (CL - 3) * c, v: (CL - 3) * s }, ZP + CT + BR))
  }

  const B = register(stage, (_dt, now) => {
    draw(tval(yaw, now), tval(tip, now))
    return !tdone(yaw, now) || !tdone(tip, now)
  })
  bag.add(B.unregister)

  let act = -2
  function setActive(i: number) {
    if (i === act) return
    const now = performance.now()
    act = i
    tset(yaw, i < 0 ? REST_A : ANGLES[i], now, 0)
    tset(tip, i < 0 ? REST_TIP : tipTo, now, 0)
    trays.forEach((t, k) => t.el.sil.classList.toggle('hi', k === i))
    ball.setAttribute('class', i < 0 ? 'hi' : 'sil')
    read.textContent = i < 0 ? 'rest' : NAMES[i]
    B.wake()
  }
  setActive(-1)

  bag.add(pointer(stage, { move: (p) => setActive(pick(p)), leave: () => setActive(-1) }))
  bag.add(() => svg.replaceChildren())

  return {
    set: (v) => { tipTo = clamp(v, 0, TMAX); if (act >= 0) { tset(tip, tipTo, performance.now(), 0); B.wake() } },
    destroy: bag.dispose,
  }
}

export const spout: FigureDef = {
  name: 'spout',
  label: 'A spout that swings to pour each query into one of three trays: a strung pegboard, a file of cards, or a tray holding both.',
  value: TIP,
  tour: [[95, 155], [305, 155], [200, 102], null],
  mount,
}

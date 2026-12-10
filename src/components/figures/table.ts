import {
  Cam, circ, facing, fit, hull, poly, proj, prism, rad, seg,
  tween, tset, tval, tdone, disposer, flatDot, mk, place, pointer, put, register, solid,
  type FigureMount, type Solid, type Tween, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Table, the cover of Chat Bar, a multiplayer game server: a round game board
 * with six pawns at its rim, each wired by its own groove to the server's hub
 * in the middle. The pointer picks a player: its pawn rises to speak, and the
 * hub relays it, so the other pawns rise after it, staggered round the ring.
 * At rest one pawn has just spoken and the word is halfway round the table.
 * Drawn to Hairline's ten rules.
 */

export const N = 6
const RB = 60, BT = 5, RP = 43, HUB = 11, HH = 8
const FR = 7, FH = 3, NR0 = 4, NR1 = 2, NH = 11, HR = 4.8, LIFT = 16, RECV = 5
const REST_A = 1, REST = [14, 7, 3, 0], STAGGER = 50
// Where each pawn stands: round the rim, none straight behind the hub or straight in front of it.
const ANG = Array.from({ length: N }, (_, k) => 75 + 60 * k)
const at = (k: number, r: number): Vec2 => [r * Math.cos(rad(ANG[k])), r * Math.sin(rad(ANG[k]))]
const HEAD = FH + NH + HR * 0.6

/** Seats apart round the table, the short way. */
export const ring = (i: number, a: number) => Math.min(Math.abs(i - a), N - Math.abs(i - a))

/** How high each pawn stands: `a` is the player who spoke, or -1 for the rest pose. */
export function lifts(a: number): number[] {
  return Array.from({ length: N }, (_, i) => (a < 0 ? REST[ring(i, REST_A)] : i === a ? LIFT : RECV))
}

const top = BT + LIFT + HEAD + HR / Math.sqrt(0.75)
export const EXTREMES: Vec3[] = [
  ...circ(RB, 16).flatMap((q): Vec3[] => [[q.u, q.v, 0], [q.u, q.v, BT]]),
  ...ANG.flatMap((_, k): Vec3[] => {
    const [x, y] = at(k, RP)
    return [[x - HR, y - HR, top], [x + HR, y + HR, top], [x - HR, y + HR, top], [x + HR, y - HR, top]]
  }),
]
const C = Cam(45, 0.5, 2.45)
fit(C, EXTREMES, 200, 166)
export const P = proj(C)

// The player under a viewBox point, or -1. Tested against each pawn's RESTING place on the board
// (rule 01), never where it stands now, so a pawn rising out from under the pointer keeps the choice.
const marks = ANG.map((_, k) => { const [x, y] = at(k, RP); return P(x, y, BT + HEAD) })
export function pick(p: Vec2): number {
  let best = -1, bd = 46
  marks.forEach((m, k) => { const d = Math.hypot(m[0] - p[0], m[1] - p[1]); if (d < bd) { bd = d; best = k } })
  return best
}

type Pawn = { k: number; x: number; y: number; foot: Solid; neck: SVGPathElement; head: SVGEllipseElement; z: Tween; drawn: number }

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let stag = value
  const front = facing(C)
  const g = mk('g', {}, svg)
  const depth = ([x, y]: Vec2) => x * Math.sin(C.az) + y * Math.cos(C.az)

  // The board, a groove from the hub to every seat, and the seats the pawns stand on.
  put(solid(g), prism(P, front, circ(RB, 64), circ(RB - 2, 64), 0, BT))
  for (let k = 0; k < N; k++) mk('path', { d: seg(P(...at(k, HUB + 4), BT), P(...at(k, RP - FR - 3), BT)), class: 'nf dash' }, g)
  for (let k = 0; k < N; k++) {
    const [x, y] = at(k, RP)
    mk('path', { d: poly(circ(FR + 1.6, 32).map((q) => P(x + q.u, y + q.v, BT))), class: 'nf lo' }, g)
  }

  // The hub and the pawns, far to near. A pawn: a round foot, a neck that tapers, a ball for a head.
  const hub = { k: -1, d: 0 }
  const order = [hub, ...ANG.map((_, k) => ({ k, d: depth(at(k, RP)) }))].sort((a, b) => a.d - b.d)
  const ports: SVGEllipseElement[] = []
  const pawns: Pawn[] = []
  for (const { k } of order) {
    if (k < 0) {
      put(solid(g), prism(P, front, circ(HUB, 48), circ(HUB - 1.4, 48), BT, BT + HH))
      for (let j = 0; j < N; j++) { const d = flatDot(g, C, 1.1, 'dot off'); place(d, P(...at(j, HUB - 4), BT + HH)); ports[j] = d }
      continue
    }
    const grp = mk('g', {}, g), [x, y] = at(k, RP)
    const foot = solid(grp), neck = mk('path', { class: 'sil' }, grp)
    const head = mk('ellipse', { rx: (HR * C.S).toFixed(2), ry: (HR * C.S).toFixed(2), class: 'sil' }, grp)
    pawns[k] = { k, x, y, foot, neck, head, z: tween(lifts(-1)[k]), drawn: NaN }
  }
  const footRing = circ(FR, 32), footIn = circ(FR - 1.2, 32), n0 = circ(NR0, 24), n1 = circ(NR1, 24)

  function draw(m: Pawn, lift: number) {
    if (lift === m.drawn) return
    m.drawn = lift
    const z = BT + lift, around = (r: typeof n0, h: number) => r.map((q) => P(m.x + q.u, m.y + q.v, h))
    put(m.foot, prism((u, v, w) => P(m.x + u, m.y + v, w), front, footRing, footIn, z, z + FH))
    m.neck.setAttribute('d', poly(hull(around(n0, z + FH).concat(around(n1, z + FH + NH)))))
    place(m.head, P(m.x, m.y, z + HEAD))
  }

  const B = register(stage, (_dt, now) => {
    let moving = false
    for (const m of pawns) { draw(m, tval(m.z, now)); if (!tdone(m.z, now)) moving = true }
    return moving
  })
  bag.add(B.unregister)

  // The speaker's pawn takes the bright edge and its port on the hub lights; the word goes round from it.
  let act = -2
  function speak(a: number) {
    if (a === act) return
    const now = performance.now(), from = a >= 0 ? a : REST_A, h = lifts(a), who = a < 0 ? REST_A : a
    act = a
    for (const m of pawns) {
      tset(m.z, h[m.k], now, ring(m.k, from) * stag)
      for (const el of [m.foot.sil, m.neck, m.head]) el.classList.toggle('hi', m.k === who)
      ports[m.k].setAttribute('class', m.k === who ? 'dot m' : 'dot off')
    }
    read.textContent = a < 0 ? 'rest' : `p${a + 1}`
    B.wake()
  }
  speak(-1)

  bag.add(pointer(stage, { move: (p) => speak(pick(p)), leave: () => speak(-1) }))
  bag.add(() => svg.replaceChildren())

  return { set: (v) => { stag = v }, destroy: bag.dispose }
}

export const table: FigureDef = {
  name: 'table',
  label: 'Six pawns round a game board, each wired to a hub in the middle: one speaks, and the hub passes it round to the rest.',
  value: STAGGER,
  tour: [[305, 156], [147, 201], [253, 110], null],
  mount,
}

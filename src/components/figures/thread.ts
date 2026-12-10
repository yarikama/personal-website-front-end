import {
  Cam, facing, fit, lerp, poly, proj, prism, rings, ringAt, rrect, seg, unproj,
  tween, tset, tval, tdone, disposer, flatDot, mk, place, pointer, put, register, solid,
  type FigureMount, type Ring, type Solid, type Tween, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Thread, the cover of Ricebook, a social network: a feed of four posts lying
 * in a column, each with a photo, and on its corner a small stack of reply
 * cards. The post under the pointer deals its stack out beside it, one reply
 * after another, each a step further in, as a thread; the post it took over
 * from gathers its own back. At rest the third post's thread, its three
 * replies, is out and carries the bright edge. Drawn to Hairline's ten rules.
 */

export const REPLIES = [2, 1, 3, 2]
export const NP = REPLIES.length, REST_P = 2
const AW = 74, AD = 26, G = 8, AT = 3
const RW = 22, RD = 13, RT = 2, RG = 0.9, OUT = 6, STEP = 26, IND = 3, HOP = 6
const SX = AW - RW - 4, STACK_Y = (AD - RD) / 2
const FX0 = -8, FY0 = -8, FX1 = AW + OUT + 2 * STEP + RW + 6, FY1 = NP * AD + (NP - 1) * G + 8
const y0 = (i: number) => i * (AD + G)

/** Reply k of a post at `yb`, dealt by t (0 on the stack, 1 laid out in the thread): its foot's corner and height. */
export function chipAt(yb: number, k: number, t: number): Vec3 {
  return [
    lerp(SX, AW + OUT + k * STEP, t),
    yb + lerp(STACK_Y, 3 + k * IND, t),
    lerp(AT + k * (RT + RG), 0, t) + HOP * Math.sin(Math.PI * t),
  ]
}

// The camera is fitted to the floor and the tallest stack mid-deal, so no pose leaves the 400 × 320 frame.
const ZMAX = AT + 3 * (RT + RG) + HOP + RT
export const EXTREMES: Vec3[] = [
  [FX0, FY0, -3], [FX1, FY1, -3], [FX1, FY0, -3], [FX0, FY1, -3],
  [SX, STACK_Y, ZMAX], [SX + RW, STACK_Y, ZMAX], [FX1 - 8, 3, RT],
]
const C = Cam(45, 0.5, 1.66)
fit(C, EXTREMES, 200, 166)
export const P = proj(C)

/**
 * The post under a viewBox point, or -1. Tested on the posts' top plane, which never moves (rule 01):
 * a post's band runs from its photo out to the end of its thread, so a reply sliding away cannot change the choice.
 */
export function pick(p: Vec2): number {
  const [x, y] = unproj(C, p[0], p[1], AT)
  if (x < FX0 || x > FX1 || y < FY0 || y > FY1) return -1
  return Math.max(0, Math.min(NP - 1, Math.floor((y + G / 2) / (AD + G))))
}

type Chip = { el: Solid; dot: SVGEllipseElement; line: SVGPathElement; ring: Ring; inner: Ring; t: Tween; drawn: number }
type Post = { el: Solid; chips: Chip[] }

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let stag = value
  const front = facing(C)
  const g = mk('g', {}, svg)

  const [fr, fi] = rings(FX0, FY0, FX1, FY1, 7, 1.8)
  put(solid(g), prism(P, front, fr, fi, -3, 0))

  // The posts, far to near; each is a card with a photo (a hill and a sun) and two lines of text,
  // then its replies, bottom of the stack first, so appending is painting back to front.
  const posts: Post[] = REPLIES.map((n, i) => {
    const yb = y0(i), grp = mk('g', {}, g)
    const [pr, pi] = rings(0, yb, AW, yb + AD, 3, 1.2)
    const el = solid(grp)
    put(el, prism(P, front, pr, pi, 0, AT))
    mk('path', { d: poly(ringAt(P, rrect(4, yb + 4, 26, yb + AD - 4, 2.5, 3), AT)), class: 'nf' }, grp)
    const hill: Vec2[] = [[5, yb + AD - 8], [12, yb + 11], [17, yb + 16], [21, yb + 12], [25, yb + AD - 9]]
    mk('path', { d: 'M' + hill.map(([x, y]) => P(x, y, AT).map((v) => v.toFixed(2)).join(' ')).join('L'), class: 'nf lo' }, grp)
    place(flatDot(grp, C, 1.3, 'dot off'), P(10, yb + 8, AT))
    mk('path', { d: seg(P(30, yb + 9, AT), P(SX - 4, yb + 9, AT)) + seg(P(30, yb + 15, AT), P(SX - 10, yb + 15, AT)), class: 'nf lo' }, grp)
    const chips = Array.from({ length: n }, (): Chip => {
      const [ring, inner] = rings(0, 0, RW, RD, 2.2, 0.8)
      const cel = solid(grp), dot = flatDot(cel.g, C, 1, 'dot off'), line = mk('path', { class: 'nf lo' }, cel.g)
      return { el: cel, dot, line, ring, inner, t: tween(i === REST_P ? 1 : 0), drawn: NaN }
    })
    return { el, chips }
  })

  function drawChip(yb: number, k: number, c: Chip, t: number) {
    if (t === c.drawn) return
    c.drawn = t
    const [x, y, z] = chipAt(yb, k, t), shift = (r: Ring) => r.map((q) => ({ ...q, u: q.u + x, v: q.v + y }))
    put(c.el, prism(P, front, shift(c.ring), shift(c.inner), z, z + RT))
    place(c.dot, P(x + 4.5, y + RD / 2, z + RT))
    c.line.setAttribute('d', seg(P(x + 8.5, y + RD / 2, z + RT), P(x + RW - 3.5, y + RD / 2, z + RT)))
  }

  const B = register(stage, (_dt, now) => {
    let moving = false
    posts.forEach((p, i) => p.chips.forEach((c, k) => { drawChip(y0(i), k, c, tval(c.t, now)); if (!tdone(c.t, now)) moving = true }))
    return moving
  })
  bag.add(B.unregister)

  // The top reply is dealt first and lands farthest; gathering takes the nearest back first.
  let act = -2
  function setActive(a: number) {
    if (a === act) return
    const now = performance.now(), want = a < 0 ? REST_P : a
    act = a
    posts.forEach((p, i) => {
      const n = p.chips.length, base = Math.abs(i - want) * stag
      p.chips.forEach((c, k) => tset(c.t, i === want ? 1 : 0, now, base + (i === want ? n - 1 - k : k) * stag))
      const on = i === want
      p.el.sil.classList.toggle('hi', on)
      p.chips.forEach((c) => c.el.sil.classList.toggle('hi', on))
    })
    read.textContent = a < 0 ? 'rest' : `post ${a + 1} · ${REPLIES[a]}`
    B.wake()
  }
  setActive(-1)

  bag.add(pointer(stage, { move: (p) => setActive(pick(p)), leave: () => setActive(-1) }))
  bag.add(() => svg.replaceChildren())

  return { set: (v) => { stag = v }, destroy: bag.dispose }
}

export const thread: FigureDef = {
  name: 'thread',
  label: 'A feed of four posts, each with a stack of replies: the post under the pointer deals its replies out beside it as a thread.',
  value: 50,
  tour: [[214, 105], [174, 125], [94, 164], null],
  mount,
}

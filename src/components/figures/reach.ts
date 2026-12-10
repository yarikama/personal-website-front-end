import {
  Cam, circ, clamp, facing, fit, hull, open, poly, proj, prism, rings, ringAt, rrect, run, unproj,
  spring, stepS, tween, tset, tval, tdone, disposer, flatDot, mk, place, pointer, put, register, solid,
  type FigureMount, type Ring, type Solid, type Tween, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Reach, the cover of the Elderly Care Map Platform: a map with a river
 * through it and care homes printed flat on it, a few of the two thousand.
 * The pointer is where you stand; a dashed ring of the search radius follows
 * it, and the homes inside the ring stand up, the nearest first and bright.
 * At rest the ring sits by the river with a handful up. Drawn to Hairline's
 * ten rules.
 */

const W = 140, D = 104, PT = 4, WALL = 5, ROOF = 7, EAVE = 1.2, STEP = 45, RADIUS = 24
// Each home: its centre, and its footprint's width and depth (the bigger ones are larger institutions).
// A town packed close on the south bank, a looser one to the east, a few farms across the river.
export const HOMES: ReadonlyArray<readonly [number, number, number, number]> = [
  [16, 92, 11, 9], [28, 80, 10, 9], [40, 68, 11, 8], [35, 99, 11, 8], [47, 87, 12, 9], [59, 75, 10, 9],
  [92, 62, 11, 9], [110, 54, 10, 8], [126, 68, 11, 9], [106, 78, 10, 9], [130, 90, 11, 8], [84, 90, 11, 9],
  [78, 70, 10, 8], [18, 26, 12, 9], [46, 14, 11, 8], [66, 24, 12, 9], [100, 12, 11, 8], [126, 14, 10, 8],
]
const HOME_AT: Vec2 = [64, 84]
// The river's middle line, and how far its banks stand off it.
export const river = (x: number) => 64 - 0.28 * x + 5 * Math.sin(x / 16)
export const BANK = 3.5

export const EXTREMES: Vec3[] = [
  [0, 0, -PT], [W, D, -PT], [W, 0, -PT], [0, D, -PT],
  ...HOMES.map(([x, y]): Vec3 => [x, y, WALL + ROOF]),
]
const C = Cam(45, 0.5, 2.05)
fit(C, EXTREMES, 200, 170)
export const P = proj(C)

/** The point on the map under a viewBox point, on the map's own plane, which never moves (rule 01); null off the map. */
export function over(p: Vec2): Vec2 | null {
  const [x, y] = unproj(C, p[0], p[1], 0)
  if (x < -6 || x > W + 6 || y < -6 || y > D + 6) return null
  return [clamp(x, 0, W), clamp(y, 0, D)]
}

/** The homes within `r` of `at`, nearest first, with their distances. */
export function within(at: Vec2, r: number): { i: number; d: number }[] {
  return HOMES.map(([x, y], i) => ({ i, d: Math.hypot(x - at[0], y - at[1]) }))
    .filter((h) => h.d <= r)
    .sort((a, b) => a.d - b.d)
}

type Home = { i: number; x: number; y: number; wall: Ring; inner: Ring; eave: Ring; ridge: Ring; walls: Solid; roof: Solid; t: Tween; up: boolean; drawn: number }

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let R = value, at: Vec2 | null = null
  const front = facing(C)
  const g = mk('g', {}, svg)

  // The map: a thin board and the two banks of a river across it.
  const [mr, mi] = rings(0, 0, W, D, 6, 1.6)
  put(solid(g), prism(P, front, mr, mi, -PT, 0))
  const xs = Array.from({ length: 41 }, (_, k) => (k / 40) * W)
  for (const s of [-1, 1]) mk('path', { d: open(xs.map((x) => P(x, river(x) + s * BANK, 0))), class: 'nf lo' }, g)

  // The search: a dashed ring of the radius, kept on the map, and a dot where you stand.
  const ring = mk('path', { class: 'nf dash' }, g)
  const you = flatDot(g, C, 1.3, 'dot m')
  const unit = circ(1, 72)

  // The homes, back to front. Each is walls and a hipped roof; flat, it is only its footprint on the map.
  const homes: Home[] = HOMES.map(([x, y, w, d], i) => ({ x, y, w, d, i }))
    .sort((a, b) => a.x + a.y - (b.x + b.y))
    .map(({ x, y, w, d, i }) => {
      const x0 = x - w / 2, y0 = y - d / 2, x1 = x + w / 2, y1 = y + d / 2
      const [wall, inner] = rings(x0, y0, x1, y1, 1.4, 0.8)
      const hg = mk('g', {}, g)
      const ridge = w >= d ? rrect(x0 + w * 0.28, y - 0.5, x1 - w * 0.28, y + 0.5, 0.4) : rrect(x - 0.5, y0 + d * 0.28, x + 0.5, y1 - d * 0.28, 0.4)
      return { i, x, y, wall, inner, eave: rrect(x0 - EAVE, y0 - EAVE, x1 + EAVE, y1 + EAVE, 1.6), ridge, walls: solid(hg), roof: solid(hg), t: tween(0), up: false, drawn: NaN }
    })

  function drawHome(h: Home, t: number) {
    if (t === h.drawn) return
    h.drawn = t
    const zw = Math.max(0.6, WALL * t), zr = zw + ROOF * t
    put(h.walls, prism(P, front, h.wall, h.inner, 0, zw))
    h.roof.g.style.display = t > 0.04 ? '' : 'none'
    h.roof.sil.setAttribute('d', poly(hull(ringAt(P, h.eave, zw).concat(ringAt(P, h.ridge, zr)))))
    h.roof.cr.setAttribute('d', open(ringAt(P, run(h.ridge, front), zr)))
  }

  const cx = spring(HOME_AT[0]), cy = spring(HOME_AT[1]), rr = spring(R)
  let drawnRing = ''
  function drawRing() {
    const key = `${cx.x.toFixed(2)},${cy.x.toFixed(2)},${rr.x.toFixed(2)}`
    if (key === drawnRing) return
    drawnRing = key
    ring.setAttribute('d', poly(unit.map((q) => P(clamp(cx.x + q.u * rr.x, 1, W - 1), clamp(cy.x + q.v * rr.x, 1, D - 1), 0))))
    place(you, P(cx.x, cy.x, 0))
  }

  const B = register(stage, (dt, now) => {
    let moving = stepS(cx, dt)
    if (stepS(cy, dt)) moving = true
    if (stepS(rr, dt)) moving = true
    drawRing()
    for (const h of homes) { drawHome(h, tval(h.t, now)); if (!tdone(h.t, now)) moving = true }
    return moving
  })
  bag.add(B.unregister)

  // Who is in reach is read from where the pointer is, never from where the ring is drawn (rule 01).
  // A home that changes stands up or lies down after a delay that grows with its distance (rule 02).
  function retarget(first: boolean) {
    const c = at ?? HOME_AT, hits = within(c, R), now = performance.now()
    const near = hits.length ? hits[0].i : -1
    cx.t = c[0]; cy.t = c[1]; rr.t = R
    for (const h of homes) {
      const hit = hits.find((k) => k.i === h.i)
      if (!!hit !== h.up || first) {
        h.up = !!hit
        if (first) h.t = tween(h.up ? 1 : 0)
        else tset(h.t, h.up ? 1 : 0, now, (Math.hypot(h.x - c[0], h.y - c[1]) / 14) * STEP)
      }
      h.walls.sil.classList.toggle('lo', !h.up)
      for (const s of [h.walls, h.roof]) s.sil.classList.toggle('hi', h.i === near)
    }
    you.setAttribute('class', near < 0 ? 'dot' : 'dot m')
    read.textContent = at ? `${hits.length} in reach` : 'rest'
    B.wake()
  }
  retarget(true)

  bag.add(pointer(stage, {
    move: (p) => { at = over(p); retarget(false) },
    leave: () => { at = null; retarget(false) },
  }))
  bag.add(() => svg.replaceChildren())

  return { set: (v) => { R = v; retarget(false) }, destroy: bag.dispose }
}

export const reach: FigureDef = {
  name: 'reach',
  label: 'A map of care homes printed flat: the ones within a search radius of the pointer stand up, the nearest first.',
  value: RADIUS,
  tour: [[99, 161], [232, 205], [319, 167], null],
  mount,
}

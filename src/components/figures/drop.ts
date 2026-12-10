import {
  Cam, clamp, facing, fit, proj, prism, rings, tween, tset, tval, tdone,
  disposer, mk, pointer, put, register, solid,
  type FigureMount, type Ring, type Solid, type Tween, type Vec2, type Vec3,
} from '../../lib/hairline'
import type { FigureDef } from './types'

/**
 * Drop, the cover of the falling-block arena with its learning agents: a well
 * of ten columns, a ragged stack with one hole in it, and a T-shaped piece
 * hovering where an agent would put it. At rest it waits over the notch it
 * fits, the move a genetic agent's weights score best. The pointer takes the
 * piece over another column, and it hangs above where it would land there.
 * Drawn to Hairline's ten rules.
 */

export const NC = 10
const CELL = 10, FOOT = 8.8, R = 1.6, B = 0.8, D = CELL, WT = 2.5, FT = 3, HW = 70, LIP = 3
const W = NC * CELL, HMAX = 2.5
// The stack, bottom row first: a hole low in the second column, and a notch shaped for the piece.
const ROWS = ['#.######.#', '#######..#', '.###.##...', '..#.......']
export const FILLED: boolean[][] = ROWS.map((r) => [...r].map((ch) => ch === '#'))
// The piece, a T with its stem down: [column, row] of each block.
export const PIECE: Vec2[] = [[0, 1], [1, 1], [2, 1], [1, 0]]

// The well, and the piece at its highest hover over the tallest column, so no pose leaves the frame.
export const EXTREMES: Vec3[] = [
  [-WT, -WT, -FT], [W + WT, D + LIP, -FT], [W + WT, -WT, -FT], [-WT, D + LIP, -FT],
  [-WT, -WT, HW], [W + WT, -WT, HW], [-WT, D, HW],
  [CELL, 0, (6 + HMAX) * CELL], [4 * CELL, D, (6 + HMAX) * CELL],
]
const C = Cam(45, 0.5, 2.5)
fit(C, EXTREMES, 200, 166)
export const P = proj(C)

/** Each column's height: one above its highest block. */
export const heights = (g: boolean[][]) =>
  Array.from({ length: NC }, (_, i) => g.reduce((h, row, k) => (row[i] ? k + 1 : h), 0))

/** The row the piece's stem lands on with its left column at c. */
export function landing(g: boolean[][], c: number): number {
  const h = heights(g)
  return Math.max(...PIECE.map(([i, k]) => h[c + i] - k))
}

/**
 * How a genetic agent rates dropping the piece at c: the four features its
 * weights were evolved for, aggregate height, lines cleared, holes and
 * bumpiness (the published weights; higher is better).
 */
export function score(g: boolean[][], c: number): number {
  const b = landing(g, c), rows = Math.max(g.length, b + 2)
  const after = Array.from({ length: rows }, (_, k) => Array.from({ length: NC }, (_, i) => !!g[k]?.[i]))
  for (const [i, k] of PIECE) after[b + k][c + i] = true
  const lines = after.filter((r) => r.every(Boolean)).length
  const kept = after.filter((r) => !r.every(Boolean)), h = heights(kept)
  const holes = h.reduce((n, hi, i) => n + kept.slice(0, hi).filter((r) => !r[i]).length, 0)
  const bump = h.slice(1).reduce((s, hi, i) => s + Math.abs(hi - h[i]), 0)
  return -0.51 * h.reduce((a, x) => a + x, 0) + 0.76 * lines - 0.36 * holes - 0.18 * bump
}

/** The agent's move: the left column it scores best. */
export function best(g: boolean[][]): number {
  let c0 = 0
  for (let c = 1; c <= NC - 3; c++) if (score(g, c) > score(g, c0)) c0 = c
  return c0
}

// The column under a viewBox point, or -1. Tested against what never moves (rule 01): the point is
// taken onto the well's middle plane, and the column whose RESTING centre is nearest on screen takes it.
const centres = Array.from({ length: NC }, (_, i) => P((i + 0.5) * CELL, D / 2, 0)[0])
export function pick(p: Vec2): number {
  const c = Math.cos(C.az), s = Math.sin(C.az), zf = Math.sqrt(1 - C.k * C.k), y = D / 2
  const x = ((p[0] - C.ox) / C.S + y * s) / c
  const z = ((x * s + y * c) * C.k - (p[1] - C.oy) / C.S) / zf
  if (x < -CELL / 2 || x > W + CELL / 2 || z < -FT || z > (7 + HMAX) * CELL) return -1
  let best = -1, bd = Infinity
  centres.forEach((cx, i) => { const d = Math.abs(cx - p[0]); if (d < bd) { bd = d; best = i } })
  return best
}

/** Where on screen a cube's centre is toward the camera: painting in this order is back to front. */
const depth = (x: number, z: number) => x * Math.sin(C.az) * Math.sqrt(1 - C.k * C.k) + z * C.k

type Cube = { el: Solid; x: number; z: number; key: number }

const mount: FigureMount = ({ stage, svg, read }, value) => {
  const bag = disposer()
  let hover = clamp(value, 0.5, HMAX)
  const front = facing(C)
  const g = mk('g', {}, svg)
  const cube = (): [Ring, Ring] => rings(0, 0, FOOT, FOOT, R, B)
  const slab = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number) => {
    const [r, i] = rings(x0, y0, x1, y1, 1.2, 0.8)
    put(solid(g), prism(P, front, r, i, z0, z1))
  }

  // The well, far to near: the floor with a lip in front, the back wall, the far side wall. The near side
  // stays open, so the stack is seen whole.
  slab(-WT, -WT, W + WT, D + LIP, -FT, 0)
  slab(-WT, -WT, W + WT, 0, 0, HW)
  slab(-WT, 0, 0, D, 0, HW)

  // The blocks, the piece and its ghost (where it would land, dashed: a guide) in one group,
  // re-sorted by depth whenever the piece moves, so nearer blocks always cover.
  const blocks = mk('g', {}, g)
  const [ring, inner] = cube()
  const at = (r: Ring, x: number) => r.map((q) => ({ ...q, u: q.u + x, v: q.v + (D - FOOT) / 2 }))
  const drawCube = (cb: Cube, ghost = false) =>
    put(cb.el, prism(P, front, at(ring, cb.x), ghost ? null : at(inner, cb.x), cb.z, cb.z + FOOT))
  const place = (cb: Cube, x: number, z: number) => { cb.x = x * CELL + (CELL - FOOT) / 2; cb.z = z * CELL + (CELL - FOOT) / 2 }
  const stack: Cube[] = []
  FILLED.forEach((row, k) => row.forEach((f, i) => {
    if (!f) return
    const cb = { el: solid(blocks), x: 0, z: 0, key: 0 }
    place(cb, i, k)
    drawCube(cb)
    stack.push(cb)
  }))
  const piece: Cube[] = PIECE.map(() => ({ el: solid(blocks), x: 0, z: 0, key: 0 }))
  piece.forEach((cb) => cb.el.sil.classList.add('hi'))
  const ghost: Cube[] = PIECE.map(() => ({ el: solid(blocks), x: 0, z: 0, key: 0 }))
  ghost.forEach((cb) => cb.el.sil.setAttribute('class', 'nf dash'))
  const all = stack.concat(ghost, piece)

  const home = best(FILLED)
  const px: Tween = tween(home), pz: Tween = tween(landing(FILLED, home) + hover), gz: Tween = tween(landing(FILLED, home))
  let drawn = '', order = ''

  function draw(c: number, b: number, l: number) {
    const key = `${c.toFixed(3)},${b.toFixed(3)},${l.toFixed(3)}`
    if (key === drawn) return
    drawn = key
    PIECE.forEach(([i, k], n) => {
      place(piece[n], c + i, b + k); drawCube(piece[n])
      place(ghost[n], c + i, l + k); drawCube(ghost[n], true)
    })
    all.forEach((cb) => { cb.key = depth(cb.x, cb.z) })
    const sorted = all.slice().sort((a, b2) => a.key - b2.key)
    const o = sorted.map((cb) => all.indexOf(cb)).join()
    if (o !== order) { order = o; blocks.append(...sorted.map((cb) => cb.el.g)) }
  }

  const Loop = register(stage, (_dt, now) => {
    draw(tval(px, now), tval(pz, now), tval(gz, now))
    return !tdone(px, now) || !tdone(pz, now) || !tdone(gz, now)
  })
  bag.add(Loop.unregister)

  let col = -2
  // A choice of column is discrete: a 700ms tween (rule 08). Rising, it lifts before it slides; falling, it slides first.
  function aim(a: number, force = false) {
    if (a === col && !force) return
    col = a
    const now = performance.now(), c = a < 0 ? home : clamp(a - 1, 0, NC - 3), l = landing(FILLED, c)
    const up = l + hover > pz.to
    tset(pz, l + hover, now, up ? 0 : 120)
    tset(gz, l, now, up ? 0 : 120)
    tset(px, c, now, up ? 120 : 0)
    read.textContent = a < 0 ? 'rest' : `col ${a + 1}`
    Loop.wake()
  }
  aim(-1)

  bag.add(pointer(stage, { move: (p) => aim(pick(p)), leave: () => aim(-1) }))
  bag.add(() => svg.replaceChildren())

  return { set: (v) => { hover = clamp(v, 0.5, HMAX); aim(col, true) }, destroy: bag.dispose }
}

export const drop: FigureDef = {
  name: 'drop',
  label: 'A falling-block well with a ragged stack: the piece hangs over the notch an agent would choose, and the pointer moves it to another column.',
  value: 2,
  tour: [[290, 210], [150, 120], [230, 160], null],
  mount,
}

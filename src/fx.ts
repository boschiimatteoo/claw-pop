import { SPARKS } from './data'

const INK = '#2B2622', TAU = Math.PI * 2, GOLDEN = Math.PI * (3 - Math.sqrt(5))
type Kind = 'dot' | 'square' | 'plus' | 'spark' | 'star' | 'gem' | 'drop' | 'flake' | 'bubble' | 'paper'
/** Forma protagonista di ogni fondale, nell'ordine di Scene in data.ts. */
export const SCENE_SPRITE: Kind[] = ['star', 'spark', 'bubble', 'gem', 'star', 'flake']

/** Forme descritte da una formula: si disegnano a qualsiasi misura restando sulla stessa griglia di pixel. */
const SHAPE: Record<Kind, (x: number, y: number, turn: number) => boolean> = {
  dot: (x, y) => x * x + y * y <= 1,
  square: (x, y) => Math.max(Math.abs(x), Math.abs(y)) <= 0.8,
  plus: (x, y) => Math.min(Math.abs(x), Math.abs(y)) <= 0.34 && Math.max(Math.abs(x), Math.abs(y)) <= 1,
  spark: (x, y) => Math.sqrt(Math.abs(x)) + Math.sqrt(Math.abs(y)) <= 1.1,
  star: (x, y) => {
    const s = TAU / 5, a = Math.atan2(x, -y), d = Math.abs(a - Math.round(a / s) * s), r = Math.hypot(x, y)
    const ax = 0.5 * Math.cos(s / 2), ay = 0.5 * Math.sin(s / 2)
    return (ax - 1) * r * Math.sin(d) - ay * (r * Math.cos(d) - 1) >= 0
  },
  gem: (x, y) => Math.abs(x) * 1.25 + Math.abs(y) <= 1,
  drop: (x, y) => x * x + (y - 0.3) ** 2 <= 0.46 || (y < 0.3 && Math.abs(x) <= 0.52 * (y + 1)),
  flake: (x, y) => {
    const s = TAU / 6, a = Math.atan2(x, -y), d = Math.abs(a - Math.round(a / s) * s), r = Math.hypot(x, y), u = r * Math.cos(d), v = r * Math.sin(d)
    return (v < 0.14 && r <= 1) || (u > 0.5 && u < 0.72 && v < 0.34)
  },
  bubble: (x, y) => { const r = Math.hypot(x, y); return r <= 1 && (r > 0.66 || Math.hypot(x + 0.3, y + 0.3) < 0.2) },
  // Coriandolo che gira su sé stesso: di taglio si assottiglia
  paper: (x, y, turn) => Math.abs(x) <= 0.12 + 0.6 * Math.abs(Math.cos((turn * Math.PI) / 6)) && Math.abs(y + x * 0.35) <= 0.72,
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a: string, b: string, k: number) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join()})` }
const cache = new Map<string, HTMLCanvasElement>()
/** Figura con contorno scuro, luce in alto a sinistra e ombra in basso a destra. */
function sprite(kind: Kind, R: number, color: string, turn: number) {
  const id = `${kind}${R}${color}${turn}`
  let c = cache.get(id)
  if (c) return c
  c = document.createElement('canvas')
  const n = (c.width = c.height = R * 2 + 3), g = c.getContext('2d')!, m = R + 1
  const f = (i: number, j: number) => Math.abs(i - m) <= R && Math.abs(j - m) <= R && SHAPE[kind]((i - m) / (R + 0.2), (j - m) / (R + 0.2), turn)
  const lit = mix(color, '#FFFFFF', 0.6), low = mix(color, INK, 0.3)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (f(i, j)) g.fillStyle = R > 2 && (!f(i - 1, j) || !f(i, j - 1)) && i + j < n ? lit : R > 2 && (!f(i + 1, j) || !f(i, j + 1)) && i + j >= n ? low : color
    else if (f(i - 1, j) || f(i + 1, j) || f(i, j - 1) || f(i, j + 1)) g.fillStyle = INK
    else continue
    g.fillRect(i, j, 1, 1)
  }
  cache.set(id, c)
  return c
}

type Pt = [number, number]
type Ctx = CanvasRenderingContext2D
/** Riempie poligoni riga per riga: bordi netti, i poligoni interni diventano buchi. */
function fill(g: Ctx, polys: Pt[][], color: string) {
  let lo = Infinity, hi = -Infinity
  for (const p of polys) for (const q of p) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]) }
  g.fillStyle = color
  for (let y = Math.max(0, Math.floor(lo)); y <= Math.min(g.canvas.height - 1, Math.ceil(hi)); y++) {
    const xs: number[] = [], c = y + 0.5
    for (const p of polys) for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length]
      if (a[1] <= c !== b[1] <= c) xs.push(a[0] + ((c - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
    }
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) { const x = Math.round(xs[i]), w = Math.round(xs[i + 1]) - x; if (w > 0) g.fillRect(x, y, w, 1) }
  }
}
/** Anello pieno a pixel, senza sfumature. */
function annulus(g: Ctx, x: number, y: number, r0: number, r1: number, color: string) {
  g.fillStyle = color
  for (let j = Math.max(0, Math.floor(y - r1)); j <= Math.min(g.canvas.height - 1, y + r1); j++) {
    const d = (j + 0.5 - y) ** 2, o = r1 * r1 - d
    if (o <= 0) continue
    const a = Math.sqrt(o), b = r0 > 0 && r0 * r0 > d ? Math.sqrt(r0 * r0 - d) : 0
    const L = Math.round(x - a), R = Math.round(x + a)
    if (!b) g.fillRect(L, j, R - L, 1)
    else { const l = Math.round(x - b), r = Math.round(x + b); g.fillRect(L, j, l - L, 1); g.fillRect(r, j, R - r, 1) }
  }
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T>(a: T[]) => a[(Math.random() * a.length) | 0]
const out = (t: number) => 1 - (1 - t) ** 3
const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }

/** back: dietro il personaggio. front: davanti. */
export type Layer = 'back' | 'front'
interface P {
  layer: Layer; kind: Kind; R: number; color: string; x: number; y: number; vx: number; vy: number
  /** Freno e gravità. */ drag: number; g: number
  life: number; max: number; spin: number; sway: number; tail: number; path: number[]; crackle: boolean
  /** Particella risucchiata verso un punto. */ pull?: { x: number; y: number; r: number; far: number; a: number; turn: number }
}
/** Forme grandi: anelli d'urto, esplosione a punte, raggi. */
interface Big { layer: Layer; life: number; max: number; wait: number; draw: (g: Ctx, t: number) => void }
interface Rocket { x: number; y: number; delay: number; lv: number; kind: Kind }

/** Effetti a bassa risoluzione su due piani, uno dietro e uno davanti alla rivelazione. */
export class Fx {
  readonly back = document.createElement('canvas')
  private g: Record<Layer, Ctx>
  private ps: P[] = []; private bigs: Big[] = []; private rockets: Rocket[] = []
  private n = 1
  w = 0; h = 0; scale = 4
  constructor(private canvas: HTMLCanvasElement, private calm = false) {
    this.g = { front: canvas.getContext('2d')!, back: this.back.getContext('2d')! }
    this.resize()
  }
  resize() {
    this.scale = Math.max(2, Math.round(innerHeight / 250))
    for (const c of [this.canvas, this.back]) { c.width = Math.ceil(innerWidth / this.scale); c.height = Math.ceil(innerHeight / this.scale) }
    this.w = this.canvas.width; this.h = this.canvas.height
  }
  clear() { this.ps.length = this.bigs.length = this.rockets.length = 0 }

  private add(p: Partial<P> & Pick<P, 'x' | 'y' | 'kind' | 'R' | 'max'>) {
    if (this.ps.length > 700) return
    this.ps.push({ layer: 'front', color: pick(SPARKS), vx: 0, vy: 0, drag: 0, g: 0, life: p.max, spin: 0, sway: 0, tail: 0, path: [], crackle: false, ...p })
  }
  private big(layer: Layer, max: number, draw: Big['draw'], wait = 0) { this.bigs.push({ layer, life: max, max, wait, draw }) }
  /** Si decide dove la particella arriva, non quanto corre: così la distribuzione resta ordinata. */
  private fling(x: number, y: number, a: number, dist: number, drag: number, p: Partial<P> & Pick<P, 'kind' | 'R' | 'max'>) {
    this.add({ x, y, vx: Math.cos(a) * dist * drag, vy: Math.sin(a) * dist * drag, drag, ...p })
  }
  private shock(layer: Layer, x: number, y: number, r0: number, r1: number, thick: number, max: number, color: string, wait = 0) {
    this.big(layer, max, (g, t) => {
      const r = r0 + (r1 - r0) * out(t), k = thick * (1 - t)
      if (k < 0.6) return
      annulus(g, x, y, r - k - 1, r + 1, INK); annulus(g, x, y, r - k, r, color)
      if (k > 3) annulus(g, x, y, r - k * 0.45, r, '#FFFFFF')
    }, wait)
  }
  /** Esplosione da fumetto: si gonfia di colpo e si svuota dal centro. */
  private nova(x: number, y: number, r0: number, r1: number, spikes: number, max: number) {
    const seed = Array.from({ length: spikes }, () => rnd(0.72, 1)), off = Math.random() * TAU
    const ring = (r: number, grow: number) => seed.flatMap((s, i): Pt[] => {
      const a = off + (i / spikes) * TAU, b = off + ((i + 0.5) / spikes) * TAU, p = r * s + grow, q = r * 0.62 + grow
      return [[x + Math.cos(a) * p * 1.25, y + Math.sin(a) * p], [x + Math.cos(b) * q * 1.25, y + Math.sin(b) * q]]
    })
    this.big('back', max, (g, t) => {
      const r = r0 + (r1 - r0) * out(Math.min(1, t * 1.5)), hole = r1 * 1.12 * Math.max(0, (t - 0.18) / 0.82) ** 0.9
      fill(g, [ring(r, 2.5)], INK); fill(g, [ring(r, 0)], '#FFD60A'); fill(g, [ring(r * 0.8, 0)], '#FFFFFF')
      if (hole < 2) return
      // Il foro è tondo: le punte restano schegge separate che si consumano
      const round = (q: number) => Array.from({ length: 48 }, (_, i): Pt => [x + Math.cos((i / 48) * TAU) * q * 1.25, y + Math.sin((i / 48) * TAU) * q])
      g.globalCompositeOperation = 'source-atop'; fill(g, [round(hole + 1.5)], INK)
      g.globalCompositeOperation = 'destination-out'; fill(g, [round(hole)], INK)
      g.globalCompositeOperation = 'source-over'
    })
  }
  /** Raggi sottili che partono dal bordo e scappano fuori. */
  private rays(x: number, y: number, r0: number, r1: number, n: number, max: number, layer: Layer = 'back') {
    const list = Array.from({ length: n }, (_, i) => ({ a: ((i + rnd(0.2, 0.8)) / n) * TAU, l: rnd(0.55, 1), w: rnd(1.2, 2.6), c: pick(SPARKS) }))
    this.big(layer, max, (g, t) => {
      for (const s of list) {
        const far = r0 + (r1 - r0) * s.l * out(Math.min(1, t * 1.3)), near = r0 + (far - r0) * t ** 1.4, ca = Math.cos(s.a), sa = Math.sin(s.a), w = s.w * (1 - t * 0.6)
        if (far - near < 2) continue
        const wedge = (k: number): Pt[] => [[x + ca * (near - k), y + sa * (near - k)], [x + ca * far - sa * (w + k), y + sa * far + ca * (w + k)], [x + ca * (far + w + k), y + sa * (far + w + k)], [x + ca * far + sa * (w + k), y + sa * far - ca * (w + k)]]
        fill(g, [wedge(1.2)], INK); fill(g, [wedge(0)], s.c)
      }
    })
  }

  // ---------- Effetti usati dal gioco: x, y, r in pixel dello schermo ----------
  /** Il gancio tocca la sfera: trattini corti tutto attorno. */
  grab(x: number, y: number, r: number) {
    const s = this.scale; x /= s; y /= s; r /= s
    this.rays(x, y, r + 3, r + 15, 10, 0.32, 'front')
  }
  /** Presa riuscita: anello e scintille sul bordo della sfera. */
  caught(x: number, y: number, r: number) {
    const s = this.scale; x /= s; y /= s; r /= s
    this.shock('front', x, y, r, r + 26, 4, 0.45, '#FFD60A')
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, big = i % 2; this.fling(x + Math.cos(a) * r, y + Math.sin(a) * r, a, big ? 30 : 18, 5, { kind: big ? 'star' : 'spark', R: big ? 4 : 3, max: rnd(0.6, 0.9), g: 20 }) }
  }
  /** Presa mancata: sbuffi color crema che si sgonfiano. */
  puff(x: number, y: number) {
    const s = this.scale; x /= s; y /= s
    for (let i = 0; i < 9; i++) this.fling(x, y, Math.PI + (i / 8) * Math.PI, rnd(10, 20), 5, { kind: 'dot', R: 3 + (i % 3) * 2, max: rnd(0.45, 0.7), g: -12, color: i % 3 ? '#F6EEDF' : '#D8CCB8' })
  }
  /** Scia della sfera che vola verso di noi. */
  wake(x: number, y: number, r: number) {
    const s = this.scale, a = Math.random() * TAU
    this.fling(x / s + (Math.cos(a) * r * 0.8) / s, y / s + (Math.sin(a) * r * 0.8) / s, a, 12, 4, { layer: 'back', kind: pick<Kind>(['spark', 'star', 'square']), R: pick([2, 3, 4]), max: rnd(0.4, 0.8), g: 30 })
  }
  /** Carica: la luce viene risucchiata da tutto lo schermo e si spegne sul bordo della sfera. */
  gather(x: number, y: number, r: number, n: number, dur: number) {
    const s = this.scale; x /= s; y /= s; r /= s
    if (this.calm) n = Math.ceil(n / 3)
    const off = Math.random() * TAU
    for (let i = 0; i < n; i++) {
      const max = dur * rnd(0.7, 1.15)
      this.add({ x: -99, y: -99, kind: i % 3 ? 'dot' : 'spark', R: i % 3 ? 2 : 4, max, tail: 9, pull: { x, y, r, far: rnd(70, 130), a: off + i * GOLDEN, turn: 0.9 } })
    }
  }
  /** Battito della carica. */
  beat(x: number, y: number, r: number, k: number) {
    const s = this.scale
    this.shock('back', x / s, y / s, r / s, r / s + 14 + k * 9, 3 + k, 0.4, SPARKS[(k * 3 + 3) % 7])
  }
  /** Apertura: colpo di luce, onde, raggi, scie lunghe, coriandoli. lv è il livello di rarità, da 1 a 5. */
  blast(x: number, y: number, r: number, lv: number, kind: Kind) {
    const s = this.scale, q = this.calm ? 0.35 : 1; x /= s; y /= s; r /= s
    const reach = this.h * (0.3 + lv * 0.075)
    if (!this.calm) { this.nova(x, y, r * 0.9, r * (1.35 + lv * 0.16), 12 + lv * 2, 0.42 + lv * 0.05); this.rays(x, y, r * 1.1, reach * 1.7, 10 + lv * 5, 0.5 + lv * 0.05) }
    for (let i = 0; i < Math.ceil(lv / 2); i++) this.shock('back', x, y, r, reach * (1.5 + i * 0.25), 7 + lv - i * 2, 0.75, SPARKS[(i * 3 + 1) % 7], 0.05 + i * 0.13)
    // Tre corone: poche figure grandi lontano, medie a metà, tante piccole vicino. L'angolo aureo evita buchi e grumi
    const crown = (n: number, near: number, far: number, R: number[], tail: number, kinds: Kind[], max: number, crackle: boolean) => {
      n = Math.round(n * q)
      const off = Math.random() * TAU
      for (let i = 0; i < n; i++) {
        const a = off + i * GOLDEN, c = Math.cos(a), dist = reach * (near + (far - near) * Math.sqrt((i + 0.5) / n))
        this.fling(x + c * r, y + Math.sin(a) * r, Math.atan2(Math.sin(a), c * 1.5), dist * Math.hypot(c * 1.5, Math.sin(a)), 3.4, {
          // Solo chi finisce di lato può passare davanti: il personaggio resta pulito
          layer: Math.abs(c) > 0.6 && i % 3 === 0 ? 'front' : 'back',
          kind: kinds[i % kinds.length], R: R[i % R.length], max: max * rnd(0.75, 1.15), g: 16, tail, crackle: crackle && i % 2 === 0, spin: rnd(6, 11), sway: kinds[i % kinds.length] === 'paper' ? rnd(4, 9) : 0,
        })
      }
    }
    crown(5 + lv * 3, 0.75, 1.1, [6, 8, 7], 12, [kind, 'star', kind], 1.3 + lv * 0.08, lv >= 3)
    crown(10 + lv * 7, 0.4, 0.95, [4, 5, 3], 6, [kind, 'spark', 'paper'], 1.2 + lv * 0.1, false)
    crown(12 + lv * 12, 0.15, 0.8, [2, 1, 3], 0, ['dot', 'square', 'paper'], 1 + lv * 0.12, false)
  }
  /** Fuochi d'artificio ai lati, alternati e sempre lontani da volto e testi. */
  fireworks(lv: number, kind: Kind) {
    const n = this.calm ? 0 : [0, 0, 0, 2, 4, 6][lv]
    for (let i = 0; i < n; i++) {
      const u = [0.15, 0.3, 0.09][(i >> 1) % 3], y = [0.32, 0.17, 0.52][(i >> 1) % 3]
      this.rockets.push({ x: (i % 2 ? 1 - u : u) * this.w, y: y * this.h, delay: 0.55 + i * 0.3, lv, kind })
    }
  }
  private launch({ x, y, lv, kind }: Rocket) {
    const rise = 0.42, from = this.h + 4
    this.add({ x: x + rnd(-14, 14), y: from, kind: 'dot', R: 2, max: rise, tail: 14, layer: 'back', vy: (y - from) / rise })
    const c1 = pick(SPARKS), c2 = pick(SPARKS), size = this.h * (0.13 + lv * 0.016)
    this.shock('back', x, y, size * 0.2, size * 1.1, 3, 0.35, '#FFFFFF', rise)
    // La fioritura parte quando il razzo arriva
    this.big('back', 0.01, () => {
      const n = 14 + lv * 2
      for (let i = 0; i < n; i++) this.fling(x, y, ((i + rnd(-0.3, 0.3)) / n) * TAU, size * (i % 2 ? rnd(0.9, 1.15) : rnd(0.55, 0.8)), 4, { layer: 'back', kind: i % 2 ? kind : 'spark', R: i % 2 ? 5 : 4, color: i % 2 ? c1 : c2, max: rnd(1, 1.3), g: 14, tail: 8, crackle: i % 2 === 0 })
      for (let i = 0; i < n / 2; i++) this.fling(x, y, i * GOLDEN, size * rnd(0.15, 0.5), 4, { layer: 'back', kind: 'dot', R: 2, max: rnd(0.7, 1), g: 14 })
    }, rise)
  }
  /** Atmosfera dopo l'apertura: lontane piccole e lente, vicine grandi e ai bordi. */
  ambient(kind: Kind, up: boolean) {
    const i = this.n++, u = halton(i, 2), side = i % 2 ? 1 : -1, depth = i % 5 === 0 ? 2 : i % 5 < 3 ? 1 : 0
    const lane = [0.12 + u * 0.38, 0.2 + u * 0.28, 0.36 + u * 0.13][depth], x = this.w * (0.5 + side * lane), v = [9, 17, 28][depth]
    if (i % 3 === 0) {
      // Luccichio fermo che sboccia e si spegne
      return this.add({ x, y: this.h * (0.08 + halton(i, 3) * 0.7), layer: 'back', kind: 'spark', R: [4, 6, 8][depth], max: rnd(0.8, 1.3), color: i % 2 ? '#FFFFFF' : pick(SPARKS) })
    }
    this.add({ x, y: up ? this.h + 10 : -10, vy: (up ? -1 : 1) * v, layer: depth === 2 ? 'front' : 'back', kind: i % 3 === 1 ? kind : up ? 'dot' : 'paper', R: [2, 4, 7][depth], max: (this.h * rnd(0.7, 1.05)) / v, spin: rnd(4, 8), sway: rnd(5, 10) })
  }

  /** Mirino: quattro angoli a pixel attorno alla sfera puntata. */
  private reticle(r: { x: number; y: number; r: number }, t: number) {
    const g = this.g.front, x = Math.round(r.x / this.scale), y = Math.round(r.y / this.scale), k = Math.round(r.r / this.scale + 2 + Math.sin(t * 5)), L = Math.max(4, Math.round(k * 0.4))
    for (const [c, o] of [[INK, 1], ['#FFFFFF', 0]] as [string, number][]) {
      g.fillStyle = c
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const px = x + sx * k, py = y + sy * k
        g.fillRect(Math.min(px, px - sx * L) - o, py - o, L + 1 + o * 2, 2 + o * 2)
        g.fillRect(px - o, Math.min(py, py - sy * L) - o, 2 + o * 2, L + 1 + o * 2)
      }
    }
  }
  private tail(g: Ctx, p: P, R: number) {
    const n = p.path.length / 2
    for (const [c, o] of [[INK, 1], [p.color, 0]] as [string, number][]) {
      g.fillStyle = c
      for (let i = 0; i < n - 1; i++) {
        const w = Math.max(1, Math.round((R * 0.8 * i) / n))
        // Unisce i punti: a velocità alta la scia resta continua
        const x0 = p.path[i * 2], y0 = p.path[i * 2 + 1], dx = p.path[i * 2 + 2] - x0, dy = p.path[i * 2 + 3] - y0, m = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(1, w)))
        for (let j = 0; j < m; j++) g.fillRect(Math.round(x0 + (dx * j) / m - w / 2) - o, Math.round(y0 + (dy * j) / m - w / 2) - o, w + o * 2, w + o * 2)
      }
    }
  }
  draw(t: number, dt: number, target: { x: number; y: number; r: number } | null) {
    this.g.front.clearRect(0, 0, this.w, this.h); this.g.back.clearRect(0, 0, this.w, this.h)
    if (target) this.reticle(target, t)
    for (const r of this.rockets) if ((r.delay -= dt) <= 0) this.launch(r)
    this.rockets = this.rockets.filter((r) => r.delay > 0)
    for (const b of this.bigs) {
      if (b.wait > 0) { b.wait -= dt; continue }
      b.draw(this.g[b.layer], 1 - b.life / b.max)
      b.life -= dt
    }
    this.bigs = this.bigs.filter((b) => b.life > 0)
    const born: (() => void)[] = []
    for (const p of this.ps) {
      p.life -= dt
      const k = 1 - Math.max(0, p.life) / p.max
      if (p.pull) {
        const o = p.pull, e = 1 - k ** 2.4, a = o.a + o.turn * k, d = o.r + 2 + o.far * e
        p.x = o.x + Math.cos(a) * d * (1 + 0.45 * e); p.y = o.y + Math.sin(a) * d
      } else {
        p.vy += p.g * dt; const f = Math.exp(-dt * p.drag); p.vx *= f; p.vy *= f
        p.x += (p.vx + Math.sin(t * 2.6 + p.spin * 9) * p.sway) * dt; p.y += p.vy * dt
      }
      if (p.tail) { p.path.push(p.x, p.y); if (p.path.length > p.tail * 2) p.path.splice(0, 2) }
      if (p.life <= 0) {
        if (p.crackle) born.push(() => { const off = Math.random() * TAU; for (let i = 0; i < 3; i++) this.fling(p.x, p.y, off + (i / 3) * TAU + rnd(-0.4, 0.4), rnd(6, 13), 6, { layer: p.layer, kind: 'spark', R: 2 + (i % 2) * 2, max: rnd(0.25, 0.6), color: i % 2 ? '#FFFFFF' : p.color }) })
        continue
      }
      // Sboccia in fretta, resta piena, si ritira
      const size = k < 0.12 ? k / 0.12 : k > 0.62 ? (1 - k) / 0.38 : 1, R = Math.round(p.R * Math.sqrt(size)), g = this.g[p.layer]
      if (p.tail) this.tail(g, p, R)
      if (R < 1) continue
      const s = sprite(R < 3 && p.kind !== 'square' ? 'dot' : p.kind, R, p.color, p.kind === 'paper' ? ((t * p.spin + p.spin * 7) | 0) % 6 : 0)
      g.drawImage(s, Math.round(p.x) - R - 1, Math.round(p.y) - R - 1)
    }
    this.ps = this.ps.filter((p) => p.life > 0)
    for (const f of born) f()
  }
}

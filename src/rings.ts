/** Sfondo crema: anelli sottili attorno al gancio, deformati piano dal cursore. */
export class Rings {
  private ctx: CanvasRenderingContext2D
  private mx = 0; private my = 0; private tx = 0; private ty = 0
  private waves: number[] = []
  private w = 0; private h = 0
  color = '#D8CCB8'
  constructor(private canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d')!; this.resize() }
  resize() {
    const d = Math.min(devicePixelRatio, 2)
    this.w = innerWidth; this.h = innerHeight
    this.canvas.width = this.w * d; this.canvas.height = this.h * d
    this.ctx.setTransform(d, 0, 0, d, 0, 0)
  }
  pointer(x: number, y: number) { this.tx = x; this.ty = y }
  pulse() { this.waves.push(0) }
  draw(t: number, dt: number) {
    const { ctx, w, h } = this
    this.mx += (this.tx - this.mx) * Math.min(1, dt * 3); this.my += (this.ty - this.my) * Math.min(1, dt * 3)
    this.waves = this.waves.map((v) => v + dt * h * 1.3).filter((v) => v < w * 1.2)
    ctx.clearRect(0, 0, w, h)
    const cx = w / 2, cy = h * 0.34, step = h * 0.085, reach = h * 0.24
    for (let i = 1; i * step < Math.hypot(cx, h) + step; i++) {
      const base = i * step + Math.sin(t * 0.35 - i * 0.7) * step * 0.12
      let bump = 0
      for (const v of this.waves) bump += Math.exp(-(((base - v) / (step * 1.3)) ** 2))
      ctx.beginPath()
      const n = 110
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
        const x = cx + ca * base, y = cy + sa * base
        // Il cursore scosta le linee: quelle oltre lo superano, quelle prima si ritirano
        const side = (base - ((this.mx - cx) * ca + (this.my - cy) * sa)) / reach
        const push = side * Math.exp(-((x - this.mx) ** 2 + (y - this.my) ** 2) / (reach * reach)) * step * 1.3
        const r = base + push + bump * step * 0.3
        k ? ctx.lineTo(cx + ca * r, cy + sa * r) : ctx.moveTo(cx + ca * r, cy + sa * r)
      }
      ctx.lineWidth = (i % 3 ? 1.5 : 3.5) + bump * 5
      ctx.strokeStyle = this.color
      ctx.stroke()
    }
  }
}

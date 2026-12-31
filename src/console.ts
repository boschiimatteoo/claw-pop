import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const mat = (color: string, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.45, ...o })
const LW = 168, LH = 60

export class Console {
  group = new THREE.Group()
  stick = new THREE.Group()
  button = new THREE.Group()
  /** Aree sensibili, più grandi dei pezzi visibili. */
  stickHit: THREE.Mesh
  buttonHit: THREE.Mesh
  private ctx: CanvasRenderingContext2D
  private tex: THREE.CanvasTexture
  private glow: THREE.MeshPhysicalMaterial

  constructor() {
    const ivory = mat('#CFC8C0'), panel = mat('#DCD6CE'), ink = mat('#2B2622'), steel = mat('#C9CBD0', { metalness: 1, roughness: 0.25 })
    const top = 0.45
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.group) => {
      const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o
    }
    const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 6, r)
    add(box(8.6, 0.9, 2.7, 0.26), ivory, 0, 0, 0)
    add(box(8.18, 0.04, 2.28, 0.02), ink, 0, top - 0.012, 0)
    add(box(8.12, 0.07, 2.22, 0.035), panel, 0, top - 0.005, 0)
    for (const x of [-3.86, 3.86]) for (const z of [-0.88, 0.88]) {
      add(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 24), steel, x, top + 0.03, z)
      for (const a of [0, Math.PI / 2]) add(new THREE.BoxGeometry(0.11, 0.012, 0.025), ink, x, top + 0.056, z).rotation.y = a + x
    }

    // Schermo a pixel
    add(box(3.3, 0.14, 1.42, 0.07), ink, 0, top + 0.03, 0)
    const c = document.createElement('canvas'); c.width = LW; c.height = LH
    this.ctx = c.getContext('2d', { willReadFrequently: true })!
    this.tex = new THREE.CanvasTexture(c); this.tex.magFilter = THREE.NearestFilter; this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false; this.tex.colorSpace = THREE.SRGBColorSpace
    const face = add(new THREE.PlaneGeometry(3.02, 1.08), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }), 0, top + 0.105, 0)
    face.rotation.x = -Math.PI / 2; face.castShadow = false

    // Levetta
    add(new THREE.CylinderGeometry(0.72, 0.76, 0.1, 56), ink, -2.72, top + 0.06, 0)
    add(new THREE.TorusGeometry(0.6, 0.05, 14, 56), steel, -2.72, top + 0.11, 0).rotation.x = Math.PI / 2
    this.stick.position.set(-2.72, top + 0.1, 0)
    add(new THREE.SphereGeometry(0.36, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), ink, 0, 0, 0, this.stick).scale.y = 0.6
    add(new THREE.CylinderGeometry(0.095, 0.095, 0.9, 24), steel, 0, 0.5, 0, this.stick)
    add(new THREE.SphereGeometry(0.4, 48, 32), mat('#FFC72E', { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }), 0, 1.14, 0, this.stick)
    this.group.add(this.stick)

    // Pulsante
    add(new THREE.CylinderGeometry(0.76, 0.8, 0.16, 56), ink, 2.72, top + 0.08, 0)
    add(new THREE.TorusGeometry(0.66, 0.055, 14, 56), steel, 2.72, top + 0.16, 0).rotation.x = Math.PI / 2
    this.button.position.set(2.72, top + 0.16, 0)
    this.glow = mat('#EE2F3A', { roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1, emissive: '#FF2E3B', emissiveIntensity: 0.1 })
    const pts = [[0, 0.36], [0.4, 0.33], [0.53, 0.27], [0.58, 0.16], [0.58, -0.2]].reverse().map(([x, y]) => new THREE.Vector2(x, y))
    add(new THREE.LatheGeometry(pts, 64), this.glow, 0, 0, 0, this.button)
    this.group.add(this.button)

    const ghost = new THREE.MeshBasicMaterial({ visible: false })
    this.stickHit = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 0.9, 4, 12), ghost); this.stickHit.position.set(-2.72, 1.1, 0)
    this.buttonHit = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.6, 24), ghost); this.buttonHit.position.set(2.72, 0.75, 0)
    this.group.add(this.stickHit, this.buttonHit)
    this.group.rotation.x = 0.66
  }

  tilt(x: number, y: number) { this.stick.rotation.set(y * 0.42, 0, -x * 0.42) }
  light(v: number) { this.glow.emissiveIntensity = v }

  /** Testo a soglia: pixel netti, senza sfumature. */
  show(lines: string[], color = '#D9F26B') {
    const { ctx } = this
    ctx.fillStyle = '#17130f'; ctx.fillRect(0, 0, LW, LH)
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    let size = lines.length > 1 ? 21 : 40
    const font = () => (ctx.font = `600 ${size}px "Pixelify Sans"`)
    font(); while (size > 8 && Math.max(...lines.map((l) => ctx.measureText(l).width)) > LW - 12) { size--; font() }
    lines.forEach((l, i) => ctx.fillText(l, LW / 2, LH / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + 1))
    const img = ctx.getImageData(0, 0, LW, LH), c = new THREE.Color(color).convertLinearToSRGB(), d = img.data
    const rgb = [c.r, c.g, c.b].map((v) => v * 255)
    for (let i = 0; i < d.length; i += 4) {
      const on = d[i] > 125, row = ((i / 4 / LW) | 0) % 2 ? 1 : 0.86
      for (let k = 0; k < 3; k++) d[i + k] = on ? rgb[k] * row : [34, 30, 24][k] * row
    }
    ctx.putImageData(img, 0, 0); this.tex.needsUpdate = true
  }
}

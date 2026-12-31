import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const steel = new THREE.MeshPhysicalMaterial({ color: '#C9CBD0', metalness: 1, roughness: 0.24 })
const shell = new THREE.MeshPhysicalMaterial({ color: '#E4DBCF', roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.5 })
const dark = new THREE.MeshPhysicalMaterial({ color: '#2B2622', roughness: 0.55 })
const rubber = new THREE.MeshPhysicalMaterial({ color: '#E5343C', roughness: 0.5, clearcoat: 0.4 })
const yellow = new THREE.MeshPhysicalMaterial({ color: '#FFC72E', roughness: 0.4, clearcoat: 0.6 })

function ribbon(points: [number, number][], w0: number, w1: number, depth: number) {
  const c = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)))
  const a: THREE.Vector2[] = [], b: THREE.Vector2[] = []
  for (let i = 0; i <= 28; i++) {
    const t = i / 28, p = c.getPoint(t), n = c.getTangent(t), w = THREE.MathUtils.lerp(w0, w1, t) / 2
    a.push(new THREE.Vector2(p.x - n.y * w, p.y + n.x * w)); b.unshift(new THREE.Vector2(p.x + n.y * w, p.y - n.x * w))
  }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape([...a, ...b]), { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 })
  g.translate(0, 0, -depth / 2)
  return g
}

/** Distanza tra il centro del mozzo e il centro della sfera afferrata. */
/** k: ingrandimento del gancio, per le sfere più grandi. */
export const gripOffset = (r: number, k = 1) => 0.34 * k + r

export class Claw {
  group = new THREE.Group()
  private prongs: THREE.Group[] = []
  private _open = 0.42

  constructor() {
    const add = (g: THREE.BufferGeometry, m: THREE.Material, y: number, parent: THREE.Object3D = this.group) => {
      const x = new THREE.Mesh(g, m); x.position.y = y; parent.add(x); return x
    }
    add(new THREE.CylinderGeometry(0.1, 0.1, 12, 24), steel, 6.3)
    add(new THREE.CylinderGeometry(0.19, 0.19, 12, 32), shell, 7.6)
    add(new THREE.CylinderGeometry(0.215, 0.215, 0.12, 32), dark, 1.66)
    add(new THREE.CylinderGeometry(0.24, 0.42, 0.22, 48), shell, 0.36)
    add(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 48), shell, 0.1)
    add(new THREE.CylinderGeometry(0.475, 0.475, 0.07, 48), yellow, 0.12)
    add(new THREE.CylinderGeometry(0.44, 0.34, 0.14, 48), dark, -0.11)
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 32), rubber, -0.22)
    const upper = ribbon([[0, 0], [0.42, -0.12], [0.8, -0.5], [0.94, -0.95]], 0.17, 0.13, 0.2)
    const lower = ribbon([[0.94, -0.9], [0.97, -1.25], [0.8, -1.6], [0.56, -1.8]], 0.12, 0.07, 0.14)
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Group()
      arm.rotation.y = Math.PI / 6 + (i * Math.PI * 2) / 3
      const p = new THREE.Group()
      p.position.set(0.3, -0.04, 0)
      p.add(new THREE.Mesh(upper, shell), new THREE.Mesh(lower, steel))
      for (const [x, y, r] of [[0.02, 0, 0.09], [0.94, -0.93, 0.085]]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 20), dark); pin.rotation.x = Math.PI / 2; pin.position.set(x, y, 0); p.add(pin)
      }
      const tip = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.28, 0.24, 4, 0.05), rubber); tip.position.set(0.57, -1.78, 0); tip.rotation.z = -0.95; p.add(tip)
      arm.add(p); this.prongs.push(p); this.group.add(arm)
    }
    this.group.traverse((o) => { o.castShadow = true; o.receiveShadow = true })
    this.open = this._open
  }
  /** Angolo di apertura: 0.42 aperto; chiuso dipende dal raggio della sfera. */
  get open() { return this._open }
  set open(v: number) { this._open = v; for (const p of this.prongs) p.rotation.z = v }
  static closedFor(r: number, k = 1) { return (r / k - 1.17) * 0.62 }
}

import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { ITEMS, type Item, type SphereId } from './data'
import { orbShadow } from './orb'
import { CRESCE, type Strada } from './strade'

export const VIEW_H = 10, FOV = 30, CAM_Z = VIEW_H / 2 / Math.tan((FOV * Math.PI) / 360), DEPTH = 3.7
/** Ciò che serve per costruire la capsula di una mascotte. */
export type SphereKit = Record<SphereId, { ball: THREE.BufferGeometry; make: () => THREE.Material; ombra: string }>
export interface Ball { item: Item; r: number; mesh: THREE.Group; body: RAPIER.RigidBody; life?: Life; ombra?: THREE.Mesh }
/** Il mondo dentro la sfera: u va al vetro (inclinazione, vicinanza, altezza dello sguardo, luce). */
interface Life { u: THREE.Vector4; rest: number; near: number; eye: number; spin: number; vx: number }
/** Vasca fisica: le pareti seguono i bordi dello schermo, quindi lo schermo è il contenitore. */
export class Pit {
  balls: Ball[] = []
  halfW = 8
  /** Sfera sotto il gancio o sotto il cursore: il suo mondo si avvicina al vetro e si accende. */
  aim: Ball | null = null
  private world: RAPIER.World
  private walls: RAPIER.RigidBody[] = []
  private acc = 0
  /** Spazio in profondità: c'è una fila sola, nessuna sfera resta nascosta dietro. */
  readonly depth: number
  constructor(private scene: THREE.Scene, private kit: SphereKit, private strada: Strada) {
    this.depth = strada.fondo
    this.world = new RAPIER.World({ x: 0, y: -16, z: 0 })
  }
  resize(aspect: number) {
    this.halfW = (VIEW_H / 2) * aspect
    for (const w of this.walls) this.world.removeRigidBody(w)
    const plane = (p: number[], n: THREE.Vector3) => {
      // Lastra spessa 4: la faccia passa per p e guarda verso n
      n.normalize()
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
      const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(p[0] - n.x * 2, p[1] - n.y * 2, p[2] - n.z * 2).setRotation(q))
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(80, 80, 2).setFriction(0.4).setRestitution(0.2), b)
      return b
    }
    const W = this.halfW
    this.walls = [
      plane([0, -VIEW_H / 2 - 0.42, 0], new THREE.Vector3(0, 1, 0)), plane([0, 0, 0], new THREE.Vector3(0, 0, -1)), plane([0, 0, -this.depth], new THREE.Vector3(0, 0, 1)),
      plane([W, 0, 0], new THREE.Vector3(-CAM_Z, 0, -W)), plane([-W, 0, 0], new THREE.Vector3(CAM_Z, 0, -W)),
    ]
    // La console occupa posto davvero: le sfere si appoggiano sopra e ai lati invece di sparirci dietro
    const k = this.strada.console, base = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -VIEW_H / 2, -this.depth / 2))
    this.world.createCollider(RAPIER.ColliderDesc.roundCuboid(4.4 * k, 0.55 * k, this.depth / 2, 0.3).setFriction(0.3), base); this.walls.push(base)
    for (const b of this.balls) b.body.wakeUp()
  }
  spawn(item: Item, x: number, y: number, z: number) {
    const mesh = new THREE.Group()
    const kit = this.kit[item.id]
    const mat = kit.make(), m = new THREE.Mesh(kit.ball, mat)
    mesh.add(m)
    mesh.traverse((o) => { o.castShadow = o.receiveShadow = true })
    const s = this.strada, r = s.raggio * CRESCE[item.rarity]
    mesh.scale.setScalar(r)
    this.scene.add(mesh)
    const q = new THREE.Quaternion().random()
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(q).setAngularDamping(0.7).setLinearDamping(0.12).setCcdEnabled(true))
    this.world.createCollider(RAPIER.ColliderDesc.ball(r).setRestitution(0.32).setFriction(0.45).setDensity(0.5), body)
    const ball: Ball = { item, r, mesh, body }
    const rest = (Math.random() - 0.5) * 0.34
    ball.life = { u: mat.userData.ball, rest, near: 1, eye: 0, spin: 0, vx: 0 }; ball.life.u.set(rest, 1, 0, 0)
    ball.ombra = orbShadow(kit.ombra); ball.ombra.scale.setScalar(r); this.scene.add(ball.ombra)
    this.balls.push(ball)
    return ball
  }
  /** Una sfera per mascotte: le comuni in fondo, le più rare cadono per ultime e restano in cima. */
  fill() {
    const s = this.strada, step = s.raggio * 2.12, cols = Math.max(2, Math.floor((this.halfW * 2 * (1 + s.fondo / 2 / CAM_Z)) / step))
    const rank = { comune: 0, raro: 1, epico: 1.6, leggendario: 2.2, mitico: 4 }
    const list = ITEMS.map((it) => ({ it, k: rank[it.rarity] + Math.random() * 1.6 })).sort((a, b) => a.k - b.k)
    // Dentro ogni fila l'ordine è a caso, così la più rara non finisce sempre nello stesso angolo
    for (let a = 0; a < list.length; a += cols) list.splice(a, cols, ...list.slice(a, a + cols).sort(() => Math.random() - 0.5))
    list.forEach(({ it }, n) => {
      const row = Math.floor(n / cols), inRow = Math.min(cols, list.length - row * cols), x = ((n % cols) - (inRow - 1) / 2) * step
      this.spawn(it, x + (Math.random() - 0.5) * 0.2, 0.5 + row * step + Math.random() * 0.3, -s.raggio * CRESCE[it.rarity] - Math.random() * (s.fondo - 2 * s.raggio * CRESCE[it.rarity]))
    })
  }
  /** Dove la pila è più bassa: la sfera che torna riempie il vuoto invece di salire sul titolo. */
  valle() {
    let best = 0, low = 99
    for (let i = 0; i <= 24; i++) {
      const x = (i / 12 - 1) * (this.halfW - 1.5), top = Math.max(-9, ...this.balls.filter((b) => Math.abs(b.body.translation().x - x) < b.r * 1.3).map((b) => b.body.translation().y + b.r))
      if (top < low) { low = top; best = x }
    }
    return best
  }
  remove(b: Ball) { this.world.removeRigidBody(b.body); this.scene.remove(b.mesh); if (b.ombra) { this.scene.remove(b.ombra); b.ombra.geometry.dispose(); (b.ombra.material as THREE.Material).dispose() } this.balls.splice(this.balls.indexOf(b), 1) }
  hold(b: Ball) { b.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true) }
  release(b: Ball) { b.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); b.body.setLinvel({ x: 0, y: -1, z: 0 }, true) }
  /** Spinge le sfere vicine a un punto (cursore o dita del gancio). */
  push(at: THREE.Vector3, reach: number, f: THREE.Vector3 | number, skip?: Ball) {
    for (const b of this.balls) {
      if (b === skip) continue
      const p = b.body.translation(), dx = p.x - at.x, dy = p.y - at.y, dz = p.z - at.z, d = Math.hypot(dx, dy, dz)
      if (d > reach + b.r) continue
      const m = b.body.mass() * (1 - d / (reach + b.r + 0.4))
      b.body.applyImpulse(typeof f === 'number' ? { x: (dx / d) * f * m, y: Math.abs(dy / d) * f * m * 0.4, z: (dz / d) * f * m } : { x: f.x * m, y: f.y * m, z: f.z * m }, true)
    }
  }
  /** Scuote tutta la vasca. */
  shake(vx: number, vy: number) {
    for (const b of this.balls) if (b.body.isDynamic()) {
      const m = b.body.mass(), depth = 0.7 + Math.random() * 0.6
      b.body.applyImpulse({ x: vx * m * depth, y: vy * m * depth, z: (Math.random() - 0.5) * Math.hypot(vx, vy) * m * 0.4 }, true)
    }
  }
  /** Sfera più alta sotto il gancio. */
  target(x: number, z: number) {
    // Capsule grandi: se il centro cade nel vuoto fra due, il gancio va su quella accanto
    for (const largo of [0.95, 1.35]) {
      let best: Ball | null = null, by = -99
      for (const b of this.balls) {
        const p = b.body.translation()
        if (p.y > 3 || Math.hypot(p.x - x, p.z - z) > b.r * largo) continue
        if (p.y + b.r > by) { by = p.y + b.r; best = b }
      }
      if (best) return best
    }
    return null
  }
  step(dt: number) {
    this.acc = Math.min(this.acc + dt, 0.05)
    while (this.acc >= 1 / 60) { this.world.step(); this.acc -= 1 / 60 }
    for (const b of this.balls) {
      const p = b.body.translation(), q = b.body.rotation()
      b.mesh.position.set(p.x, p.y, p.z); b.mesh.quaternion.set(q.x, q.y, q.z, q.w)
      // Ombra morbida sulla pagina, appena sotto e a destra: senza, le sfere sembrano incollate
      b.ombra?.position.set(p.x + b.r * 0.16, p.y - b.r * 0.22, -this.depth - 0.1)
      if (b.life && dt > 0) {
        // Il mondo resta quasi dritto, come una bussola: quando la sfera rotola o prende un colpo dondola e poi si calma
        const l = b.life, w = b.body.angvel().z, vx = b.body.linvel().x, on = b === this.aim ? 1 : 0, e = 1 - Math.exp(-dt * 7)
        l.spin += (-46 * (l.u.x - l.rest) - 3.4 * l.spin - w * 5 - THREE.MathUtils.clamp((vx - l.vx) / dt, -30, 30) * 0.35) * dt; l.vx = vx
        l.u.x = THREE.MathUtils.clamp(l.u.x + l.spin * dt, -0.6, 0.6)
        l.u.y += (l.near * (on ? 0.84 : 1) - l.u.y) * e; l.u.z += (l.eye - l.u.z) * e; l.u.w += (on * 0.28 - l.u.w) * e
      }
    }
  }
  /** Porta avanti la simulazione senza disegnare. */
  settle(steps: number) { for (let i = 0; i < steps; i++) this.world.step() }
}

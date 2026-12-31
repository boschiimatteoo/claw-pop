import RAPIER from '@dimforge/rapier3d-compat'
import gsap from 'gsap'
import * as THREE from 'three'
import '@fontsource/pixelify-sans/600.css'
import '@fontsource/pixelify-sans/700.css'
import '@fontsource/comfortaa/700.css'
import './style.css'
import { WorldView, makeRoom } from './orb'
import { CIMA, MONDI } from './worlds/registro'
import { LINEA, capsulaMaterial, inquadra } from './capsula'
import { STRADA, inVerticale } from './strade'
import { Apertura, giunzione } from './apertura'
import { SHELLS } from './shells'
import { Claw, gripOffset } from './claw'
import { Console } from './console'
import { ITEMS, RARITY, type Item, type Rarity, type SphereId } from './data'
import { Fx, SCENE_SPRITE } from './fx'
import { CAM_Z, FOV, Pit, VIEW_H, type Ball, type SphereKit } from './pit'
import { Rings } from './rings'
import { Stage } from './stage'

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
/** Telefono: schermo in piedi (pagina più stretta) e schermo a tocco (immagini più leggere). */
const stretto = () => innerWidth / innerHeight < 0.9, inPiedi = stretto(), tocco = matchMedia('(pointer: coarse)').matches

// ---------- Scena e luce (una sola, dall'alto a sinistra) ----------
const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('#scene'), antialias: true, alpha: true, powerPreference: 'high-performance' })
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 1.02
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60)
camera.position.z = CAM_Z

const key = new THREE.DirectionalLight('#fff3e2', 2.5)
key.position.set(-7, 13, 11)
key.castShadow = true
key.shadow.mapSize.setScalar(tocco ? 1024 : 2048)
key.shadow.radius = 5
key.shadow.bias = -0.0004
key.shadow.normalBias = 0.03
scene.add(key)

function studio() {
  const s = new THREE.Scene()
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30), new THREE.MeshBasicMaterial({ color: '#8d8881', side: THREE.BackSide })))
  const panel = (color: string, k: number, p: [number, number, number], w: number, h: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(...p); m.lookAt(0, 0, 0); s.add(m)
  }
  panel('#fffaf0', 7, [-9, 12, 8], 9, 6)
  panel('#eef4ff', 2.4, [14, 4, 6], 3, 12)
  panel('#fff', 1.6, [0, 6, -14], 16, 4)
  panel('#4a423b', 1, [0, -14, 0], 40, 40)
  panel('#ff4f8b', 3, [-15, -1, 5], 2, 5); panel('#22c8f0', 3, [11, -4, 12], 2, 3); panel('#ffc93d', 3, [4, 13, 8], 2, 2)
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.012).texture
  pm.dispose()
  return t
}
scene.environment = studio()
scene.environmentIntensity = 0.62

const rings = new Rings($('#rings')), fx = new Fx($('#fx'), calm), stage = new Stage(), claw = new Claw(), pad = new Console()
scene.add(stage.mesh, claw.group, pad.group)
// Piano degli effetti dietro il personaggio: tra il fondale e la sfera
const fxBack = new THREE.CanvasTexture(fx.back)
fxBack.colorSpace = THREE.SRGBColorSpace; fxBack.generateMipmaps = false
fxBack.minFilter = fxBack.magFilter = THREE.NearestFilter
const fxPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: fxBack, transparent: true, toneMapped: false, depthWrite: false }))
fxPlane.position.z = 6.4; fxPlane.visible = false
scene.add(fxPlane)
pad.group.position.set(0, -4.12, 1.75)

await RAPIER.init()
await Promise.all([document.fonts.load('600 20px "Pixelify Sans"'), document.fonts.load('700 20px "Pixelify Sans"')])

const strada = inPiedi ? inVerticale(STRADA, (VIEW_H / 2) * (innerWidth / innerHeight)) : STRADA
const time = { value: 0 }
const page = new THREE.CanvasTexture($<HTMLCanvasElement>('#rings')), pageView = new THREE.Matrix4()
page.generateMipmaps = false; page.minFilter = THREE.LinearFilter
const shared = { room: makeRoom(renderer), page, time, pv: pageView, carta: new THREE.Color().setRGB(0.92, 0.855, 0.74) }
/** Un mondo per mascotte. */
const worlds = new Map<SphereId, WorldView>(), ball = new THREE.SphereGeometry(1, 64, 40), kit = {} as SphereKit
for (const it of ITEMS) {
  const w = new WorldView(MONDI[it.id](scene.environment!), tocco ? 512 : 1024)
  worlds.set(it.id, w); w.stacca()
  kit[it.id] = { ball, ombra: SHELLS[it.rarity].tint, make: () => capsulaMaterial(it.rarity, w, shared, inquadra(CIMA[it.id])) }
}
const views = [...worlds.values()]
const pit = new Pit(scene, kit, strada)

const K = strada.gancio, REST_Y = 3.95, BORDO = Math.min(1.4, strada.raggio * 1.05), Z0 = -BORDO, Z1 = -strada.fondo + BORDO
claw.group.scale.multiplyScalar(K)
pad.group.position.y = inPiedi ? -4.3 : -4.42
claw.group.position.set(0, REST_Y, -1.6)

function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio, 2)
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false)
  camera.aspect = w / h; camera.updateProjectionMatrix()
  pit.resize(w / h); rings.resize(); fx.resize()
  stage.u.uRes.value.set(w * dpr, h * dpr); stage.u.uPx.value = fx.scale * dpr
  const sh = ((CAM_Z - 6) / CAM_Z) * (VIEW_H / 2)
  stage.mesh.scale.set(sh * camera.aspect * 1.02, sh * 1.02, 1)
  const fh = ((CAM_Z - fxPlane.position.z) / CAM_Z) * (VIEW_H / 2)
  fxPlane.scale.set(fh * camera.aspect, fh, 1)
  fxBack.dispose() // la misura del canvas è cambiata
  pad.group.scale.setScalar(inPiedi ? strada.console : Math.min(1, (pit.halfW * 2) / 9.6) * strada.console)
  const c = key.shadow.camera, e = pit.halfW + 3
  c.left = -e; c.right = e; c.top = 11; c.bottom = -11; c.near = 1; c.far = 45; c.updateProjectionMatrix()
}
resize()
// Girando il telefono cambiano misure e numero di file: si riparte
addEventListener('resize', () => (stretto() === inPiedi ? resize() : location.reload()))
pit.fill()

// ---------- Comandi ----------
type Mode = 'play' | 'busy' | 'reveal'
let mode: Mode = 'play'
const input = new THREE.Vector2(), keys = new Set<string>(), tilt = new THREE.Vector2()
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), mouse = new THREE.Vector2()
let drag: null | { kind: 'stick' | 'pit'; id: number; x: number; y: number } = null
let last = { x: 0, y: 0, t: 0 }
const canvas = renderer.domElement
const hit = (e: PointerEvent) => {
  ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  ray.setFromCamera(ndc, camera)
  return ray.intersectObjects([pad.stickHit, pad.buttonHit])[0]?.object
}
const pitPoint = () => {
  const d = ray.ray.direction, o = ray.ray.origin
  return o.clone().addScaledVector(d, (-1.1 - o.z) / d.z)
}
canvas.addEventListener('pointerdown', (e) => {
  if (mode === 'reveal') return
  const o = hit(e)
  if (o === pad.buttonHit) return void drop()
  canvas.setPointerCapture(e.pointerId)
  drag = { kind: o === pad.stickHit ? 'stick' : 'pit', id: e.pointerId, x: e.clientX, y: e.clientY }
  canvas.style.cursor = 'grabbing'
})
addEventListener('pointermove', (e) => {
  if (drag && e.pointerId !== drag.id) return
  mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  rings.pointer(e.clientX, e.clientY)
  const dt = Math.max(8, e.timeStamp - last.t) / 1000, u = VIEW_H / innerHeight
  const vx = THREE.MathUtils.clamp(((e.clientX - last.x) * u) / dt, -30, 30), vy = THREE.MathUtils.clamp((-(e.clientY - last.y) * u) / dt, -30, 30)
  last = { x: e.clientX, y: e.clientY, t: e.timeStamp }
  if (mode === 'reveal') return
  if (drag?.kind === 'stick') {
    const R = innerHeight * 0.09
    input.set((e.clientX - drag.x) / R, (e.clientY - drag.y) / R).clampLength(0, 1)
    return
  }
  const o = hit(e)
  if (!drag) canvas.style.cursor = o === pad.buttonHit ? 'pointer' : o ? 'grab' : 'default'
  if (drag) pit.shake(vx * 0.05, vy * 0.04)
  if (!o) pit.push(pitPoint(), 0.55, new THREE.Vector3(vx, vy, 0).multiplyScalar(drag ? 0.16 : 0.07))
})
// Un secondo dito (sul pulsante) non deve mollare la levetta
const end = (e: PointerEvent) => { if (drag && e.pointerId !== drag.id) return; if (drag?.kind === 'stick') input.set(0, 0); drag = null; canvas.style.cursor = 'default' }
addEventListener('pointerup', end); addEventListener('pointercancel', end)
const DIR: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }
addEventListener('keydown', (e) => {
  if (mode === 'reveal') return
  if (DIR[e.code]) { keys.add(e.code); e.preventDefault() }
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); drop() }
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => keys.clear())
$('#drop').addEventListener('click', () => drop())

const HINT = ['Muovi la manopola', 'e premi il pulsante']
const say = (lines: string[], color?: string) => { pad.show(lines, color); $('#status').textContent = lines.join(' ') }
pad.show(HINT)

// ---------- Presa ----------
const wait = (s: number) => new Promise<void>((r) => gsap.delayedCall(s, r))
const to = (o: object, v: gsap.TweenVars) => new Promise<void>((r) => gsap.to(o, { ...v, onComplete: r }))
let held: Ball | null = null, slipped = true
const grip = new THREE.Vector3()

async function drop() {
  if (mode !== 'play') return
  mode = 'busy'
  gsap.fromTo(pad.button.position, { y: 0.61 }, { y: 0.44, duration: 0.09, yoyo: true, repeat: 1 })
  const g = claw.group.position
  const b = pit.target(g.x, g.z)
  if (!b) {
    await to(g, { y: 0.6, duration: 0.7, ease: 'power2.in' })
    await to(claw, { open: -0.12, duration: 0.25 })
    return miss()
  }
  pit.hold(b)
  const p = b.body.translation()
  gsap.to(g, { x: p.x, z: p.z, duration: 0.5, ease: 'power2.out' })
  gsap.to(claw, { open: 0.5, duration: 0.3 })
  await to(g, { y: p.y + gripOffset(b.r, K), duration: 0.85, ease: 'power2.in' })
  pit.push(new THREE.Vector3(p.x, p.y, p.z), 0.75, 1.7, b)
  const hitAt = spot(b.mesh, b.r)
  fx.grab(hitAt.x, hitAt.y, hitAt.r)
  await to(claw, { open: Claw.closedFor(b.r, K), duration: 0.28, ease: 'back.out(1.6)' })
  held = b
  // Ogni tanto scivola, mai due volte di fila e mai al primo tentativo
  const slip = !slipped && Math.random() < 0.16
  if (slip) {
    await to(g, { y: p.y + gripOffset(b.r, K) + 1.5, duration: 0.7, ease: 'power1.in' })
    held = null; pit.release(b)
    const lost = spot(b.mesh, b.r)
    fx.puff(lost.x, lost.y - lost.r)
    gsap.to(claw, { open: 0.3, duration: 0.12 })
    return miss()
  }
  slipped = false
  await to(g, { y: REST_Y, duration: 1.05, ease: 'power2.inOut' })
  say(['Preso!'], '#7ED321'); rings.pulse()
  const got = spot(b.mesh, b.r)
  fx.caught(got.x, got.y, got.r)
  await wait(0.42)
  held = null
  await reveal(b)
}

async function miss() {
  slipped = true
  say(['Quasi! Riprova'], '#FFC72E')
  await to(claw.group.position, { y: REST_Y, duration: 0.7, ease: 'power2.inOut' })
  gsap.to(claw, { open: 0.42, duration: 0.3 })
  mode = 'play'
}

// ---------- Rivelazione ----------
const HERO_Z = 9, hero = new THREE.Group(), heroLight = new THREE.PointLight('#fff', 0, 12, 1.4)
heroLight.position.set(-2.2, 2.4, 12.5)
scene.add(hero, heroLight)
let rain: { sprite: (typeof SCENE_SPRITE)[number]; rate: number; up: boolean } | null = null, rainAcc = 0
const view = { x: 0, y: 0 }
const screen = (v: THREE.Vector3) => { const s = v.clone().project(camera); return { x: ((s.x + 1) / 2) * innerWidth, y: ((1 - s.y) / 2) * innerHeight } }
/** Centro e raggio sullo schermo di una sfera nel mondo. */
const spot = (o: THREE.Object3D, r: number) => {
  const c = o.getWorldPosition(new THREE.Vector3()), a = screen(c), e = screen(c.setX(c.x + r))
  return { ...a, r: e.x - a.x }
}
const ui = { box: $('.reveal'), rarity: $('.rarity'), name: $('.name'), line: $('.line'), caption: $('.caption'), again: $<HTMLButtonElement>('.again') }

let ap: Apertura | null = null, apView: WorldView | null = null
async function reveal(b: Ball) {
  mode = 'reveal'
  taken = b.item
  const item = b.item, rar = RARITY[item.rarity]
  apView = worlds.get(item.id)!
  return revealWorld(b, rar, rar.level, SCENE_SPRITE[item.scene])
}

async function caption(item: Item, lv: number, sprite: (typeof SCENE_SPRITE)[number]) {
  const rar = RARITY[item.rarity]
  ui.rarity.textContent = rar.label; ui.name.textContent = item.name; ui.line.textContent = item.line
  document.documentElement.style.setProperty('--rarity', rar.color)
  document.documentElement.style.setProperty('--on-rarity', item.rarity === 'epico' ? '#fff' : '#2b2622')
  ui.box.hidden = false
  gsap.fromTo(ui.rarity, { scale: 2.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(1.8)' })
  gsap.fromTo(ui.caption, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.45, delay: 0.55, ease: 'back.out(1.6)' })
  if (lv >= 2) rain = { sprite, rate: 1.5 + lv * 1.6, up: item.scene === 2 || item.scene === 1 }
  await wait(0.5)
  ui.again.focus({ preventScroll: true })
}

/** Apertura di una sfera con un mondo dentro, vedi apertura.ts. */
async function revealWorld(b: Ball, rar: (typeof RARITY)[Rarity], lv: number, sprite: (typeof SCENE_SPRITE)[number]) {
  const item = b.item, view = apView!, ball = b.mesh.children[0] as THREE.Mesh, seam = giunzione(rar.color, true), u = b.life!.u, R = Math.min(1.35, ((CAM_Z - HERO_Z) / CAM_Z) * pit.halfW * 0.88), Y = 0.36
  hero.position.copy(b.mesh.position); hero.rotation.set(0, 0, 0); hero.scale.setScalar(b.r)
  const shell = new THREE.Group(); shell.quaternion.copy(b.mesh.quaternion); shell.add(ball); hero.add(shell, seam); pit.remove(b)
  seam.rotation.x = Math.PI / 2 + 0.2; seam.position.set(0, LINEA * Math.cos(0.2), LINEA * Math.sin(0.2))
  gsap.to(claw, { open: 0.42, duration: 0.3 })
  stage.set(item, rar.color, lv); stage.mesh.visible = true; stage.u.uHub.value = Y / (((CAM_Z - HERO_Z) / CAM_Z) * VIEW_H)
  gsap.fromTo(stage.u.uOpen, { value: 0 }, { value: 1, duration: 0.8, delay: 0.25, ease: 'power1.in' })
  gsap.to(hero.position, { z: HERO_Z, duration: 0.95, ease: 'power2.inOut' }); gsap.to(hero.position, { x: 0, y: Y, duration: 0.95, ease: 'power2.out' })
  gsap.to(hero.scale, { x: R, y: R, z: R, duration: 0.95, ease: 'back.out(1.4)' })
  // Avvicinandosi il mondo si raddrizza e si vede tutto
  gsap.to(u, { x: 0, duration: 1.1, ease: 'elastic.out(1, 0.5)' }); gsap.to(u, { y: 1, z: 0, w: 0, duration: 0.95, ease: 'power2.inOut' })
  gsap.to({}, { duration: 0.8, onUpdate: () => { const s = spot(hero, hero.scale.x); fx.wake(s.x, s.y, s.r) } })
  await wait(1.1)

  // Carica: la sfera saltella come se dentro qualcuno spingesse, e la giunzione si accende
  const beats = 1 + lv, beat = Math.max(0.24, (0.6 + lv * 0.26) / beats), core = spot(hero, R)
  gsap.to(stage.u.uEnergy, { value: 0.25 * lv, duration: beat * beats, ease: 'power2.in' })
  for (let i = 0; i < beats; i++) {
    const k = (i + 1) / beats, side = i % 2 ? -1 : 1
    if (!calm) {
      gsap.timeline().to(hero.scale, { y: R * (1 - 0.07 * k), x: R * (1 + 0.05 * k), duration: beat * 0.22 }).to(hero.scale, { y: R, x: R, duration: beat * 0.5, ease: 'back.out(3)' })
      gsap.timeline().to(hero.position, { y: Y + 0.14 * k, duration: beat * 0.36, delay: beat * 0.2, ease: 'power2.out' }).to(hero.position, { y: Y, duration: beat * 0.36, ease: 'power2.in' })
      gsap.to(u, { x: side * (0.07 + 0.13 * k), duration: beat * 0.45, ease: 'power2.out' }); gsap.to(hero.rotation, { z: -side * 0.05 * k, duration: beat * 0.45 })
    }
    gsap.to(seam.material as THREE.MeshBasicMaterial, { opacity: 0.25 + 0.75 * k, duration: beat * 0.5 })
    fx.gather(core.x, core.y, core.r, 8 + lv * 2 + i * 5, 0.5 + lv * 0.05)
    if (i) fx.beat(core.x, core.y, core.r, i)
    await wait(beat)
  }
  gsap.to(u, { x: 0, duration: 0.1 }); gsap.to(hero.rotation, { z: 0, duration: 0.1 }); await wait(0.11)

  // Il vetro cede: la sfera diventa due gusci vuoti, il mondo resta al suo posto e si allarga
  const cell = (fx.scale / innerHeight) * ((CAM_Z - HERO_Z) / CAM_Z) * VIEW_H / R, side = (((CAM_Z - HERO_Z) / CAM_Z) * pit.halfW) / R
  ap = new Apertura(view, item.id, shared, SHELLS[item.rarity].tint, rar.color, cell, { posa: inquadra(CIMA[item.id]), rarita: item.rarity }); view.render(renderer, T, look.x * 0.6, look.y * 0.16)
  shell.removeFromParent(); (ball.material as THREE.Material).dispose(); hero.add(ap.group)
  gsap.to(seam.scale, { x: 1.25, y: 1.25, duration: 0.3 }); gsap.to(seam.material as THREE.MeshBasicMaterial, { opacity: 0, duration: 0.3 })
  ap.apri(side, calm)
  await wait(calm ? 0 : 0.2)
  gsap.fromTo(stage.u.uPulse, { value: 0.1 }, { value: 1.7, duration: 0.9, ease: 'power1.out' })
  fx.blast(core.x, core.y, core.r, lv, sprite); fx.fireworks(lv, sprite)
  gsap.to(stage.u.uEnergy, { value: 0.05 * lv, duration: 1.8 })
  if (!calm) gsap.fromTo(camera.position, { x: -0.03 * lv }, { x: 0, duration: 0.5, ease: `elastic.out(${lv}, 0.12)` })
  await caption(item, lv, sprite)
}

let closing = false, taken: Item | null = null
ui.again.addEventListener('click', async () => {
  if (mode !== 'reveal' || closing) return
  closing = true
  rain = null; fx.clear()
  await to(ui.box, { opacity: 0, duration: 0.2 })
  ui.box.hidden = true; ui.box.style.opacity = '1'
  gsap.to(hero.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.35, ease: 'back.in(1.6)' })
  // Torna la stessa: in vasca ci sono sempre tutte
  pit.spawn(taken!, pit.valle(), 8, -strada.fondo / 2)
  say(HINT)
  await to(stage.u.uOpen, { value: 0, duration: 0.6, delay: 0.15, ease: 'power1.out' })
  stage.mesh.visible = false; heroLight.intensity = 0
  hero.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.type !== 'SphereGeometry') o.geometry.dispose() })
  hero.clear(); ap?.dispose(); ap = null; apView?.split(false); apView = null
  mode = 'play'; closing = false
})

// ---------- Ciclo ----------
const v = new THREE.Vector3(), look = { x: 0, y: 0 }
let prev = performance.now(), T = 0, pace = 1, turn = 0
function frame(now: number) {
  const dt = Math.min(0.05, (now - prev) / 1000) * pace
  prev = now; time.value = T += dt
  const want = input.clone()
  for (const c of keys) want.add(new THREE.Vector2(...DIR[c]))
  want.clampLength(0, 1)
  tilt.lerp(want, 1 - Math.exp(-dt * 14))
  pad.tilt(tilt.x, tilt.y)
  pad.light(mode === 'play' ? 0.22 + Math.sin(T * 3.4) * 0.18 : 0)
  const g = claw.group
  if (mode === 'play') {
    const lim = pit.halfW - 0.9 * Math.min(1, K)
    g.position.x = THREE.MathUtils.clamp(g.position.x + tilt.x * dt * 6.2, -lim, lim)
    g.position.z = THREE.MathUtils.clamp(g.position.z + tilt.y * dt * 3, Z1, Z0)
  }
  // Oscilla con il movimento
  g.rotation.z += (((mode === 'play' ? -tilt.x * 0.1 : 0) + Math.sin(T * 1.3) * 0.008) - g.rotation.z) * Math.min(1, dt * 5)
  if (held) {
    grip.set(0, -gripOffset(held.r, K), 0).applyEuler(g.rotation).add(g.position)
    held.body.setNextKinematicTranslation(grip)
  }
  // A fondale chiuso la vasca non si vede: inutile simularla e disegnarla
  const covered = stage.mesh.visible && stage.u.uOpen.value >= 1
  if (!covered) pit.step(dt)
  for (const b of pit.balls) { b.mesh.visible = !covered; if (b.ombra) b.ombra.visible = !covered }
  claw.group.visible = pad.group.visible = !covered
  const aim = mode === 'play' ? pit.target(g.position.x, g.position.z) : null
  pit.aim = aim
  let mark = null
  if (aim) { const a = screen(aim.mesh.position), e = screen(v.copy(aim.mesh.position).setX(aim.mesh.position.x + aim.r)); mark = { ...a, r: e.x - a.x } }

  if (stage.mesh.visible) {
    stage.u.uT.value += dt
    view.x += (mouse.x - view.x) * Math.min(1, dt * 5); view.y += (mouse.y - view.y) * Math.min(1, dt * 5)
    stage.u.uMouse.value.set(view.x, view.y)
    ap?.update(dt)
  }
  if (rain) { rainAcc += dt * rain.rate; while (rainAcc > 1) { rainAcc--; fx.ambient(rain.sprite, rain.up) } }
  if (!stage.mesh.visible) rings.draw(T, dt)
  fx.draw(T, dt, mark)
  if ((fxPlane.visible = stage.mesh.visible)) fxBack.needsUpdate = true
  look.x += (mouse.x - look.x) * Math.min(1, dt * 4); look.y += (mouse.y - look.y) * Math.min(1, dt * 4)
  page.needsUpdate = true; pageView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  // Nella vasca due mondi per fotogramma, a turno: si muovono piano e non si nota. Durante l'apertura solo quello che esce
  const ora = apView ? [apView] : [views[turn++ % views.length], views[turn++ % views.length]]
  for (const w of ora) w.render(renderer, T, look.x * 0.6, look.y * 0.16)
  renderer.render(scene, camera)
  requestAnimationFrame(frame)
}
renderer.compile(scene, camera)
for (const w of views) w.render(renderer, 0)
requestAnimationFrame((t) => { prev = t; frame(t); $('.loader').classList.add('done') })

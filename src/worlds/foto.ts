import * as THREE from 'three'
import type { World } from './world'

/**
 * Un mondo fotografato: ogni livello (città, tetto, canestro, mascotte) è una foto vera fatta in Blender con la sua profondità.
 * Qui le foto tornano nello spazio, ognuna sulla propria superficie: quando la vista gira un poco, la prospettiva cambia davvero. La luce è già nella foto.
 */
export interface Livello { nome: string; riquadro: number[]; vicino: number; lontano: number }
export interface Scena { distanza: number; raggio: number; alzo: number; margine: number; livelli: Livello[] }
/** Quanto la vista può girare, in radianti: oltre, la foto si stirerebbe. Misurato su Dunk, vale per tutte. */
export const GIRO = 0.14, INCLINA = 0.05
/** Il vetro toglie luce: dentro la sfera la foto è un po' più esposta. */
export const LUCE = 1.35

const loader = new THREE.TextureLoader()
const photo = (url: string, srgb = true) => {
  const t = loader.load(url); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = srgb ? 8 : 1; if (!srgb) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter }
  return t
}
const VERT = /* glsl */ `
uniform sampler2D uDepth; uniform vec4 uBox; uniform vec2 uZ; uniform float uTan; uniform mat4 uShot; varying vec2 vUv;
void main(){ vUv=uv; float z=1./mix(uZ.y,uZ.x,texture2D(uDepth,uv).r); vec2 s=(mix(uBox.xy,uBox.zw,uv)*2.-1.)*uTan;
  gl_Position=projectionMatrix*viewMatrix*modelMatrix*uShot*vec4(s*z,-z,1.); }`
const FRAG = /* glsl */ `
uniform sampler2D uMap; uniform float uGain; varying vec2 vUv;
void main(){ vec4 c=texture2D(uMap,vUv); if(c.a<.004) discard; gl_FragColor=vec4(c.rgb*uGain,c.a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`

/** Una foto stesa sulla sua profondità. shot: da dove è stata scattata. */
export function layer(s: Scena, l: Livello, map: string, depth: string, gain = 1) {
  const shot = new THREE.PerspectiveCamera(); shot.position.set(0, Math.sin(s.alzo), Math.cos(s.alzo)).multiplyScalar(s.distanza); shot.lookAt(0, 0, 0); shot.updateMatrixWorld()
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 200, 200), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { uMap: { value: photo(map) }, uDepth: { value: photo(depth, false) }, uBox: { value: new THREE.Vector4(...l.riquadro) }, uZ: { value: new THREE.Vector2(l.vicino, l.lontano) }, uTan: { value: (s.raggio * s.margine) / s.distanza }, uGain: { value: gain }, uShot: { value: shot.matrixWorld.clone() } },
  }))
  m.frustumCulled = false; m.name = l.nome; return m
}

/** luce: correzione per i mondi più scuri degli altri. files: gli indirizzi delle foto della cartella della mascotte, per nome. sky: colori e movimento del cielo, diversi per ogni mondo. */
export function photoWorld(s: Scena, files: Record<string, string>, sky: THREE.Material | null, update: (t: number) => void, studio = false, luce = 1): World {
  const scene = new THREE.Scene()
  if (studio) scene.background = new THREE.Color('#d8d4cf')
  else if (sky) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sky); q.frustumCulled = false; q.renderOrder = -1; scene.add(q) }
  s.livelli.forEach((l, i) => { if (studio && l.nome !== 'mascotte') return; const m = layer(s, l, files[`./${l.nome}.webp`], files[`./${l.nome}-profondo.webp`], studio ? 1 : LUCE * luce); m.renderOrder = i; scene.add(m) })
  return { scene, distance: s.distanza, turn: GIRO, tilt: INCLINA, update }
}

export { photo }

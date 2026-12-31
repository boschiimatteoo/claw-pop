import * as THREE from 'three'
import { photoWorld, type Scena } from './foto'
import scena from './rocco/scena.json'

/** Rocco: vicolo di mattoni di notte, con il lampione. Fermo lui; le lucciole libere girano attorno, sorelle di quelle nel barattolo. */
const FILES = import.meta.glob<string>('./rocco/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./rocco/', './'), v]))

export function createVicolo(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, al = scena.alzo.toFixed(4)
  const cielo = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uT },
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform float uT; float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){ vec3 d=normalize(vD); float c0=cos(${al}), s0=sin(${al}); vec3 e=vec3(d.x,c0*d.y-s0*d.z,s0*d.y+c0*d.z); vec2 q=e.xy/-e.z;
        vec3 c=mix(vec3(.035,.060,.21),vec3(.010,.018,.085),smoothstep(.1,.45,q.y)); vec2 g=q*34., id=floor(g); float h=hh(id); vec2 f=fract(g)-.5-(vec2(hh(id+3.),hh(id+7.))-.5)*.6;
        c+=vec3(.85,.92,1.)*step(.80,h)*smoothstep(.09,.02,length(f))*(.55+.45*sin(uT*(.6+h)+h*50.)); gl_FragColor=vec4(c,1.); }`,
  })
  // Lucciole: un punto caldo con l'alone. Girano ai lati e in alto: non passano mai davanti al viso
  const lucciola = (size: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 } }, vertexShader: 'varying vec2 vP; void main(){ vP=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vP; uniform float uK; void main(){ float r=length(vP); float n=smoothstep(.17,.09,r), a=pow(max(0.,1.-r),3.); gl_FragColor=vec4(vec3(1.,.95,.62)*n*1.1+vec3(1.,.70,.16)*a*.75,1.)*uK; }',
    })); m.scale.setScalar(size); m.name = 'lucciola'; return m
  }
  const voli = [[-0.60, -0.02, 0.25], [0.60, 0.22, 0.10], [-0.42, 0.50, -0.20], [0.42, 0.52, -0.25], [0.66, -0.20, 0.30], [-0.66, -0.34, 0.30], [0.05, 0.66, -0.30]].map((c, i) => ({ c, m: lucciola(0.17 - 0.012 * (i % 4)), f: i * 1.7, v: 0.32 + 0.05 * (i % 3) }))
  const w = photoWorld(scena as Scena, files, cielo, (t) => {
    uT.value = t
    for (const { c, m, f, v } of voli) {
      const a = t * v + f; m.position.set(c[0] + 0.09 * Math.sin(a) + 0.03 * Math.sin(a * 2.9), c[1] + 0.10 * Math.sin(a * 1.4 + 1) + 0.02 * Math.sin(a * 4.1), c[2])
      ;(m.material as THREE.ShaderMaterial).uniforms.uK.value = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.3 + f * 3)) ** 1.5
    }
  }, studio)
  if (!studio) for (const v of voli) { v.m.renderOrder = 6; w.scene.add(v.m) }
  return w
}

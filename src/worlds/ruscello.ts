import * as THREE from 'three'
import { photoWorld, type Scena } from './foto'
import scena from './otto/scena.json'

/** Otto: ruscello tra il bambù, di mattina. Fermo lui; scorre l'acqua e passa la nebbia tra i due piani di canne. */
const FILES = import.meta.glob<string>('./otto/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./otto/', './'), v]))
const RUMORE = /* glsl */ `
float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y); }
float fumo(vec2 p){ return nn(p)*.5+nn(p*2.1+3.)*.28+nn(p*4.3+7.)*.14+nn(p*8.7+1.)*.08; }`

export function createRuscello(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, al = scena.alzo.toFixed(4)
  const cielo = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; void main(){ vec3 d=normalize(vD); float c0=cos(${al}), s0=sin(${al}); vec3 e=vec3(d.x,c0*d.y-s0*d.z,s0*d.y+c0*d.z); vec2 q=e.xy/-e.z*${(scena.distanza / scena.raggio).toFixed(4)}; vec2 g=q-vec2(-.35,.75); vec3 c=mix(vec3(.62,.78,.62),vec3(.78,.90,.76),smoothstep(-.4,1.,q.y))+vec3(.20,.16,.08)*exp(-dot(g,g)*1.6); gl_FragColor=vec4(c,1.); }`,
  })
  // Nebbia: tre veli a profondità diverse, che scorrono piano e si sfaldano ai bordi
  const veli = [[-1.7, -0.20, 5.2, 1.5, 0.95, 1.2], [-0.95, -0.34, 4.2, 0.95, 0.62, 2.2], [0.42, -0.60, 3.4, 0.42, 0.42, 5.5]].map(([z, y, w, h, forza, ordine], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uT }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform float uT; ${RUMORE}
        void main(){ vec2 p=vec2(vU.x*${(w * 1.3).toFixed(2)},vU.y*${(h * 2.4).toFixed(2)}); float t=uT*${(0.055 - 0.012 * i).toFixed(3)}*${i % 2 ? '-1.' : '1.'}; float a=smoothstep(.30,.72,fumo(p+vec2(t,sin(uT*.05)*.2)+fumo(p*.7-vec2(t*.6,0.)))); a*=smoothstep(0.,.35,vU.y)*smoothstep(1.,.35,vU.y)*smoothstep(0.,.12,vU.x)*smoothstep(1.,.88,vU.x); gl_FragColor=vec4(vec3(.90,.97,.90),a*${forza.toFixed(2)}); }`,
    })); m.name = 'nebbia'; m.position.set(0, y, z); m.renderOrder = ordine; return m
  })
  const w = photoWorld(scena as Scena, files, cielo, (t) => { uT.value = t }, studio)
  if (studio) return w
  // Ordine: lontano, velo, canne, velo, acqua, riva, mascotte, velo basso davanti
  w.scene.add(...veli)
  const m = (w.scene.children.find((o) => o.name === 'acqua') as THREE.Mesh).material as THREE.ShaderMaterial
  m.uniforms.uT = uT
  m.vertexShader = 'varying vec3 vW;' + m.vertexShader.replace('gl_Position=', 'vW=(uShot*vec4(s*z,-z,1.)).xyz; gl_Position=')
  m.fragmentShader = m.fragmentShader.replace('void main(){ vec4 c=texture2D(uMap,vUv);', `uniform float uT; varying vec3 vW; ${RUMORE}
void main(){ vec2 p=vW.xz; p.x-=.42*sin(-p.y*.95+.3); float o=nn(vec2(p.x*9.,p.y*4.-uT*.9)), o2=nn(vec2(p.x*17.+4.,p.y*7.-uT*1.4)); vec4 c=texture2D(uMap,vUv+vec2(o-.5,o2-.5)*.010); c.rgb*=.85+.30*o; c.rgb+=vec3(.75,.88,.78)*smoothstep(.70,.86,o*.55+o2*.5)*.42;`)
  return w
}

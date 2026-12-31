import * as THREE from 'three'
import { photo, photoWorld, type Scena } from './foto'
import scena from './rimba/scena.json'

/** Rimba: prato in cima a una collinetta, di mattina, con la cuccia e le palline già riportate. Fermo lui; volano due farfalle. */
const FILES = import.meta.glob<string>('./rimba/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./rimba/', './'), v]))

/** Ala vista di piatto, con le venature e l'orlo scuro. Sta tutta nel disegno: niente immagini in più. */
const ALA = /* glsl */ `
varying vec2 vP; varying float vL; uniform vec3 uA,uB,uC;
float ell(vec2 p, vec2 c, vec2 r, float a){ p-=c; float k=cos(a), s=sin(a); p=vec2(k*p.x+s*p.y,-s*p.x+k*p.y)/r; return (length(p)-1.)*min(r.x,r.y); }
void main(){
  float su=ell(vP,vec2(.47,.40),vec2(.56,.31),.62), giu=ell(vP,vec2(.36,-.26),vec2(.40,.29),-.62), d=min(su,giu), w=fwidth(d);
  float a=1.-smoothstep(-w,w,d); if(a<.01) discard;
  float r=length(vP), g=atan(vP.y,vP.x+.02), vena=smoothstep(.82,1.,abs(sin(g*7.)))*smoothstep(.12,.4,r);
  vec3 c=mix(uA,uB,smoothstep(.45,.95,r)); c=mix(c,c*.62,vena*.55); c=mix(c,uC,smoothstep(-.075,-.035,d)); c*=.72+.28*smoothstep(0.,.3,r);
  c=mix(c,vec3(1.),(1.-smoothstep(.0,.03,length(vP-vec2(.80,.60))-.025))*.8);
  gl_FragColor=vec4(c*vL,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
function farfalla(colori: string[], size: number) {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(1.15, 1.6).translate(0.575, 0.05, 0)
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, fragmentShader: ALA,
    uniforms: Object.fromEntries(['uA', 'uB', 'uC'].map((k, i) => [k, { value: new THREE.Color(colori[i]) }])),
    // Luce dall'alto a sinistra: ogni ala schiarisce o scurisce mentre batte
    vertexShader: 'varying vec2 vP; varying float vL; void main(){ vP=position.xy; vec3 n=normalize(mat3(modelMatrix)*vec3(0.,0.,1.)); vL=1.0+.45*abs(dot(n,normalize(vec3(-.55,.75,.5)))); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  })
  const ali = [1, -1].map((s) => { const p = new THREE.Group(), m = new THREE.Mesh(geo, mat); p.scale.x = s; p.add(m); m.renderOrder = 6; g.add(p); return p })
  const corpo = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#2a1d18', depthTest: false, transparent: true })); corpo.scale.set(0.045, 0.36, 0.045); corpo.renderOrder = 7; g.add(corpo)
  g.scale.setScalar(size); g.name = 'farfalla'
  return { g, batti: (a: number) => { ali[0].rotation.y = -a; ali[1].rotation.y = a } }
}

export function createPrato(_env: THREE.Texture, studio = false) {
  const tan = (scena.raggio * scena.margine) / scena.distanza
  const sky = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uMap: { value: photo(files['./cielo.webp']) } },
    // Il cielo è all'infinito: conta solo la direzione dello sguardo
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D uMap; void main(){ vec3 d=normalize(vD); float c=cos(${scena.alzo.toFixed(4)}), s=sin(${scena.alzo.toFixed(4)}); vec3 e=vec3(d.x,c*d.y-s*d.z,s*d.y+c*d.z); vec2 q=e.xy/-e.z/${tan.toFixed(5)}; gl_FragColor=vec4(texture2D(uMap,vec2(q.x*.25+.5,q.y*.5+.5)).rgb*1.15,1.); }`,
  })
  // Due voli, uno a sinistra e uno sopra la cuccia: non passano mai davanti al viso
  const voli = [
    { ...farfalla(['#ffd75a', '#f7a823', '#4a2a12'], 0.075), c: [-0.56, 0.10, 0.30], r: [0.13, 0.17], t: 0.42, f: 0 },
    { ...farfalla(['#ffffff', '#ff8a5c', '#5a3a4a'], 0.066), c: [0.57, 0.16, 0.10], r: [0.12, 0.13], t: 0.35, f: 2.4 },
  ]
  const w = photoWorld(scena as Scena, files, sky, (t) => {
    for (const v of voli) {
      const a = t * v.t + v.f, x = Math.sin(a) + 0.25 * Math.sin(a * 2.7), y = Math.sin(a * 2 + 0.6) * 0.8 + 0.2 * Math.sin(a * 5.1), dx = Math.cos(a) + 0.675 * Math.cos(a * 2.7)
      const k = 0.5 + 0.5 * Math.sin(t * 13 + v.f * 5), plana = 0.5 + 0.5 * Math.sin(a * 3.3); v.batti(0.25 + (0.95 * k + 0.05) * (0.45 + 0.55 * plana))
      v.g.position.set(v.c[0] + v.r[0] * x, v.c[1] + v.r[1] * y + 0.012 * Math.sin(t * 13 + v.f * 5 + 1.6), v.c[2]); v.g.rotation.set(-0.75, 0.25 * Math.sin(a * 1.7), -0.7 * Math.tanh(dx), 'YXZ')
    }
  }, studio)
  if (!studio) w.scene.add(...voli.map((v) => v.g))
  return w
}

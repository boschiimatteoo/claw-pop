import * as THREE from 'three'
import { photo, photoWorld, type Scena } from './foto'
import scena from './finta/scena.json'

/** Finta: radura d'autunno. Fermo lui; cadono le foglie, come quella che tiene in mano, e la luce passa tra i rami. */
const FILES = import.meta.glob<string>('./finta/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./finta/', './'), v]))
/** Foglia a cinque punte con le nervature, tutta nel disegno. */
const FOGLIA = /* glsl */ `
varying vec2 vP; varying float vL; uniform vec3 uA,uB;
void main(){
  vec2 p=vP; p.x=abs(p.x); float r=length(p-vec2(0.,-.12)), a=atan(p.x,p.y+.12);
  float punta=max(max(pow(max(0.,cos(a*1.0)),14.)*.92,pow(max(0.,cos((a-1.05)*1.05)),13.)*.80),pow(max(0.,cos((a-2.0)*1.1)),12.)*.55), bordo=.34+punta*.62+.035*sin(a*17.);
  float d=r-bordo*.92, w=fwidth(d), gambo=max(abs(vP.x)-.022,max(vP.y+.35,-vP.y-.98)); float al=max(1.-smoothstep(-w,w,d),1.-smoothstep(-w,w,gambo)); if(al<.01) discard;
  vec2 q=p-vec2(0.,-.12); float n=min(abs(q.x)+step(q.y,0.),min(abs(dot(q,vec2(cos(1.05),-sin(1.05))))+step(dot(q,vec2(sin(1.05),cos(1.05))),0.),abs(dot(q,vec2(cos(2.),-sin(2.))))+step(dot(q,vec2(sin(2.),cos(2.))),0.)));
  vec3 c=mix(uB,uA,smoothstep(.1,.9,r)); c=mix(c*1.25,c,smoothstep(.008,.030,n)); gl_FragColor=vec4(c*vL,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
export function createRadura(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, tan = (scena.raggio * scena.margine) / scena.distanza, al = scena.alzo.toFixed(4)
  const cielo = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uT, uMap: { value: photo(files['./cielo.webp']) } },
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D uMap; void main(){ vec3 d=normalize(vD); float c=cos(${al}), s=sin(${al}); vec3 e=vec3(d.x,c*d.y-s*d.z,s*d.y+c*d.z); vec2 q=e.xy/-e.z/${tan.toFixed(5)}; vec3 k=texture2D(uMap,vec2(q.x*.25+.5,q.y*.5+.5)).rgb; float l=dot(k,vec3(.3,.5,.2)); gl_FragColor=vec4(mix(vec3(.30,.33,.10),vec3(1.,.80,.42),smoothstep(-.35,.55,q.y+.25*l)),1.); }`,
  })
  const COLORI = [['#f0892a', '#ffc04a'], ['#d9501f', '#f58a3c'], ['#f2b233', '#ffe07a'], ['#c23d1c', '#ec7a35']]
  const foglie = Array.from({ length: 11 }, (_, i) => {
    const k = (n: number) => { const s = Math.sin(i * 37.7 + n * 91.3) * 43758.5; return s - Math.floor(s) }, [a, b] = COLORI[i % 4]
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, fragmentShader: FOGLIA, uniforms: { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } },
      vertexShader: 'varying vec2 vP; varying float vL; void main(){ vP=position.xy; vec3 n=normalize(mat3(modelMatrix)*vec3(0.,0.,1.)); vL=.75+.6*abs(dot(n,normalize(vec3(-.55,.75,.5)))); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    })), dietro = i % 3 !== 0
    m.name = 'foglia'; m.renderOrder = dietro ? 1.5 : 6; m.scale.setScalar(0.028 + 0.014 * k(1))
    // Davanti cadono solo ai lati: il viso resta libero
    return { m, x: dietro ? -0.75 + 1.5 * k(2) : (i % 2 ? 0.70 : -0.68) + 0.1 * k(2), z: dietro ? -0.5 - 0.4 * k(3) : 0.3, o: k(4), v: 0.055 + 0.03 * k(5), f: k(6) * 6.3 }
  })
  const w = photoWorld(scena as Scena, files, cielo, (t) => {
    uT.value = t
    for (const q of foglie) { const k = (q.o + t * q.v) % 1, s = Math.sin(t * 1.5 + q.f); q.m.position.set(q.x + 0.10 * s, 0.95 - 1.5 * k - 0.025 * Math.cos(2 * (t * 1.5 + q.f)), q.z); q.m.rotation.set(0.7 * Math.sin(t * 1.1 + q.f * 2), 0.8 * s, t * 0.5 + q.f - 0.6 * s) }
  }, studio)
  if (!studio) w.scene.add(...foglie.map((q) => q.m))
  return w
}

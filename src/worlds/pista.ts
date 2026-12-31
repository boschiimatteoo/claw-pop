import * as THREE from 'three'
import { photoWorld, type Scena } from './foto'
import scena from './disco/scena.json'

/** Re Riflesso: pista da ballo di notte. Fermo lui; si accendono le piastrelle, girano le macchie di luce, brilla la palla a specchi. */
const FILES = import.meta.glob<string>('./disco/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./disco/', './'), v]))
/** Il lato di una piastrella, lo stesso usato per la foto. */
const LATO = 0.27

const HASH = 'float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }'
export function createPista(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, al = scena.alzo.toFixed(4)
  // Sala disegnata: blu notte con un alone azzurro dietro il leone, quattro fasci dall'alto, macchie di luce che girano piano
  const sala = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uT },
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform float uT; ${HASH}
      vec3 fascio(vec2 q, float x, float piega, vec3 c, float f){ float y=1.45-q.y, a=x+(piega+.10*sin(uT*.32+f))*y, w=.035+.17*y; float s=exp(-pow(abs(q.x-a)/w,2.)*1.6); return c*s*exp(-y*.62)*(.75+.25*sin(uT*.5+f*2.)); }
      void main(){ vec3 d=normalize(vD); float c0=cos(${al}), s0=sin(${al}); vec3 e=vec3(d.x,c0*d.y-s0*d.z,s0*d.y+c0*d.z); vec2 q=e.xy/-e.z*${(scena.distanza / scena.raggio).toFixed(4)};
        vec3 c=mix(vec3(.012,.018,.11),vec3(.020,.045,.27),smoothstep(-.4,1.2,q.y)); vec2 g=q-vec2(-.02,.22); c+=vec3(.03,.26,.85)*exp(-dot(g,g)*1.7)*1.05;
        c+=fascio(q,-.75,.42,vec3(1.,.13,.52),0.)*.75+fascio(q,-.22,.10,vec3(.10,.55,1.),1.7)*.55+fascio(q,.28,-.16,vec3(.46,.24,1.),3.1)*.70+fascio(q,.86,-.46,vec3(1.,.55,.14),4.4)*.55;
        /* Macchie della palla a specchi: scorrono tutte insieme sulla parete */
        float la=q.y*4.6, r=floor(la), lo=(q.x*(1.+.10*q.y)+uT*.045)*4.2+hh(vec2(r,7.)); vec2 id=vec2(floor(lo),r), f=vec2(fract(lo),fract(la))-.5; float m=smoothstep(.27,.10,length(f*vec2(1.,1.2)))*step(.42,hh(id)); c+=vec3(.55,.78,1.15)*m*(.20+.22*sin(uT*.9+hh(id+3.)*6.283));
        gl_FragColor=vec4(c,1.); }`,
  })
  const w = photoWorld(scena as Scena, files, sala, (t) => { uT.value = t }, studio)
  if (studio) return w
  const mat = (n: string) => { const m = (w.scene.children.find((o) => o.name === n) as THREE.Mesh).material as THREE.ShaderMaterial; m.uniforms.uT = uT; return m }
  // Piastrelle: ognuna sale e scende di luce con il suo tempo, senza lampeggiare
  const p = mat('pista')
  p.vertexShader = 'varying vec3 vW;' + p.vertexShader.replace('gl_Position=', 'vW=(uShot*vec4(s*z,-z,1.)).xyz; gl_Position=')
  p.fragmentShader = p.fragmentShader.replace('void main(){ vec4 c=texture2D(uMap,vUv);', `uniform float uT; varying vec3 vW; ${HASH}
void main(){ vec4 c=texture2D(uMap,vUv); vec2 id=floor(vec2(vW.x,-vW.z)/${LATO.toFixed(4)}); float h=hh(id+9.); c.rgb*=.86+.50*sin(uT*(.7+.5*h)+h*6.283+id.x*.5-id.y*.4);`)
  // Palla: poche tessere alla volta mandano un lampo colorato
  const b = mat('palla')
  b.fragmentShader = b.fragmentShader.replace('void main(){ vec4 c=texture2D(uMap,vUv);', `uniform float uT; ${HASH}
void main(){ vec4 c=texture2D(uMap,vUv); vec2 id=floor(vUv*150.); float h=hh(id), k=pow(max(0.,sin(uT*(.5+h)+h*40.)),24.)*step(.55,hh(id+4.)); vec3 l=h<.33?vec3(1.,.35,.75):h<.66?vec3(.35,.85,1.):vec3(1.,.85,.5); c.rgb+=l*k*1.3*smoothstep(.02,.3,c.b);`)
  return w
}

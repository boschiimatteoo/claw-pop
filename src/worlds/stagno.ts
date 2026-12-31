import * as THREE from 'three'
import { photoWorld, type Scena } from './foto'
import scena from './glu/scena.json'

/** Glu: stagno di notte con i funghi accesi. Ferma lei; si allargano i cerchi sull'acqua e salgono i pollini di luce. */
const FILES = import.meta.glob<string>('./glu/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./glu/', './'), v]))

export function createStagno(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, al = scena.alzo.toFixed(4)
  const cielo = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uT },
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform float uT; float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y); }
      void main(){ vec3 d=normalize(vD); float c0=cos(${al}), s0=sin(${al}); vec3 e=vec3(d.x,c0*d.y-s0*d.z,s0*d.y+c0*d.z); vec2 q=e.xy/-e.z;
        vec3 c=mix(vec3(.075,.120,.300),vec3(.022,.028,.125),smoothstep(-.05,.38,q.y)); c+=vec3(.045,.085,.150)*nn(vec2(q.x*7.+uT*.03,q.y*16.))*smoothstep(.22,-.05,q.y);
        // Sagome degli alberi lontani, appena più scure del cielo
        float riva=.10+.055*nn(vec2(q.x*13.,1.))+.030*nn(vec2(q.x*41.,5.)); c=mix(c,vec3(.030,.055,.130),smoothstep(.006,-.006,q.y-riva)*.85);
        vec2 g=q*32., id=floor(g); float h=hh(id); vec2 f=fract(g)-.5-(vec2(hh(id+3.),hh(id+7.))-.5)*.6; c+=vec3(.85,.90,1.)*step(.83,h)*smoothstep(.085,.02,length(f))*(.55+.45*sin(uT*(.6+h)+h*50.))*step(riva+.01,q.y);
        gl_FragColor=vec4(c,1.); }`,
  })
  // Pollini: salgono piano dai funghi, davanti solo ai lati
  const COL = [[0.35, 0.9, 1], [0.72, 0.52, 1], [0.4, 1, 0.75]]
  const pollini = Array.from({ length: 20 }, (_, i) => {
    const k = (n: number) => { const s = Math.sin(i * 41.3 + n * 77.7) * 43758.5; return s - Math.floor(s) }, dietro = i % 4 !== 0
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uC: { value: new THREE.Vector3(...COL[i % 3]) } }, vertexShader: 'varying vec2 vP; void main(){ vP=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vP; uniform float uK; uniform vec3 uC; void main(){ float r=length(vP); gl_FragColor=vec4((mix(uC,vec3(1.),.6)*smoothstep(.20,.08,r)+uC*pow(max(0.,1.-r),3.)*.55)*uK,1.); }',
    })); m.name = 'polline'; m.renderOrder = dietro ? 0.5 : 6; m.scale.setScalar(0.05 + 0.05 * k(1))
    return { m, x: dietro ? -0.8 + 1.6 * k(2) : (i % 8 ? 0.62 : -0.62) + 0.14 * (k(2) - 0.5), z: dietro ? -0.7 - 0.5 * k(3) : 0.25, o: k(4), v: 0.035 + 0.02 * k(5), f: k(6) * 6.3 }
  })
  const w = photoWorld(scena as Scena, files, cielo, (t) => {
    uT.value = t
    for (const p of pollini) { const k = (p.o + t * p.v) % 1; p.m.position.set(p.x + 0.05 * Math.sin(t * 0.7 + p.f), -0.35 + 1.1 * k, p.z); (p.m.material as THREE.ShaderMaterial).uniforms.uK.value = Math.sin(Math.PI * k) * (0.7 + 0.3 * Math.sin(t * 2 + p.f)) }
  }, studio)
  if (studio) return w
  w.scene.add(...pollini.map((p) => p.m))
  const m = (w.scene.children.find((o) => o.name === 'acqua') as THREE.Mesh).material as THREE.ShaderMaterial
  m.uniforms.uT = uT
  m.vertexShader = 'varying vec3 vW;' + m.vertexShader.replace('gl_Position=', 'vW=(uShot*vec4(s*z,-z,1.)).xyz; gl_Position=')
  // Quattro gocce a turno: un anello che si allarga e si spegne, visto in prospettiva
  m.fragmentShader = m.fragmentShader.replace('void main(){ vec4 c=texture2D(uMap,vUv);', `uniform float uT; varying vec3 vW;
float anello(vec2 p,vec2 o,float f){ float t=fract(uT*.16+f), r=length(p-o); float d=(r-.62*t)/.022; return exp(-d*d)*sin(d*1.6)*pow(1.-t,1.5)*smoothstep(0.,.06,t); }
void main(){ vec2 p=vW.xz; float a=anello(p,vec2(.68,.58),0.)+anello(p,vec2(-.72,.05),.27)+anello(p,vec2(.95,-.10),.52)+anello(p,vec2(-.45,.98),.77); float o=.0016*sin(p.x*16.+uT*1.1)*sin(p.y*11.-uT*.8); vec4 c=texture2D(uMap,vUv+vec2(a*.006+o,a*.006)); c.rgb+=vec3(.35,.60,.85)*a*.42;`)
  return w
}

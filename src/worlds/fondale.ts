import * as THREE from 'three'
import { photoWorld, type Scena } from './foto'
import scena from './splash/scena.json'

/** Splash: fondo del mare. Fermo lui; si muovono l'acqua, i raggi, il gioco di luce sulla sabbia, le alghe, le bolle e un banco di pesciolini. */
const FILES = import.meta.glob<string>('./splash/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./splash/', './'), v]))

const ACQUA = /* glsl */ `
vec2 wh(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float rete(vec2 p,float t){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=wh(i+g); o=.5+.42*sin(t+6.2831*o); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b) b=d; } return pow(1.-smoothstep(0.,.34,b-a),3.); }
float gioco(vec2 p,float t){ p+=.12*sin(p.yx*3.+t*.6); return rete(p*2.6,t*.8)*.75+rete(p*4.3+4.,t*1.1)*.4; }
vec3 acqua(float y){ return mix(vec3(.015,.21,.34),vec3(.10,.62,.70),smoothstep(-.55,.95,y)); }
`
export function createFondale(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, al = scena.alzo.toFixed(4)
  const mare = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uT },
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform float uT; ${ACQUA}
      void main(){ vec3 d=normalize(vD); float c0=cos(${al}), s0=sin(${al}); vec3 e=vec3(d.x,c0*d.y-s0*d.z,s0*d.y+c0*d.z); vec2 q=e.xy/-e.z*${(scena.distanza / scena.raggio).toFixed(4)};
        vec3 c=acqua(q.y); float a=(q.x+.55)/(2.1-q.y), r=.5+.5*sin(a*19.+uT*.25)*sin(a*33.-uT*.18); c+=vec3(.30,.80,.74)*r*r*smoothstep(-.6,.9,q.y)*.42; vec2 g=q-vec2(-.12,.42); c+=vec3(.35,.72,.62)*exp(-dot(g,g)*2.2)*.55;
        gl_FragColor=vec4(c,1.); }`,
  })
  const palla = new THREE.PlaneGeometry(1, 1)
  const bolle = Array.from({ length: 22 }, (_, i) => {
    const m = new THREE.Mesh(palla, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 p; void main(){ float r=length(p), w=fwidth(r); if(r>1.) discard; float f=pow(r,3.2), h=smoothstep(.20,.12,length(p-vec2(-.42,.46)))+.35*smoothstep(.12,.05,length(p-vec2(.40,-.48))); gl_FragColor=vec4(vec3(.78,1.,1.)*(.8+.4*f)+h,(f*.72+h*.9+.05)*(1.-smoothstep(1.-w*1.5,1.,r))); }',
    })), k = (n: number) => { const s = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return s - Math.floor(s) }
    m.name = 'bolla'; m.renderOrder = 6; return { m, x: [-0.60, 0.62, -0.42][i % 3] + (k(1) - 0.5) * 0.10, z: [0.05, -0.05, -0.5][i % 3], o: k(2), v: 0.07 + 0.05 * k(3), r: 0.014 + 0.034 * k(4) ** 2, w: k(5) * 6 }
  })
  // Pesciolini lontani: sagome disegnate, con la coda che batte
  const pesci = Array.from({ length: 8 }, (_, i) => {
    const m = new THREE.Mesh(palla, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT, uF: { value: i * 1.7 } }, vertexShader: 'varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 p; uniform float uT,uF; void main(){ vec2 q=p; q.y+=.10*sin(uT*7.+uF)*smoothstep(.2,-1.,q.x); float b=length((q-vec2(.18,0.))/vec2(.66,.34))-1., t=max(abs(q.y)-(-.30-q.x)*.80,max(q.x+.34,-q.x-.88)), d=min(b*.3,t), w=fwidth(d); float a=1.-smoothstep(-w,w,d); if(a<.01) discard; vec3 c=mix(vec3(1.,.55,.16),vec3(1.,.86,.36),smoothstep(-.25,.25,q.y)); c=mix(c,vec3(.05,.10,.14),1.-smoothstep(.05,.08,length(q-vec2(.56,.06)))); gl_FragColor=vec4(mix(c,vec3(.10,.62,.70),.22),a); }',
    })); m.name = 'pesce'; m.renderOrder = 0.5; return m
  })
  const w = photoWorld(scena as Scena, files, mare, (t) => {
    uT.value = t
    for (const b of bolle) { const k = (b.o + t * b.v) % 1, s = b.r * Math.min(1, k * 7) * (0.8 + k * 0.5); b.m.position.set(b.x + Math.sin(t * 2.1 + b.w) * 0.016 * (0.3 + k), -0.42 + k * 1.4, b.z); b.m.scale.setScalar(s * 2) }
    pesci.forEach((m, i) => { const a = t * 0.16 + i * 0.16 + (i % 3) * 0.05, dx = -Math.sin(a); m.position.set(Math.cos(a) * 0.95, 0.52 + Math.sin(i * 2.1) * 0.09 + Math.sin(t * 0.9 + i) * 0.012, -0.95); m.scale.set((0.10 - 0.008 * (i % 3)) * Math.tanh(dx * 6), 0.058, 1) })
  }, studio)
  if (studio) return w
  w.scene.add(...bolle.map((b) => b.m), ...pesci)
  const mat = (n: string) => { const m = (w.scene.children.find((o) => o.name === n) as THREE.Mesh).material as THREE.ShaderMaterial; m.uniforms.uT = uT; return m }
  for (const n of ['fondo', 'alghe', 'coralli']) {
    const m = mat(n)
    m.vertexShader = 'varying vec3 vW;' + m.vertexShader.replace('gl_Position=', 'vW=(uShot*vec4(s*z,-z,1.)).xyz; gl_Position=')
    // Alghe: la punta oscilla, la base resta ferma. Il resto riceve il gioco di luce dell'acqua
    m.fragmentShader = m.fragmentShader.replace('void main(){ vec4 c=texture2D(uMap,vUv);', `uniform float uT; varying vec3 vW; ${ACQUA}
void main(){ ${n === 'alghe' ? 'float ky=max(0.,vW.y+.52); vec2 u=vUv; u.x+=(.011*sin(uT*1.0+vW.x*2.+ky*3.)+.005*sin(uT*1.9-ky*7.))*ky; vec4 c=texture2D(uMap,u);' : 'vec4 c=texture2D(uMap,vUv);'} vec2 p=vW.xz+vW.y*.35;
c.rgb*=1.+${n === 'fondo' ? '.95' : '.45'}*gioco(p,uT); c.rgb=mix(c.rgb,acqua(vW.y)*.9,smoothstep(.1,-2.6,vW.z)*.88);`)
  }
  return w
}

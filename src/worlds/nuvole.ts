import * as THREE from 'three'
import { photoWorld, type Scena } from './foto'
import scena from './atlante/scena.json'

/** Atlante: isola tra le nuvole con le rovine. Fermo lui; scorrono le nuvole su più piani e scende l'acqua delle cascate. */
const FILES = import.meta.glob<string>('./atlante/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./atlante/', './'), v]))
const RUMORE = /* glsl */ `
float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y); }
float ff(vec2 p){ return nn(p)*.50+nn(p*2.07+3.)*.26+nn(p*4.3+7.)*.14+nn(p*8.9+1.)*.07+nn(p*17.+5.)*.03; }
vec4 nube(vec2 p,float soglia){ float n=ff(p), l=ff(p+vec2(-.16,.20)); float a=smoothstep(soglia,soglia+.17,n); float luce=clamp(.5+(n-l)*3.2,0.,1.); return vec4(mix(vec3(.86,.56,.60),vec3(1.08,.96,.84),luce),a); }`

export function createNuvole(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, al = scena.alzo.toFixed(4)
  const cielo = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uT },
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform float uT; ${RUMORE}
      void main(){ vec3 d=normalize(vD); float c0=cos(${al}), s0=sin(${al}); vec3 e=vec3(d.x,c0*d.y-s0*d.z,s0*d.y+c0*d.z); vec2 q=e.xy/-e.z;
        vec3 c=mix(vec3(1.,.72,.50),vec3(.98,.60,.58),smoothstep(-.10,.14,q.y)); c=mix(c,vec3(.46,.47,.78),smoothstep(.03,.30,q.y)); vec2 s=q-vec2(-.20,.17); c+=vec3(1.,.72,.36)*(.55*exp(-dot(s,s)*26.)+.9*exp(-dot(s,s)*420.));
        vec4 a=nube(vec2(q.x*3.1+uT*.010,q.y*9.+2.),.52); c=mix(c,a.rgb,a.a*.62*smoothstep(.42,.12,q.y)); vec4 b=nube(vec2(q.x*4.2-uT*.016+5.,q.y*8.),.44-.9*max(0.,.02-q.y)); c=mix(c,b.rgb*1.02,b.a*smoothstep(.10,-.03,q.y)); gl_FragColor=vec4(c,1.); }`,
  })
  // Banchi di nuvole nello spazio: tra le isole e sotto il bordo del prato
  const banco = (y: number, z: number, w: number, h: number, v: number, f: number, forza: number, ordine: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uT }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform float uT; ${RUMORE} void main(){ vec2 p=vec2(vU.x*${(w * 1.5).toFixed(2)}+uT*${v.toFixed(3)}+${f.toFixed(1)},vU.y*${(h * 3).toFixed(2)}); float su=smoothstep(1.,.35,vU.y); vec4 c=nube(p,.62-.42*su); c.a*=smoothstep(0.,.10,vU.x)*smoothstep(1.,.90,vU.x)*smoothstep(0.,.25,vU.y)*smoothstep(1.,.7,vU.y); gl_FragColor=vec4(c.rgb,c.a*${forza.toFixed(2)}); }`,
    })); m.name = 'nuvole'; m.position.set(0, y, z); m.renderOrder = ordine; return m
  }
  const w = photoWorld(scena as Scena, files, cielo, (t) => { uT.value = t }, studio)
  if (studio) return w
  w.scene.add(banco(-0.42, -3.0, 9, 1.5, 0.030, 0, 0.95, 1.5), banco(-0.66, -1.9, 7, 1.0, -0.045, 4, 0.95, 1.6))
  const m = (w.scene.children.find((o) => o.name === 'cascate') as THREE.Mesh).material as THREE.ShaderMaterial
  m.uniforms.uT = uT
  m.vertexShader = 'varying vec3 vW;' + m.vertexShader.replace('gl_Position=', 'vW=(uShot*vec4(s*z,-z,1.)).xyz; gl_Position=')
  m.fragmentShader = m.fragmentShader.replace('void main(){ vec4 c=texture2D(uMap,vUv);', `uniform float uT; varying vec3 vW; ${RUMORE}
void main(){ vec4 c=texture2D(uMap,vUv); float f=nn(vec2(vW.x*34.,vW.y*4.5+uT*1.5))*.6+nn(vec2(vW.x*70.,vW.y*9.+uT*2.2))*.4; c.rgb*=.80+.42*f; c.a*=smoothstep(.12,.36,f+.35);`)
  return w
}

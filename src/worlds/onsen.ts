import * as THREE from 'three'
import { photo, photoWorld, type Scena } from './foto'
import scena from './yuzu/scena.json'

/** Yuzu: vasca termale all'aperto, di sera. Fermo lui; sale il vapore, l'acqua trema appena e gli yuzu galleggiano. */
const FILES = import.meta.glob<string>('./yuzu/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./yuzu/', './'), v]))

const NOISE = /* glsl */ `
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }`

/** Un velo di vapore che sale dall'acqua. Sta nello spazio, quindi segue la prospettiva quando la vista gira. */
function vapore(uT: { value: number }, [x, y, z]: number[], [largo, alto]: number[], forza: number, seme: number, order: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(largo, alto), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { uT, uK: { value: new THREE.Vector3(largo, alto, forza) }, uS: { value: seme } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uT,uS; uniform vec3 uK; ${NOISE}
      void main(){ vec2 vv=clamp(vUv,0.,1.); vec2 p=vv*uK.xy; /* sui bordi il valore esce di un filo da 0..1 e la potenza darebbe un colore non valido */ float t=uT; vec2 q=vec2(p.x*2.1+uS,p.y*1.5-t*.10); q.x+=.55*(fbm(q*.9+vec2(0.,-t*.04))-.5)*(1.+vUv.y);
        float s=smoothstep(.42,.78,fbm(q)+.16*(1.-vv.y)); s*=smoothstep(0.,.10,vUv.y)*pow(max(0.,1.-vv.y),1.3)*smoothstep(0.,.2,vUv.x)*smoothstep(1.,.8,vUv.x);
        gl_FragColor=vec4(vec3(.80,.84,.93),s*uK.z);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }`,
  }))
  m.position.set(x, y, z); m.renderOrder = order; m.name = 'vapore'; return m
}

export function createOnsen(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, tan = (scena.raggio * scena.margine) / scena.distanza
  const sky = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uMap: { value: photo(files['./cielo.webp']) } },
    // Il cielo è all'infinito: conta solo la direzione dello sguardo
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D uMap; void main(){ vec3 d=normalize(vD); float c=cos(${scena.alzo.toFixed(4)}), s=sin(${scena.alzo.toFixed(4)}); vec3 e=vec3(d.x,c*d.y-s*d.z,s*d.y+c*d.z); vec2 q=e.xy/-e.z/${tan.toFixed(5)}; gl_FragColor=vec4(texture2D(uMap,vec2(q.x*.25+.5,q.y*.5+.5)).rgb*1.15,1.); }`,
  })
  const w = photoWorld(scena as Scena, files, sky, (t) => { uT.value = t }, studio, 1.3)
  if (studio) return w
  const mat = (n: string) => { const m = (w.scene.children.find((o) => o.name === n) as THREE.Mesh).material as THREE.ShaderMaterial; m.uniforms.uT = uT; return m }
  // L'acqua trema: si sposta solo dove la foto è verde azzurra, i sassi restano fermi
  const a = mat('acqua')
  a.fragmentShader = a.fragmentShader.replace('void main(){ vec4 c=texture2D(uMap,vUv);', `uniform float uT; ${NOISE}
void main(){ vec4 c=texture2D(uMap,vUv); float k=smoothstep(.015,.07,c.b-c.r); vec2 q=vUv*vec2(26.,60.);
  vec2 o=vec2(n2(q+vec2(uT*.5,uT*.22))-.5,n2(q*1.1+vec2(9.-uT*.4,uT*.3))-.5)*vec2(.0055,.0032); vec4 e=texture2D(uMap,vUv+o*k); c.rgb=mix(c.rgb,e.rgb,k*smoothstep(.0,.05,e.b-e.r));`)
  // Gli yuzu salgono e scendono piano, ognuno con il suo tempo
  const g = mat('galleggianti')
  g.vertexShader = 'uniform float uT;' + g.vertexShader.replace('vec4(s*z,-z,1.);', 'vec4(s*z,-z,1.); float f=step(.5,uv.x)*2.1+step(.3,uv.y)*1.7; gl_Position.y+=(.007*sin(uT*.8+f)-.004)*gl_Position.w*projectionMatrix[1][1]/2.6;')
  // Vapore: due veli dietro, uno basso davanti che non arriva mai al viso
  w.scene.add(vapore(uT, [0, 0.1, -1.0], [3.0, 1.35], 0.62, 0, 3.4), vapore(uT, [0.1, -0.12, -0.45], [2.4, 0.95], 0.42, 5.3, 3.6), vapore(uT, [0, -0.40, 0.42], [1.7, 0.42], 0.36, 11.7, 5.5))
  return w
}

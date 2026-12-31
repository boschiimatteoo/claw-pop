import * as THREE from 'three'
import { photo, photoWorld, type Scena } from './foto'
import scena from './dunk/scena.json'

/** Dunk: campetto sul tetto, al tramonto. Fermo lui; si muovono solo le nuvole e il sole basso, che pulsa piano. */
const FILES = import.meta.glob<string>('./dunk/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./dunk/', './'), v]))

export function createCampetto(_env: THREE.Texture, studio = false) {
  const sky = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uMap: { value: photo(files['./cielo.webp']) }, uT: { value: 0 }, uTan: { value: scena.raggio * scena.margine / scena.distanza } },
    // Il cielo è all'infinito: conta solo la direzione dello sguardo
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform sampler2D uMap; uniform float uT,uTan;
      void main(){
        /* Dalla direzione al punto della foto, scattata un po' dall'alto */
        vec3 d=normalize(vD); float c=cos(${scena.alzo.toFixed(4)}), s=sin(${scena.alzo.toFixed(4)}); vec3 e=vec3(d.x,c*d.y-s*d.z,s*d.y+c*d.z); vec2 q=e.xy/-e.z/uTan; vec2 u=vec2(q.x*.25+.5,q.y*.5+.5);
        /* Le nuvole scorrono: due copie sfasate che si danno il cambio, senza stacchi. Vicino all'orizzonte quasi ferme */
        float up=smoothstep(.62,1.,u.y), a=fract(uT/46.), b=fract(uT/46.+.5); vec2 v=vec2(.055*up,.006*up);
        vec3 k=mix(texture2D(uMap,u-v*(b-.5)).rgb,texture2D(uMap,u-v*(a-.5)).rgb,1.-abs(2.*a-1.));
        /* Sole basso a sinistra: un chiarore che respira */
        vec2 g=(q-vec2(-.44,.26))*vec2(.8,1.5); float p=.5+.5*sin(uT*.55); k+=vec3(1.,.50,.18)*exp(-dot(g,g)*9.)*(.16+.20*p)+vec3(1.,.80,.50)*exp(-dot(g,g)*90.)*(.25+.30*p);
        gl_FragColor=vec4(k*1.15,1.);
      }`,
  })
  return photoWorld(scena as Scena, files, sky, (t) => { sky.uniforms.uT.value = t }, studio)
}

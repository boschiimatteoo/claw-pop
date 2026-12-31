import * as THREE from 'three'
import { photoWorld, type Scena } from './foto'
import scena from './brina/scena.json'

/** Brina: radura innevata con gli abeti accesi. Ferma lei; danza l'aurora e cade la neve. */
const FILES = import.meta.glob<string>('./brina/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./brina/', './'), v]))

export function createNeve(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, al = scena.alzo.toFixed(4)
  const cielo = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uT },
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform float uT; float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y); }
      vec3 telo(vec2 q,float base,float f,vec3 basso,vec3 alto){ float x=q.x*3.2+f; float y=q.y-base-.050*sin(x*1.4+uT*.16)-.035*nn(vec2(x*1.7,uT*.12+f)); float righe=.45+.55*nn(vec2(q.x*46.+3.*nn(vec2(x*2.,uT*.1)),uT*.22+f)); float a=smoothstep(-.012,.018,y)*exp(-max(0.,y)*8.5)*righe*(.45+.55*nn(vec2(x*.8-uT*.07,f))); return mix(basso,alto,smoothstep(0.,.20,y))*a; }
      void main(){ vec3 d=normalize(vD); float c0=cos(${al}), s0=sin(${al}); vec3 e=vec3(d.x,c0*d.y-s0*d.z,s0*d.y+c0*d.z); vec2 q=e.xy/-e.z;
        vec3 c=mix(vec3(.105,.150,.330),vec3(.020,.032,.130),smoothstep(-.02,.42,q.y)); vec2 g=q*34., id=floor(g); float h=hh(id); vec2 f=fract(g)-.5-(vec2(hh(id+3.),hh(id+7.))-.5)*.6;
        c+=vec3(.9,.95,1.)*step(.82,h)*smoothstep(.085,.02,length(f))*(.55+.45*sin(uT*(.6+h)+h*50.)); c+=telo(q,.13,0.,vec3(.10,1.05,.52),vec3(.42,.20,.85))*.95+telo(q,.23,4.3,vec3(.08,.80,.70),vec3(.62,.22,.80))*.70; gl_FragColor=vec4(c,1.); }`,
  })
  // Neve su due piani: uno dietro la mascotte, uno davanti con pochi fiocchi grandi ai lati
  const piano = (z: number, lato: number, fitto: number, grande: number, vuoto: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(lato, lato), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uT }, vertexShader: 'varying vec2 vU; void main(){ vU=(uv-.5)*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform float uT; float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){ float a=0.; for(int l=0;l<2;l++){ float s=${fitto.toFixed(1)}*(1.+float(l)*.55); vec2 g=vU*s; g.x+=float(l)*7.3; float col=floor(g.x), v=.55+.45*hh(vec2(col,3.+float(l))); g.y+=uT*v*s*.050+hh(vec2(col,9.))*20.; vec2 id=floor(g), f=fract(g)-.5; float h=hh(id+float(l)*31.); f.x-=(hh(id+5.)-.5)*.5+.12*sin(uT*(.6+h)+h*40.); f.y-=(hh(id+8.)-.5)*.5; float r=${grande.toFixed(3)}*(.6+.8*h); a+=step(.45,h)*smoothstep(r,r*.35,length(f))*(.55+.45*h); }
          a*=smoothstep(${vuoto.toFixed(2)},${(vuoto + 0.16).toFixed(2)},length(vU*vec2(1.,.8)))*smoothstep(1.,.85,max(abs(vU.x),abs(vU.y))); gl_FragColor=vec4(vec3(.96,.98,1.),min(a,1.)*.92); }`,
    })); m.name = 'fiocchi'; m.position.z = z; return m
  }
  const w = photoWorld(scena as Scena, files, cielo, (t) => { uT.value = t }, studio)
  if (studio) return w
  const dietro = piano(-0.75, 3.4, 11, 0.085, -0.3), davanti = piano(0.42, 2.0, 5, 0.07, 0.52); dietro.renderOrder = 1.5; davanti.renderOrder = 6
  w.scene.add(dietro, davanti); return w
}

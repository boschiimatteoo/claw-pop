import * as THREE from 'three'
import { photoWorld, type Scena } from './foto'
import scena from './selene/scena.json'

/** Selene: i tetti di notte sotto una luna enorme. Ferma lei; passano le nuvole, sale il fumo, ogni tanto cade una stella. */
const FILES = import.meta.glob<string>('./selene/*.webp', { eager: true, query: '?url', import: 'default' })
const files = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k.replace('./selene/', './'), v]))
const RUMORE = /* glsl */ `
float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y); }
float ff(vec2 p){ return nn(p)*.5+nn(p*2.1+3.)*.27+nn(p*4.3+7.)*.15+nn(p*8.7+1.)*.08; }`

export function createTetti(_env: THREE.Texture, studio = false) {
  const uT = { value: 0 }, al = scena.alzo.toFixed(4)
  const cielo = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uT },
    vertexShader: 'varying vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=mat3(inverse(viewMatrix))*(v.xyz/v.w); }',
    fragmentShader: `varying vec3 vD; uniform float uT; ${RUMORE}
      void main(){ vec3 d=normalize(vD); float c0=cos(${al}), s0=sin(${al}); vec3 e=vec3(d.x,c0*d.y-s0*d.z,s0*d.y+c0*d.z); vec2 q=e.xy/-e.z;
        vec3 c=mix(vec3(.300,.215,.520),vec3(.040,.040,.180),smoothstep(-.05,.42,q.y)); vec2 g=q*34., id=floor(g); float h=hh(id); vec2 f=fract(g)-.5-(vec2(hh(id+3.),hh(id+7.))-.5)*.6; c+=vec3(.95,.92,1.)*step(.82,h)*smoothstep(.085,.02,length(f))*(.55+.45*sin(uT*(.6+h)+h*50.));
        // Luna: disco con mari e crateri morbidi, alone attorno
        vec2 l=(q-vec2(.125,.165))/.170; float r=length(l), w=fwidth(r); float z=sqrt(max(0.,1.-r*r)); vec2 s=l/(1.+.6*z); float mari=smoothstep(.42,.68,ff(s*2.3+4.)), grana=ff(s*9.); float luce=.80+.20*dot(normalize(vec3(l,z)),normalize(vec3(-.4,.5,.8)));
        vec3 luna=mix(vec3(1.02,.96,.80),vec3(.80,.76,.72),mari*.75)*(.90+.18*grana)*luce; for(int i=0;i<6;i++){ vec2 o=vec2(hh(vec2(float(i),1.)),hh(vec2(float(i),2.)))*1.3-.65; float k=length(s-o)/(.05+.07*hh(vec2(float(i),3.))); luna*=1.-.10*smoothstep(1.,.75,k)+.07*exp(-pow((k-1.05)/.14,2.)); }
        c+=vec3(.75,.62,.80)*(.34*exp(-max(0.,r-1.)*2.4)+.16*exp(-max(0.,r-1.)*.8)); c=mix(c,luna,1.-smoothstep(1.-w,1.+w,r));
        // Nuvole sottili, chiare vicino alla luna
        float n=ff(vec2(q.x*3.4+uT*.012,q.y*11.+1.5)); float a=smoothstep(.50,.78,n)*smoothstep(-.10,.05,q.y)*smoothstep(.42,.20,q.y); c=mix(c,mix(vec3(.42,.36,.66),vec3(.98,.88,.92),exp(-r*.75)),a*.62);
        // Stella cadente: una ogni undici secondi
        float t=fract(uT/11.), k=floor(uT/11.); vec2 p0=vec2(-.30+.16*hh(vec2(k,1.)),.36), v=normalize(vec2(.86,-.42)); float s1=(t-.30)/.075; if(s1>0.&&s1<1.){ vec2 u=q-(p0+v*s1*.42); float lungo=dot(u,v), di=abs(dot(u,vec2(-v.y,v.x))); c+=vec3(1.,.96,.88)*smoothstep(-.16,0.,lungo)*smoothstep(.004,-.002,lungo)*exp(-pow(di/.0030,2.))*sin(3.1416*s1)*1.4; }
        gl_FragColor=vec4(c,1.); }`,
  })
  // Fumo dai comignoli: un nastro che si allarga e si sfalda salendo
  const fumo = (x: number, y: number, z: number, forza: number, fase: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.95), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uT }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform float uT; ${RUMORE} void main(){ float y=vU.y, x=vU.x-.32-.30*y*y-.05*y*sin(y*7.-uT*.7+${fase.toFixed(1)}); float w=.045+.15*y; float a=exp(-pow(x/w,2.))*smoothstep(.25,.75,ff(vec2(x*9.,y*5.-uT*.32+${fase.toFixed(1)}))+.18*(1.-y)); a*=smoothstep(0.,.05,y)*pow(1.-y,1.3); gl_FragColor=vec4(vec3(.80,.76,.92),a*${forza.toFixed(2)}); }`,
    })); m.name = 'fumo'; m.position.set(x, y + 0.475, z); m.renderOrder = 1.5; return m
  }
  const w = photoWorld(scena as Scena, files, cielo, (t) => { uT.value = t }, studio)
  if (!studio) w.scene.add(fumo(-0.90, 0.40, -0.98, 0.85, 0), fumo(1.14, 0.20, -1.30, 0.7, 2.6))
  return w
}

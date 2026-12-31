import * as THREE from 'three'
import type { World } from './worlds/world'


/** Attrezzi comuni a tutti gli involucri: stanza riflessa, pagina dietro, Fresnel, raggi dentro la sfera. */
export const ORB_PARS = /* glsl */ `
varying vec3 vN2; varying vec3 vW; varying vec3 vCen; varying float vR; varying mat3 vM;
uniform float uTime; uniform sampler2D uWorld, uPage; uniform samplerCube uRoom; uniform vec3 uTint, uCarta; uniform mat4 uPV; uniform vec4 uBall;
float marbleShadow=1.;
vec3 room(vec3 d,float lod){ return textureLod(uRoom,d,lod).rgb; }
/* Quello che sta dietro la biglia: la pagina vera con i suoi anelli, piegata dal vetro */
vec3 behind(vec3 p,vec3 d,float lod){
  vec3 r=room(d,lod); if(d.z>-.02) return r;
  vec3 w=vCen+p*vR; w+=d*((-6.-w.z)/d.z); vec4 c=uPV*vec4(w,1.); vec2 u=c.xy/c.w*.5+.5; vec2 e=smoothstep(vec2(-.35),vec2(0.),u)*smoothstep(vec2(1.35),vec2(1.),u);
  vec3 page=mix(uCarta,uCarta*vec3(.598,.55,.486),texture2D(uPage,clamp(u,0.,1.)).a);
  return mix(r,page,e.x*e.y*smoothstep(-.02,-.3,d.z));
}
/* Fresnel esatto per il vetro */
float fres(float c,float n){ float g=sqrt(max(0.,n*n-1.+c*c)); float a=(g-c)/(g+c), b=(c*(g+c)-1.)/(c*(g-c)+1.); return .5*a*a*(1.+b*b); }
float sphereIn(vec3 o,vec3 d,float R){ float b=dot(o,d); return -b-sqrt(max(0.,b*b-dot(o,o)+R*R)); }
float sphereOut(vec3 o,vec3 d,float R){ float b=dot(o,d); return -b+sqrt(max(0.,b*b-dot(o,o)+R*R)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); vec4 a=vec4(0.,57.,113.,170.)+dot(i,vec3(1.,57.,113.)); vec4 p=fract(sin(a)*43758.5453), q=fract(sin(a+1.)*43758.5453); vec4 m=mix(p,q,f.x); vec2 k=mix(m.xz,m.yw,f.y); return mix(k.x,k.y,f.z); }
/* uBall, diverso per ogni sfera: x inclinazione, y quanto ci si avvicina, z altezza dello sguardo, w luce in più */
vec3 world(vec2 q,float lod){ float c=cos(uBall.x), s=sin(uBall.x); q=mat2(c,s,-s,c)*q*uBall.y+vec2(0.,uBall.z); q*=min(1.,.992/max(length(q),1e-3)); return textureLod(uWorld,q*.5+.5,max(0.,lod+log2(uBall.y))).rgb*(1.+uBall.w); }
`
const FRAG = /* glsl */ `
vec3 orb(){
  vec3 n=normalize(vN2), V=normalize(vW-cameraPosition), L=normalize(vec3(-7.,13.,11.));
  vec3 C=normalize(cameraPosition-vCen), X=normalize(cross(vec3(0.,1.,0.),C)), Y=cross(C,X);
  float cosi=max(dot(n,-V),0.), F=fres(cosi,GLASS_N); vec3 col; float t;
  float lodW=max(0.,log2(fwidth(dot(vW-vCen,X))/vR*float(SIZE)*.5));
#ifdef BUBBLE
  /* ---- Bolla: pellicola sottilissima, la luce non si piega ---- */
  t=-dot(n,C)/dot(V,C); vec3 h=n+V*t; vec2 q=vec2(dot(h,X),dot(h,Y))/INNER; float d=length(q);
  col=world(q*(.93+.05*d*d),lodW); float edge=smoothstep(.90,1.0,d); col=mix(col,behind(n,V,1.),edge*.75);
  vec3 bk=n+V*sphereOut(n,V,1.);
  vec3 sum=vec3(0.);
  for(int i=0;i<2;i++){ vec3 p=i==0?n:bk; vec3 m=i==0?n:-bk; float c=max(dot(m,-V),0.); float ct=sqrt(1.-(1.-c*c)/(1.33*1.33));
    /* Spessore in nanometri: cola verso il basso e si mescola */
    vec3 s=p*vec3(1.6,2.6,1.6)+vec3(0.,-uTime*.05,uTime*.04); s+=1.1*vec3(vn(s*1.3+uTime*.07),vn(s*1.2+7.),vn(s*1.4+13.-uTime*.06)); float th=mix(620.,170.,smoothstep(-1.,1.05,p.y+.35*(vn(s*1.5)-.5)))+170.*(vn(s*2.1)-.5);
    vec3 film=pow(sin(6.2831853*1.33*th*ct/vec3(650.,535.,445.)),vec3(2.)); float r=.05+.95*pow(1.-c,3.6);
    vec3 e=room(reflect(V,m),0.); sum+=film*r*(e*1.35+.42)*(i==0?1.:.55); }
  col=col*(1.-.35*edge)+sum;
#else
  /* ---- Vetro: guscio spesso, si segue il raggio dentro e fuori ---- */
  vec3 r=refract(V,n,1./GLASS_N); t=sphereIn(n,r,INNER); vec3 a=n+r*t, na=normalize(a); vec3 inAir=refract(r,na,GLASS_N);
  float b=length(cross(n,V)); float d=b/INNER; float aa=fwidth(d)+.0005;
  /* Centro: si vede il mondo; i tre colori si piegano un po' diversamente */
  vec3 dirIn=dot(inAir,inAir)>.1?inAir:V; vec3 h=a+dirIn*(-dot(a,C)/min(dot(dirIn,C),-.05)); vec2 q=vec2(dot(h,X),dot(h,Y))/INNER; float dq=length(q); q*=min(1.,.995/max(dq,1e-3)); dq=min(dq,1.);
  float ca=.014*pow(dq,4.); vec3 w=vec3(world(q*(1.-ca),lodW).r,world(q,lodW).g,world(q*(1.+ca),lodW).b);
  float Fi=min(1.,fres(max(dot(r,-na),0.)*.999+.001,1./GLASS_N+.0001)); Fi=pow(smoothstep(.72,1.,dq),6.)*.8+.03;
  /* La parete di fondo riflette la finestra rimpicciolita e capovolta */
  vec3 back=a+dirIn*max(sphereOut(a,dirIn,INNER),0.), mb=-normalize(back); vec3 rb=reflect(dirIn,mb); vec3 ghost=room(rb,1.5);
  w=w*(1.-Fi*.75)+max(ghost-.8,0.)*.055+room(reflect(V,na),1.)*Fi*.5;
  /* Bordo: riflessione totale sulla parete interna, poi il raggio esce e vede stanza e pagina */
  vec3 g; for(int i=0;i<3;i++){ float ior=GLASS_N+(float(i)-1.)*.030; vec3 rr=refract(V,n,1./ior); float bi=length(cross(n,rr)); vec3 p,dd;
    if(bi<INNER){ float ti=sphereIn(n,rr,INNER); vec3 m=n+rr*ti; dd=reflect(rr,normalize(m)); p=m+dd*max(sphereOut(m,dd,1.),0.); } else { dd=rr; p=n+rr*sphereOut(n,rr,1.); }
    vec3 o=refract(dd,-normalize(p),ior); if(dot(o,o)<.1) o=reflect(dd,-normalize(p)); g[i]=behind(p,o,.6)[i]; }
  vec3 leak=world(normalize(q+1e-4)*mix(.98,.72,clamp((d-1.)/(1./INNER-1.),0.,1.)),4.);
  float k=clamp((d-1.)/(1./INNER-1.),0.,1.); g=g*mix(uTint,vec3(1.),.74+.2*k)*.95+leak*(.26*(1.-k)*(1.-k)+.03);
  /* Vetro spesso: denso subito fuori dal mondo e di nuovo sul contorno */
  g*=mix(.34,1.,smoothstep(.0,.30,k)); g*=mix(vec3(1.),vec3(.30,.40,.39),smoothstep(.62,1.,k));
  col=mix(w,g,smoothstep(1.-aa,1.+aa,d));
  /* La luce attraversa tutto e si raccoglie nel bordo opposto alla lampada */
  vec2 e2=normalize(vec2(dot(n,X),dot(n,Y))+1e-5); float opp=max(dot(e2,normalize(vec2(.60,-.80))),0.);
  col+=mix(uTint,vec3(1.,.97,.9),.6)*pow(opp,9.)*smoothstep(.0,.30,k)*smoothstep(1.,.55,k)*2.2*step(1.,d);
  col+=mix(uTint,vec3(1.),.7)*pow(opp,3.)*smoothstep(.10,.0,1.-dq)*step(d,1.)*.35;
  col*=1.-F;
  vec3 e=room(reflect(V,n),0.); col+=e*F*1.25;
#endif
  /* Lampo a stella sul punto più luminoso, di rado */
  vec3 hp=normalize(L-normalize(vCen-cameraPosition)); vec2 g2=abs((n-hp).xy); float tw=pow(max(0.,sin(uTime*.7+vCen.x*2.3+vCen.y*3.1+vCen.z*1.7)),22.);
  vec3 star=vec3(1.,.99,.95)*tw*(1.4*.0008/(g2.x*g2.y*9.+.0008)*exp(-dot(g2,g2)*14.)+.6*exp(-dot(g2,g2)*300.));
  return (col+star)*mix(1.,mix(.5,1.,marbleShadow),smoothstep(.05,.45,dot(n,L)));
}
`

/** Studio fotografico in alta definizione: finestra, luci lunghe e pannelli neri, che danno al vetro i bordi scuri. */
export function makeRoom(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene()
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float y=normalize(p).y; vec3 c=mix(vec3(.80,.72,.60),vec3(.34,.33,.33),smoothstep(-.7,.05,y)); c=mix(c,vec3(.95,.93,.90),smoothstep(.15,.95,y)); gl_FragColor=vec4(c,1.); }' })))
  const card = (p: [number, number, number], w: number, h: number, k: number, color = '#ffffff', roll = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false }))
    m.position.set(...p); m.lookAt(0, 0, 0); m.rotateZ(roll); s.add(m); return m
  }
  // Finestra a sei vetri, in alto a sinistra come la luce del sito
  const win = new THREE.Group(); win.position.set(-7, 13, 11).multiplyScalar(1.1); win.lookAt(0, 0, 0); s.add(win)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 3.45), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff8ec').multiplyScalar(12 + j * 4), side: THREE.DoubleSide, toneMapped: false }))
    m.position.set((i - 1) * 3.02, (j - 0.5) * 3.8, 0); win.add(m)
  }
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 8.7), new THREE.MeshBasicMaterial({ color: '#3a342e', side: THREE.DoubleSide })); frame.position.z = -0.2; win.add(frame)
  card([15, 5, 7], 2.2, 15, 1.1, '#eaf4ff'); card([5, 17, -5], 13, 2, 1.1); card([16, -5, 1], 5, 4, 1, '#ffe3bd')
  card([-17, -1, 3], 5, 17, 0.02); card([18, 1, -4], 5, 20, 0.02); card([-9, -4, -17], 5, 16, 0.05); card([9, 3, 18], 6, 5, 0.06)
  const rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  new THREE.CubeCamera(0.1, 100, rt).update(renderer, s)
  return rt.texture
}

/** Quanto si inquadra oltre il bordo del mondo nella vista della sola mascotte: posto per orecchie e salti. */
export const FUORI = 1.6
export interface OrbShared { room: THREE.Texture; page: THREE.Texture; time: { value: number }; pv: THREE.Matrix4; /** Colore della pagina dietro le sfere. */ carta: THREE.Color }

/** Un mondo animato disegnato una volta per fotogramma; tutte le biglie che lo contengono usano la stessa immagine. */
export class WorldView {
  rt: THREE.WebGLRenderTarget
  private cam = new THREE.PerspectiveCamera(1, 1, 0.5, 12)
  private far: number
  private sharp?: THREE.WebGLRenderTarget
  /** Solo la mascotte, con la trasparenza, dalla stessa identica vista: esiste durante l'apertura. */
  front?: THREE.WebGLRenderTarget
  private wide = new THREE.PerspectiveCamera(1, 1, 0.5, 12)
  private lens?: { scene: THREE.Scene; cam: THREE.OrthographicCamera }
  constructor(readonly world: World, public size = 1024) {
    this.far = world.distance ?? 4.2
    this.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 })
    this.cam.fov = (Math.atan(0.83 / this.far) * 360) / Math.PI; this.cam.updateProjectionMatrix()
    if (world.focus) this.addLens(world.focus)
  }
  /** Obiettivo da macro: nitida la mascotte, morbido il resto. Le cose a fuoco non sbavano sul fondo. */
  private addLens(focus: number) {
    const n = this.size, s = this.sharp = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, samples: 4 }); s.depthTexture = new THREE.DepthTexture(n, n)
    this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false })
    const m = new THREE.ShaderMaterial({
      depthTest: false, uniforms: { c: { value: s.texture }, d: { value: s.depthTexture }, f: { value: focus } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D c,d; uniform float f;
        float coc(vec2 q){ float z=texture2D(d,q).r; float e=.5*12./(12.-z*11.5); float b=e-f; return .0135*(b>0.?smoothstep(.32,1.7,b):.6*smoothstep(.42,1.,-b)); }
        void main(){ float r0=coc(u); vec3 s=min(texture2D(c,u).rgb,vec3(8.)); float w=1.; float turn=6.2831853*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          for(int i=0;i<44;i++){ float k=(float(i)+.5)/44., a=float(i)*2.39996+turn*.35; vec2 o=sqrt(k)*vec2(cos(a),sin(a))*max(r0,.0045); float r=coc(u+o), l=length(o); float g=smoothstep(l*.75,l*1.05+1e-5,r); s+=min(texture2D(c,u+o).rgb,vec3(8.))*g; w+=g; }
          gl_FragColor=vec4(s/w,1.); }`,
    })
    const scene = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; scene.add(q); this.lens = { scene, cam: new THREE.OrthographicCamera() }
  }
  /** Tiene sempre separata la mascotte: serve alla capsula, che sfoca solo il mondo. */
  stacca() { this.sempre = true; this.solo(1024) }
  private sempre = false
  private solo(n: number) {
    this.front?.dispose(); this.front = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }); this.front.texture.anisotropy = 4
    this.wide.fov = (Math.atan((0.83 * FUORI) / this.far) * 360) / Math.PI; this.wide.updateProjectionMatrix()
  }
  /** Apertura: separa la mascotte dal suo mondo e alza la definizione. Se il mondo non la tiene separata resta tutto insieme. */
  split(on: boolean) {
    const n = on ? 1024 : this.size
    if (!this.sharp) this.rt.setSize(n, n)
    if (this.sempre) { const k = on ? 1536 : 1024; this.front!.setSize(k, k); return }
    if (on) { if (!this.front) this.solo(1536) }
    else { this.front?.dispose(); this.front = undefined }
  }
  /** yaw e pitch girano attorno al mondo: la prospettiva cambia davvero. */
  render(renderer: THREE.WebGLRenderer, t: number, yaw = 0, pitch = 0) {
    this.world.update(t)
    // I mondi fotografati girano meno: main.ts chiede fino a 0.6 di lato e 0.16 in alto
    if (this.world.turn) { yaw *= this.world.turn / 0.6; pitch *= (this.world.tilt ?? 0) / 0.16 }
    const p = 0.1 + pitch
    this.cam.position.set(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p)).multiplyScalar(this.far); this.cam.lookAt(0, 0, 0)
    const old = renderer.getRenderTarget()
    const all = this.world.scene.children, m = this.front && all.find((o) => o.name === 'mascotte')
    if (m) m.visible = false
    renderer.setRenderTarget(this.sharp ?? this.rt); renderer.render(this.world.scene, this.cam)
    if (this.front) {
      this.wide.position.copy(this.cam.position); this.wide.quaternion.copy(this.cam.quaternion); for (const o of all) o.visible = o === m
      const bg = this.world.scene.background; this.world.scene.background = null
      renderer.setRenderTarget(this.front); renderer.clear(); renderer.render(this.world.scene, this.wide)
      this.world.scene.background = bg; for (const o of all) o.visible = true
    }
    if (this.lens) { renderer.setRenderTarget(this.rt); renderer.render(this.lens.scene, this.lens.cam) }
    renderer.setRenderTarget(old)
  }
}

export function orbMaterial(view: WorldView, sh: OrbShared, tint: string, bubble = false) {
  return shellMaterial(view, sh, tint, FRAG, { INNER: bubble ? '.985' : '.88', ...(bubble ? { BUBBLE: 1 } : {}) })
}

/** Materiale di un involucro: body deve definire vec3 orb(). */
export function shellMaterial(view: WorldView, sh: OrbShared, tint: string, body: string, defines: Record<string, string | number>) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 1, specularIntensity: 0, envMapIntensity: 0 })
  m.userData.ball = new THREE.Vector4(0, 1, 0, 0)
  m.defines = { ...m.defines, GLASS_N: '1.5', SIZE: view.size, ...defines }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: sh.time, uWorld: { value: view.rt.texture }, uPage: { value: sh.page }, uCarta: { value: sh.carta }, uRoom: { value: sh.room }, uPV: { value: sh.pv }, uTint: { value: new THREE.Color(tint) }, uBall: { value: m.userData.ball } })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vN2; varying vec3 vW; varying vec3 vCen; varying float vR; varying mat3 vM;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvN2=mat3(modelMatrix)*position; vW=(modelMatrix*vec4(position,1.)).xyz; vCen=modelMatrix[3].xyz; vR=length(modelMatrix[0].xyz); vM=mat3(modelMatrix)/vR;')
    const lights = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*);/, 'float ms = $1; directLight.color *= ms; marbleShadow = min( marbleShadow, ms );')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + ORB_PARS + body)
      .replace('#include <lights_fragment_begin>', lights)
      .replace('#include <opaque_fragment>', 'outgoingLight=orb()*mix(.5,1.,smoothstep(-3.5,-.7,vW.z));\n#include <opaque_fragment>')
  }
  return m
}

/** Ombra morbida sulla pagina, con la luce colorata che il vetro lascia passare. */
export function orbShadow(tint: string) {
  return new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(tint) } }, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 p; uniform vec3 c; void main(){ float r=length(p); float s=smoothstep(1.45,.55,r)*.34; float l=exp(-dot(p-vec2(.28,-.34),p-vec2(.28,-.34))*5.); vec3 k=mix(vec3(.20,.12,.06),mix(c,vec3(1.,.98,.9),.5),clamp(l*1.1,0.,1.)); gl_FragColor=vec4(k,clamp(s+l*.35,0.,1.)*smoothstep(1.9,1.2,r)); }',
  }))
}

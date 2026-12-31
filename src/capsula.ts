import * as THREE from 'three'
import type { Rarity } from './data'
import { ORB_PARS, shellMaterial, type OrbShared, type WorldView } from './orb'
import { SHELLS } from './shells'

/**
 * La capsula: cupola trasparente e ciotola della materia della rarità. La mascotte sporge dalla ciotola, e il viso prende quasi tutta la cupola.
 * Le materie sono quelle dei cinque involucri (shells.ts), qui piene: così non passano più davanti al viso.
 */
/** Altezza della giunzione e quanto si guarda dall'alto dentro la ciotola. */
const GIUNTA = '-.30', ALTO = '.20'
const MATERIA = /* glsl */ `
float fb(vec3 p){ float a=0.,k=.5; for(int i=0;i<4;i++){ a+=k*vn(p); p=p*2.07+vec3(3.1,1.7,4.3); k*=.5; } return a; }
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
/* Puntini sospesi: stelle, scaglie, braci */
float punti(vec3 p,float fr,float quanti,float px){ p*=fr; vec3 id=floor(p), h=h3(id+4.), g=h3(id+23.); float d=length(fract(p)-(.3+.4*h)), sz=max(.05+.07*g.x,px*fr*.8); return exp(-d*d/(sz*sz))*min(1.,.0064/(sz*sz))*step(1.-quanti,h.z)*(.5+2.*pow(.5+.5*sin(uTime*(.7+h.x*1.5)+h.y*40.),6.)); }
/* La materia della ciotola. p: posizione solidale alla ciotola, n: superficie, V: sguardo */
vec3 materia(vec3 p,vec3 n,vec3 V,vec3 L,float luce,float px){
  float dif=max(dot(n,L),0.), giro=.5+.5*n.y, c=max(dot(n,-V),0.), F=fres(c,1.5); vec3 R=reflect(V,n), base=uTint, met=vec3(0.);
#if FINISH==0
  base=mix(vec3(.11,.46,.01),vec3(.26,.72,.03),.5+.5*n.y);
#elif FINISH==1
  float v=vn(p*2.2+vec3(0.,-uTime*.05,0.))+.9*c; vec3 iri=.5+.5*cos(6.2831853*(v*vec3(1.,1.,1.)+vec3(.0,.33,.62))); base=mix(vec3(.02,.42,.74),iri,.24); met=mix(vec3(.55,.85,1.),iri,.5)*pow(1.-c,2.)*.7;
#elif FINISH==2
  vec3 o=p*2.1+vec3(uTime*.02,0.,0.), w=vec3(fb(o),fb(o+7.),fb(o+13.))-.5; float gas=fb(o*1.3+w*3.4); base=mix(vec3(.055,.012,.24),vec3(.33,.06,.86),smoothstep(.34,.66,gas)); base=mix(base,vec3(.95,.12,.62),smoothstep(.52,.74,gas)*smoothstep(.42,.62,w.y+.5)); met=mix(vec3(1.,.75,.9),vec3(.7,.85,1.),w.x+.5)*(punti(p,9.,.5,px)+punti(p+3.,17.,.42,px));
#elif FINISH==3
  float g=vn(p*vec3(3.,9.,3.)); vec3 r=room(normalize(R+.16*(vec3(vn(p*21.),vn(p*21.+4.),vn(p*21.+9.))-.5)),3.5); base=vec3(.62,.30,.012); met=vec3(1.,.66,.16)*r*(.42+.12*g)+vec3(1.,.85,.5)*punti(p,16.,.45,px)*.9;
#else
  float v=vn(p*1.7+1.2*vec3(vn(p*1.6+uTime*.06),vn(p*1.5+7.),vn(p*1.7+3.-uTime*.05))); base=mix(vec3(.34,.0,.02),vec3(.95,.035,.05),smoothstep(.28,.62,v)); base=mix(base,vec3(1.,.30,.03),smoothstep(.60,.78,v)); met=vec3(1.,.55,.2)*(punti(p+vec3(0.,-uTime*.05,0.),10.,.4,px)*.9)+vec3(1.,.05,.12)*pow(1.-c,3.)*.35;
#endif
  /* Luce piena da sinistra in alto, rimbalzo caldo della pagina dal basso, luce che entra un poco nella materia */
  vec3 col=base*(vec3(1.,.97,.92)*(.18+1.25*dif*luce+.20*pow(max(0.,dot(n,L)*.5+.5),2.))+uCarta*(.24+.10*giro))+met*(.55+.45*luce);
  /* Riflessi morbidi, mai neri: i pannelli scuri della stanza lasciavano macchie seghettate */
  vec3 e=max(min(room(R,4.5),vec3(9.)),uCarta*.45); return col*(1.-F)+e*F*1.1;
}
`
const BODY = MATERIA + /* glsl */ `
uniform sampler2D uSolo; uniform vec2 uPosa;
vec3 orb(){
  vec3 n=normalize(vN2), V=normalize(vW-cameraPosition), L=normalize(vec3(-7.,13.,11.));
  vec3 C=normalize(cameraPosition-vCen), X=normalize(cross(vec3(0.,1.,0.),C)), Y=cross(C,X); float c0=cos(uBall.x), s0=sin(uBall.x);
  vec3 su=X*s0+Y*c0, dx=X*c0-Y*s0, U=normalize(su+C*ALTO), D=normalize(C-su*ALTO); mat3 K=mat3(dx,U,D);
  float b=length(cross(n,V)), h=dot(n,U), px=fwidth(b)+.0008, aa=max(fwidth(h),.0015);
  /* ---- Dentro: mondo morbido in fondo, parete della ciotola, mascotte in mezzo ---- */
  float t=-dot(n,C)/dot(V,C); vec3 m=n+V*t; vec2 q=vec2(dot(m,X),dot(m,Y));
  vec3 bk=n+V*sphereOut(n,V,1.); float hb=dot(bk,U);
  vec2 qb=vec2(dot(bk,X),dot(bk,Y)); vec3 fondo=world(qb*.9,MORBIDO); fondo=mix(fondo,vec3(1.,.985,.95)*(.62+.30*smoothstep(-.6,.9,dot(bk,vec3(-.3,.8,.2)))),CHIARO);
  vec3 dentro=uTint*(.16+.34*smoothstep(-.95,-.2,hb))+uCarta*.03; dentro*=.65+.5*smoothstep(-.6,.6,dot(bk,dx)); fondo=mix(fondo,dentro,smoothstep(GIUNTA+aa*2.,GIUNTA-aa*2.,hb));
  /* labbro della ciotola sul lato lontano */
  float orlo=smoothstep(.030,.030-aa*2.,abs(hb-GIUNTA-.012)); fondo=mix(fondo,mix(uTint,vec3(1.),.35)*.85,orlo);
  /* Chiarore dietro la testa: stacca anche le figure scure */
  fondo=mix(fondo,vec3(1.,.96,.88),.34*exp(-dot(q-vec2(0.,.22),q-vec2(0.,.22))*3.6)*smoothstep(GIUNTA,GIUNTA+.05,hb));
  vec2 g=vec2(c0*q.x-s0*q.y,s0*q.x+c0*q.y)*uPosa.x*uBall.y+vec2(0.,uPosa.y); vec4 f=texture2D(uSolo,g/1.6*.5+.5,-.35);
  /* ombra della mascotte sulla parete e nella ciotola */
  float so=texture2D(uSolo,(g+vec2(-.09,.07))/1.6*.5+.5,4.).a; fondo*=1.-.34*so;
  float giu=smoothstep(-.62,-.12,dot(q,vec2(s0,c0))); vec3 col=fondo*(1.-f.a)+f.rgb*mix(.42,1.,giu)*(1.+uBall.w);
  /* ---- Cupola: vetro sottile, si addensa solo di taglio ---- */
  float F=fres(max(dot(n,-V),0.),1.5); vec3 R=reflect(V,n);
  col*=mix(vec3(1.),mix(uTint,vec3(.75),.55),smoothstep(.80,1.,b)*.75); vec3 pr=behind(n,V,2.); col=mix(col,pr,smoothstep(.94,1.,b)*.35);
  col+=min(room(R,6.),vec3(1.2))*F;
  /* Un solo riflesso, la finestra curva vicino al bordo in alto a sinistra: mai sul viso */
  vec2 e2=vec2(dot(n,X),dot(n,Y)); float ang=atan(e2.x+e2.y*.72,e2.y-e2.x*.72); /* zero verso la lampada */
  float arco=smoothstep(.62,.50,abs(ang))*smoothstep(.775,.80,b)*smoothstep(.915,.885,b), stecca=smoothstep(.010,.022,abs(ang+.12)); col=mix(col,vec3(1.45,1.42,1.36),arco*stecca*(.50+.30*smoothstep(-.6,.5,-ang)));
  col+=vec3(1.,.98,.94)*smoothstep(.93,.985,b)*smoothstep(1.,.985,b)*(.12+.5*max(0.,dot(n,normalize(vec3(-.6,.75,.2)))));
  /* ---- Ciotola e labbro, pieni ---- */
  float k=smoothstep(GIUNTA+aa,GIUNTA-aa,h); vec3 p=vec3(dot(n,dx),h,dot(n,D));
  float lab=h-(GIUNTA-.055), dentroLab=smoothstep(.055+aa,.055-aa,abs(lab)); vec3 nb=normalize(n+U*(dentroLab*clamp(lab/.055,-1.,1.)*.75-smoothstep(.035,.0,abs(lab+.075))*.6));
  float luce=mix(1.,mix(.45,1.,marbleShadow),smoothstep(.30,.70,dot(n,L))); vec3 pieno=materia(p,nb,V,L,luce,px); pieno=mix(pieno,pieno*1.18+uTint*.05,dentroLab); pieno*=1.-.45*exp(-pow((lab+.068)/.012,2.)); 
  /* riga d'ombra tra le due metà */
  col*=1.-.35*smoothstep(.05,.0,h-GIUNTA)*step(GIUNTA,h);
  col=mix(col*mix(.72,1.,luce),pieno,k);
  return col;
}
`
/** posa: quanto si allarga la vista della mascotte e di quanto si alza lo sguardo. morbido: sfocatura del mondo. chiaro: quanto il fondo si schiarisce. */
export function capsulaMaterial(rarity: Rarity, view: WorldView, sh: OrbShared, posa: [number, number], morbido = 3.4, chiaro = 0.1) {
  const s = SHELLS[rarity], m = shellMaterial(view, sh, s.tint, BODY, { FINISH: s.finish, INNER: '.98', GIUNTA: `(${GIUNTA})`, ALTO, MORBIDO: morbido.toFixed(2), CHIARO: chiaro.toFixed(2) })
  const prima = m.onBeforeCompile
  m.onBeforeCompile = (x, r) => { prima.call(m, x, r); x.uniforms.uSolo = { value: view.front!.texture }; x.uniforms.uPosa = { value: posa } }
  m.customProgramCacheKey = () => 'capsula' + s.finish
  return m
}
/** Inquadratura dalla cima della figura (orecchie, cappello, corona), in raggi del mondo: la cima arriva all'80% della cupola e niente esce. */
export const inquadra = (cima: number): [number, number] => { const z = Math.max(0.72, (cima - 0.05) / 0.78); return [z, cima - 0.8 * z] }

/** La giunzione vera della capsula: più bassa dell'equatore. */
export const LINEA = Number(GIUNTA)
/** Le due metà quando si apre: cupola trasparente vuota e ciotola piena della sua materia. Raggio 1, stessa giunzione della sfera chiusa. */
export function metaCapsula(top: boolean, rarity: Rarity, sh: OrbShared) {
  const taglio = Math.acos(LINEA), geo = (r: number) => new THREE.SphereGeometry(r, 96, 48, 0, Math.PI * 2, top ? 0 : taglio, top ? taglio : Math.PI - taglio), g = new THREE.Group()
  const mat = (corpo: string, trasparente: boolean, side: THREE.Side) => new THREE.ShaderMaterial({
    transparent: trasparente, depthWrite: !trasparente, side, defines: { GLASS_N: '1.5', SIZE: 1024, FINISH: SHELLS[rarity].finish },
    uniforms: { uTime: sh.time, uWorld: { value: null }, uPage: { value: sh.page }, uCarta: { value: sh.carta }, uRoom: { value: sh.room }, uTint: { value: new THREE.Color(SHELLS[rarity].tint) }, uPV: { value: sh.pv }, uBall: { value: new THREE.Vector4(0, 1, 0, 0) } },
    vertexShader: 'varying vec3 vN2,vW,vCen,vP; varying float vR; varying mat3 vM; void main(){ vP=position; vN2=mat3(modelMatrix)*normal; vW=(modelMatrix*vec4(position,1.)).xyz; vCen=modelMatrix[3].xyz; vR=1.; vM=mat3(1.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: ORB_PARS + MATERIA + `varying vec3 vP; void main(){ vec3 V=normalize(vW-cameraPosition), n=normalize(vN2), L=normalize(vec3(-7.,13.,11.)); ${corpo}
#include <tonemapping_fragment>
#include <colorspace_fragment>
    }`,
  })
  const vetro = 'if(dot(n,V)>0.) n=-n; float c=max(dot(n,-V),0.), F=fres(c,1.5); vec3 e=min(room(reflect(V,n),1.),vec3(6.))*F*1.2; float a0=.03+.45*pow(1.-c,2.6), a=clamp(a0+max(e.r,max(e.g,e.b))*.9,0.,1.); gl_FragColor=vec4((mix(uTint,vec3(1.),.7)*a0+e)/max(a,.001)*a,a);'
  if (top) g.add(new THREE.Mesh(geo(1), mat(vetro, true, THREE.DoubleSide)))
  else g.add(new THREE.Mesh(geo(1), mat('gl_FragColor=vec4(materia(vP,n,V,L,1.,.004),1.);', false, THREE.FrontSide)),
    new THREE.Mesh(geo(0.965), mat('n=-n; float d=max(dot(n,L),0.); gl_FragColor=vec4(uTint*(.18+.55*d)+min(room(reflect(V,n),4.),vec3(2.))*.05,1.);', false, THREE.BackSide)))
  const orlo = new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(1 - LINEA * LINEA) * 0.985, top ? 0.012 : 0.022, 12, 128), mat(top ? 'gl_FragColor=vec4(mix(uTint,vec3(1.),.75),.75);' : 'gl_FragColor=vec4(materia(normalize(vP),n,V,L,1.,.004)*1.15,1.);', top, THREE.FrontSide))
  orlo.rotation.x = Math.PI / 2; orlo.position.y = LINEA; g.add(orlo); g.children.forEach((o, i) => { o.renderOrder = 4 + i }); return g
}

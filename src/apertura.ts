import gsap from 'gsap'
import * as THREE from 'three'
import type { SphereId } from './data'
import { LINEA, metaCapsula } from './capsula'
import type { Rarity } from './data'
import { FUORI, ORB_PARS, type OrbShared, type WorldView } from './orb'

/**
 * L'apertura di una sfera con un mondo dentro. Il vetro si apre ed è vuoto; il mondo che conteneva esce e diventa il palco tondo;
 * la mascotte è sempre la stessa, vista dalla stessa macchina, intera, e dal palco sporge verso chi guarda.
 */
/** Raggio del mondo dentro la sfera chiusa e sul palco. */
const CHIUSO = 0.945, PALCO = 0.93
/** Dove poggiano i piedi, in raggi del mondo: uguale per tutte. */
const PIEDI = -0.66

/** Un passo dell'entrata: durata, poi spostamenti in raggi, schiacciamento e inclinazione. */
type Passo = [durata: number, a: { x?: number; y?: number; sx?: number; sy?: number; r?: number }, ease?: string]
const FERMA = { x: 0, y: 0, sx: 1, sy: 1, r: 0 }
/** Ognuna entra a modo suo, poi resta ferma. Il primo passo è la posa di partenza. */
export const ENTRATE: Record<SphereId, Passo[]> = {
  // Dunk: si carica, salta altissimo, atterra pesante e rimbalza
  basket: [[0, {}], [0.16, { sx: 1.12, sy: 0.8 }], [0.32, { y: 0.52, sx: 0.92, sy: 1.12, r: -0.1 }, 'power2.out'], [0.26, { y: 0, sx: 0.96, sy: 1.06 }, 'power2.in'], [0.08, { sx: 1.16, sy: 0.8 }], [0.16, { y: 0.1, sx: 0.98, sy: 1.04 }, 'power2.out'], [0.14, { y: 0 }, 'power2.in']],
  // Yuzu: non ha fretta, galleggia e si posa
  arancia: [[0, { y: -0.06, sx: 1.04, sy: 0.95 }], [0.9, { y: 0.13, sx: 0.99, sy: 1.01, r: 0.05 }, 'sine.inOut'], [0.9, { y: 0.03, r: -0.03 }, 'sine.inOut'], [0.6, { y: 0 }, 'sine.inOut']],
  // Rimba: saltelli storti di gioia
  tennis: [[0, {}], [0.15, { y: 0.16, x: -0.1, r: 0.13 }, 'power2.out'], [0.13, { x: -0.12, sx: 1.1, sy: 0.88 }, 'power2.in'], [0.16, { y: 0.2, x: 0.08, r: -0.14 }, 'power2.out'], [0.14, { x: 0.12, sx: 1.12, sy: 0.86 }, 'power2.in'], [0.15, { y: 0.1, x: 0.04, r: 0.05 }, 'power2.out'], [0.13, {}, 'power2.in']],
  // Rocco: scatta di lato, si guarda intorno, torna al posto
  baseball: [[0, {}], [0.14, { x: 0.26, r: 0.16, sx: 1.06 }, 'power3.out'], [0.22, { x: 0.26 }], [0.12, { x: -0.2, r: -0.16, sx: 1.06 }, 'power3.out'], [0.18, { x: -0.2 }], [0.16, {}, 'power3.out']],
  // Finta: accenna a destra e va a sinistra
  calcio: [[0, {}], [0.2, { x: 0.16, r: -0.12 }, 'power2.out'], [0.12, { x: 0.16, r: -0.14 }], [0.16, { x: -0.3, r: 0.18, sx: 1.08 }, 'power4.out'], [0.34, {}, 'back.out(1.8)']],
  // Otto: un inchino lento
  biliardo: [[0, {}], [0.5, { sy: 0.9, sx: 1.05, r: 0.05 }, 'sine.inOut'], [0.3, { sy: 0.9, sx: 1.05, r: 0.05 }], [0.55, {}, 'sine.inOut']],
  // Splash: scivola sulla pancia del palco e frena tardi
  spiaggia: [[0, { x: -0.5, r: -0.22 }], [0.5, { x: 0.18, r: 0.16 }, 'power3.out'], [0.22, { x: 0.1, r: -0.1 }], [0.3, {}, 'back.out(2)']],
  // Glu: una molla
  biglia: [[0, { sx: 1.2, sy: 0.7 }], [0.2, { y: 0.34, sx: 0.86, sy: 1.2 }, 'power2.out'], [0.2, { sx: 1.2, sy: 0.76 }, 'power2.in'], [0.16, { y: 0.16, sx: 0.94, sy: 1.1 }, 'power2.out'], [0.16, { sx: 1.12, sy: 0.88 }, 'power2.in'], [0.5, {}, 'elastic.out(1,0.4)']],
  // Brina: trotto sul posto
  natale: [[0, {}], [0.12, { y: 0.09, r: 0.07 }, 'power1.out'], [0.12, {}, 'power1.in'], [0.12, { y: 0.09, r: -0.07 }, 'power1.out'], [0.12, {}, 'power1.in'], [0.12, { y: 0.09, r: 0.07 }, 'power1.out'], [0.12, {}, 'power1.in'], [0.16, { y: 0.16 }, 'power1.out'], [0.16, {}, 'power1.in']],
  // Atlante: pesante, si alza piano e il palco lo sente
  terra: [[0, { sy: 0.9, sx: 1.04 }], [1, { y: 0.05, sy: 1.02 }, 'power1.inOut'], [0.14, { sy: 0.93, sx: 1.05 }, 'power3.in'], [0.5, {}, 'power2.out']],
  // Selene: si stiracchia
  luna: [[0, { sx: 1.08, sy: 0.9 }], [0.8, { sx: 0.94, sy: 1.1, r: -0.05 }, 'sine.inOut'], [0.3, { sx: 0.94, sy: 1.1, r: -0.05 }], [0.6, {}, 'sine.inOut']],
  // Re Riflesso: tre pose a tempo di musica
  disco: [[0, {}], [0.12, { r: 0.13, x: -0.07 }, 'power3.out'], [0.24, { r: 0.13, x: -0.07 }], [0.12, { r: -0.13, x: 0.07 }, 'power3.out'], [0.24, { r: -0.13, x: 0.07 }], [0.14, { y: 0.2, sy: 1.08, sx: 0.95 }, 'power2.out'], [0.14, { sy: 0.88, sx: 1.08 }, 'power2.in'], [0.3, {}, 'back.out(2)']],
}

const TONI = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const UV = 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'

/** Mezza sfera di vetro vero: vuota, si vede attraverso, più colorata dove il vetro è di taglio e sul bordo aperto. */
function mezza(top: boolean, sh: OrbShared, tint: string) {
  const half = (r: number, w: number, h: number) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2), g = new THREE.Group()
  const mat = (rim: boolean) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: sh.time, uWorld: { value: null }, uPage: { value: sh.page }, uCarta: { value: sh.carta }, uRoom: { value: sh.room }, uTint: { value: new THREE.Color(tint) }, uPV: { value: sh.pv }, uBall: { value: new THREE.Vector4(0, 1, 0, 0) } },
    vertexShader: 'varying vec3 vN2,vW,vCen; varying float vR; varying mat3 vM; void main(){ vN2=mat3(modelMatrix)*normal; vW=(modelMatrix*vec4(position,1.)).xyz; vCen=modelMatrix[3].xyz; vR=1.; vM=mat3(1.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: ORB_PARS + `void main(){ vec3 V=normalize(vW-cameraPosition), n=normalize(vN2); if(dot(n,V)>0.) n=-n; float c=max(dot(n,-V),0.), F=fres(c,1.5);
      vec3 e=room(reflect(V,n),${rim ? '3.' : '0.'})*F*${rim ? '2.6' : '1.25'}; float a0=${rim ? '.62' : '.012+.50*pow(1.-c,2.4)'}; vec3 body=mix(uTint,vec3(1.),${rim ? '.35' : '.06'})*${rim ? '1.25' : '1.1'};
      float a=clamp(a0+max(e.r,max(e.g,e.b))*.9,0.,1.); gl_FragColor=vec4((body*a0+e)/max(a,.001)*min(1.,a+.0),a);${TONI} }`,
  })
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 128), mat(true)); rim.rotation.x = -Math.PI / 2
  g.add(new THREE.Mesh(half(1, 96, 32), mat(false)), new THREE.Mesh(half(0.93, 96, 32), mat(false)), rim); g.children.forEach((o, i) => { o.renderOrder = 4 + i })
  return g
}

/** Filo di luce sulla giunzione: cresce a ogni battito, prima che il vetro ceda. */
export function giunzione(color: string, capsula = false) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(capsula ? Math.sqrt(1 - LINEA * LINEA) + 0.006 : 1.004, 0.012, 10, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.65).multiplyScalar(1.6), transparent: true, opacity: 0, toneMapped: false }))
  m.rotation.x = Math.PI / 2; m.renderOrder = 3; return m
}

export class Apertura {
  group = new THREE.Group()
  private disc: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private perno = new THREE.Group()
  private su: THREE.Group; private giu: THREE.Group
  private stato = { raggio: CHIUSO, cornice: 0, cresce: 1, alza: 0, sfoca: 0 }
  private posa = { ...FERMA }
  private riposo = 0
  /** cella: lato di un pixel grosso, in unità del gruppo: il bordo del palco parla la lingua del fondale. */
  constructor(view: WorldView, private id: SphereId, sh: OrbShared, tint: string, rarity: string, private cella: number, capsula: { posa: [number, number]; rarita: Rarity } | null = null) {
    view.split(true)
    // La capsula mostra la mascotte più grande e il mondo sfocato: si parte da lì, così niente scatta quando il vetro cede
    if (capsula) { const [z, e] = capsula.posa; Object.assign(this.stato, { raggio: 0.98, cresce: 1 / z / 0.98, alza: (PIEDI - e) / z / 0.98 - PIEDI, sfoca: 3.4 }) }
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { uW: { value: view.rt.texture }, uGain: { value: view.world.turn ? 0.92 : 1 }, uCell: { value: 0.02 }, uFrame: { value: 0 }, uSfoca: { value: 0 }, uR: { value: new THREE.Color(rarity).convertLinearToSRGB() } }, vertexShader: UV,
      // Il bordo è a pixel grossi solo quando il mondo è uscito; dentro il vetro è liscio
      fragmentShader: `varying vec2 q; uniform sampler2D uW; uniform float uGain,uCell,uFrame,uSfoca; uniform vec3 uR;
        void main(){ vec2 k=uFrame>.01?(floor(q/uCell)+.5)*uCell:q; float l=length(k); if(l>1.) discard; vec2 u=q/max(1.,length(q)*1.004); gl_FragColor=vec4(texture2D(uW,u*.5+.5,uSfoca).rgb*uGain,1.);${TONI}
          if(uFrame>.01){ if(l>1.-uCell*1.6) gl_FragColor.rgb=vec3(.169,.149,.133); else if(l>1.-uCell*(1.6+3.*uFrame)) gl_FragColor.rgb=uR; } }`,
    }))
    const solo = new THREE.Mesh(new THREE.PlaneGeometry(2 * FUORI, 2 * FUORI), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uW: { value: view.front!.texture }, uGain: this.disc.material.uniforms.uGain }, vertexShader: UV,
      fragmentShader: `varying vec2 q; uniform sampler2D uW; uniform float uGain; void main(){ vec4 c=texture2D(uW,q*.5+.5); if(c.a<.004) discard; gl_FragColor=vec4(c.rgb/c.a*uGain,c.a);${TONI} }`,
    }))
    this.disc.renderOrder = 1; solo.renderOrder = 2; solo.position.set(0, -PIEDI, 0.03); this.perno.add(solo)
    this.su = capsula ? metaCapsula(true, capsula.rarita, sh) : mezza(true, sh, tint); this.giu = capsula ? metaCapsula(false, capsula.rarita, sh) : mezza(false, sh, tint)
    this.group.add(this.disc, this.perno, this.su, this.giu); this.update(0)
  }
  /** Il vetro cede: prima una fessura, poi le due metà volano via e si fermano ai lati, vuote. largo: spazio a lato, nel gruppo. */
  apri(largo: number, calm: boolean) {
    const t = gsap.timeline(), { su, giu, stato } = this
    // Schermo in piedi: di lato non c'è posto, le due metà si posano sotto il palco
    const stretto = largo < 2, x = stretto ? largo - 0.55 : Math.min(2.38, largo - 0.72), terra = stretto ? -1.45 : -0.72
    su.rotation.x = giu.rotation.x = 0.12
    if (calm) { su.visible = giu.visible = false; Object.assign(stato, { raggio: PALCO, cornice: 1, cresce: 1.27, alza: 0, sfoca: 0 }); return t }
    t.to(su.position, { y: 0.07, duration: 0.09, ease: 'power3.out' }, 0).to(giu.position, { y: -0.07, duration: 0.09, ease: 'power3.out' }, 0)
    const via = 0.2
    t.to(stato, { raggio: PALCO, duration: 0.7, ease: 'elastic.out(1, 0.55)' }, via).to(stato, { cornice: 1, duration: 0.25 }, via).to(stato, { alza: 0, sfoca: 0, duration: 0.45, ease: 'power2.out' }, via).to(stato, { cresce: 1.27, duration: 0.8, ease: 'elastic.out(1, 0.5)' }, via)
    for (const [o, s] of [[su, 1], [giu, -1]] as const) {
      // Verso chi guarda e di lato, poi giù con due rimbalzi
      t.to(o.position, { x: s * x, duration: 0.95, ease: 'power2.out' }, via).to(o.position, { z: 0.9, duration: 0.3, ease: 'power2.out' }, via).to(o.position, { z: -0.2, duration: 0.65, ease: 'power1.inOut' }, via + 0.3)
      t.to(o.position, { y: s > 0 ? 0.95 : 0.35, duration: 0.32, ease: 'power2.out' }, via).to(o.position, { y: terra, duration: 0.85, ease: 'bounce.out' }, via + 0.32)
      t.to(o.scale, { x: 0.6, y: 0.6, z: 0.6, duration: 0.9, ease: 'power2.out' }, via)
      // La cupola fa mezzo giro e finisce a coppa, come l'altra
      t.to(o.rotation, { z: s > 0 ? -Math.PI - 0.42 : 0.42, x: s > 0 ? -0.5 : 0.5, duration: 1.15, ease: 'back.out(1.3)' }, via)
    }
    t.add(() => { this.riposo = 1 }, via + 1.2)
    // L'entrata parte quando il mondo è già palco
    let at = via + 0.12
    for (const [d, a, ease] of ENTRATE[this.id]) { if (d) t.to(this.posa, { ...FERMA, ...a, duration: d, ease: ease ?? 'power1.inOut' }, at); else t.set(this.posa, { ...FERMA, ...a }, at); at += d }
    return t
  }
  update(dt: number) {
    const { raggio: R, cornice, cresce, alza, sfoca } = this.stato, p = this.posa, u = this.disc.material.uniforms
    this.disc.scale.setScalar(R); u.uCell.value = this.cella / R; u.uFrame.value = cornice; u.uSfoca.value = sfoca
    this.perno.position.set(p.x * R, (PIEDI + alza + p.y) * R, 0); this.perno.scale.set(R * cresce * p.sx, R * cresce * p.sy, 1); this.perno.rotation.z = p.r
    // I due gusci dondolano piano, sempre meno
    if (this.riposo) { this.riposo += dt; const k = Math.sin(this.riposo * 3.2) * 0.1 * Math.exp(-(this.riposo - 1) * 0.7) + Math.sin(this.riposo * 0.9) * 0.015; this.su.rotation.z = -Math.PI - 0.42 + k; this.giu.rotation.z = 0.42 - k }
  }
  dispose() { this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose() } }) }
}

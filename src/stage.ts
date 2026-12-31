import * as THREE from 'three'
import type { Item } from './data'

/** Fondale della rivelazione: tutto calcolato su una griglia di pixel grossi. */
export class Stage {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  u = {
    uT: { value: 0 }, uOpen: { value: 0 }, uEnergy: { value: 0 }, uPulse: { value: 9 }, uScene: { value: 0 }, uPx: { value: 4 }, uLevel: { value: 1 },
    uRes: { value: new THREE.Vector2(1, 1) }, /** Altezza del centro dei raggi, in altezze di schermo. */ uHub: { value: 0 }, uMouse: { value: new THREE.Vector2() },
    uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uR: { value: new THREE.Color() },
  }
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.u, toneMapped: false,
      vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        uniform float uT,uOpen,uEnergy,uPulse,uPx,uLevel,uHub; uniform int uScene; uniform vec2 uRes,uMouse; uniform vec3 uA,uB,uC,uR;
        float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){
          vec2 cell=floor(gl_FragCoord.xy/uPx); vec2 p=(cell*uPx-.5*uRes)/uRes.y; p-=uMouse*.03;
          vec2 hub=p-vec2(0.,uHub); float r=length(hub), a=atan(hub.y,hub.x);
          // Dissolvenza a quadretti dal centro
          vec2 big=floor(cell/3.); if(h1(big)*.35+length((big*3.*uPx-.5*uRes)/uRes.y)*.75>uOpen*1.6) discard;
          float dith=mod(cell.x+cell.y,2.)*.5;
          vec3 c=uA;
          if(uScene==0){ float k=fract(a/6.2831853*9.+uT*.035); c=k<.5?uA:uB; if(r<.36+.012*sin(uT*2.)) c=mix(uB,uC,.35); }
          else if(uScene==1){ float s=fract(log(r+.02)*2.4-uT*(.25+uEnergy*.7)+a/6.2831853*2.); c=s<.5?uA:uB;
            float id=floor(a/6.2831853*90.); float f=fract(h1(vec2(id,2.))+log(r+.02)*.55-uT*(.18+uEnergy)); if(f<.07&&r>.2&&h1(vec2(id,5.))>.45) c=uC; }
          else if(uScene==2){ c=uB; for(int i=0;i<5;i++){ float fi=float(i); float y=.26-fi*.17+.035*sin(p.x*(7.-fi*.6)+uT*(.9+fi*.17)+fi*2.); if(p.y<y) c=mod(fi,2.)<.5?uA:uB; if(abs(p.y-y)<.006) c=uC; }
            if(length(p-vec2(.62,.33))<.1) c=uC; }
          else if(uScene==3){ if(p.y>-.12){ float k=floor(p.x*8.+100.); c=mod(k,2.)<.5?uA:uA*.9; float s=h1(vec2(floor(p*22.))); if(uLevel>4.5&&s>.86&&sin(uT*4.+s*90.)>.2) c=s>.93?uC:uB; }
            else { float z=.1/(-.10-p.y+.012); vec2 q=vec2(p.x*z*5.,z*5.+uT*.25*uLevel*.3); float k=mod(floor(q.x)+floor(q.y),2.); c=k<.5?uB:mix(uB,uC,.4);
              if(uLevel>4.5){ float s=h1(floor(q)+floor(uT*1.8)); c=s<.25?uA:s<.5?uB:s<.75?uC:uR; } } }
          else if(uScene==4){ c=mix(uA,uB,step(.5,fract(r*1.6)+dith*.35-.2)); float s=h1(floor(cell/2.)); if(s>.993&&sin(uT*2.5+s*4000.)>-.4) c=uC;
            float id=floor(a/6.2831853*70.); float f=fract(h1(vec2(id,9.))+r*.8-uT*(.05+uEnergy*.9)); if(uEnergy>.12&&f<.12&&h1(vec2(id,4.))>.5) c=uC; }
          else { c=p.y+.05*sin(p.x*4.)<-.22?uC*.96:(fract(p.y*3.+dith*.12)<.5?uA:uB); vec2 g=floor((cell+vec2(sin(uT*.6)*6.,uT*16.))/vec2(9.)); vec2 l=mod(cell+floor(vec2(sin(uT*.6)*6.,uT*16.)),9.); if(h1(g)>.86&&l.x<2.&&l.y<2.) c=uC; }
          // Onda del colore della rarita e cornice di luce
          float w=abs(r-uPulse*.9); if(w<.012+.006*uLevel) c=uR; else if(w<.02+.01*uLevel&&dith<.25) c=vec3(1.);
          vec2 e=min(cell*uPx,uRes-cell*uPx)/uRes.y; float edge=min(e.x,e.y)+.003*sin(uT*2.+a*8.); float fw=.009+.0035*uLevel;
          if(edge<fw) c=uR; else if(edge<fw*1.5&&dith<.25) c=uR;
          // Striscia di luce diagonale
          float sh=p.x*.8+p.y-(fract(uT*.16)*4.-2.); if(sh>0.&&sh<.07&&dith<.25) c=mix(c,vec3(1.),.55);
          gl_FragColor=vec4(c,1.);
        }`,
    }))
    this.mesh.position.z = 6
    this.mesh.visible = false
    this.mesh.frustumCulled = false
  }
  set(item: Item, rarity: string, level: number) {
    const s = (c: THREE.Color, hex: string) => c.set(hex).convertLinearToSRGB()
    s(this.u.uA.value, item.colors[0]); s(this.u.uB.value, item.colors[1]); s(this.u.uC.value, item.colors[2]); s(this.u.uR.value, rarity)
    this.u.uScene.value = item.scene; this.u.uLevel.value = level; this.u.uPulse.value = 9; this.u.uEnergy.value = 0
  }
}

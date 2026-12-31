import * as THREE from 'three'
import type { Rarity } from './data'
import { shellMaterial, type OrbShared, type WorldView } from './orb'

/**
 * Cinque involucri, una sola famiglia. Uguali per tutti: sfera, luce, finestra riflessa, mondo.
 * Cambia la materia, che ha il colore della sua rarità. Ogni effetto è trasparente e omogeneo
 * su tutta la sfera, senza zone vuote, e il personaggio resta sempre leggibile.
 */
export const SHELLS: Record<Rarity, { name: string; tint: string; finish: number; inner: string }> = {
  comune: { name: 'Vetro soffiato', tint: '#6fcf3c', finish: 0, inner: '.945' },
  raro: { name: 'Bolla', tint: '#58cdf0', finish: 1, inner: '.965' },
  epico: { name: 'Vetro galassia', tint: '#7a3df0', finish: 2, inner: '.93' },
  leggendario: { name: 'Oro vivo', tint: '#f0a80c', finish: 3, inner: '.93' },
  mitico: { name: 'Fuoco dicroico', tint: '#c01228', finish: 4, inner: '.93' },
}

/** Pellicola sottile di Belcour e Barla (2017), nella versione già dentro Three.js (licenza MIT). */
const FILM = THREE.ShaderChunk.iridescence_fragment.replace('#ifdef USE_IRIDESCENCE', '').replace(/#endif\s*$/, '')

const BODY = /* glsl */ `
#if FINISH==1
${FILM}
#endif
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
vec3 onAxis(vec3 h){ return normalize(h*2.-1.+1e-4); }
/* Cella più vicina: xyz identità, w distanza dal confine */
vec4 cells(vec3 x){ vec3 i=floor(x),f=fract(x); float a=9.,b=9.; vec3 id=vec3(0.); for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){ vec3 g=vec3(k,y,z), o=g+h3(i+g+40.)-f; float d=dot(o,o); if(d<a){b=a;a=d;id=i+g;}else if(d<b) b=d; } return vec4(id,sqrt(b)-sqrt(a)); }

#if FINISH==2||FINISH==4
float fbm(vec3 p){ float a=0.,k=.5; for(int i=0;i<4;i++){ a+=k*vn(p); p=p*2.07+vec3(3.1,1.7,4.3); k*=.5; } return a; }
#endif

/* Luce che scorre nel vetro: base comune di Comune, Leggendario e Mitico. Filtra i colori del mondo invece di coprirli.
   deep, warm, cool: i tre toni. amt: forza, cresce con la rarità */
void flow(inout vec3 col,inout float F,vec3 n,vec3 p,float b,float ring,vec3 deep,vec3 warm,vec3 cool,vec3 hot,vec3 floorC,float amt){
  amt*=mix(FRONT,1.,smoothstep(.50,.96,b)); /* davanti al personaggio il vetro è pulito, il colore vive verso il bordo */
  vec3 o=n*vec3(1.5,1.1,1.5)+p*.5+vec3(0.,-uTime*.09,uTime*.03); o+=1.3*vec3(vn(o*1.3+uTime*.08),vn(o*1.2+7.),vn(o*1.4+13.-uTime*.07)); o+=.45*vec3(vn(o*2.6),vn(o*2.8+4.),vn(o*2.4+8.));
  float v=vn(o*1.25)*1.55+n.y*.35, a=.5+.5*sin(v*6.2831853), m=.5+.5*sin(v*6.2831853+2.4);
  vec3 hue=mix(mix(deep,warm,pow(a,2.)),cool,pow(m,3.)*.9);
  float silk=.55+.9*vn(vec3(v*9.,o.x*2.4,o.z*2.4)), lick=pow(a,2.6)*silk;
  /* Trasmissione colorata: chiari e scuri del mondo restano al loro posto */
  float lum=dot(col,vec3(.30,.55,.15)); col=mix(col,mix(col,vec3(lum),.25)*(hue*.80+floorC),FILTER*amt*(1.-ring));
  /* Riflesso: discreto davanti, acceso di taglio, come ogni vetro */
  float side=pow(b,3.); col*=1.-.60*ring*amt; col+=(hue*(.03+.17*lick+side*(.04+.34*a*silk))*.80+hot*lick*lick*(.07+.10*side))*amt; F*=1.-.62*pow(b,6.)*amt;
}

vec3 orb(){
  vec3 n=normalize(vN2), V=normalize(vW-cameraPosition), L=normalize(vec3(-7.,13.,11.));
  vec3 C=normalize(cameraPosition-vCen), X=normalize(cross(vec3(0.,1.,0.),C)), Y=cross(C,X);
  float cosi=max(dot(n,-V),0.), b=length(cross(n,V)); vec3 N=n;
  float F=fres(max(dot(N,-V),0.),GLASS_N);
  float lod=clamp(log2(fwidth(dot(vW-vCen,X))/vR*float(SIZE)*.5),0.,6.);

  /* ---- Il raggio, un colore alla volta: vetro, poi mondo oppure riflessione totale sulla parete e uscita ---- */
  vec3 w,g; float ring=0., len=0., dq=0.; vec3 r=refract(V,N,1./GLASS_N);
  float spread=.016;
  for(int i=0;i<3;i++){
    float ior=GLASS_N+(float(i)-1.)*spread; vec3 rr=refract(V,N,1./ior), p, dd; float bi=length(cross(n,rr)), d=bi*ior/INNER;
    float aa=clamp(fwidth(b)/INNER,.0008,.03), k=smoothstep(1.-aa,1.+aa,d), l;
    if(bi<INNER){ float ti=sphereIn(n,rr,INNER); vec3 m=n+rr*ti; dd=reflect(rr,normalize(m)); float t2=max(sphereOut(m,dd,1.),0.); p=m+dd*t2; l=ti+t2; } else { dd=rr; l=sphereOut(n,rr,1.); p=n+rr*l; }
    vec3 o=refract(dd,-normalize(p),ior); if(dot(o,o)<.1) o=reflect(dd,-normalize(p));
    g[i]=behind(normalize(p),o,.8)[i];
    /* Mondo: piano al centro della sfera, sempre rivolto a chi guarda */
    float ti=sphereIn(n,rr,INNER); vec3 a=n+rr*ti, na=normalize(a), di=refract(rr,na,ior); if(dot(di,di)<.1) di=V;
    vec3 h=a+di*(-dot(a,C)/min(dot(di,C),-.05)); vec2 q=vec2(dot(h,X),dot(h,Y))/INNER;
    /* Mai oltre il bordo dell'immagine del mondo */
    float lq=length(q); q*=min(1.,.992/max(lq,1e-3)); w[i]=world(q,lod)[i];
    if(i==1){ ring=k; len=l; dq=min(lq,1.); } else ring=ring; g[i]=mix(w[i],g[i],k);
  }
  vec2 e2=normalize(vec2(dot(n,X),dot(n,Y))+1e-5); float opp=max(dot(e2,normalize(vec2(.60,-.80))),0.);
  float rk=clamp((b/INNER-1.)/(1./INNER-1.),0.,1.); /* 0 filo interno, 1 contorno */
  vec3 T=uTint;

  /* Assorbimento (legge di Beer): dove il raggio attraversa più vetro il colore è più denso */
  float path=mix(max(1.-INNER,.02)*2.2/max(dot(r,-n),.2),len,ring);
  vec3 sig=-log(clamp(T,.02,.98))*DENSITY;
  float gl=dot(g,vec3(.33)); vec3 col=mix(g,g*mix(.45,1.15,smoothstep(.35,.95,gl)),ring);
  /* Il centro resta quasi neutro: i colori del mondo e del personaggio non cambiano */
  col*=exp(-sig*path*mix(CLEAR,1.,smoothstep(.55,1.,b/INNER)));
  /* Il vetro raccoglie luce dal mondo e dalla lampada: il colore è acceso, non sporco */
  vec3 lead=world(e2*.80,5.); col+=ring*(lead*.10+T*GLOW)*(1.-.55*rk);
  col*=mix(1.,mix(.55,1.,smoothstep(0.,.22,rk))*mix(1.,.42,smoothstep(.66,1.,rk)),ring*WALL);
  /* Parete interna: riflesso radente appena prima del bordo */
  float graze=pow(smoothstep(.74,1.,dq),6.)*(1.-ring); vec3 na=normalize(n+r*sphereIn(n,r,INNER)); col=mix(col,room(reflect(V,na),6.)*mix(T,vec3(1.),.45),graze*.45*WALL);
  /* Una sola finestra riflessa, quella davanti: niente copia capovolta sul fondo */
  vec3 bk=n+V*sphereOut(n,V,1.);

  /* Zona della lavorazione: nulla sul personaggio, piena sul bordo */
  float zone=smoothstep(REACH,1.,b/INNER); vec3 top=vec3(0.);
#define OBJ(p) ((p)*vM)

#if FINISH==0
  flow(col,F,n,OBJ(n),b,ring,vec3(.42,.95,.30),vec3(.85,1.,.30),vec3(.20,.90,.62),vec3(.85,1.,.60),vec3(.30,.34,.30),.45);
  /* ---- Vetro soffiato: bollicine d'aria intrappolate nella parete, che rotolano con la sfera ---- */
  for(int i=0;i<26;i++){ vec3 s=h3(vec3(float(i)*7.+3.,11.,5.)); vec3 c=vM*(onAxis(s)*mix(INNER,.975,s.y)); float R=.010+.034*pow(h3(s*91.).x,2.5);
    float tb=dot(c-n,r); vec3 o=(n+r*tb-c)/R; float l=length(o); if(l>1.2||tb<0.) continue; float a=smoothstep(1.05,.92,l)*.85;
    float hot=smoothstep(.42,.12,length(o-L*.52))+.55*smoothstep(.34,.1,length(o+L*.55)); col=mix(col,col*mix(1.35,.28,smoothstep(.5,.95,l)),a); col+=vec3(1.,1.,.94)*hot*a; }
#elif FINISH==1
  /* ---- Bolla: interferenza vera della pellicola, che cola verso il basso ---- */
  for(int i=0;i<2;i++){ vec3 p=i==0?n:bk, m=i==0?n:-bk; float c=max(dot(m,-V),.02);
    vec3 s=p*vec3(1.4,2.6,1.4)+vec3(0.,-uTime*.07,uTime*.05); s+=1.5*vec3(vn(s*1.3+uTime*.09),vn(s*1.2+7.),vn(s*1.4+13.-uTime*.08)); s+=.55*vec3(vn(s*2.7),vn(s*2.9+4.),vn(s*2.5+8.));
    float th=mix(430.,215.,smoothstep(-1.,1.05,p.y+.35*(vn(s*1.5)-.5)))+150.*(vn(s*2.1)-.5);
    vec3 film=evalIridescence(1.,1.33,c,th,vec3(.0004)); float lum=dot(film,vec3(.33)); film=max(mix(vec3(lum),film,1.6),0.);
    vec3 e=room(reflect(V,m),i==0?0.:1.); top+=film*(e*mix(1.5,3.2,smoothstep(.45,.9,b))+T*mix(.12,1.5,smoothstep(.42,.92,b)))*(i==0?1.:.55); }
  col*=1.-.30*smoothstep(.6,1.,b);
  F*=.55;
#elif FINISH==2
  /* ---- Galassia: veli di gas trasparenti su tutta la sfera, a due profondità, che rotolano con lei ---- */
  col*=vec3(.76,.68,.95);
  for(int j=1;j>=0;j--){ float D=j==0?.985:mix(INNER,1.,.2); vec3 o=OBJ(n+r*max(sphereIn(n,r,D),0.))*2.1+float(j)*5.;
    vec3 wp=vec3(fbm(o+uTime*.04),fbm(o+7.),fbm(o+13.-uTime*.03))-.5; float gas=fbm(o*vec3(1.2,2.,1.2)+wp*3.6), fine=fbm(o*4.4+wp*5.);
    float cloud=smoothstep(.40,.72,gas)*(.25+1.3*fine), hot=pow(smoothstep(.50,.80,gas),2.)*fine*1.6;
    vec3 hue=mix(vec3(.05,.24,1.),vec3(.50,.05,1.),smoothstep(.36,.60,wp.z+.5)); hue=mix(hue,vec3(1.,.08,.50),smoothstep(.46,.62,wp.y+.5)*.9);
    /* Velo: copre al massimo un quarto di quello che c'è sotto, il resto è luce aggiunta */
    col=col*(1.-.20*clamp(cloud,0.,1.))+(hue*cloud*.42+mix(vec3(1.,.45,.78),vec3(.5,.78,1.),smoothstep(.4,.6,wp.x+.5))*hot*.42)*(j==0?1.:.75); }
  /* Stelle: tre strati, tante piccole e poche grandi; ognuna ha il suo colore e il suo respiro */
  for(int j=0;j<3;j++){ float D=j==0?.985:j==1?.96:INNER+.01, fr=j==0?9.:j==1?15.:23.; vec3 p=OBJ(n+r*max(sphereIn(n,r,D),0.))*fr+float(j)*11.; vec3 id=floor(p), h=h3(id+2.), h2=h3(id+31.);
    float d=length(fract(p)-(.3+.4*h)), px=fwidth(b)*fr, sz=max(mix(.05,.12,h2.x*h2.x),px*.75); float pt=exp(-d*d/(sz*sz))*min(1.,.0064/(sz*sz))+.10*exp(-d*7.)*step(.8,h2.x);
    col+=mix(vec3(1.,.72,.52),vec3(.66,.80,1.),h2.y)*pt*step(mix(.55,.84,smoothstep(.05,.25,px)),h2.z)*(.7+1.5*h2.x+1.6*pow(.5+.5*sin(uTime*(.7+1.6*h.x)+h.y*40.),10.))*1.3; }
  /* Poche stelle maggiori con i raggi a croce, come nelle foto dei telescopi */
  for(int i=0;i<9;i++){ vec3 h=h3(vec3(float(i)*5.+2.,19.,8.)); vec3 c=vM*onAxis(h)*.96; if(dot(c,C)<.05) continue; vec3 dv=n+r*.03-c; vec2 u=abs(vec2(dot(dv,X),dot(dv,Y))); float l2=dot(u,u), tw=.45+.55*pow(.5+.5*sin(uTime*.9+h.x*30.),3.);
    col+=mix(vec3(1.,.80,.92),vec3(.74,.88,1.),h.z)*tw*smoothstep(.40,.62,length(vec2(dot(c,X),dot(c,Y))))*(exp(-l2*2600.)*2.2+exp(-l2*160.)*.16+.00042/(u.x*u.y*7.+.00042)*exp(-l2*150.)*1.1); }
  top+=mix(vec3(.45,.16,1.),vec3(.25,.55,1.),.5+.5*dot(n,L))*pow(clamp(b,0.,1.),12.)*.38;
#elif FINISH==3
  /* ---- Oro vivo: la stessa luce del Mitico in versione miele, con scaglie d'oro sospese su tutta la sfera ---- */
  /* Prima si spegne un po' il verde dell'acqua, altrimenti l'oro diventa verdino */
  col=mix(col,dot(col,vec3(.30,.55,.15))*vec3(1.45,.92,.26),.46*(1.-ring));
  flow(col,F,n,OBJ(n),b,ring,vec3(1.45,.62,.02),vec3(1.60,1.0,.07),vec3(1.40,.36,.02),vec3(1.9,1.25,.34),vec3(.26,.17,.07),1.);
  for(int j=1;j>=0;j--){ float R=j==0?.985:mix(INNER,1.,.2), fr=j==0?21.:15.; vec3 p=OBJ(n+r*max(sphereIn(n,r,R),0.)), x=p*fr+float(j)*9.; x+=.5*(vec3(vn(p*17.),vn(p*17.+5.),vn(p*17.+9.))-.5);
    vec4 ce=cells(x); vec3 h=h3(ce.xyz+3.); float leaf=smoothstep(.0,clamp(fwidth(b)*fr,.02,.2)+.03,ce.w-.20-.26*vn(p*52.))*step(.74,h.x);
    vec3 fn=normalize(vM*normalize(normalize(p)+1.05*(h3(ce.xyz+8.)-.5)+.75*(vec3(vn(p*44.),vn(p*44.+3.),vn(p*44.+6.))-.5))); if(dot(fn,-V)<0.) fn=reflect(fn,V);
    float m=dot(room(reflect(V,fn),3.),vec3(.33)); vec3 gold=mix(vec3(.50,.235,.022),vec3(1.12,.70,.15),smoothstep(.28,.85,m))+vec3(1.,.80,.40)*min(max(m-.85,0.)*.7,1.8)+vec3(1.,.82,.45)*pow(max(dot(reflect(V,fn),L),0.),24.)*2.2;
    /* Ogni tanto una scaglia prende in pieno la lampada */
    float gl=pow(.5+.5*sin(uTime*(.5+.7*h.y)+h.z*50.+dot(vM[0],C)*6.),24.); col=mix(col,gold*(j==0?1.:.7)+vec3(1.,.86,.50)*gl*2.2,leaf*(j==0?.95:.7)); }
  /* Polvere d'oro */
  for(int j=0;j<2;j++){ float fr=j==0?10.:18.; vec3 p=OBJ(n)*fr+float(j)*9.+vec3(0.,-uTime*.12,0.); vec3 id=floor(p), h=h3(id+4.), h2=h3(id+23.); float d=length(fract(p)-(.3+.4*h)), sz=max(.05+.05*h2.x,fwidth(b)*fr*.75);
    col+=mix(vec3(1.,.66,.20),vec3(1.,.90,.60),h2.y)*(exp(-d*d/(sz*sz))*min(1.,.0064/(sz*sz))+.08*exp(-d*8.))*step(.48,h.z)*(.5+3.2*pow(.5+.5*sin(uTime*(.8+h.x*1.5)+h.y*40.),6.)); }
#elif FINISH==4
  /* ---- Fuoco dicroico: il vetro filtra la luce, non la copre. Rubino, oro e magenta scorrono verso l'alto su tutta la sfera ---- */
  flow(col,F,n,OBJ(n),b,ring,vec3(1.,.02,.045),vec3(1.,.30,.03),vec3(.86,.015,.42),vec3(1.,.50,.12),vec3(.16,.10,.12),1.);
  /* Braci che salgono */
  for(int j=0;j<2;j++){ float fr=j==0?8.:14.; vec3 p=OBJ(n)*fr+float(j)*9.; p+=vec3(sin(uTime*.4+p.y),-uTime*.35,cos(uTime*.3+p.x))*.6; vec3 id=floor(p), h=h3(id+4.), h2=h3(id+23.); float d=length(fract(p)-(.3+.4*h)), px=fwidth(b)*fr, sz=max(.05+.05*h2.x,px*.75);
    col+=mix(vec3(1.,.42,.12),vec3(1.,.82,.46),h2.y)*(exp(-d*d/(sz*sz))*min(1.,.0064/(sz*sz))+.12*exp(-d*8.))*step(.50,h.z)*(.7+3.4*pow(.5+.5*sin(uTime*(.8+h.x*1.5)+h.y*40.),4.)); }
  top+=vec3(1.,.05,.05)*pow(clamp(b,0.,1.),16.)*.12;
#endif

  /* La luce attraversa la sfera e si raccoglie nel bordo opposto alla lampada */
  col+=mix(T,vec3(1.,.97,.9),.5)*(pow(opp,9.)*smoothstep(0.,.30,rk)*smoothstep(1.,.5,rk)*1.7*ring+pow(opp,3.)*smoothstep(.12,0.,1.-dq)*(1.-ring)*.30)*WALL;
  col=col*(1.-F)+room(reflect(V,N),0.)*F*1.25+top;

  /* Lampo a stella, uguale per tutti: è la firma della famiglia */
  vec3 hp=normalize(L-normalize(vCen-cameraPosition)); vec2 g2=abs((n-hp).xy); float tw=pow(max(0.,sin(uTime*.7+vCen.x*2.3+vCen.y*3.1+vCen.z*1.7)),22.);
  col+=vec3(1.,.99,.95)*tw*(1.4*.0008/(g2.x*g2.y*9.+.0008)*exp(-dot(g2,g2)*14.)+.6*exp(-dot(g2,g2)*300.));
  return col*mix(1.,mix(.5,1.,marbleShadow),smoothstep(.05,.45,dot(n,L)));
}
`

/** density: quanto il colore riempie il vetro. glow: luce raccolta. reach: da dove parte la lavorazione (0 centro, 1 bordo). wall: peso del bordo. */
const TUNE: Record<Rarity, [density: string, glow: string, reach: string, wall: string]> = {
  comune: ['1.6', '.05', '.80', '.5'],
  raro: ['.16', '.05', '.70', '.35'],
  epico: ['2.2', '.05', '.54', '.7'],
  leggendario: ['1.7', '.04', '.60', '.75'],
  mitico: ['1.9', '.03', '.58', '.8'],
}

export function rarityMaterial(rarity: Rarity, view: WorldView, sh: OrbShared) {
  const s = SHELLS[rarity], [DENSITY, GLOW, REACH, WALL] = TUNE[rarity]
  return shellMaterial(view, sh, s.tint, BODY, { FINISH: s.finish, INNER: s.inner, DENSITY, GLOW, REACH, WALL, CLEAR: rarity === 'comune' ? '.12' : rarity === 'mitico' ? '.18' : '.3', FRONT: rarity === 'comune' ? '.15' : '.42', FILTER: rarity === 'mitico' ? '.32' : '.52' })
}

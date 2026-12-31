import type * as THREE from 'three'
import type { SphereId } from '../data'
import type { World } from './world'
import { createCampetto } from './campetto'
import { createOnsen } from './onsen'
import { createPista } from './pista'
import { createPrato } from './prato'
import { createVicolo } from './vicolo'
import { createFondale } from './fondale'
import { createRadura } from './radura'
import { createStagno } from './stagno'
import { createRuscello } from './ruscello'
import { createNeve } from './neve'
import { createTetti } from './tetti'
import { createNuvole } from './nuvole'

/** Il mondo di ogni mascotte. */
export const MONDI: Record<SphereId, (env: THREE.Texture, studio?: boolean) => World> = {
  basket: createCampetto, arancia: createOnsen, tennis: createPrato, disco: createPista, baseball: createVicolo, spiaggia: createFondale, calcio: createRadura, biglia: createStagno, biliardo: createRuscello, natale: createNeve, luna: createTetti, terra: createNuvole,
}

/** Cima della figura in raggi del mondo (orecchie, cappello, corona): decide l'inquadratura nella capsula. */
export const CIMA: Record<SphereId, number> = { basket: 0.62, arancia: 0.55, tennis: 0.55, disco: 0.66, baseball: 0.55, spiaggia: 0.55, calcio: 0.55, biglia: 0.55, biliardo: 0.55, natale: 0.55, luna: 0.55, terra: 0.55 }

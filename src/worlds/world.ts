import type * as THREE from 'three'

/** focus: distanza a fuoco; oltre, il fondo si sfoca come in una foto ravvicinata. distance: da dove si guarda; più vicino, più profondità. */
export interface World { scene: THREE.Scene; update: (t: number) => void; ready?: Promise<unknown>; focus?: number; distance?: number; /** Mondi fotografati: quanto può girare la vista, in radianti. */ turn?: number; tilt?: number }

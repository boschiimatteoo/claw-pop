import type { Rarity } from './data'

/** Misure della pagina, in unità della scena: lo schermo è alto 10. */
export interface Strada {
  /** Raggio di una capsula comune; le più rare crescono fino al 15%. */
  raggio: number
  /** Spazio tra il vetro davanti e il fondo. */
  fondo: number
  console: number
  gancio: number
}
export const STRADA: Strada = { raggio: 1.34, fondo: 3.7, console: 0.72, gancio: 1.18 }
export const CRESCE: Record<Rarity, number> = { comune: 1, raro: 1.03, epico: 1.06, leggendario: 1.1, mitico: 1.15 }
/** Schermo in piedi: tre capsule per fila e la console larga quanto lo schermo. halfW: mezza larghezza in unità della scena. */
export function inVerticale(s: Strada, halfW: number): Strada {
  const raggio = Math.min(s.raggio, halfW / 3.18)
  return { ...s, raggio, fondo: raggio * 2.76, gancio: (s.gancio * raggio) / s.raggio, console: (halfW * 2) / 9.2 }
}

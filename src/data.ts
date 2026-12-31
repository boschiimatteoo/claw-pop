
export type Rarity = 'comune' | 'raro' | 'epico' | 'leggendario' | 'mitico'

/** level guida quantità, durata e forza di ogni effetto della rivelazione. */
export const RARITY: Record<Rarity, { label: string; color: string; level: number }> = {
  comune: { label: 'Comune', color: '#7ED321', level: 1 },
  raro: { label: 'Raro', color: '#00C2E8', level: 2 },
  epico: { label: 'Epico', color: '#8B3DFF', level: 3 },
  leggendario: { label: 'Leggendario!', color: '#FFD60A', level: 4 },
  mitico: { label: 'Mitico!', color: '#FF2E3B', level: 5 },
}

/** Le esplosioni sono sempre multicolore. */
export const SPARKS = ['#7ED321', '#00C2E8', '#8B3DFF', '#FFD60A', '#FF2E3B', '#F0249A', '#FF7A1A', '#FFFFFF']

/** Sfondi della rivelazione, vedi il fragment shader in stage.ts. */
export const enum Scene { Rays, Warp, Waves, Tiles, Stars, Snow }

export type SphereId =
  | 'tennis' | 'basket' | 'arancia' | 'baseball' | 'calcio' | 'biliardo'
  | 'spiaggia' | 'biglia' | 'natale' | 'terra' | 'luna' | 'disco'

export interface Item {
  id: SphereId
  rarity: Rarity
  name: string
  line: string
  scene: Scene
  colors: [string, string, string]
}

export const ITEMS: Item[] = [
  { id: 'tennis', rarity: 'comune', name: 'Rimba', scene: Scene.Rays, colors: ['#127A3A', '#1C9A4C', '#C9F27A'],
    line: 'Cucciolo pasticcione. La pallina la riporta sempre, quasi sempre quella giusta.' },
  { id: 'basket', rarity: 'comune', name: 'Dunk', scene: Scene.Rays, colors: ['#C4122B', '#DE2A40', '#FFE9E4'],
    line: 'Coniglio spericolato. Salta così in alto che il canestro lo guarda da sopra.' },
  { id: 'arancia', rarity: 'comune', name: 'Yuzu', scene: Scene.Waves, colors: ['#E2571A', '#F47A2C', '#FFE3B8'],
    line: "Capibara serafico. Tiene un'arancia in testa da tre anni e non è mai caduta." },
  { id: 'baseball', rarity: 'comune', name: 'Rocco', scene: Scene.Tiles, colors: ['#3A3F4A', '#4C525F', '#F4F1E8'],
    line: 'Procione svelto. In campo ruba le basi, fuori ruba le merende.' },
  { id: 'calcio', rarity: 'raro', name: 'Finta', scene: Scene.Rays, colors: ['#143BB8', '#1F52DC', '#CFE2FF'],
    line: 'Volpe furbetta. Ti guarda a destra e passa a sinistra.' },
  { id: 'biliardo', rarity: 'raro', name: 'Otto', scene: Scene.Tiles, colors: ['#23233A', '#33335A', '#F4F1E8'],
    line: "Panda paziente. Aspetta l'ultima buca per vincere tutta la partita." },
  { id: 'spiaggia', rarity: 'raro', name: 'Splash', scene: Scene.Waves, colors: ['#28A9D6', '#5CC7E8', '#FFE08A'],
    line: 'Pinguino goffo. È partito in vacanza e ha scoperto di non amare il freddo.' },
  { id: 'biglia', rarity: 'epico', name: 'Glu', scene: Scene.Warp, colors: ['#4B2A9B', '#6B3FD0', '#5FE0C0'],
    line: 'Rana ipnotica. Ha ingoiato una biglia e adesso vede tutto a spirale.' },
  { id: 'natale', rarity: 'epico', name: 'Brina', scene: Scene.Snow, colors: ['#0E5A3A', '#167549', '#BDF2CE'],
    line: 'Renna festaiola. Per lei è il 25 dicembre, qualsiasi giorno sia.' },
  { id: 'terra', rarity: 'leggendario', name: 'Atlante', scene: Scene.Stars, colors: ['#14123A', '#2A2170', '#F0A0E0'],
    line: 'Tartaruga antichissima. Porta il mondo sul guscio e non si è mai lamentata.' },
  { id: 'luna', rarity: 'leggendario', name: 'Selene', scene: Scene.Stars, colors: ['#8A4B08', '#B76A10', '#FFE08A'],
    line: 'Gatta pigra. Dorme sul lato nascosto, così nessuno la sveglia.' },
  { id: 'disco', rarity: 'mitico', name: 'Re Riflesso', scene: Scene.Tiles, colors: ['#7A1FA8', '#E0268F', '#FFD60A'],
    line: 'Leone della pista. Quando entra lui, la festa comincia davvero.' },
]

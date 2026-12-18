import type { PartInfo } from './components/catalog'
import type { VehicleView } from './components/vehicle-systems'
import { gears, type GearId } from './kinematics/transmission'
import type { Lesson } from './lessons'
import type { CylinderId } from './specifications/b4d'
import { fuelLabels, type Fuel } from './telemetry/performance'
import type { CameraView, Mode, SceneOptions } from '../scene/view'

export type ExplorationLevel = 'car' | 'engine' | 'cylinder'

export const levelMeta: Record<ExplorationLevel, { short: string, scale: string, title: string, hint: string }> = {
  car: {
    short: '1 · Carro',
    scale: 'Macro',
    title: 'Carro inteiro',
    hint: 'Cofre, tanque, escapamento e transmissão',
  },
  engine: {
    short: '2 · Motor',
    scale: 'Médio',
    title: 'Motor 3 cilindros',
    hint: 'Bloco B4D, sincronismo, corte e remoção de carcaça',
  },
  cylinder: {
    short: '3 · Cilindro',
    scale: 'Micro',
    title: 'Dentro do cilindro',
    hint: 'Válvulas, injeção flex (gasolina/etanol), centelha, fumaça e peças',
  },
}

export function resolveExplorationLevel(options: SceneOptions): ExplorationLevel {
  if (options.vehicleScope) return 'car'
  if (options.didactic || ['injection', 'combustion', 'flow', 'isolated'].includes(options.mode)) {
    return 'cylinder'
  }
  return 'engine'
}

export type StoryChapterId =
  | 'car-overview'
  | 'electrical'
  | 'fuel-path'
  | 'engine-internals'
  | 'cylinder-intake-spark'
  | 'cylinder-oil-exhaust'
  | 'transmission'
  | 'full-drive'

export type StoryTarget = {
  mode: Mode
  vehicleScope: boolean
  vehicleView: VehicleView
  camera: CameraView
  selected: string
  cylinder?: CylinderId
  oilHighlight?: boolean
  didactic?: boolean
  stripHousing?: boolean
  runEngine?: boolean
  guide?: Lesson
}

export type StoryChapter = {
  id: StoryChapterId
  number: number
  level: ExplorationLevel
  shortTitle: string
  title: string
  narrative: string
  nextBridge: string
  deepGuide?: { lesson: Lesson, label: string }
  target: StoryTarget
}

export const storyChapters: readonly StoryChapter[] = [
  {
    id: 'car-overview',
    number: 1,
    level: 'car',
    shortTitle: '1. O carro todo',
    title: 'Visão geral: onde cada sistema fica no Sandero 1.0 SCe',
    narrative:
      'Começamos pelo macro (convenção automotiva: LE = lado motorista, LD = lado passageiro; de frente para o capô, os lados invertem): o motor 3 cilindros fica na dianteira com bateria, filtro de ar e câmbio no LE (motorista), reservatórios no LD (passageiro) e tanque de 50 L e escapamento sob o assoalho.',
    nextBridge: 'Próximo passo: dar a partida elétrica pela bateria de 12 V.',
    target: {
      mode: 'assembly',
      vehicleScope: true,
      vehicleView: 'overview',
      camera: 'vehicle',
      selected: 'radiator',
    },
  },
  {
    id: 'electrical',
    number: 2,
    level: 'car',
    shortTitle: '2. Partida 12 V',
    title: 'Da chave ao arranque: acordando o motor',
    narrative:
      'A bateria de 12 V (no LE — lado motorista; à direita de quem olha de frente para o capô) envia corrente ao motor de partida. O pinhão engrena no volante do motor e inicia o giro do virabrequim.',
    nextBridge: 'Próximo passo: trazer combustível pressurizado (gasolina ou etanol) do tanque até os injetores.',
    target: {
      mode: 'xray',
      vehicleScope: true,
      vehicleView: 'electrical',
      camera: 'vehicle',
      selected: 'battery',
      runEngine: true,
    },
  },
  {
    id: 'fuel-path',
    number: 3,
    level: 'car',
    shortTitle: '3. Combustível e ar',
    title: 'Do tanque de 50 L até a flauta dos injetores',
    narrative:
      'A bomba elétrica envia combustível (gasolina ou etanol) pelo tubo dourado até a flauta sobre o motor, enquanto o ar filtrado entra pelo LE (lado motorista) em direção ao coletor de admissão.',
    nextBridge: 'Próximo passo: aproximar para o motor sem carcaça e ver as peças internas em movimento.',
    target: {
      mode: 'xray',
      vehicleScope: true,
      vehicleView: 'fuel',
      camera: 'vehicle',
      selected: 'fuelPump',
      runEngine: true,
    },
  },
  {
    id: 'engine-internals',
    number: 4,
    level: 'engine',
    shortTitle: '4. Motor por dentro',
    title: 'Sem carcaça: só as peças que realmente se movem',
    narrative:
      'Removendo o bloco e as tampas, vemos o coração do B4D HS: virabrequim girando os 3 pistões defasados em 120°, corrente acionando os 2 comandos DOHC e as 12 válvulas abrindo em sincronismo.',
    nextBridge: 'Próximo passo: entrar no micro — dentro do Cilindro 1 para ver válvulas e centelha.',
    target: {
      mode: 'cutaway',
      vehicleScope: false,
      vehicleView: 'overview',
      camera: 'studio',
      selected: 'piston-2',
      stripHousing: true,
      runEngine: true,
    },
  },
  {
    id: 'cylinder-intake-spark',
    number: 5,
    level: 'cylinder',
    shortTitle: '5. Admissão e queima',
    title: 'Dentro do cilindro: válvulas de admissão, combustível e centelha',
    narrative:
      'No corte didático 3D do Cilindro 1, a válvula de admissão abre para a entrada da mistura azul-ciano (ar + gasolina ou etanol), o pistão comprime a 12:1 e a vela dispara a centelha que gera a chama laranja.',
    nextBridge: 'Próximo passo: observar a lubrificação a óleo e a válvula de escape liberando a fumaça.',
    deepGuide: { lesson: 'cycle', label: 'Aprofundar: Ciclo de um cilindro' },
    target: {
      mode: 'cutaway',
      vehicleScope: false,
      vehicleView: 'overview',
      camera: 'studio',
      selected: 'piston-1',
      cylinder: 1,
      didactic: true,
      runEngine: true,
    },
  },
  {
    id: 'cylinder-oil-exhaust',
    number: 6,
    level: 'cylinder',
    shortTitle: '6. Óleo e fumaça',
    title: 'Lubrificação no cárter e saída dos gases pelo escape',
    narrative:
      'Enquanto o óleo dourado lubrifica mancais, biela e a parede do cilindro estritamente abaixo dos anéis, a válvula de escape se abre e conduz os gases quentes para fora do cabeçote.',
    nextBridge: 'Próximo passo: levar o giro do motor ao câmbio manual JH3 de 5 marchas e Ré.',
    target: {
      mode: 'cutaway',
      vehicleScope: false,
      vehicleView: 'overview',
      camera: 'studio',
      selected: 'oilpump',
      cylinder: 1,
      didactic: true,
      oilHighlight: true,
      runEngine: true,
    },
  },
  {
    id: 'transmission',
    number: 7,
    level: 'car',
    shortTitle: '7. Câmbio e Ré',
    title: 'Multiplicando torque: as 5 marchas e a 3ª engrenagem da Ré',
    narrative:
      'No LE (lado motorista) do motor, a embreagem acopla o volante ao câmbio JH3. De 1ª a 5ª atuam 2 engrenagens sincronizadas; na Ré entra uma 3ª engrenagem intermediária que inverte o giro das rodas.',
    nextBridge: 'Próximo passo: unir todos os sistemas do carro funcionando juntos em Raio X.',
    deepGuide: { lesson: 'gearbox', label: 'Aprofundar: Câmbio e marchas' },
    target: {
      mode: 'xray',
      vehicleScope: true,
      vehicleView: 'drivetrain',
      camera: 'vehicle',
      selected: 'transmission',
      runEngine: true,
    },
  },
  {
    id: 'full-drive',
    number: 8,
    level: 'car',
    shortTitle: '8. Tudo em movimento',
    title: 'Síntese completa: combustível vira fumaça no escape e giro nas rodas',
    narrative:
      'Em Raio X completo, acompanhe todo o percurso ao mesmo tempo: combustível flex vindo do tanque de 50 L, ar entrando na dianteira, arrefecimento no radiador e fumaça saindo pela ponteira traseira.',
    nextBridge: 'História concluída! Você pode rever qualquer capítulo ou clicar em Exploração livre.',
    deepGuide: { lesson: 'drive', label: 'Aprofundar: Da partida ao movimento' },
    target: {
      mode: 'xray',
      vehicleScope: true,
      vehicleView: 'overview',
      camera: 'vehicle',
      selected: 'axle',
      runEngine: true,
    },
  },
] as const

export function resolveStoryChapter(
  options: SceneOptions,
  guide?: { lesson: Lesson, index: number },
): StoryChapter {
  if (guide) {
    if (guide.lesson === 'cycle') return storyChapters[4]
    if (guide.lesson === 'gearbox') return storyChapters[6]
    if (guide.lesson === 'drive') {
      if (guide.index <= 1) return storyChapters[1]
      if (guide.index <= 3) return storyChapters[2]
      if (guide.index === 4) return storyChapters[4]
      if (guide.index <= 6) return storyChapters[5]
      if (guide.index === 7) return storyChapters[1]
      if (guide.index <= 9) return storyChapters[6]
      return storyChapters[7]
    }
  }
  if (options.didactic) {
    return options.oilHighlight ? storyChapters[5] : storyChapters[4]
  }
  if (options.mode === 'injection' || options.mode === 'combustion') return storyChapters[4]
  if (options.mode === 'flow') return storyChapters[5]
  if (options.vehicleScope) {
    switch (options.vehicleView) {
      case 'electrical':
        return storyChapters[1]
      case 'fuel':
      case 'intake':
        return storyChapters[2]
      case 'lubrication':
      case 'cooling':
      case 'exhaust':
        return storyChapters[5]
      case 'drivetrain':
        return storyChapters[6]
      case 'exterior':
      case 'washer':
        return storyChapters[0]
      case 'overview':
        return options.mode === 'xray' ? storyChapters[7] : storyChapters[0]
    }
  }
  return options.oilHighlight ? storyChapters[5] : storyChapters[3]
}

export function buildContextualStoryNote(params: {
  chapter: StoryChapter
  options: SceneOptions
  fuel: Fuel
  gear: GearId
  on: boolean
  paused: boolean
  activePart?: PartInfo
  guide?: { lesson: Lesson, index: number }
}): string {
  const { options, fuel, gear, on, paused, activePart } = params
  const fuelName = fuelLabels[fuel].toLowerCase()
  const runningState = !on ? 'Motor desligado' : paused ? 'Simulação pausada' : 'Motor em giro'

  if (options.vehicleScope && options.vehicleView === 'drivetrain') {
    const spec = gears[gear]
    return `${runningState} (${fuelName}) · Câmbio em ${spec.label}: ${spec.summary}`
  }
  if (options.vehicleScope && options.vehicleView === 'fuel') {
    return `${runningState} (${fuelName}) · Combustível (${fuelName}) fluindo do tanque de 50 L até a flauta dos 3 injetores.`
  }
  if (options.stripHousing) {
    return `${runningState} (${fuelName}) · Carcaças ocultas para destacar apenas as peças internas em movimento.`
  }
  if (activePart) {
    return `${runningState} (${fuelName}) · Em foco: ${activePart.name}.`
  }
  return `${runningState} (${fuelName}).`
}

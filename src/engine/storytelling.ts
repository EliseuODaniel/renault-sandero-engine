import type { PartInfo } from './components/catalog'
import type { VehicleView } from './components/vehicle-systems'
import { gears, type GearId } from './kinematics/transmission'
import type { Lesson } from './lessons'
import type { CylinderId } from './specifications/b4d'
import { fuelLabels, type Fuel } from './telemetry/performance'
import type { CameraView, Mode, SceneOptions } from '../scene/view'

export type StoryChapterId =
  | 'architecture'
  | 'electrical'
  | 'fuel-intake'
  | 'combustion'
  | 'vital-fluids'
  | 'exhaust-flow'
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
  runEngine?: boolean
  guide?: Lesson
}

export type StoryChapter = {
  id: StoryChapterId
  number: number
  shortTitle: string
  title: string
  narrative: string
  cue: string
  nextBridge: string
  target: StoryTarget
}

export const storyChapters: readonly StoryChapter[] = [
  {
    id: 'architecture',
    number: 1,
    shortTitle: '1. Arquitetura',
    title: 'Onde tudo começa: o três-cilindros 1.0 SCe',
    narrative:
      'O motor Renault B4D HS de 999 cm³ combina 3 cilindros em linha, cabeçote DOHC de 12 válvulas com duplo variador de fase (VVT) no lado esquerdo (passageiro) e volante acoplado à transmissão no lado direito (motorista).',
    cue: 'Gire o corte técnico, alterne para Vista explodida ou clique em qualquer peça para ver sua função mecânica.',
    nextBridge: 'Próximo passo: dar partida elétrica com a bateria 12 V e o motor de arranque.',
    target: {
      mode: 'cutaway',
      vehicleScope: false,
      vehicleView: 'overview',
      camera: 'studio',
      selected: 'piston-2',
    },
  },
  {
    id: 'electrical',
    number: 2,
    shortTitle: '2. Partida 12 V',
    title: 'Da bateria ao arranque: acordando o virabrequim',
    narrative:
      'Ao acionar a ignição, a bateria 12 V (à direita do cofre) envia corrente pelos cabos principais ao motor de partida. O pinhão avança sobre a cremalheira do volante e tira o virabrequim da inércia.',
    cue: 'Observe no cofre a bateria e a ECU à direita e a rota elétrica até o arranque e o alternador.',
    nextBridge: 'Próximo passo: alimentar os cilindros com gasolina pressurizada do tanque e ar filtrado.',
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
    id: 'fuel-intake',
    number: 3,
    shortTitle: '3. Gasolina e ar',
    title: 'Do tanque à flauta: gasolina pressurizada e ar filtrado',
    narrative:
      'A bomba elétrica no tanque traseiro de 50 L envia gasolina pelo filtro até a flauta dos 3 injetores, enquanto o ar entra pela caixa de ar à direita, passa pelo corpo de borboleta e encontra o jato pulverizado no duto.',
    cue: 'Acompanhe o pulso dourado do injetor no duto antes da abertura das duas válvulas de admissão.',
    nextBridge: 'Próximo passo: comprimir a mistura ar-gasolina a 12:1 e disparar a centelha da vela.',
    target: {
      mode: 'injection',
      vehicleScope: false,
      vehicleView: 'overview',
      camera: 'fuel',
      selected: 'injector-1',
      cylinder: 1,
    },
  },
  {
    id: 'combustion',
    number: 4,
    shortTitle: '4. Ciclo e ignição',
    title: 'Dentro do cilindro: compressão 12:1, centelha e expansão',
    narrative:
      'Com as válvulas fechadas, o pistão comprime a mistura de gasolina e ar. Perto do ponto morto superior, a vela dispara a centelha na sequência 1–2–3 e a frente de chama empurra o pistão gerando trabalho.',
    cue: 'Percorra os 4 tempos em câmera lenta ou congele a centelha e a frente de chama na câmara.',
    nextBridge: 'Próximo passo: proteger o motor em giro com óleo sob pressão e controle térmico.',
    target: {
      mode: 'combustion',
      vehicleScope: false,
      vehicleView: 'overview',
      camera: 'chamber',
      selected: 'plug-1',
      cylinder: 1,
      guide: 'cycle',
    },
  },
  {
    id: 'vital-fluids',
    number: 5,
    shortTitle: '5. Óleo e calor',
    title: 'Sobrevivência mecânica: lubrificação e arrefecimento',
    narrative:
      'Com a combustão ativa, o pescador aspira óleo do cárter e a bomba distribui pressão aos mancais, comandos e corrente. Em paralelo, o líquido de arrefecimento retira calor do bloco e o dissipa no radiador.',
    cue: 'Alterne as etapas do circuito de óleo (aspiração azul, pressão âmbar e retorno verde) e veja o trocador de calor.',
    nextBridge: 'Próximo passo: acompanhar a onda sonora e os gases queimados até a ponteira do escapamento.',
    target: {
      mode: 'xray',
      vehicleScope: true,
      vehicleView: 'lubrication',
      camera: 'studio',
      selected: 'oilpump',
      oilHighlight: true,
      runEngine: true,
    },
  },
  {
    id: 'exhaust-flow',
    number: 6,
    shortTitle: '6. Som e escape',
    title: 'Do coletor integrado à fumaça na ponteira traseira',
    narrative:
      'Antes do fim da descida, as válvulas de escape abrem e liberam o pulso acústico pelo coletor integrado ao cabeçote. Os gases atravessam o catalisador e os silenciosos até sair como fumaça pela ponteira.',
    cue: 'Ouça em 0,01× a diferença entre o som da queima no topo e o pulso de abertura do escape.',
    nextBridge: 'Próximo passo: levar o torque do volante ao câmbio manual JH3 de 5 marchas e Ré.',
    target: {
      mode: 'flow',
      vehicleScope: false,
      vehicleView: 'overview',
      camera: 'exhaust',
      selected: 'exhaust-1',
      cylinder: 1,
      runEngine: true,
    },
  },
  {
    id: 'transmission',
    number: 7,
    shortTitle: '7. Câmbio e Ré',
    title: 'Multiplicando força: as 5 marchas do JH3 e a inversão da Ré',
    narrative:
      'À direita do motor, a embreagem acopla o volante ao eixo primário do câmbio JH3. As luvas sincronizadoras engatam de 1ª a 5ª com 2 engrenagens em contato, enquanto a Ré insere uma 3ª engrenagem intermediária para girar as rodas para trás.',
    cue: 'Troque as marchas no seletor em H (1ª a 5ª, Neutro e Ré) ou abra o guia detalhado do câmbio.',
    nextBridge: 'Próximo passo: unir partida, fluxo de gasolina, fumaça no escape e tração nas rodas em Raio X.',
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
    shortTitle: '8. Movimento total',
    title: 'Do cofre às rodas: todos os sistemas em sintonia',
    narrative:
      'Na visão completa em Raio X, a gasolina flui do tanque de 50 L ao motor, a combustão gira o virabrequim, o alternador recarrega a bateria, a fumaça deixa a ponteira traseira e o diferencial traciona os semieixos.',
    cue: 'Acompanhe as 11 etapas animadas da partida ao movimento ou explore todos os fluxos 3D do carro.',
    nextBridge: 'Jornada completa: volte a qualquer capítulo ou ajuste sincronismo, RPM e gráficos de potência.',
    target: {
      mode: 'xray',
      vehicleScope: true,
      vehicleView: 'overview',
      camera: 'vehicle',
      selected: 'axle',
      guide: 'drive',
      runEngine: true,
    },
  },
] as const

export function resolveStoryChapter(
  options: SceneOptions,
  guide?: { lesson: Lesson, index: number },
): StoryChapter {
  if (guide) {
    if (guide.lesson === 'cycle') return storyChapters[3]
    if (guide.lesson === 'gearbox') return storyChapters[6]
    if (guide.lesson === 'drive') {
      if (guide.index <= 1) return storyChapters[1]
      if (guide.index <= 3) return storyChapters[2]
      if (guide.index === 4) return storyChapters[3]
      if (guide.index <= 6) return storyChapters[4]
      if (guide.index === 7) return storyChapters[1]
      if (guide.index <= 9) return storyChapters[6]
      return storyChapters[7]
    }
  }
  if (options.mode === 'injection') return storyChapters[2]
  if (options.mode === 'combustion') return storyChapters[3]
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
        return storyChapters[4]
      case 'exhaust':
        return storyChapters[5]
      case 'drivetrain':
        return storyChapters[6]
      case 'overview':
        return storyChapters[7]
    }
  }
  return options.oilHighlight ? storyChapters[4] : storyChapters[0]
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
  const { options, fuel, gear, on, paused, activePart, guide } = params
  const fuelName = fuelLabels[fuel].toLowerCase()
  const runningState = !on ? 'Com o motor desligado' : paused ? 'Com a simulação pausada' : 'Com o motor em giro'

  if (guide) {
    if (guide.lesson === 'cycle') {
      return `Guia ativo no Cilindro ${options.cylinder} com ${fuelName}: acompanhe cada fase do ciclo Otto até avançar para a história completa do carro.`
    }
    if (guide.lesson === 'gearbox') {
      return `Guia ativo na transmissão JH3: veja como as luvas sincronizadoras e a 3ª engrenagem da Ré transformam o torque da queima de ${fuelName} em rotação nos semieixos.`
    }
    return `Guia ativo pelo cofre e assoalho: siga a cadeia física desde a bateria 12 V e a queima de ${fuelName} até o movimento nas rodas.`
  }

  if (options.vehicleScope) {
    if (options.vehicleView === 'drivetrain') {
      const spec = gears[gear]
      return `${runningState} usando ${fuelName}, o câmbio JH3 está em ${spec.label}: ${spec.summary}`
    }
    if (options.vehicleView === 'fuel') {
      return `${runningState}, o circuito de alimentação bombeia ${fuelName} do tanque traseiro de 50 L (bocal à esquerda) pela linha até a flauta e os 3 injetores.`
    }
    if (options.vehicleView === 'exhaust') {
      return `${runningState}, os gases resultantes da queima de ${fuelName} saem do coletor integrado ao cabeçote, passam pelo catalisador e formam a fumaça na ponteira traseira.`
    }
    if (options.vehicleView === 'overview') {
      return `${runningState} em visão completa do veículo: acompanhe o fluxo dourado de ${fuelName} vindo do tanque, o ar azul entrando à direita e a fumaça saindo pelo escapamento.`
    }
  }

  if (activePart) {
    return `${runningState} (${fuelName} selecionado): em foco "${activePart.name}" — ${activePart.role}`
  }

  return params.chapter.cue
}

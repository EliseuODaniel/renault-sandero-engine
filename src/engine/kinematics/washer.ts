export type WasherCommand = 'off' | 'front' | 'rear'
export type WasherFault = 'none' | 'fuse' | 'connector' | 'motor' | 'diverter' | 'nozzles'

export type WasherFaultGuide = {
  id: WasherFault
  short: string
  callout: string
  title: string
  symptom: string
  makesSound: boolean
  howToTest: string
  howToFix: string
  faultPart: 'washerFuse' | 'washerPump' | 'washerNozzles' | 'none'
}

export const washerFaultOrder: readonly WasherFault[] = [
  'none',
  'fuse',
  'connector',
  'motor',
  'diverter',
  'nozzles',
]

export const washerFaults: Record<WasherFault, WasherFaultGuide> = {
  none: {
    id: 'none',
    short: 'Funcionando',
    callout: '',
    title: 'Sistema normal (12 V e hidráulica livres)',
    symptom: 'Ao puxar a alavanca, ouve-se o zumbido da bomba e os dois jatos atingem o para-brisa com força.',
    makesSound: true,
    howToTest: 'Alterne entre Para-brisa e Vidro traseiro para ver a inversão de polaridade e o pistão da válvula desviadora mudar de lado.',
    howToFix: 'Use água limpa com aditivo para lavador (evite detergente comum ou água calcária, que incham a borrachinha da válvula desviadora).',
    faultPart: 'none',
  },
  fuse: {
    id: 'fuse',
    short: '1. Fusível F17/F25',
    callout: 'Fusível F17 / F25 queimado',
    title: 'Fusível F17 / F25 (15 A azul) queimado',
    symptom: 'Silêncio total ao acionar a alavanca (nem frente nem trás fazem barulho). Dica rápida: no Sandero II 2018 (B52), o fusível F17 / F25 (15 A, conforme lote/chicote) também pode proteger a luz de ré — confirme o pictograma no verso da tampa do painel.',
    makesSound: false,
    howToTest: 'Engate a ré com a ignição ligada e veja se a luz de ré acende. Abra a tampa da caixa de fusíveis na lateral esquerda do painel (porta do motorista), confirme o pictograma no verso da tampa do painel e inspecione o fusível F17 / F25 de 15 A (azul).',
    howToFix: 'Substitua por outro fusível lâmina de 15 A (nunca coloque amperagem maior). Se queimar de novo na hora, o motor da bomba está em curto e precisa ser trocado.',
    faultPart: 'washerFuse',
  },
  connector: {
    id: 'connector',
    short: '2. Conector 12 V',
    callout: 'Conector 12 V oxidado',
    title: 'Conector 2 pinos oxidado ou fio rompido',
    symptom: 'Silêncio total na bomba, mas o fusível F17 / F25 (15 A) está bom e a luz de ré funciona normalmente.',
    makesSound: false,
    howToTest: 'Acesse a bomba sob a churrasqueira (lado do passageiro / parabarro direito), solte o plugue de 2 pinos e meça com multímetro ou lâmpada de teste enquanto alguém puxa a alavanca (deve dar ~12 V).',
    howToFix: 'Aplique limpa-contato nos terminais do plugue e da bomba, raspe o zinabre/oxidação verde com lixa fina e reconecte firme. Se não chegar 12 V com fusível bom, verifique o fio sob a churrasqueira ou a chave de seta.',
    faultPart: 'washerPump',
  },
  motor: {
    id: 'motor',
    short: '3. Motor travado',
    callout: 'Motor da bomba travado',
    title: 'Motor elétrico da bomba travado ou queimado',
    symptom: 'Chega 12 V no conector ao puxar a alavanca, mas a bomba não gira (silêncio total ou apenas um clique seco).',
    makesSound: false,
    howToTest: 'Com a bomba fora do reservatório, aplique 12 V direto nos 2 pinos (bateria ou fonte 12 V). Se não girar ou travar com faísca forte, o induzido oxidou por infiltração no retentor interno.',
    howToFix: 'A bomba do Sandero 2018 é apenas encaixada sob pressão na bucha de borracha do reservatório (sem parafusos): puxe-a para cima, limpe a peneirinha da borracha e encaixe uma bomba bidirecional nova (2 saídas).',
    faultPart: 'washerPump',
  },
  diverter: {
    id: 'diverter',
    short: '4. Válvula inchada',
    callout: 'Válvula desviadora inchada',
    title: 'Válvula desviadora inchada (defeito clássico Renault!)',
    symptom: 'A bomba FAZ BARULHO (zumbido normal), há água no reservatório, mas NÃO sai água na frente (ou só sai atrás / goteja fraco).',
    makesSound: true,
    howToTest: 'Desencaixe as duas mangueiras na base da bomba e acione a alavanca: se o motor zumbe forte mas não jorra água pelas saídas branca/preta, o pistãozinho de borracha interno inchou e vedou as duas portas.',
    howToFix: 'Conserto simples (até gratuito): puxe a bomba do reservatório, desencaixe a tampa plástica da base em "T", retire o cilindrinho de borracha inchado, apare ~0,5 mm de cada ponta com estilete até deslizar solto, remonte e teste (ou troque a bomba).',
    faultPart: 'washerPump',
  },
  nozzles: {
    id: 'nozzles',
    short: '5. Bicos/mangueira',
    callout: 'Esguichos ou mangueira bloqueados',
    title: 'Esguichos entupidos, peneira suja ou mangueira solta',
    symptom: 'A bomba faz zumbido e jorra água na saída da bomba, mas a água não chega ao para-brisa (ou vaza sob o capô).',
    makesSound: true,
    howToTest: 'Solte a emenda da mangueira antes dos esguichos sob o capô/churrasqueira e acione o lavador: se a água sair forte pela mangueira, o bloqueio está nos bicos; se não sair, cheque dobras ou a peneira na base da bomba.',
    howToFix: 'Desentupa os bicos com agulha bem fina ou ar comprimido no sentido contrário, reconecte a mangueira se estiver solta e lave a peneira da borracha de vedação do reservatório.',
    faultPart: 'washerNozzles',
  },
}

export type WasherSimulation = {
  command: WasherCommand
  fault: WasherFault
  /** 12 V leaving battery toward Fuse F17 / F25 (15 A) */
  batteryFeedActive: boolean
  /** 12 V passing through Fuse F17 / F25 (15 A) */
  fuseOutputActive: boolean
  /** 12 V reaching the 2-pin pump motor connector */
  connectorActive: boolean
  /** Polarity: +1 = front windshield, -1 = rear window, 0 = off */
  polarity: -1 | 0 | 1
  /** Pump rotor physically spinning */
  motorSpinning: boolean
  /** Audible pump buzz heard in the cabin */
  audibleBuzz: boolean
  /** Impeller angle in radians */
  impellerRad: number
  /** Internal diverter rubber shuttle position: -1 (seals rear -> front open), +1 (seals front -> rear open), 0 (centered/swollen) */
  diverterShift: number
  /** Whether the rubber diverter shuttle is visibly swollen and jamming both outlets */
  diverterSwollen: boolean
  /** Pressurized water inside front hose */
  frontFlow: boolean
  /** Pressurized water inside rear hose */
  rearFlow: boolean
  /** Water jet actively spraying onto front windshield */
  frontSpray: boolean
  /** Water jet actively spraying onto rear window */
  rearSpray: boolean
  /** Human-readable live diagnostic status */
  voltageText: string
  soundText: string
  diverterText: string
  sprayText: string
}

export function washerState(
  command: WasherCommand,
  fault: WasherFault,
  angle: number,
): WasherSimulation {
  const active = command !== 'off'
  const polarity: -1 | 0 | 1 = command === 'front' ? 1 : command === 'rear' ? -1 : 0
  const batteryFeedActive = active
  const fuseOutputActive = active && fault !== 'fuse'
  const connectorActive = fuseOutputActive && fault !== 'connector'
  const motorSpinning = connectorActive && fault !== 'motor'
  const audibleBuzz = motorSpinning
  const diverterSwollen = fault === 'diverter'

  // Diverter rubber piston shifts away from the pressurized impeller side to seal the opposite port.
  const diverterShift = !motorSpinning || diverterSwollen ? 0 : polarity === 1 ? -1 : 1
  const impellerRad = motorSpinning ? (angle * 0.22) * polarity : 0

  const frontFlow = motorSpinning && command === 'front' && !diverterSwollen
  const rearFlow = motorSpinning && command === 'rear' && !diverterSwollen
  const frontSpray = frontFlow && fault !== 'nozzles'
  const rearSpray = rearFlow && fault !== 'nozzles'

  const voltageText = !active
    ? '0 V (alavanca em repouso)'
    : fault === 'fuse'
      ? '0 V após F17 / F25 (fusível aberto)'
      : fault === 'connector'
        ? '0 V no plugue (mau contato)'
        : polarity === 1
          ? '+12 V direta (pino 1 → 2)'
          : '-12 V invertida (pino 2 → 1)'

  const soundText = !active
    ? 'Desligada'
    : audibleBuzz
      ? 'Zumbido ativo (motor girando)'
      : 'Silêncio (motor parado)'

  const diverterText = diverterSwollen
    ? 'Travada (borracha inchada)'
    : !motorSpinning
      ? 'Centralizada (em repouso)'
      : command === 'front'
        ? 'Vedando traseira → água à frente'
        : 'Vedando dianteira → água atrás'

  const sprayText = !active
    ? 'Sem acionamento'
    : frontSpray
      ? 'Jato forte no para-brisa'
      : rearSpray
        ? 'Jato ativo no vidro traseiro'
        : fault === 'nozzles'
          ? 'Bloqueado nos esguichos/mangueira'
          : fault === 'diverter'
            ? 'Retido na válvula da bomba'
            : 'Sem pressão (bomba parada)'

  return {
    command,
    fault,
    batteryFeedActive,
    fuseOutputActive,
    connectorActive,
    polarity,
    motorSpinning,
    audibleBuzz,
    impellerRad,
    diverterShift,
    diverterSwollen,
    frontFlow,
    rearFlow,
    frontSpray,
    rearSpray,
    voltageText,
    soundText,
    diverterText,
    sprayText,
  }
}

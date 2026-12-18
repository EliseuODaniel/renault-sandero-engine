import type { PartKind } from '../../engine/components/catalog'

export interface FluidSpec {
  id: string
  system: string
  capacity: string
  spec: string
  oemRef?: string
  interval: string
  warning?: string
  partKind: PartKind
}

export interface OemConsumable {
  id: string
  item: string
  oemCode: string
  aftermarketRefs: readonly string[]
  specNote: string
  partKind: PartKind
}

export interface CriticalTorque {
  id: string
  fastener: string
  torque: string
  sequenceOrNote: string
  shopOnly?: boolean
  partKind: PartKind
}

export interface VehicleQuickSpec {
  id: string
  label: string
  value: string
  detail: string
  partKind: PartKind
}

export const fluidSpecs: readonly FluidSpec[] = [
  {
    id: 'engine-oil',
    system: 'Óleo do motor (B4D HS 1.0 SCe)',
    capacity: '3,3–3,5 L (com filtro)',
    spec: 'SAE 5W-30 100% sintético · Renault RN0700 (API SN / ACEA A3/B4)',
    oemRef: 'Filtro refil OEM 152095084R · Bujão 20–25 Nm',
    interval: '10.000 km ou 12 meses (Severo: 5.000 km / 6 meses)',
    warning: 'Sempre substituir o anel O-ring do copo do filtro refil e a arruela do bujão.',
    partKind: 'sump',
  },
  {
    id: 'coolant',
    system: 'Arrefecimento do motor',
    capacity: '~5,0–6,0 L (circuito completo)',
    spec: 'OAT Glaceol RX Type D diluído 50/50 com água desmineralizada',
    oemRef: 'Válvula termostática abertura nominal 89 °C',
    interval: 'Inspeção a cada revisão · Troca a cada 40.000–60.000 km ou 3 anos',
    warning: 'Nunca abrir a tampa do reservatório com o motor quente. Não misturar aditivo inorgânico.',
    partKind: 'expansionTank',
  },
  {
    id: 'gearbox-oil',
    system: 'Câmbio manual JH3 (5 marchas)',
    capacity: '~2,5–2,8 L',
    spec: 'SAE 75W-80 API GL-4 (Elf Tranself NFJ / NFX)',
    interval: 'Verificação a cada 20.000 km · Troca preventiva 60.000–80.000 km',
    warning: 'NUNCA usar óleo API GL-5 — aditivos de extrema pressão atacam os anéis sincronizadores de latão/bronze do JH3.',
    partKind: 'transmission',
  },
  {
    id: 'brake-clutch-fluid',
    system: 'Freios (ABS/EBD) + Embreagem hidráulica (CSC)',
    capacity: '~0,5–0,7 L (sangria completa)',
    spec: 'DOT 4 Classe 6 (ISO 4925 Class 6 · baixa viscosidade)',
    interval: 'Troca obrigatória a cada 2 anos ou 40.000 km',
    warning: 'Reservatório compartilhado entre freios e atuador hidráulico CSC da embreagem. Fluido higroscópico.',
    partKind: 'brakeBooster',
  },
  {
    id: 'power-steering',
    system: 'Direção eletro-hidráulica',
    capacity: '~0,9–1,1 L',
    spec: 'Dexron III sintético (Elf Renaultmatic D3 Syn)',
    interval: 'Verificação periódica de nível e vazamentos',
    warning: 'Verificar com rodas alinhadas e motor desligado; não completar acima da marca MAX.',
    partKind: 'steeringSystem',
  },
  {
    id: 'washer-fluid',
    system: 'Lavador de para-brisa e vidro traseiro',
    capacity: '~3,0 L',
    spec: 'Água limpa + aditivo limpa-vidros automotivo próprio',
    interval: 'Completar conforme uso',
    warning: 'Nunca usar detergente de cozinha comum: entope os esguichos e resseca o pistão desviador da bomba bidirecional.',
    partKind: 'washerTank',
  },
  {
    id: 'cold-start',
    system: 'Tanquinho de partida a frio',
    capacity: '0,75 L',
    spec: 'Gasolina aditivada (preferencialmente de alta octanagem)',
    interval: 'Renovar a cada 3 meses se abastecer só com gasolina no tanque principal',
    warning: 'Evite gasolina velha no tanquinho: forma goma e trava a eletroválvula de partida a frio.',
    partKind: 'coldStart',
  },
]

export const oemConsumables: readonly OemConsumable[] = [
  {
    id: 'oil-filter',
    item: 'Filtro de óleo do motor (refil/cartucho)',
    oemCode: '152095084R',
    aftermarketRefs: ['MANN HU 7032 z', 'MAHLE OX 1075D', 'Tecfil PEL119'],
    specNote: 'Elemento de papel plissado + anel O-ring de vedação na tampa do alojamento.',
    partKind: 'oilfilter',
  },
  {
    id: 'spark-plugs',
    item: 'Velas de ignição (jogo com 3 unidades)',
    oemCode: '224019915R',
    aftermarketRefs: ['NGK LZKAR7A-D'],
    specNote: 'Folga de eletrodo (gap) 0,9 mm · Torque 23,5–24 Nm em cabeçote frio.',
    partKind: 'plug',
  },
  {
    id: 'air-filter',
    item: 'Filtro de ar do motor',
    oemCode: '165467674R',
    aftermarketRefs: ['MANN C 27 030/1', 'MAHLE LX 4326', 'Tecfil ARL5142'],
    specNote: 'Elemento plano na caixa do filtro sobre o motor 1.0 SCe.',
    partKind: 'airfilter',
  },
  {
    id: 'fuel-filter',
    item: 'Filtro de combustível (em linha)',
    oemCode: '164004976R',
    aftermarketRefs: ['MAHLE KL583', 'MANN WK 58/3', 'Tecfil GI50/7'],
    specNote: 'Montado sob o assoalho próximo ao tanque · observar seta de sentido de fluxo.',
    partKind: 'fuelFilter',
  },
  {
    id: 'cabin-filter',
    item: 'Filtro de cabine (ar-condicionado / pólen)',
    oemCode: '272773016R',
    aftermarketRefs: ['MANN CU 22 011', 'MAHLE LA 877', 'Tecfil ACP009'],
    specNote: 'Acesso pelo vão dos pés do passageiro, junto à caixa evaporadora.',
    partKind: 'carInterior',
  },
]

export const criticalTorques: readonly CriticalTorque[] = [
  {
    id: 'sump-plug',
    fastener: 'Bujão de dreno do cárter',
    torque: '20–25 Nm',
    sequenceOrNote: 'Sempre substituir a arruela esmagável; não apertar em excesso no cárter de alumínio.',
    partKind: 'sump',
  },
  {
    id: 'spark-plug-torque',
    fastener: 'Velas de ignição (3 un.)',
    torque: '23,5–24 Nm',
    sequenceOrNote: 'Rosquear à mão até encostar no cabeçote frio antes de aplicar torquímetro.',
    partKind: 'plug',
  },
  {
    id: 'wheel-bolts',
    fastener: 'Parafusos das rodas (4 furos)',
    torque: '100 Nm',
    sequenceOrNote: 'Aperto em cruz com a roda apoiada no solo; reapertar após 50 km se trocou roda.',
    partKind: 'carWheels',
  },
  {
    id: 'valve-cover',
    fastener: 'Tampa de válvulas (polímero)',
    torque: '5 → 10 Nm',
    sequenceOrNote: 'Aperto progressivo em duas etapas (5 Nm, depois 10 Nm) do centro para as extremidades.',
    partKind: 'cover',
  },
  {
    id: 'cylinder-head',
    fastener: 'Parafusos do cabeçote (B4D)',
    torque: '20 → 20 Nm → 220° ± 6°',
    sequenceOrNote: 'Uso exclusivo de oficina: parafusos novos obrigatórios e aperto espiral com goniômetro.',
    shopOnly: true,
    partKind: 'head',
  },
]

export const vehicleQuickSpecs: readonly VehicleQuickSpec[] = [
  {
    id: 'battery-spec',
    label: 'Bateria 12 V',
    value: '12 V · 60 Ah (caixa L2)',
    detail: 'Polo positivo (+) à direita · Convencional (sem Start-Stop no 1.0 SCe 2018 BR).',
    partKind: 'battery',
  },
  {
    id: 'tire-pressure',
    label: 'Calibragem pneus 185/65 R15',
    value: '32 PSI (normal) · 32 D / 35 T (carga)',
    detail: 'Estepe: 35 PSI · Calibrar sempre com pneus frios.',
    partKind: 'carWheels',
  },
  {
    id: 'wheel-torque',
    label: 'Torque das rodas',
    value: '100 Nm',
    detail: 'Aperto em cruz nos 4 parafusos M12.',
    partKind: 'carWheels',
  },
  {
    id: 'timing-system',
    label: 'Sincronismo do motor B4D HS',
    value: 'Corrente metálica + duplo VVT',
    detail: 'Sem correia dentada; depende de óleo 5W-30 RN0700 em dia para tensionador e variadores.',
    partKind: 'chain',
  },
  {
    id: 'brakes-spec',
    label: 'Sistema de freios ABS / EBD',
    value: 'Discos ventilados 258 mm (D) · Tambores 203 mm (T)',
    detail: 'Pinça flutuante monopistão na dianteira · Fluido DOT 4 Classe 6.',
    partKind: 'frontBrakes',
  },
  {
    id: 'fuel-tank-spec',
    label: 'Tanque principal e partida a frio',
    value: '50 L (Flex) + 0,75 L (gasolina)',
    detail: 'Taxa de compressão 12:1 · 79 cv (G) / 82 cv (E) a 6.300 rpm.',
    partKind: 'fuelTank',
  },
]

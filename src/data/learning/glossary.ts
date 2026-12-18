import type { GlossaryEntry } from '../schema'

export const glossaryEntries: readonly GlossaryEntry[] = [
  {
    term: 'DOHC',
    full: 'Double Overhead Camshaft (Duplo Comando no Cabeçote)',
    basic: 'Significa que o motor tem dois eixos no topo (cabeçote): um dedicado a abrir as válvulas de entrada de ar e outro só para as válvulas de saída de gases.',
    technical: 'Arquitetura de distribuição com duas árvores de cames no cabeçote (admissão e escape separadas), permitindo 4 válvulas por cilindro (12V no B4D) e controle independente de fase (duplo VVT).',
  },
  {
    term: 'VVT',
    full: 'Variable Valve Timing (Comando de Válvulas Variável)',
    basic: 'Sistema que ajusta automaticamente o momento em que as válvulas abrem e fecham, dando força em baixas rotações e economia em altas velocidades.',
    technical: 'Atuadores hidráulicos (phasers) alimentados pela pressão de óleo alteram o ângulo de fase dos comandos de admissão e escape sob comando da UCE (duplo VVT no B4D HS).',
  },
  {
    term: 'OAT',
    full: 'Organic Acid Technology (Aditivo Orgânico de Arrefecimento)',
    basic: 'Tipo de aditivo de radiador de longa duração que protege o motor de alumínio contra ferrugem e fervura. Nunca misture com aditivo comum ou água pura.',
    technical: 'Formulação livre de silicatos e fosfatos (especificação Renault Glaceol RX Type D, diluído 50/50 em água desmineralizada), ideal para blocos e cabeçotes de liga de alumínio.',
  },
  {
    term: 'GL-4',
    full: 'API GL-4 (Classificação de Óleo de Câmbio Manual)',
    basic: 'Especificação do óleo usado dentro da caixa de marchas manual. Usar óleo errado (como GL-5) pode desgastar os sincronizadores de bronze e arranhar as marchas.',
    technical: 'Lubrificante de transmissão manual (SAE 75W-80 API GL-4+, ex. Tranself NFJ/NFP) com aditivação EP moderada compatível com anéis sincronizadores de ligas amarelas do câmbio JH3.',
  },
  {
    term: 'DOT 4',
    full: 'Department of Transportation Class 4 (Fluido de Freio)',
    basic: 'Fluido hidráulico que transmite a força do pedal até as rodas e também aciona a embreagem do Sandero. Absorve umidade com o tempo e deve ser trocado a cada 2 anos.',
    technical: 'Fluido sintético à base de éteres de glicol com ponto de ebulição seco ≥ 230 °C e úmido ≥ 155 °C. Compartilhado entre o circuito de freios ABS/EBD e o atuador hidráulico CSC.',
  },
  {
    term: 'UCH',
    full: 'Unité Centrale Habitacle (Unidade Central do Habitáculo)',
    basic: 'Computador interno da cabine que controla travas, vidros, setas, limpadores, alarme e reconhece a chave codificada (imobilizador).',
    technical: 'Módulo de carroceria (BCM) Renault interligado via rede multiplexada CAN à UCE de injeção e ao painel de instrumentos, gerenciando funções de conforto, iluminação e segurança.',
  },
  {
    term: 'TBI',
    full: 'Throttle Body Injection / Corpo de Borboleta Eletrônico',
    basic: 'Válvula que controla quanto ar entra no motor quando você pisa no acelerador. Quando acumula sujeira (carbonização), a marcha lenta oscila.',
    technical: 'Corpo de borboleta motorizado (drive-by-wire) com duplo potenciômetro de posição (TPS) controlado pela UCE sem cabo mecânico, regulando fluxo de ar e marcha lenta.',
  },
  {
    term: 'CSC',
    full: 'Concentric Slave Cylinder (Atuador Hidráulico Concêntrico)',
    basic: 'Peça hidráulica dentro do câmbio que empurra a embreagem quando você pisa no pedal, eliminando o cabo de aço antigo.',
    technical: 'Cilindro escravo concêntrico ao eixo primário do câmbio JH3, integrando rolamento de embreagem e atuador hidráulico alimentado pelo mesmo reservatório DOT 4 dos freios.',
  },
  {
    term: 'DTC',
    full: 'Diagnostic Trouble Code (Código de Falha OBD-II)',
    basic: 'Código alfanumérico (como P0301 ou P0420) gravado pelo computador do carro quando detecta um problema, lido com um scanner na tomada OBD-II.',
    technical: 'Código padronizado SAE J2012 / ISO 15031-6 armazenado na UCE quando um monitor de diagnóstico detecta desvio fora da janela calibrada (P = Powertrain, C = Chassis, B = Body, U = Network).',
  },
  {
    term: 'B4D',
    full: 'Renault B4D 1.0 SCe 12V (Família BR10/B4D HS)',
    basic: 'Código de fábrica do motor 1.0 de 3 cilindros e 12 válvulas usado no Sandero 2018: bloco de alumínio, corrente de comando e até 82 cv no etanol.',
    technical: 'Motor tricilíndrico aspirado de 999 cm³ (diâmetro 71,0 mm × curso 84,1 mm), taxa de compressão 12:1, DOHC 12V com duplo VVT, coletor de escape integrado ao cabeçote e bomba de óleo variável.',
  },
  {
    term: 'JH3',
    full: 'Caixa de Câmbio Manual Renault JH3 (5 marchas + Ré)',
    basic: 'Nome da caixa de marchas manual de 5 velocidades do Sandero 1.0 SCe, acionada por cabos na alavanca e embreagem hidráulica.',
    technical: 'Transmissão manual transversal de 5 marchas à frente sincronizadas e ré com engrenagem intermediária de dentes retos, relação final de diferencial 4,93:1 no 1.0 SCe e lubrificação 75W-80 GL-4.',
  },
  {
    term: 'Ackermann',
    full: 'Geometria de Direção de Ackermann',
    basic: 'Desenho da direção que faz a roda de dentro da curva virar um pouco mais fechada que a de fora, evitando que os pneus cantem ou gastem irregularmente.',
    technical: 'Geometria trapezoidal dos braços de direção que alinha os prolongamentos dos eixos das rodas dianteiras ao centro instantâneo de rotação em curvas, minimizando arrasto lateral.',
  },
  {
    term: 'APMS',
    full: 'Antes do Ponto Morto Superior (Avanço de Ignição)',
    basic: 'Medida em graus que indica o quanto antes a vela dispara a faísca antes de o pistão chegar ao topo, garantindo que a explosão aconteça na hora exata.',
    technical: 'Ângulo de virabrequim anterior ao PMS (TDC) em que a UCE dispara a centelha. Compensa o atraso de propagação da frente de chama conforme rotação, carga e combustível (maior avanço no etanol).',
  },
  {
    term: 'ABS/EBD',
    full: 'Anti-lock Braking System / Electronic Brakeforce Distribution',
    basic: 'Sistema que impede as rodas de travarem em freadas fortes (ABS) e distribui automaticamente a força de freio entre a frente e a traseira conforme o peso do carro (EBD).',
    technical: 'Modulador eletro-hidráulico de 4 canais que controla escorregamento individual das rodas (ABS) e substitui a válvula equalizadora mecânica traseira por dosagem eletrônica dinâmica (EBD).',
  },
] as const

export function findGlossaryTerm(term: string): GlossaryEntry | undefined {
  const normalized = term.trim().toLowerCase()
  if (!normalized) return undefined
  return glossaryEntries.find(
    entry =>
      entry.term.toLowerCase() === normalized ||
      entry.full.toLowerCase().includes(normalized),
  )
}

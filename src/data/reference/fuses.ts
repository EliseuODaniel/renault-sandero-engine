import type { FuseSlot } from '../schema'

const CABIN_BATCH_NOTE =
  'A numeração pode variar conforme lote/chicote do Sandero II 2018 (X52/B52): confirme sempre o pictograma no verso da tampa lateral do painel.'

const ENGINE_BAY_BATCH_NOTE =
  'Caixa de fusíveis e relés do cofre (UPC/BM34) próxima à bateria: confirme o mapa impresso na tampa antes de remover qualquer relé ou fusível.'

export function fuseColorByAmps(amps?: number): string {
  switch (amps) {
    case 5:
      return '#d99b43' // Bege / âmbar DIN
    case 10:
      return '#dc2626' // Vermelho DIN
    case 15:
      return '#2563eb' // Azul DIN
    case 20:
      return '#eab308' // Amarelo DIN
    case 25:
      return '#e2e8f0' // Branco / cristal DIN
    case 30:
      return '#16a34a' // Verde DIN
    case 40:
      return '#f97316' // Laranja DIN
    default:
      return '#64748b' // Relé / sem amperagem padrão
  }
}

export const fuseSlots: readonly FuseSlot[] = [
  // ================= CABINE (lateral esquerda do painel) =================
  {
    id: 'cabin-f12',
    box: 'cabin',
    code: 'F12',
    kind: 'fuse',
    amps: 10,
    circuits: ['Painel de instrumentos', 'Iluminação interna e porta-malas'],
    symptoms: ['Painel apagado', 'Luz de cortesia não acende'],
    relatedParts: ['carInterior', 'battery'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },
  {
    id: 'cabin-f14',
    box: 'cabin',
    code: 'F14',
    kind: 'fuse',
    amps: 15,
    circuits: ['Tomada 12 V / acendedor', 'Acessórios do console'],
    symptoms: ['Tomada 12 V sem energia', 'Carregador veicular não funciona'],
    relatedParts: ['carInterior', 'powerLines'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },
  {
    id: 'cabin-f15',
    box: 'cabin',
    code: 'F15',
    kind: 'fuse',
    amps: 10,
    circuits: ['Luz de freio', 'Interruptor do pedal de freio'],
    symptoms: ['Luzes de freio não acendem ao pisar no pedal'],
    relatedParts: ['brakeBooster', 'carBody'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },
  {
    id: 'cabin-f16',
    box: 'cabin',
    code: 'F16',
    kind: 'fuse',
    amps: 15,
    circuits: ['Rádio / Media NAV', 'Relógio e memória de áudio'],
    symptoms: ['Multimídia não liga', 'Rádio perde memória ao desligar a chave'],
    relatedParts: ['carInterior', 'battery'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },
  {
    id: 'cabin-f17',
    box: 'cabin',
    code: 'F17',
    kind: 'fuse',
    amps: 15,
    circuits: ['Bomba do lavador de para-brisa/traseiro', 'Luz de ré (lote A)'],
    symptoms: ['Esguicho dianteiro e traseiro mudos', 'Bomba do lavador não faz barulho'],
    relatedParts: ['washerPump', 'washerTank', 'washerFuse'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },
  {
    id: 'cabin-f25',
    box: 'cabin',
    code: 'F25',
    kind: 'fuse',
    amps: 15,
    circuits: ['Bomba do lavador / limpador traseiro (lote B)'],
    symptoms: ['Lavador não aciona em lotes B52 com chicote revisado'],
    relatedParts: ['washerPump', 'washerNozzles', 'washerFuse'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },
  {
    id: 'cabin-f27',
    box: 'cabin',
    code: 'F27',
    kind: 'fuse',
    amps: 20,
    circuits: ['Limpador de para-brisa dianteiro (motor)'],
    symptoms: ['Palhetas dianteiras paradas em todas as velocidades'],
    relatedParts: ['carBody', 'powerLines'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },
  {
    id: 'cabin-f28',
    box: 'cabin',
    code: 'F28',
    kind: 'fuse',
    amps: 10,
    circuits: ['Conector de diagnóstico OBD-II', 'Alimentação UCE cabine (UCH)'],
    symptoms: ['Scanner OBD-II não liga ao conectar na porta'],
    relatedParts: ['ecu', 'carInterior'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },
  {
    id: 'cabin-f46',
    box: 'cabin',
    code: 'F46',
    kind: 'fuse',
    amps: 25,
    circuits: ['Vidros elétricos dianteiros'],
    symptoms: ['Vidros dianteiros não sobem nem descem'],
    relatedParts: ['carBody', 'carInterior'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },
  {
    id: 'cabin-f47',
    box: 'cabin',
    code: 'F47',
    kind: 'fuse',
    amps: 30,
    circuits: ['Ventilador interno da cabine (ar-condicionado / ventilação)'],
    symptoms: ['Ventilação interna morta em todas as velocidades (1 a 4)'],
    relatedParts: ['carInterior', 'powerLines'],
    anchorPart: 'washerFuse',
    batchNote: CABIN_BATCH_NOTE,
  },

  // ================= COFRE DO MOTOR (próximo à bateria) =================
  {
    id: 'bay-r1',
    box: 'engine-bay',
    code: 'R1',
    kind: 'relay',
    circuits: ['Relé principal da injeção eletrônica (UCE)'],
    symptoms: ['Motor gira mas não pega', 'Sem comunicação com a central de injeção'],
    relatedParts: ['ecu', 'powerLines'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
  {
    id: 'bay-r2',
    box: 'engine-bay',
    code: 'R2',
    kind: 'relay',
    circuits: ['Relé da bomba de combustível'],
    symptoms: ['Sem zumbido da bomba ao virar a chave', 'Falta de pressão na flauta'],
    relatedParts: ['fuelPump', 'rail'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
  {
    id: 'bay-r3',
    box: 'engine-bay',
    code: 'R3',
    kind: 'relay',
    circuits: ['Relé 1ª velocidade do eletroventilador do radiador'],
    symptoms: ['Temperatura sobe no trânsito parado', 'Ventoinha só entra na velocidade alta'],
    relatedParts: ['fan', 'radiator'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
  {
    id: 'bay-r4',
    box: 'engine-bay',
    code: 'R4',
    kind: 'relay',
    circuits: ['Relé 2ª velocidade (alta) do eletroventilador'],
    symptoms: ['Superaquecimento com ar-condicionado ligado'],
    relatedParts: ['fan', 'radiator', 'thermostat'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
  {
    id: 'bay-r5',
    box: 'engine-bay',
    code: 'R5',
    kind: 'relay',
    circuits: ['Relé do compressor do ar-condicionado'],
    symptoms: ['Ar-condicionado não gela (embreagem do compressor não acopla)'],
    relatedParts: ['belt', 'pulley'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
  {
    id: 'bay-f5',
    box: 'engine-bay',
    code: 'F5',
    kind: 'fuse',
    amps: 25,
    circuits: ['Solenoide do motor de partida'],
    symptoms: ['Gira a chave e não há estalo nem giro do motor de partida'],
    relatedParts: ['starter', 'battery'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
  {
    id: 'bay-f8',
    box: 'engine-bay',
    code: 'F8',
    kind: 'fuse',
    amps: 30,
    circuits: ['Módulo hidráulico ABS / EBD (alimentação)'],
    symptoms: ['Luz de ABS acesa no painel', 'Perda de assistência ABS/EBD'],
    relatedParts: ['absModule', 'frontBrakes'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
  {
    id: 'bay-f9',
    box: 'engine-bay',
    code: 'F9',
    kind: 'fuse',
    amps: 40,
    circuits: ['Eletroventilador do radiador (potência)'],
    symptoms: ['Ventoinha não liga em nenhuma velocidade', 'Superaquecimento rápido'],
    relatedParts: ['fan', 'radiator'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
  {
    id: 'bay-f10',
    box: 'engine-bay',
    code: 'F10',
    kind: 'fuse',
    amps: 15,
    circuits: ['Bobinas de ignição e injetores (B4D)'],
    symptoms: ['Motor gira mas não pega', 'Falha total de centelha nos 3 cilindros'],
    relatedParts: ['coil', 'injector', 'ecu'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
  {
    id: 'bay-f15',
    box: 'engine-bay',
    code: 'F15',
    kind: 'fuse',
    amps: 20,
    circuits: ['Bomba elétrica de combustível'],
    symptoms: ['Bomba no tanque não pressuriza', 'Motor morre subitamente'],
    relatedParts: ['fuelPump', 'fuelTank'],
    anchorPart: 'battery',
    batchNote: ENGINE_BAY_BATCH_NOTE,
  },
]

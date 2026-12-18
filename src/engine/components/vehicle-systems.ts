import type { PartKind } from './catalog'

type System = { label: string, route: string, parts: readonly PartKind[] }

export const vehicleSystems = {
  exterior: {
    label: 'Carro inteiro (exterior)',
    route: 'Carroceria 5 portas (4,06 m) com capô/portas articulados → cofre e interior reais → rodas 185/65 R15, freios e suspensão',
    parts: [
      'carBody', 'carEngineBay', 'carInterior', 'carWheels',
      'radiator', 'fan', 'thermostat', 'expansionTank', 'coolantLines',
      'airbox', 'airfilter', 'airduct', 'battery', 'starter', 'ecu', 'powerLines',
      'transmission', 'clutch', 'gearShifter', 'inputShaft', 'outputShaft', 'synchro', 'reverseIdler', 'differential', 'axle',
      'fuelTank', 'fuelPump', 'fuelFilter', 'fuelLine', 'coldStart',
      'exhaustPipe', 'resonator', 'muffler',
      'washerTank', 'washerPump', 'washerFuse', 'washerLines', 'washerNozzles',
      'brakeBooster', 'absModule', 'brakeLines', 'frontBrakes', 'rearBrakes',
      'frontSuspension', 'rearSuspension', 'steeringSystem',
    ],
  },
  brakes: {
    label: 'Freios (ABS / EBD)',
    route: 'Pedal → servo-freio a vácuo → cilindro mestre (DOT 4) → módulo ABS/EBD → discos ventilados (258 mm) e tambores (203 mm)',
    parts: ['brakeBooster', 'absModule', 'brakeLines', 'frontBrakes', 'rearBrakes', 'axle'],
  },
  chassis: {
    label: 'Suspensão e direção',
    route: 'Volante → coluna → cremalheira + eletrobomba eletro-hidráulica → mangas de eixo · McPherson dianteira + eixo de torção traseiro',
    parts: ['steeringSystem', 'frontSuspension', 'rearSuspension', 'frontBrakes', 'axle', 'carWheels'],
  },
  lubrication: {
    label: 'Lubrificação',
    route: 'Cárter → pescador → bomba → filtragem e troca de calor → mancais, comandos e corrente → cárter',
    parts: ['sump', 'oilpump', 'oilregulator', 'oilfilter', 'oilcooler', 'bearings', 'crank', 'intakecam', 'exhaustcam', 'chainjet', 'chain'],
  },
  cooling: {
    label: 'Arrefecimento',
    route: 'Cabeçote → válvula termostática → radiador → bomba de água',
    parts: ['radiator', 'fan', 'thermostat', 'expansionTank', 'coolantLines', 'water', 'oilcooler'],
  },
  intake: {
    label: 'Admissão',
    route: 'Tomada de ar dianteira → filtro → borboleta → coletor',
    parts: ['airbox', 'airfilter', 'airduct', 'throttle', 'manifold'],
  },
  fuel: {
    label: 'Combustível',
    route: 'Tanque de 50 L → bomba → filtro → flauta → injetores',
    parts: ['fuelTank', 'fuelPump', 'fuelFilter', 'fuelLine', 'coldStart', 'rail', 'injector'],
  },
  electrical: {
    label: 'Elétrica e partida',
    route: 'Bateria → motor de partida → volante. O alternador recarrega a bateria.',
    parts: ['battery', 'starter', 'ecu', 'powerLines', 'alternator', 'connector', 'sensor', 'coil', 'flywheel'],
  },
  drivetrain: {
    label: 'Transmissão',
    route: 'Alavanca em H → cabos/trambulador → garfos e luvas → volante → embreagem → primário → engrenagem ativa → secundário → diferencial → semieixos',
    parts: ['gearShifter', 'transmission', 'clutch', 'inputShaft', 'outputShaft', 'synchro', 'reverseIdler', 'differential', 'flywheel', 'axle', 'starter'],
  },
  exhaust: {
    label: 'Escapamento',
    route: 'Coletor no cabeçote → catalisador → silenciosos → ponteira',
    parts: ['exhaustmanifold', 'catalyst', 'exhaustPipe', 'resonator', 'muffler'],
  },
  washer: {
    label: 'Lavador do para-brisa',
    route: 'Bateria → Fusível F17 / F25 (15 A, confirme o pictograma no verso da tampa do painel) → bomba bidirecional sob a churrasqueira → válvula desviadora → mangueiras → esguichos',
    parts: ['battery', 'washerFuse', 'washerTank', 'washerPump', 'washerLines', 'washerNozzles'],
  },
} as const satisfies Record<string, System>

export type VehicleSystem = keyof typeof vehicleSystems
export type VehicleView = VehicleSystem | 'overview'

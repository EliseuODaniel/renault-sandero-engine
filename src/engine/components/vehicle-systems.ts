import type { PartKind } from './catalog'

type System = { label: string, route: string, parts: readonly PartKind[] }

export const vehicleSystems = {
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
    route: 'Volante → embreagem → eixo primário → engrenagens e luvas → eixo secundário → diferencial → semieixos',
    parts: ['transmission', 'clutch', 'inputShaft', 'outputShaft', 'synchro', 'reverseIdler', 'differential', 'flywheel', 'axle', 'starter'],
  },
  exhaust: {
    label: 'Escapamento',
    route: 'Coletor no cabeçote → catalisador → silenciosos → ponteira',
    parts: ['exhaustmanifold', 'catalyst', 'exhaustPipe', 'resonator', 'muffler'],
  },
} as const satisfies Record<string, System>

export type VehicleSystem = keyof typeof vehicleSystems
export type VehicleView = VehicleSystem | 'overview'

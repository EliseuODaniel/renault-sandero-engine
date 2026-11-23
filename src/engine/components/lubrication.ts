import { dimensions as d } from '../specifications/b4d'

type Point = [number, number, number]
export type OilStage = 'suction' | 'pressure' | 'return'
export const oilStages = {
  suction: { label: 'Aspiração', color: 0x65caff },
  pressure: { label: 'Óleo pressurizado', color: 0xffbf45 },
  return: { label: 'Retorno por gravidade', color: 0x77df9a },
} as const
export const mainBearingPositions = [-.143, -.0455, .0455, .143]
export const pickup: Point = [-.114, -.096, -.055]
export const pickupPipe: Point[] = [[-.174, -.02, -.014], [-.159, -.069, -.033], pickup]
const pump: Point = [-.184, 0, 0]
const filter: Point = [.101, -.031, -.076]
const cooler: Point = [.097, .047, -.088]
const pool: Point = [-.04, -.10, -.022]
const gallery: Point = [.12, .032, -.041]
const head: Point = [.12, d.camHeight, 0]
const jet: Point = [d.timingX + .002, .063, .029]
const chain: Point = [d.timingX, .074, .032]
type Route = { stage: OilStage, points: Point[] }
const routes: Route[] = []
function path(stage: OilStage, ...points: Point[]) {
  routes.push({ stage, points })
}

// Schematic galleries connect the mounted components. The oil/filter module
// is represented as a single stage; drilling and flow splits are illustrative.
path('suction', pool, ...[...pickupPipe].reverse(), pump)
path('pressure', pump, [-.15,.014,-.04], [.08,.014,-.04], filter, cooler, gallery)
const taps = mainBearingPositions.map((x): Point => [x, gallery[1], gallery[2]])
path('pressure', taps[3], ...taps.slice(0, 3).reverse())
for (const tap of taps) {
  path('pressure', tap, [tap[0], .009, -.014], [tap[0], 0, 0])
  path('return', [tap[0], 0, 0], [tap[0], -.064, .012], pool)
}
path('pressure', gallery, [.12,.18,-.041], head)
for (const sign of [-1, 1]) {
  const z = sign * d.camSeparation / 2
  path('pressure', head, [.12,d.camHeight,z], [-.12,d.camHeight,z])
  path('return', [-.12,d.camHeight,z], [-.13,.18,z], [-.13,-.055,z], pool)
}
path('pressure', taps[0], [d.timingX+.016,.044,.023], jet, chain)
path('return', chain, [d.timingX,-.045,.022], pool)
export const oilRoutes: readonly Route[] = routes

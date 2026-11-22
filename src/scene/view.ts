import type { CylinderId } from '../engine/specifications/b4d'
import type { VehicleView } from '../engine/components/vehicle-systems'
export const modes = [
  { id: 'assembly', label: 'Montado', detail: 'Vista externa' },
  { id: 'cutaway', label: 'Corte técnico', detail: 'Seção longitudinal' },
  { id: 'xray', label: 'Raio X', detail: 'Carcaças translúcidas' },
  { id: 'exploded', label: 'Vista explodida', detail: 'Eixos de montagem' },
  { id: 'combustion', label: 'Combustão', detail: 'Centelha e frente de chama' },
  { id: 'injection', label: 'Injeção', detail: 'Pulverização no duto' },
  { id: 'isolated', label: 'Isolar peça', detail: 'Inspeção individual' },
] as const
export type Mode = typeof modes[number]['id']
export type CameraView = 'studio' | 'front' | 'top' | 'timing' | 'exhaust' | 'fuel' | 'chamber' | 'vehicle'
export type Navigation = 'walk' | 'orbit'
export const defaultNavigation: Navigation = 'walk'
export type SceneOptions = {
  mode: Mode
  opacity: number
  explosion: number
  selected: string
  cylinder: CylinderId
  labels: boolean
  quality: 'auto' | 'high' | 'low'
  particles: number
  camera: CameraView
  cameraRevision: number
  vehicleView: VehicleView
  vehicleScope: boolean
}

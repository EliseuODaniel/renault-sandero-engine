import { specification } from '../specifications/b4d'

export type Fuel = 'ethanol' | 'gasoline'
export const defaultFuel: Fuel = 'gasoline'
export const fuelLabels: Record<Fuel, string> = {
  gasoline: 'Gasolina',
  ethanol: 'Etanol',
}
const kilogramsForceToNewton = 9.80665
const cvToWatts = 735.49875

export function performanceAt(rpm: number, fuel: Fuel) {
  const { peakPowerRpm, peakTorqueRpm, rpmLimit, stroke } = specification
  const peakTorque = specification[fuel].torqueKgfM * kilogramsForceToNewton
  const peakPowerTorque = specification[fuel].powerCv * cvToWatts / (peakPowerRpm * Math.PI / 30)
  const anchors = [[0, 0], [950, peakTorque * 0.59], [1800, peakTorque * 0.81],
    [peakTorqueRpm, peakTorque], [4800, peakTorque * 0.96], [peakPowerRpm, peakPowerTorque],
    [rpmLimit, peakPowerTorque * 0.925]]
  const speed = Math.max(0, Math.min(rpmLimit, rpm))
  const upper = anchors.findIndex(([x]) => x >= speed)
  const [x0, y0] = anchors[Math.max(0, upper - 1)]
  const [x1, y1] = anchors[upper]
  const torque = x0 === x1 ? y1 : y0 + (y1 - y0) * (speed - x0) / (x1 - x0)
  return {
    torque,
    power: torque * (speed * Math.PI / 30) / cvToWatts,
    meanSpeed: 2 * stroke * speed / 60,
    firingHz: speed * 3 / 120,
  }
}

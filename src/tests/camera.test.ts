import { Vector3 } from 'three'
import { expect, it } from 'vitest'
import { makeCamera } from '../scene/camera/orbit'

function createRig() {
  const root = new EventTarget()
  const canvas = Object.assign(new EventTarget(), {
    style: {},
    ownerDocument: root,
    getRootNode: () => root,
  }) as unknown as HTMLCanvasElement
  return makeCamera(canvas)
}

it.each(['orbit', 'walk'] as const)('gira para a direita e para a esquerda sem mover a câmera em %s', mode => {
  const rig = createRig()
  try {
    rig.navigate(mode)
    const position = rig.camera.position.clone()
    const forward = rig.camera.getWorldDirection(new Vector3())
    const right = new Vector3(1, 0, 0).applyQuaternion(rig.camera.quaternion)
    rig.look(-.16, 0)
    rig.update(1 / 60)
    expect(rig.camera.position.distanceTo(position)).toBeLessThan(1e-10)
    expect(rig.camera.getWorldDirection(new Vector3()).dot(right)).toBeGreaterThan(0)
    rig.look(.32, 0)
    rig.update(1 / 60)
    expect(rig.camera.position.distanceTo(position)).toBeLessThan(1e-10)
    expect(rig.camera.getWorldDirection(new Vector3()).dot(right)).toBeLessThan(0)
    rig.look(-.16, 0)
    expect(rig.camera.getWorldDirection(new Vector3()).distanceTo(forward)).toBeLessThan(1e-10)
  } finally {
    rig.controls.dispose()
  }
})

it.each(['orbit', 'walk'] as const)('mantém o deslocamento no eixo vertical da tela em %s', mode => {
  const rig = createRig()
  try {
    rig.navigate(mode)
    rig.look(.7, -Math.PI / 2)
    const before = rig.camera.position.clone()
    const screenUp = new Vector3(0, 1, 0).applyQuaternion(rig.camera.quaternion)
    rig.travel(0, 0, 1)
    const movement = rig.camera.position.clone().sub(before).normalize()
    expect(movement.dot(screenUp)).toBeCloseTo(1, 9)
    expect(movement.dot(rig.camera.getWorldDirection(new Vector3()))).toBeCloseTo(0, 9)
    expect(Math.abs(movement.y)).toBeLessThan(.01)
    rig.travel(0, 0, -1)
    expect(rig.camera.position.distanceTo(before)).toBeLessThan(1e-10)
  } finally {
    rig.controls.dispose()
  }
})

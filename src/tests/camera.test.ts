import { MOUSE, TOUCH, Vector3 } from 'three'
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

it('configura navegação unificada padrão da indústria (orbit + screen-space pan + cursor zoom)', () => {
  const rig = createRig()
  try {
    expect(rig.controls.enableDamping).toBe(true)
    expect(rig.controls.enablePan).toBe(true)
    expect(rig.controls.screenSpacePanning).toBe(true)
    expect(rig.controls.zoomToCursor).toBe(true)
    expect(rig.controls.mouseButtons.LEFT).toBe(MOUSE.ROTATE)
    expect(rig.controls.mouseButtons.MIDDLE).toBe(MOUSE.PAN)
    expect(rig.controls.mouseButtons.RIGHT).toBe(MOUSE.PAN)
    expect(rig.controls.touches.ONE).toBe(TOUCH.ROTATE)
    expect(rig.controls.touches.TWO).toBe(TOUCH.DOLLY_PAN)
  } finally {
    rig.controls.dispose()
  }
})

it('gira para a direita e para a esquerda sem mover a câmera na navegação unificada', () => {
  const rig = createRig()
  try {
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

it('desliza câmera e pivô juntos no plano horizontal e no eixo vertical da tela', () => {
  const rig = createRig()
  try {
    rig.look(.7, -Math.PI / 2)
    const beforeCam = rig.camera.position.clone()
    const beforeTarget = rig.controls.target.clone()
    const screenUp = new Vector3(0, 1, 0).applyQuaternion(rig.camera.quaternion)
    rig.travel(0, 0, 1)
    const camDelta = rig.camera.position.clone().sub(beforeCam)
    const targetDelta = rig.controls.target.clone().sub(beforeTarget)
    expect(camDelta.distanceTo(targetDelta)).toBeLessThan(1e-10)
    const movement = camDelta.clone().normalize()
    expect(movement.dot(screenUp)).toBeCloseTo(1, 9)
    expect(movement.dot(rig.camera.getWorldDirection(new Vector3()))).toBeCloseTo(0, 9)
    expect(Math.abs(movement.y)).toBeLessThan(.05)
    rig.travel(0, 0, -1)
    expect(rig.camera.position.distanceTo(beforeCam)).toBeLessThan(1e-10)
  } finally {
    rig.controls.dispose()
  }
})

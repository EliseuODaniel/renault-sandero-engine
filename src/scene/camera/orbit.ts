import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { CameraView, Navigation } from '../view'

const aspectScale = (aspect: number) => Math.max(1, 1.04 / aspect)

const cameraVectors = {
  studio: new T.Vector3(.36, .266, .72),
  front: new T.Vector3(0, .075, .80),
  top: new T.Vector3(0, .85, .0001),
  timing: new T.Vector3(.78, .16, .23),
  exhaust: new T.Vector3(-.29, .245, -.77),
  fuel: new T.Vector3(.58, .48, .43),
  chamber: new T.Vector3(0, -.035, .80),
  vehicle: new T.Vector3(.94, .91, .47),
}

export function makeCamera(canvas: HTMLCanvasElement) {
  const camera = new T.PerspectiveCamera(34, 1, .008, 24)
  const controls = new OrbitControls(camera, canvas)
  controls.listenToKeyEvents(canvas)
  controls.enableDamping = true
  controls.dampingFactor = .105
  controls.minDistance = .10
  controls.maxDistance = 2.8
  controls.maxPolarAngle = Math.PI * .92
  controls.zoomSpeed = .9
  controls.zoomToCursor = true
  controls.target.set(0, .102, 0)
  camera.position.copy(controls.target).add(cameraVectors.studio)
  controls.update()

  const aim = controls.target.clone()
  const destination = camera.position.clone()
  let transitioning = false
  const cancel = () => { transitioning = false }
  controls.addEventListener('start', cancel)
  const direction = new T.Vector3()
  const lateral = new T.Vector3()
  const displacement = new T.Vector3()
  const attitude = new T.Euler(0, 0, 0, 'YXZ')

  return {
    camera, controls,
    navigate(mode: Navigation) {
      controls.enabled = mode !== 'walk'
      controls.mouseButtons.LEFT = mode === 'pan' ? T.MOUSE.PAN : T.MOUSE.ROTATE
      controls.touches.ONE = mode === 'pan' ? T.TOUCH.PAN : T.TOUCH.ROTATE
    },
    look(x: number, y: number) {
      cancel()
      attitude.setFromQuaternion(camera.quaternion)
      attitude.y -= x * .004
      attitude.x = T.MathUtils.clamp(attitude.x - y * .004, -1.52, 1.52)
      attitude.z = 0
      const distance = controls.getDistance()
      camera.quaternion.setFromEuler(attitude)
      camera.getWorldDirection(direction)
      controls.target.copy(camera.position).addScaledVector(direction, distance)
      controls.update()
    },
    travel(forward: number, sideways = 0, vertical = 0, fraction = 1) {
      cancel()
      camera.getWorldDirection(direction)
      direction.y = 0
      direction.normalize()
      lateral.crossVectors(direction, camera.up)
      displacement.copy(direction).multiplyScalar(forward).addScaledVector(lateral, sideways)
      displacement.y = vertical
      displacement.clampLength(0, 1).multiplyScalar(T.MathUtils.clamp(controls.getDistance() * .07, .008, .25) * fraction)
      camera.position.add(displacement)
      controls.target.add(displacement)
      controls.update()
    },
    frame(view: CameraView, scale = 1, center = new T.Vector3(0, .102, 0)) {
      aim.copy(center)
      destination.copy(aim).addScaledVector(cameraVectors[view], scale * aspectScale(camera.aspect))
      transitioning = true
    },
    resize(aspect: number) {
      const ratio = aspectScale(aspect) / aspectScale(camera.aspect)
      camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target)
      destination.sub(aim).multiplyScalar(ratio).add(aim)
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    },
    focus(box: T.Box3, view: CameraView, distanceFactor = 3.7) {
      const sphere = box.getBoundingSphere(new T.Sphere())
      if (sphere.radius < 0) return
      const distance = Math.max(.14, sphere.radius * distanceFactor)
      this.frame(view, distance / cameraVectors[view].length(), sphere.center)
    },
    update(dt: number) {
      if (transitioning) {
        const t = 1 - Math.exp(-dt * 7)
        camera.position.lerp(destination, t)
        controls.target.lerp(aim, t)
        if (camera.position.distanceToSquared(destination) + controls.target.distanceToSquared(aim) < .000001) {
          transitioning = false
        }
      }
      controls.update()
    },
  }
}

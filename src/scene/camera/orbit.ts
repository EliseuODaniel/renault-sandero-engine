import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { CameraView } from '../view'

const aspectScale = (aspect: number) => Math.max(1, 1.04 / aspect)

const cameraVectors = {
  studio: new T.Vector3(.36, .266, .72),
  front: new T.Vector3(0, .075, .80),
  timing: new T.Vector3(.78, .16, .23),
  exhaust: new T.Vector3(-.29, .245, -.77),
  fuel: new T.Vector3(.58, .48, .43),
  chamber: new T.Vector3(0, -.035, .80),
}

export function makeCamera(canvas: HTMLCanvasElement) {
  const camera = new T.PerspectiveCamera(34, 1, .008, 5)
  const controls = new OrbitControls(camera, canvas)
  controls.listenToKeyEvents(canvas)
  controls.enableDamping = true
  controls.dampingFactor = .105
  controls.minDistance = .10
  controls.maxDistance = 2.8
  controls.maxPolarAngle = Math.PI * .92
  controls.zoomSpeed = .9
  controls.target.set(0, .102, 0)
  camera.position.copy(controls.target).add(cameraVectors.studio)
  controls.update()

  const aim = controls.target.clone()
  const destination = camera.position.clone()
  let transitioning = false
  const cancel = () => { transitioning = false }
  controls.addEventListener('start', cancel)

  return {
    camera, controls,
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
    focus(box: T.Box3, view: CameraView) {
      const sphere = box.getBoundingSphere(new T.Sphere())
      if (sphere.radius < 0) return
      const distance = Math.max(.14, sphere.radius * 3.7)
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

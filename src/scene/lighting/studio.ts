import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { add, cylinder } from '../../engine/geometry/shapes'

export function addStudio(scene: T.Scene, renderer: T.WebGLRenderer) {
  let environment: T.WebGLRenderTarget | undefined
  function refreshEnvironment() {
    environment?.dispose()
    const room = new RoomEnvironment()
    const pmrem = new T.PMREMGenerator(renderer)
    environment = pmrem.fromScene(room, .045)
    scene.environment = environment.texture
    room.dispose()
    pmrem.dispose()
  }
  refreshEnvironment()
  scene.environmentIntensity = .80
  scene.environmentRotation.y = .55
  scene.add(new T.HemisphereLight(0xc8d9f3, 0x473b2b, 1.12))
  const key = new T.DirectionalLight(0xffeee0, 2.25)
  key.position.set(-.40, .72, .42)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { near: .05, far: 1.6, left: -.36, right: .36, top: .37, bottom: -.37 })
  key.shadow.bias = -.0004
  key.shadow.normalBias = .002
  key.shadow.radius = 4
  scene.add(key)
  const rim = new T.DirectionalLight(0x94bcff, 1.95)
  rim.position.set(.30, .33, -.56)
  scene.add(rim)
  const fill = new T.DirectionalLight(0xdbeaff, .88)
  fill.position.set(.38, .19, .55)
  scene.add(fill)
  const kick = new T.DirectionalLight(0xffca82, .54)
  kick.position.set(-.55, .05, -.15)
  scene.add(kick)

  const platform = new T.Group()
  scene.add(platform)
  const side = new T.MeshStandardMaterial({ color: 0x171b21, metalness: .74, roughness: .38 })
  const top = new T.MeshStandardMaterial({ color: 0x242930, metalness: .48, roughness: .56 })
  const edge = new T.MeshStandardMaterial({ color: 0x424750, metalness: .88, roughness: .33 })
  cylinder(platform, .274, .014, side, 0, -.134, 0, 'y', 112).castShadow = false
  cylinder(platform, .267, .008, top, 0, -.126, 0, 'y', 112).castShadow = false
  cylinder(platform, .274, .0012, edge, 0, -.134, 0, 'y', 112).castShadow = false
  const ring = add(platform, new T.RingGeometry(.252, .25265, 144), new T.MeshBasicMaterial({
    color: 0x67788a, transparent: true, opacity: .34, depthWrite: false,
  }), 0, -.1218)
  ring.rotation.x = -Math.PI / 2
  ring.castShadow = false
  const ring2 = ring.clone()
  ring2.scale.setScalar(.91)
  platform.add(ring2)

  const size = 128
  const alpha = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x / (size - 1) - .5) * 2, dy = (y / (size - 1) - .5) * 2
    const d = Math.hypot(dx, dy)
    alpha[(y * size + x) * 4 + 3] = Math.max(0, (1 - d) ** 2 * 215 * (d < 1 ? 1 : 0))
  }
  const texture = new T.DataTexture(alpha, size, size)
  texture.needsUpdate = true
  texture.minFilter = texture.magFilter = T.LinearFilter
  const shadow = add(platform, new T.PlaneGeometry(.53, .38), new T.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false,
  }), 0, -.1215)
  shadow.rotation.x = -Math.PI / 2
  shadow.castShadow = false
  return { refreshEnvironment, platform, key, dispose: () => environment?.dispose() }
}

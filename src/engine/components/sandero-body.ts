import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Assembly } from './assembly'
import { brakeKinematics, exteriorDoorPose, steeringKinematics, suspensionKinematics } from '../kinematics/chassis'
import { gearboxKinematics, type GearId } from '../kinematics/transmission'
import type { GuideMotion } from '../../scene/view'

const vehicle = { section: 'vehicle', exterior: true } as const

let loadedListeners: (() => void)[] = []
export function onSanderoExteriorLoaded(cb: () => void) {
  loadedListeners.push(cb)
  return () => { loadedListeners = loadedListeners.filter(fn => fn !== cb) }
}

function upgradeBodyMaterials(root: T.Object3D) {
  root.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return
    obj.castShadow = true
    obj.receiveShadow = true
    const mat = obj.material as T.MeshStandardMaterial
    if (mat?.name === 'SanderoPaint') {
      obj.material = new T.MeshPhysicalMaterial({
        color: 0xa4aebc,
        metalness: .62,
        roughness: .22,
        clearcoat: .95,
        clearcoatRoughness: .10,
        side: T.DoubleSide,
      })
    } else if (mat?.name === 'SanderoGlass') {
      obj.material = new T.MeshPhysicalMaterial({
        color: 0x0e1824,
        metalness: .18,
        roughness: .08,
        transparent: true,
        opacity: .66,
        clearcoat: .9,
        side: T.DoubleSide,
      })
    }
  })
}

/**
 * Loads the calibrated Renault Sandero II (2018 BR) 3D model from `/models/sandero-2018.glb`:
 * - Articulated Hood (`SanderoHood`), 4 Doors (`SanderoDoorLF/RF/LR/RR`), and Tailgate (`SanderoBoot`) on real hinges
 * - Structural Engine Bay (`SanderoEngineBay` = firewall, strut towers, front core support)
 * - Authentic Cabin Interior (`SanderoInterior` = Sandero dashboard, gauges, seats, center console)
 * - Steerable & spinning 185/65 R15 wheels (`SanderoWheel`) + STATIONARY brake calipers (`SanderoCaliper`)!
 */
export function buildSanderoExterior(
  assembly: Assembly,
  params: {
    frontAxleZ: number
    rearAxleZ: number
    diffY: number
    resolveShift: (motion?: GuideMotion) => { gear: GearId, fromGear?: GearId, shiftProgress: number }
  },
) {
  const { frontAxleZ, rearAxleZ, diffY, resolveShift } = params

  // Articulated panel references populated asynchronously once GLB loads
  const hinges: {
    hood?: T.Object3D
    doorLF?: T.Object3D
    doorRF?: T.Object3D
    doorLR?: T.Object3D
    doorRR?: T.Object3D
    boot?: T.Object3D
  } = {}
  const smoothHinge = { hood: 0, doors: 0, boot: 0 }

  const body = assembly.add('carBody', {
    ...vehicle,
    pose: (_object, _state, _timing, motion) => {
      const target = exteriorDoorPose(Boolean(motion?.hoodOpen), Boolean(motion?.doorsOpen), Boolean(motion?.bootOpen))
      smoothHinge.hood += (target.hoodX - smoothHinge.hood) * 0.22
      smoothHinge.doors += (target.doorRightY - smoothHinge.doors) * 0.22
      smoothHinge.boot += (target.bootX - smoothHinge.boot) * 0.22
      if (hinges.hood) hinges.hood.rotation.x = smoothHinge.hood
      if (hinges.doorLF) hinges.doorLF.rotation.y = -smoothHinge.doors
      if (hinges.doorLR) hinges.doorLR.rotation.y = -smoothHinge.doors
      if (hinges.doorRF) hinges.doorRF.rotation.y = smoothHinge.doors
      if (hinges.doorRR) hinges.doorRR.rotation.y = smoothHinge.doors
      if (hinges.boot) hinges.boot.rotation.x = smoothHinge.boot
    },
  })

  // Invisible bounding proxy keeps headless Node/Vitest tests valid before GLB loads
  const placeholder = new T.Mesh(
    new T.BoxGeometry(1.73, 1.32, 4.06),
    new T.MeshStandardMaterial({ color: 0x9aa4b2, transparent: true, opacity: 0, depthWrite: false }),
  )
  placeholder.position.set(0, .44, -1.36)
  body.add(placeholder)

  // Separate inspectable parts for the real Engine Bay structure & Cabin Interior!
  const engineBay = assembly.add('carEngineBay', vehicle)
  const cabinInterior = assembly.add('carInterior', vehicle)

  // Each wheel assembly has:
  //   hubHolder (suspension vertical travel + front steering yaw)
  //     ├── caliperSlot (STATIONARY on steering knuckle — NEVER spins with the axle!)
  //     └── spinGroup (rotates around X with JH3 gearbox / brake slowdown!)
  const wheelUnits: {
    hubHolder: T.Group
    spinGroup: T.Group
    caliperSlot: T.Group
    baseY: number
    side: number
    front: boolean
  }[] = []

  // Calibrated to official Sandero 2018 BR track width (1.497 m front / 1.486 m rear)
  const wheelCoords: readonly [number, number, boolean][] = [
    [-.752, frontAxleZ, true],
    [.752, frontAxleZ, true],
    [-.746, rearAxleZ, false],
    [.746, rearAxleZ, false],
  ]

  const caliperHighlightMat = new T.MeshStandardMaterial({ color: 0xc94228, roughness: .36, metalness: .56, side: T.DoubleSide })

  const wheels = assembly.add('carWheels', {
    ...vehicle,
    pose: (_object, state, _timing, motion) => {
      const moving = motion?.visual ? motion.visual.axlesMoving : true
      const kin = gearboxKinematics(state.angle, resolveShift(motion))
      const br = brakeKinematics(motion?.brakeLevel ?? 0, motion?.brakeAbs ?? true, motion?.chassisTime ?? 0)
      const st = steeringKinematics(motion?.steerDeg ?? 0)
      const susp = suspensionKinematics(Boolean(motion?.suspensionBump), motion?.chassisTime ?? 0)
      const rad = moving ? kin.wheelRad * (br.pedalRatio > .05 ? Math.max(.08, br.wheelSpeedFactor) : 1) : 0
      caliperHighlightMat.emissive.setHex(br.absModulating ? 0xff6b1a : 0xd92b1e)
      caliperHighlightMat.emissiveIntensity = br.thermalGlow * (br.absModulating ? (.45 + .55 * br.absPulse) : .7)

      for (const item of wheelUnits) {
        item.hubHolder.position.y = item.baseY + (item.front ? susp.frontCompressionM : susp.rearCompressionM)
        if (item.front) {
          item.hubHolder.rotation.y = item.side > 0 ? st.leftWheelRad : st.rightWheelRad
          item.spinGroup.rotation.x = rad
        }
      }
    },
  })

  for (const [wx, wz, front] of wheelCoords) {
    const hubHolder = new T.Group()
    hubHolder.position.set(wx, diffY, wz)
    const spinGroup = new T.Group()
    const caliperSlot = new T.Group()
    hubHolder.add(spinGroup, caliperSlot)
    wheels.add(hubHolder)
    wheelUnits.push({ hubHolder, spinGroup, caliperSlot, baseY: diffY, side: Math.sign(wx), front })
  }

  if (typeof window === 'undefined' || typeof fetch === 'undefined') return

  const loader = new GLTFLoader()
  const baseUrl = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'
  const modelUrl = `${baseUrl.replace(/\/$/, '')}/models/sandero-2018.glb`

  loader.load(
    modelUrl,
    gltf => {
      const root = gltf.scene
      const bodyNode = root.getObjectByName('SanderoBody')
      const hoodNode = root.getObjectByName('SanderoHood')
      const doorLF = root.getObjectByName('SanderoDoorLF')
      const doorRF = root.getObjectByName('SanderoDoorRF')
      const doorLR = root.getObjectByName('SanderoDoorLR')
      const doorRR = root.getObjectByName('SanderoDoorRR')
      const bootNode = root.getObjectByName('SanderoBoot')
      const bayNode = root.getObjectByName('SanderoEngineBay')
      const interiorNode = root.getObjectByName('SanderoInterior')
      const wheelNode = root.getObjectByName('SanderoWheel')
      const caliperNode = root.getObjectByName('SanderoCaliper')

      if (bodyNode) {
        placeholder.removeFromParent()
        upgradeBodyMaterials(bodyNode)
        body.add(bodyNode)
      }
      for (const [key, node] of [
        ['hood', hoodNode],
        ['doorLF', doorLF],
        ['doorRF', doorRF],
        ['doorLR', doorLR],
        ['doorRR', doorRR],
        ['boot', bootNode],
      ] as const) {
        if (!node) continue
        upgradeBodyMaterials(node)
        hinges[key] = node
        body.add(node)
      }

      if (bayNode) {
        bayNode.traverse(obj => {
          if (obj instanceof T.Mesh) {
            obj.castShadow = false
            obj.receiveShadow = true
          }
        })
        engineBay.add(bayNode)
      }

      if (interiorNode) {
        interiorNode.traverse(obj => {
          if (obj instanceof T.Mesh) {
            obj.castShadow = false
            obj.receiveShadow = true
          }
        })
        cabinInterior.add(interiorNode)
      }

      if (wheelNode) {
        wheelNode.traverse(obj => {
          if (!(obj instanceof T.Mesh)) return
          obj.castShadow = true
          obj.receiveShadow = true
          const mat = obj.material as T.MeshStandardMaterial
          if (mat?.name === 'SanderoAlloy') {
            obj.material = new T.MeshStandardMaterial({
              color: 0x8e99a8,
              metalness: .76,
              roughness: .30,
              side: T.DoubleSide,
            })
          }
        })
        wheelUnits.forEach((unit) => {
          const instance = wheelNode.clone(true)
          if (unit.side > 0) instance.rotation.y = Math.PI
          unit.spinGroup.add(instance)
        })
      }

      if (caliperNode) {
        caliperNode.traverse(obj => {
          if (obj instanceof T.Mesh) {
            obj.material = caliperHighlightMat
            obj.castShadow = false
            obj.receiveShadow = true
          }
        })
        // Mount stationary brake caliper ONLY on the front ventilated-disc wheels (rear uses drums!)
        wheelUnits.forEach((unit) => {
          if (!unit.front) return
          const cal = caliperNode.clone(true)
          if (unit.side > 0) cal.rotation.y = Math.PI
          unit.caliperSlot.add(cal)
        })
      }

      for (const cb of loadedListeners) cb()
    },
    undefined,
    err => {
      console.error('Falha ao carregar o modelo 3D real do Sandero (.glb)', err)
    },
  )
}

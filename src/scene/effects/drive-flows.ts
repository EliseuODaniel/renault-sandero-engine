import * as T from 'three'
import { vehicleFlowPaths } from '../../engine/components/vehicle'
import { gearboxLayout, gears, reverseIdlerAxis, type GearId } from '../../engine/kinematics/transmission'
import { cylinderX, deck, degrees, flywheelMount } from '../../engine/specifications/b4d'
import type { DriveFlowKind, GuideMotion, SceneOptions } from '../view'

type PathTrack = {
  flows: readonly DriveFlowKind[]
  curve: T.CatmullRomCurve3
  length: number
  count: number
  positions: T.BufferAttribute
  dots: T.Points
  guide: T.Line
  arrow: T.Mesh
  dotSize: number
  speed: number
  kind?: 'coolant-radiator' | 'coolant-bypass' | 'clutch-bridge' | 'fan-air'
}

const makeCurve = (points: readonly [number, number, number][]) =>
  new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))

function circlePoints(x: number, y: number, z: number, radius: number, segments = 24): [number, number, number][] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const theta = (i / segments) * Math.PI * 2
    return [x, y + Math.cos(theta) * radius, z + Math.sin(theta) * radius]
  })
}

export function createDriveFlows(scene: T.Scene) {
  const group = new T.Group()
  group.name = 'Fluxos do guia'
  scene.add(group)

  const arrowGeometry = new T.ConeGeometry(.009, .026, 12)
  const up = new T.Vector3(0, 1, 0)
  const sample = new T.Vector3()
  const tangent = new T.Vector3()

  function track(
    flows: readonly DriveFlowKind[],
    points: readonly [number, number, number][],
    color: number,
    options: { spacing?: number, dotSize?: number, speed?: number, kind?: PathTrack['kind'] } = {},
  ): PathTrack {
    const curve = makeCurve(points)
    const length = curve.getLength()
    const count = Math.max(3, Math.ceil(length / (options.spacing ?? .065)))
    const positions = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
    const dotSize = options.dotSize ?? .014
    const dots = new T.Points(
      new T.BufferGeometry().setAttribute('position', positions),
      new T.PointsMaterial({ color, size: dotSize, depthTest: false, depthWrite: false, transparent: true, opacity: .95 }),
    )
    dots.frustumCulled = false
    dots.renderOrder = 14
    const guide = new T.Line(
      new T.BufferGeometry().setFromPoints(curve.getPoints(72)),
      new T.LineBasicMaterial({ color, transparent: true, opacity: .52, depthTest: false, depthWrite: false }),
    )
    guide.renderOrder = 13
    const arrow = new T.Mesh(
      arrowGeometry,
      new T.MeshBasicMaterial({ color, transparent: true, opacity: .92, depthTest: false, depthWrite: false }),
    )
    arrow.renderOrder = 15
    group.add(guide, dots, arrow)
    return { flows, curve, length, count, positions, dots, guide, arrow, dotSize, speed: options.speed ?? .0016, kind: options.kind }
  }

  const flywheelRing = circlePoints(flywheelMount.x, 0, 0, flywheelMount.ringRadius + .014)
  const leftHubRing = circlePoints(.742, -.056, -.15, .062, 20)
  const rightHubRing = circlePoints(-.746, -.056, -.15, .062, 20)
  const pinionRing = circlePoints(flywheelMount.x, 0, flywheelMount.ringRadius + flywheelMount.ringRadius * 9 / 96, .019, 16)
  const pistonThrust: [number, number, number][] = [
    [cylinderX(1), deck + .005, .004],
    [cylinderX(1), deck - .052, .004],
    [cylinderX(1), .055, .004],
  ]

  const tracks: PathTrack[] = [
    track(['start-crank', 'power-stroke', 'clutch-open', 'clutch-close', 'drivetrain'], flywheelRing, 0xffbe57, { spacing: .065, dotSize: .012, speed: .0022 }),
    track(['start-crank'], pinionRing, 0x73d7ff, { spacing: .028, dotSize: .009, speed: -.0026 }),
    track(['intake-air'], vehicleFlowPaths.airIntake, 0x62d1ff, { spacing: .058, dotSize: .018, speed: .0018 }),
    track(['fuel-feed'], vehicleFlowPaths.fuelFeed, 0xffc354, { spacing: .105, dotSize: .032, speed: .0046 }),
    track(['power-stroke'], pistonThrust, 0xff9f45, { spacing: .025, dotSize: .011, speed: .0018 }),
    track(['coolant'], vehicleFlowPaths.coolantBypass, 0x6bcfff, { spacing: .055, dotSize: .012, speed: .0016, kind: 'coolant-bypass' }),
    track(['coolant'], vehicleFlowPaths.coolantHot, 0xff9b42, { spacing: .065, dotSize: .015, speed: .0020, kind: 'coolant-radiator' }),
    track(['coolant'], vehicleFlowPaths.coolantCold, 0x5ccaff, { spacing: .065, dotSize: .015, speed: .0020, kind: 'coolant-radiator' }),
    track(['coolant'], [[-.11, .13, .47], [-.11, .13, .26]], 0x9be5ff, { spacing: .048, dotSize: .011, speed: .0014, kind: 'fan-air' }),
    track(['coolant'], [[.11, .08, .47], [.11, .08, .26]], 0x9be5ff, { spacing: .048, dotSize: .011, speed: .0014, kind: 'fan-air' }),
    track(['charging'], vehicleFlowPaths.beltDrive, 0xffbe57, { spacing: .042, dotSize: .011, speed: .0019 }),
    track(['clutch-close'], vehicleFlowPaths.clutchInput, 0xffbe57, { spacing: .035, dotSize: .012, speed: .0018, kind: 'clutch-bridge' }),
    track(['drivetrain'], vehicleFlowPaths.drivetrainLeft, 0xffbe57, { spacing: .068, dotSize: .018, speed: .0024 }),
    track(['drivetrain'], vehicleFlowPaths.drivetrainRight, 0xffbe57, { spacing: .075, dotSize: .018, speed: .0024 }),
    track(['drivetrain'], leftHubRing, 0x73d7ff, { spacing: .045, dotSize: .015, speed: .0018 }),
    track(['drivetrain'], rightHubRing, 0x73d7ff, { spacing: .045, dotSize: .015, speed: .0018 }),
  ]

  // Dedicated starter actuator indicator arrow (shows +X engagement in step 0 and -X retraction in step 4).
  const pinionCue = new T.Mesh(
    new T.ConeGeometry(.010, .028, 12),
    new T.MeshBasicMaterial({ color: 0x73d7ff, transparent: true, opacity: .95, depthTest: false, depthWrite: false }),
  )
  pinionCue.renderOrder = 16
  pinionCue.visible = false
  group.add(pinionCue)

  // Dedicated visual transition bridge connecting the previous step's responder to the next step's initiator.
  const bridgeDotsCount = 12
  const bridgePositions = new T.BufferAttribute(new Float32Array(bridgeDotsCount * 3), 3).setUsage(T.DynamicDrawUsage)
  const bridgeDots = new T.Points(
    new T.BufferGeometry().setAttribute('position', bridgePositions),
    new T.PointsMaterial({ color: 0xffe082, size: .022, transparent: true, opacity: .95, depthTest: false, depthWrite: false }),
  )
  bridgeDots.frustumCulled = false
  bridgeDots.renderOrder = 18
  const bridgeLinePositions = new T.BufferAttribute(new Float32Array(33 * 3), 3).setUsage(T.DynamicDrawUsage)
  const bridgeLine = new T.Line(
    new T.BufferGeometry().setAttribute('position', bridgeLinePositions),
    new T.LineBasicMaterial({ color: 0xffcf5c, transparent: true, opacity: .55, depthTest: false, depthWrite: false }),
  )
  bridgeLine.frustumCulled = false
  bridgeLine.renderOrder = 17
  bridgeDots.visible = bridgeLine.visible = false
  group.add(bridgeLine, bridgeDots)

  const bridgeStart = new T.Vector3()
  const bridgeMid = new T.Vector3()
  const bridgeEnd = new T.Vector3()
  const bridgeCurve = new T.QuadraticBezierCurve3(bridgeStart, bridgeMid, bridgeEnd)
  const coolColor = new T.Color(0x6bcfff)
  const warmColor = new T.Color(0xffa047)
  const mixedColor = new T.Color()

  // Dynamic per-gear 3D torque path inside the JH3 gearbox (1st..5th, Neutral, and Reverse via 3rd idler gear).
  const gearFlowCount = 26
  const gearFlowPositions = new T.BufferAttribute(new Float32Array(gearFlowCount * 3), 3).setUsage(T.DynamicDrawUsage)
  const gearFlowDots = new T.Points(
    new T.BufferGeometry().setAttribute('position', gearFlowPositions),
    new T.PointsMaterial({ color: 0xffbe57, size: .016, transparent: true, opacity: .96, depthTest: false, depthWrite: false }),
  )
  gearFlowDots.frustumCulled = false
  gearFlowDots.renderOrder = 16
  const gearFlowLinePositions = new T.BufferAttribute(new Float32Array(65 * 3), 3).setUsage(T.DynamicDrawUsage)
  const gearFlowLine = new T.Line(
    new T.BufferGeometry().setAttribute('position', gearFlowLinePositions),
    new T.LineBasicMaterial({ color: 0xffbe57, transparent: true, opacity: .68, depthTest: false, depthWrite: false }),
  )
  gearFlowLine.frustumCulled = false
  gearFlowLine.renderOrder = 15
  const gearFlowArrow = new T.Mesh(
    arrowGeometry,
    new T.MeshBasicMaterial({ color: 0xffbe57, transparent: true, opacity: .95, depthTest: false, depthWrite: false }),
  )
  gearFlowArrow.renderOrder = 17
  gearFlowDots.visible = gearFlowLine.visible = gearFlowArrow.visible = false
  group.add(gearFlowLine, gearFlowDots, gearFlowArrow)

  function gearPathPoints(gear: GearId): [number, number, number][] {
    const { inputAxis, outputAxis, finalPinionX, diffX, diffY, diffZ, reverseX } = gearboxLayout
    const spec = gears[gear]
    if (gear === 'N') {
      return [
        [flywheelMount.x, 0, 0],
        [.235, inputAxis.y, inputAxis.z],
        [.350, inputAxis.y, inputAxis.z],
        [.485, inputAxis.y, inputAxis.z],
      ]
    }
    if (gear === 'R') {
      // Detours visibly through the 3rd reverse idler gear on its offset shaft!
      return [
        [flywheelMount.x, 0, 0],
        [.240, inputAxis.y, inputAxis.z],
        [reverseX, inputAxis.y, inputAxis.z],
        [reverseX, reverseIdlerAxis.y, reverseIdlerAxis.z],
        [reverseX, outputAxis.y, outputAxis.z],
        [finalPinionX, outputAxis.y, outputAxis.z],
        [diffX, diffY, diffZ],
        [.64, diffY, diffZ],
      ]
    }
    return [
      [flywheelMount.x, 0, 0],
      [.240, inputAxis.y, inputAxis.z],
      [spec.x, inputAxis.y, inputAxis.z],
      [spec.x, outputAxis.y, outputAxis.z],
      [finalPinionX, outputAxis.y, outputAxis.z],
      [diffX, diffY, diffZ],
      [.64, diffY, diffZ],
    ]
  }
  const gearCurves: Record<GearId, T.CatmullRomCurve3> = {
    N: makeCurve(gearPathPoints('N')),
    '1': makeCurve(gearPathPoints('1')),
    '2': makeCurve(gearPathPoints('2')),
    '3': makeCurve(gearPathPoints('3')),
    '4': makeCurve(gearPathPoints('4')),
    '5': makeCurve(gearPathPoints('5')),
    R: makeCurve(gearPathPoints('R')),
  }

  function freeFlows(options?: SceneOptions): readonly DriveFlowKind[] {
    if (!options?.vehicleScope || options.guideVisual || options.systemFlows === false || options.particles <= 0) return []
    if (!['xray', 'cutaway', 'assembly'].includes(options.mode)) return []
    if (options.vehicleView === 'overview') return ['fuel-feed', 'intake-air', 'coolant']
    if (options.vehicleView === 'fuel') return ['fuel-feed']
    if (options.vehicleView === 'intake') return ['intake-air']
    if (options.vehicleView === 'cooling') return ['coolant']
    if (options.vehicleView === 'drivetrain') return ['gearbox-mesh']
    return []
  }

  return {
    update(angle: number, motion: GuideMotion, options?: SceneOptions) {
      const visual = motion.visual
      const activeFlows: readonly DriveFlowKind[] = visual ? [visual.flow] : freeFlows(options)
      group.visible = activeFlows.length > 0
      if (!group.visible) return

      const progress = visual ? motion.progress : 1
      const radiatorOpen = visual ? Math.max(0, Math.min(1, (progress - .16) / .38)) : 1
      const clutchCoupled = visual ? Math.max(0, Math.min(1, (progress - .32) / .24)) : 1
      const opaqueMode = !visual && options?.mode === 'assembly'
      const activeGear: GearId = visual?.gear ?? motion.gear ?? options?.gear ?? '1'
      const reverseDir = activeGear === 'R' ? -1 : 1
      const showGearMesh = activeFlows.includes('gearbox-mesh')

      for (const item of tracks) {
        const isHubRing = item.curve.getLength() < .42 && item.flows.includes('drivetrain')
        const active = (item.flows.some(flow => activeFlows.includes(flow))
          || (showGearMesh && activeGear !== 'N' && isHubRing))
          && !(opaqueMode && item.kind === 'coolant-bypass')
        item.guide.visible = item.dots.visible = item.arrow.visible = active
        if (!active) continue

        let alpha = opaqueMode ? .78 : 1
        if (item.kind === 'coolant-radiator') alpha *= .14 + .86 * radiatorOpen
        else if (item.kind === 'fan-air') alpha *= radiatorOpen
        else if (item.kind === 'clutch-bridge') alpha *= clutchCoupled
        else if (item.kind === 'coolant-bypass') {
          mixedColor.copy(coolColor).lerp(warmColor, Math.min(1, progress * 1.4))
          ;(item.dots.material as T.PointsMaterial).color.copy(mixedColor)
          ;(item.guide.material as T.LineBasicMaterial).color.copy(mixedColor)
          ;(item.arrow.material as T.MeshBasicMaterial).color.copy(mixedColor)
        }

        const guideMat = item.guide.material as T.LineBasicMaterial
        const dotMat = item.dots.material as T.PointsMaterial
        const arrowMat = item.arrow.material as T.MeshBasicMaterial
        if (isHubRing && showGearMesh) {
          const hubHex = activeGear === 'R' ? 0xff6e6e : 0x73d7ff
          guideMat.color.setHex(hubHex)
          dotMat.color.setHex(hubHex)
          arrowMat.color.setHex(hubHex)
        }
        guideMat.depthTest = dotMat.depthTest = arrowMat.depthTest = opaqueMode
        guideMat.opacity = .52 * alpha
        dotMat.opacity = .95 * alpha
        arrowMat.opacity = .92 * alpha
        item.arrow.visible = alpha > .22

        const speed = isHubRing && showGearMesh ? item.speed * reverseDir / Math.max(.79, Math.abs(gears[activeGear].ratio) / 2.2) : item.speed
        const travelOffset = ((angle * speed) / item.length % 1 + 1) % 1
        for (let i = 0; i < item.count; i++) {
          const u = (i / item.count + travelOffset) % 1
          item.curve.getPointAt(u, sample)
          item.positions.setXYZ(i, sample.x, sample.y, sample.z)
        }
        item.positions.needsUpdate = true

        const headU = (travelOffset + .5) % 1
        item.curve.getPointAt(headU, item.arrow.position)
        item.curve.getTangentAt(headU, tangent)
        if (speed < 0) tangent.negate()
        item.arrow.quaternion.setFromUnitVectors(up, tangent.normalize())
      }

      // Render dynamic per-gear torque flow path through the exact meshed gear pair (or reverse idler!).
      gearFlowDots.visible = gearFlowLine.visible = gearFlowArrow.visible = showGearMesh
      if (showGearMesh) {
        const curve = gearCurves[activeGear]
        const colorHex = activeGear === 'R' ? 0xff6e6e : activeGear === 'N' ? 0x73d7ff : 0xffbe57
        ;(gearFlowLine.material as T.LineBasicMaterial).color.setHex(colorHex)
        ;(gearFlowDots.material as T.PointsMaterial).color.setHex(colorHex)
        ;(gearFlowArrow.material as T.MeshBasicMaterial).color.setHex(colorHex)
        ;(gearFlowLine.material as T.LineBasicMaterial).depthTest = opaqueMode
        ;(gearFlowDots.material as T.PointsMaterial).depthTest = opaqueMode
        ;(gearFlowArrow.material as T.MeshBasicMaterial).depthTest = opaqueMode
        for (let i = 0; i <= 64; i++) {
          curve.getPoint(i / 64, sample)
          gearFlowLinePositions.setXYZ(i, sample.x, sample.y, sample.z)
        }
        gearFlowLinePositions.needsUpdate = true
        const len = curve.getLength()
        const flowSpeed = activeGear === 'N' ? .0016 : .0016 + .0014 / Math.max(.79, Math.abs(gears[activeGear].ratio))
        const offset = ((angle * flowSpeed) / len % 1 + 1) % 1
        for (let i = 0; i < gearFlowCount; i++) {
          const u = (i / gearFlowCount + offset) % 1
          curve.getPointAt(u, sample)
          gearFlowPositions.setXYZ(i, sample.x, sample.y, sample.z)
        }
        gearFlowPositions.needsUpdate = true
        const headU = (offset + .45) % 1
        curve.getPointAt(headU, gearFlowArrow.position)
        curve.getTangentAt(headU, tangent)
        gearFlowArrow.quaternion.setFromUnitVectors(up, tangent.normalize())
      }

      // Starter engagement (-X toward flywheel) in step 0 and retraction (+X away) in step 4.
      if (visual && (visual.flow === 'start-circuit' || visual.flow === 'power-stroke')) {
        const retracting = visual.flow === 'power-stroke'
        const activeCue = retracting ? progress > .18 && progress < .88 : progress < .82
        pinionCue.visible = activeCue
        if (activeCue) {
          const [px, py, pz] = vehicleFlowPaths.starterPinion
          const slide = retracting ? (progress - .18) / .70 : progress / .82
          pinionCue.position.set(px + (retracting ? -.018 + .042 * slide : .012 - .032 * slide), py + .034, pz)
          pinionCue.rotation.set(0, 0, retracting ? -Math.PI / 2 : Math.PI / 2)
          ;(pinionCue.material as T.MeshBasicMaterial).color.setHex(retracting ? 0x73d7ff : 0xffbe57)
        }
      } else {
        pinionCue.visible = false
      }

      // Smooth visual handoff trail between outgoing and incoming steps during camera/angle transition.
      const hasBridge = Boolean(visual && motion.entering && visual.transitionFrom && visual.transitionTo)
      if (hasBridge && visual) {
        bridgeStart.set(...visual.transitionFrom!)
        bridgeEnd.set(...visual.transitionTo!)
        const dist = bridgeStart.distanceTo(bridgeEnd)
        if (dist > .03) {
          bridgeMid.copy(bridgeStart).lerp(bridgeEnd, .5)
          bridgeMid.y += Math.min(.22, .05 + dist * .22)
          for (let i = 0; i <= 32; i++) {
            bridgeCurve.getPoint(i / 32, sample)
            bridgeLinePositions.setXYZ(i, sample.x, sample.y, sample.z)
          }
          bridgeLinePositions.needsUpdate = true
          const head = Math.max(0, Math.min(1, motion.transition))
          for (let i = 0; i < bridgeDotsCount; i++) {
            const u = Math.max(0, Math.min(1, head - i * .032))
            bridgeCurve.getPoint(u, sample)
            bridgePositions.setXYZ(i, sample.x, sample.y, sample.z)
          }
          bridgePositions.needsUpdate = true
          const fade = Math.sin(Math.min(1, head) * Math.PI)
          ;(bridgeLine.material as T.LineBasicMaterial).opacity = .22 + .45 * fade
          ;(bridgeDots.material as T.PointsMaterial).opacity = .45 + .55 * fade
          bridgeDots.visible = bridgeLine.visible = true
        } else {
          bridgeDots.visible = bridgeLine.visible = false
        }
      } else {
        bridgeDots.visible = bridgeLine.visible = false
      }

      // Keep crank-angle dependency referenced cleanly.
      void degrees
    },
  }
}

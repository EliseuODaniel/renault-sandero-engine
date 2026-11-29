import * as T from 'three'
import { vehicleFlowPaths } from '../../engine/components/vehicle'
import { gearboxLayout, gears, reverseIdlerAxis, type GearId } from '../../engine/kinematics/transmission'
import { cylinderX, deck, degrees, flywheelMount } from '../../engine/specifications/b4d'
import type { DriveFlowKind, GuideMotion, SceneOptions } from '../view'

type PathTrack = {
  flows: readonly DriveFlowKind[]
  curve: T.CatmullRomCurve3
  length: number
  tube: T.Mesh
  tubeMaterial: T.ShaderMaterial
  arrows: T.Mesh[]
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

function createFlowTubeMaterial(color: number, repeats: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uColor: { value: new T.Color(color) },
      uPhase: { value: 0 },
      uAlpha: { value: 0.88 },
      uRepeats: { value: repeats },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPhase;
      uniform float uAlpha;
      uniform float uRepeats;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float wave = 0.5 + 0.5 * sin((vUv.x * uRepeats - uPhase) * 6.2831853);
        float pulse = pow(wave, 2.6);
        float core = 0.45 + 0.55 * abs(vNormalView.z);
        vec3 col = mix(uColor * 0.85, uColor * 1.55 + vec3(0.18), pulse);
        float alpha = uAlpha * (0.28 + 0.68 * pulse) * core;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

export function createDriveFlows(scene: T.Scene) {
  const group = new T.Group()
  group.name = 'Fluxos do guia'
  scene.add(group)

  const arrowGeometry = new T.ConeGeometry(.016, .042, 12)
  const smallArrowGeometry = new T.ConeGeometry(.010, .028, 12)
  const up = new T.Vector3(0, 1, 0)
  const sample = new T.Vector3()
  const tangent = new T.Vector3()

  function track(
    flows: readonly DriveFlowKind[],
    points: readonly [number, number, number][],
    color: number,
    options: {
      radius?: number
      arrowCount?: number
      smallArrows?: boolean
      repeats?: number
      speed?: number
      kind?: PathTrack['kind']
    } = {},
  ): PathTrack {
    const curve = makeCurve(points)
    const length = curve.getLength()
    const radius = options.radius ?? .008
    const tubularSegments = Math.max(24, Math.min(120, Math.round(length * 46)))
    const repeats = options.repeats ?? Math.max(2.5, length * 3.8)
    const tubeMaterial = createFlowTubeMaterial(color, repeats)
    const tube = new T.Mesh(new T.TubeGeometry(curve, tubularSegments, radius, 10, false), tubeMaterial)
    tube.frustumCulled = false
    tube.renderOrder = 13

    const arrowCount = options.arrowCount ?? Math.max(2, Math.min(7, Math.round(length / .42)))
    const geo = options.smallArrows ? smallArrowGeometry : arrowGeometry
    const arrowMat = new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: .95,
      depthTest: false,
      depthWrite: false,
    })
    const arrows = Array.from({ length: arrowCount }, () => {
      const cone = new T.Mesh(geo, arrowMat)
      cone.renderOrder = 15
      group.add(cone)
      return cone
    })
    group.add(tube)
    return { flows, curve, length, tube, tubeMaterial, arrows, speed: options.speed ?? .0016, kind: options.kind }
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
    track(['start-crank', 'power-stroke', 'clutch-open', 'clutch-close', 'drivetrain'], flywheelRing, 0xffbe57, { radius: .006, arrowCount: 3, smallArrows: true, speed: .0022 }),
    track(['start-crank'], pinionRing, 0x73d7ff, { radius: .0045, arrowCount: 2, smallArrows: true, speed: -.0026 }),
    track(['intake-air'], vehicleFlowPaths.airIntake, 0x56d8ff, { radius: .015, arrowCount: 4, repeats: 5, speed: .0020 }),
    track(['fuel-feed'], vehicleFlowPaths.fuelFeed, 0xffc645, { radius: .014, arrowCount: 7, repeats: 10, speed: .0048 }),
    track(['power-stroke'], pistonThrust, 0xff9f45, { radius: .0055, arrowCount: 2, smallArrows: true, speed: .0018 }),
    track(['coolant'], vehicleFlowPaths.coolantBypass, 0x6bcfff, { radius: .007, arrowCount: 2, smallArrows: true, speed: .0016, kind: 'coolant-bypass' }),
    track(['coolant'], vehicleFlowPaths.coolantHot, 0xff9b42, { radius: .011, arrowCount: 3, speed: .0020, kind: 'coolant-radiator' }),
    track(['coolant'], vehicleFlowPaths.coolantCold, 0x5ccaff, { radius: .011, arrowCount: 3, speed: .0020, kind: 'coolant-radiator' }),
    track(['coolant'], [[-.11, .13, .47], [-.11, .13, .26]], 0x9be5ff, { radius: .007, arrowCount: 2, smallArrows: true, speed: .0014, kind: 'fan-air' }),
    track(['coolant'], [[.11, .08, .47], [.11, .08, .26]], 0x9be5ff, { radius: .007, arrowCount: 2, smallArrows: true, speed: .0014, kind: 'fan-air' }),
    track(['charging'], vehicleFlowPaths.beltDrive, 0xffbe57, { radius: .006, arrowCount: 3, smallArrows: true, speed: .0019 }),
    track(['clutch-close'], vehicleFlowPaths.clutchInput, 0xffbe57, { radius: .007, arrowCount: 2, smallArrows: true, speed: .0018, kind: 'clutch-bridge' }),
    track(['drivetrain'], vehicleFlowPaths.drivetrainLeft, 0xffbe57, { radius: .010, arrowCount: 3, smallArrows: true, speed: .0024 }),
    track(['drivetrain'], vehicleFlowPaths.drivetrainRight, 0xffbe57, { radius: .010, arrowCount: 3, smallArrows: true, speed: .0024 }),
    track(['drivetrain'], leftHubRing, 0x73d7ff, { radius: .007, arrowCount: 2, smallArrows: true, speed: .0018 }),
    track(['drivetrain'], rightHubRing, 0x73d7ff, { radius: .007, arrowCount: 2, smallArrows: true, speed: .0018 }),
  ]

  // Dedicated starter actuator indicator arrow (shows -X engagement in step 0 and +X retraction in step 4).
  const pinionCue = new T.Mesh(
    new T.ConeGeometry(.012, .030, 12),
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
    new T.PointsMaterial({ color: 0xffe082, size: .024, transparent: true, opacity: .95, depthTest: false, depthWrite: false }),
  )
  bridgeDots.frustumCulled = false
  bridgeDots.renderOrder = 18
  const bridgeLinePositions = new T.BufferAttribute(new Float32Array(33 * 3), 3).setUsage(T.DynamicDrawUsage)
  const bridgeLine = new T.Line(
    new T.BufferGeometry().setAttribute('position', bridgeLinePositions),
    new T.LineBasicMaterial({ color: 0xffcf5c, transparent: true, opacity: .6, depthTest: false, depthWrite: false }),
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

  // Dynamic per-gear volumetric 3D torque tube + moving arrows inside the JH3 gearbox.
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
  const gearTubeMaterial = createFlowTubeMaterial(0xffbe57, 5.5)
  const gearTubes: Record<GearId, T.Mesh> = {
    N: new T.Mesh(new T.TubeGeometry(gearCurves.N, 36, .0075, 10, false), gearTubeMaterial),
    '1': new T.Mesh(new T.TubeGeometry(gearCurves['1'], 56, .0085, 10, false), gearTubeMaterial),
    '2': new T.Mesh(new T.TubeGeometry(gearCurves['2'], 56, .0085, 10, false), gearTubeMaterial),
    '3': new T.Mesh(new T.TubeGeometry(gearCurves['3'], 56, .0085, 10, false), gearTubeMaterial),
    '4': new T.Mesh(new T.TubeGeometry(gearCurves['4'], 56, .0085, 10, false), gearTubeMaterial),
    '5': new T.Mesh(new T.TubeGeometry(gearCurves['5'], 56, .0085, 10, false), gearTubeMaterial),
    R: new T.Mesh(new T.TubeGeometry(gearCurves.R, 64, .0095, 10, false), gearTubeMaterial),
  }
  for (const mesh of Object.values(gearTubes)) {
    mesh.renderOrder = 15
    mesh.visible = false
    group.add(mesh)
  }
  const gearArrowMat = new T.MeshBasicMaterial({ color: 0xffbe57, transparent: true, opacity: .95, depthTest: false, depthWrite: false })
  const gearFlowArrows = Array.from({ length: 4 }, () => {
    const cone = new T.Mesh(smallArrowGeometry, gearArrowMat)
    cone.renderOrder = 17
    cone.visible = false
    group.add(cone)
    return cone
  })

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

      const hideGasFuel = options?.gasFuelFlows === false && !visual
      for (const item of tracks) {
        const isHubRing = item.curve.getLength() < .42 && item.flows.includes('drivetrain')
        const blockedByGasFuelToggle = hideGasFuel && item.flows.every(flow => flow === 'intake-air' || flow === 'fuel-feed')
        const active = !blockedByGasFuelToggle && (item.flows.some(flow => activeFlows.includes(flow))
          || (showGearMesh && activeGear !== 'N' && isHubRing))
          && !(opaqueMode && item.kind === 'coolant-bypass')
        item.tube.visible = active
        for (const cone of item.arrows) cone.visible = active
        if (!active) continue

        let alpha = opaqueMode ? .82 : 1
        if (item.kind === 'coolant-radiator') alpha *= .18 + .82 * radiatorOpen
        else if (item.kind === 'fan-air') alpha *= radiatorOpen
        else if (item.kind === 'clutch-bridge') alpha *= clutchCoupled
        else if (item.kind === 'coolant-bypass') {
          mixedColor.copy(coolColor).lerp(warmColor, Math.min(1, progress * 1.4))
          item.tubeMaterial.uniforms.uColor.value.copy(mixedColor)
          ;(item.arrows[0].material as T.MeshBasicMaterial).color.copy(mixedColor)
        }

        const arrowMat = item.arrows[0].material as T.MeshBasicMaterial
        if (isHubRing && showGearMesh) {
          const hubHex = activeGear === 'R' ? 0xff6e6e : 0x73d7ff
          item.tubeMaterial.uniforms.uColor.value.setHex(hubHex)
          arrowMat.color.setHex(hubHex)
        }
        item.tubeMaterial.depthTest = arrowMat.depthTest = opaqueMode
        item.tubeMaterial.uniforms.uAlpha.value = .90 * alpha
        arrowMat.opacity = .95 * alpha

        const speed = isHubRing && showGearMesh ? item.speed * reverseDir / Math.max(.79, Math.abs(gears[activeGear].ratio) / 2.2) : item.speed
        const travelOffset = ((angle * speed) / item.length % 1 + 1) % 1
        item.tubeMaterial.uniforms.uPhase.value = travelOffset * item.tubeMaterial.uniforms.uRepeats.value

        const showArrows = alpha > .22
        for (let i = 0; i < item.arrows.length; i++) {
          const cone = item.arrows[i]
          cone.visible = showArrows
          if (!showArrows) continue
          const u = (i / item.arrows.length + travelOffset) % 1
          item.curve.getPointAt(u, cone.position)
          item.curve.getTangentAt(u, tangent)
          if (speed < 0) tangent.negate()
          cone.quaternion.setFromUnitVectors(up, tangent.normalize())
        }
      }

      // Render dynamic per-gear volumetric torque tube & moving arrows inside the JH3 gearbox.
      for (const [id, mesh] of Object.entries(gearTubes)) {
        mesh.visible = showGearMesh && id === activeGear
      }
      for (const cone of gearFlowArrows) cone.visible = showGearMesh
      if (showGearMesh) {
        const curve = gearCurves[activeGear]
        const colorHex = activeGear === 'R' ? 0xff6e6e : activeGear === 'N' ? 0x73d7ff : 0xffbe57
        gearTubeMaterial.uniforms.uColor.value.setHex(colorHex)
        gearArrowMat.color.setHex(colorHex)
        gearTubeMaterial.depthTest = gearArrowMat.depthTest = opaqueMode
        const len = curve.getLength()
        const flowSpeed = activeGear === 'N' ? .0016 : .0016 + .0014 / Math.max(.79, Math.abs(gears[activeGear].ratio))
        const offset = ((angle * flowSpeed) / len % 1 + 1) % 1
        gearTubeMaterial.uniforms.uPhase.value = offset * gearTubeMaterial.uniforms.uRepeats.value
        for (let i = 0; i < gearFlowArrows.length; i++) {
          const u = (i / gearFlowArrows.length + offset) % 1
          const cone = gearFlowArrows[i]
          curve.getPointAt(u, cone.position)
          curve.getTangentAt(u, tangent)
          cone.quaternion.setFromUnitVectors(up, tangent.normalize())
        }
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

      void degrees
    },
  }
}

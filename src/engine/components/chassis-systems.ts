import * as T from 'three'
import { box, cylinder, sleeve, tube } from '../geometry/shapes'
import { brakeKinematics, steeringKinematics, suspensionKinematics } from '../kinematics/chassis'
import { gearboxKinematics, type GearId } from '../kinematics/transmission'
import type { GuideMotion } from '../../scene/view'
import type { Assembly } from './assembly'
import { buildRenaultDiamond } from './sandero-body'

const vehicle = { section: 'vehicle', exterior: true } as const

// Exported 3D curves for animated DOT 4 brake fluid & electro-hydraulic steering assist flows!
export const chassisFlowPaths = {
  // Master cylinder (+0.34, +0.26, -0.25) -> Bosch ABS HCU (+0.48, +0.16, -0.26)
  masterToAbs: [
    [.34, .26, -.24],
    [.39, .24, -.25],
    [.44, .20, -.26],
    [.48, .17, -.26],
  ] as [number, number, number][],
  // ABS HCU -> Front Left (+X driver front caliper)
  absToFrontLeft: [
    [.49, .15, -.25],
    [.56, .12, -.22],
    [.64, .04, -.18],
    [.71, -.04, -.15],
  ] as [number, number, number][],
  // ABS HCU -> Front Right (-X passenger front caliper)
  absToFrontRight: [
    [.47, .15, -.28],
    [.22, .18, -.33],
    [-.22, .18, -.33],
    [-.58, .08, -.22],
    [-.71, -.04, -.15],
  ] as [number, number, number][],
  // ABS HCU -> Rear Left (+X driver rear drum)
  absToRearLeft: [
    [.49, .14, -.28],
    [.46, -.10, -.46],
    [.44, -.14, -1.45],
    [.48, -.12, -2.42],
    [.70, -.05, -2.74],
  ] as [number, number, number][],
  // ABS HCU -> Rear Right (-X passenger rear drum)
  absToRearRight: [
    [.47, .14, -.29],
    [.38, -.11, -.48],
    [-.34, -.14, -1.45],
    [-.46, -.12, -2.42],
    [-.70, -.05, -2.74],
  ] as [number, number, number][],
  // Electro-hydraulic power steering pump (front-left driver side +0.52, -0.01, +0.26) -> Pinion rotary valve (+0.24, -0.06, -0.265)
  steeringPressure: [
    [.52, .02, .26],
    [.50, -.04, .10],
    [.40, -.07, -.08],
    [.31, -.06, -.20],
    [.24, -.06, -.265],
  ] as [number, number, number][],
  steeringReturn: [
    [.24, -.08, -.28],
    [.33, -.09, -.18],
    [.45, -.07, -.02],
    [.53, -.02, .14],
    [.52, .07, .26],
  ] as [number, number, number][],
} as const

function buildHelicalSpring(
  radius: number,
  wireRadius: number,
  height: number,
  turns: number,
  material: T.Material,
) {
  const pts: T.Vector3[] = []
  const steps = turns * 18
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const theta = t * turns * Math.PI * 2
    pts.push(new T.Vector3(Math.cos(theta) * radius, (t - 0.5) * height, Math.sin(theta) * radius))
  }
  const curve = new T.CatmullRomCurve3(pts)
  return new T.Mesh(new T.TubeGeometry(curve, steps, wireRadius, 8, false), material)
}

export function buildChassisSystems(
  assembly: Assembly,
  params: {
    frontAxleZ: number
    rearAxleZ: number
    diffY: number
    resolveShift: (motion?: GuideMotion) => { gear: GearId, fromGear?: GearId, shiftProgress: number }
  },
) {
  const { frontAxleZ, rearAxleZ, diffY, resolveShift } = params
  const m = assembly.material

  const caliperMat = new T.MeshStandardMaterial({ color: 0xc94228, roughness: .38, metalness: .56 })
  const discMat = new T.MeshStandardMaterial({ color: 0xb6bec8, roughness: .28, metalness: .84 })
  const brakeLineMat = new T.MeshStandardMaterial({ color: 0x5c7c92, roughness: .42, metalness: .68 })
  const dot4Mat = new T.MeshPhysicalMaterial({ color: 0xf4c44e, roughness: .22, transparent: true, opacity: .78 })
  const springFrontMat = new T.MeshStandardMaterial({ color: 0xe6a628, roughness: .35, metalness: .52 })
  const springRearMat = new T.MeshStandardMaterial({ color: 0xd99a24, roughness: .38, metalness: .52 })
  const damperMat = new T.MeshStandardMaterial({ color: 0x222831, roughness: .45, metalness: .55 })
  const steerFluidMat = new T.MeshStandardMaterial({ color: 0x36b5c9, roughness: .32, metalness: .35 })
  const shoeMat = new T.MeshStandardMaterial({ color: 0xd16842, roughness: .52, metalness: .35 })
  const drumShellMat = new T.MeshStandardMaterial({ color: 0x454d58, roughness: .54, metalness: .62, transparent: true, opacity: .82 })

  // =========================================================================
  // 1. BRAKING SYSTEM & 3-PEDAL CABIN BOX (EMBREAGEM · FREIO · ACELERADOR + ABS/EBD)
  // =========================================================================
  const pedalPivot = new T.Group()
  pedalPivot.position.set(.333, .34, -.58)
  const clutchPedalPivot = new T.Group()
  clutchPedalPivot.position.set(.428, .34, -.58)
  const gasPedalPivot = new T.Group()
  gasPedalPivot.position.set(.238, .33, -.575)

  const brakeBooster = assembly.add('brakeBooster', {
    ...vehicle,
    pose: (_obj, state, _timing, motion) => {
      const b = brakeKinematics(motion?.brakeLevel ?? 0, motion?.brakeAbs ?? true, motion?.chassisTime ?? 0)
      const kin = gearboxKinematics(state.angle, resolveShift(motion))
      const rpmRatio = Math.max(0, Math.min(1, ((motion?.liveRpm ?? 0) - 950) / 5500))
      const gasRatio = motion?.throttleDown ? 0.95 : rpmRatio * 0.65
      pedalPivot.rotation.x = -b.pedalAngleRad
      clutchPedalPivot.rotation.x = -kin.clutchOpen * 0.42
      gasPedalPivot.rotation.x = -gasRatio * 0.36
    },
  })
  // Pedal do freio (centro)
  box(pedalPivot, .016, .20, .018, m.iron, 0, -.10, 0, .003)
  box(pedalPivot, .064, .052, .014, m.rubber, 0, -.20, .012, .004)
  // Pedal da embreagem (esquerda +X, reage às trocas de marcha do câmbio JH3!)
  box(clutchPedalPivot, .014, .20, .016, m.iron, 0, -.10, 0, .003)
  box(clutchPedalPivot, .058, .052, .014, m.rubber, 0, -.20, .012, .004)
  // Pedal do acelerador eletrônico (direita, reage ao pedal Acelerar / RPM!)
  box(gasPedalPivot, .012, .19, .014, m.iron, 0, -.095, 0, .003)
  box(gasPedalPivot, .042, .086, .012, m.rubber, 0, -.19, .012, .004)
  brakeBooster.add(pedalPivot, clutchPedalPivot, gasPedalPivot)
  // Pushrod through firewall into vacuum servo-freio drum
  cylinder(brakeBooster, .007, .22, m.polish, .34, .26, -.46, 'z', 14)
  cylinder(brakeBooster, .105, .072, damperMat, .34, .26, -.35, 'z', 32)
  // Tandem master cylinder ahead of the booster + translucent DOT 4 reservoir
  cylinder(brakeBooster, .024, .115, m.cast, .34, .26, -.26, 'z', 24)
  box(brakeBooster, .068, .058, .086, m.plastic, .34, .32, -.26, .010)
  box(brakeBooster, .058, .034, .076, dot4Mat, .34, .31, -.26, .006)
  cylinder(brakeBooster, .018, .014, m.rubber, .34, .355, -.26, 'y', 16)

  // Bosch 4-channel ABS / EBD hydraulic control unit (HCU)
  const absLedMat = new T.MeshStandardMaterial({ color: 0x3ec8ff, emissive: 0x1680b8, emissiveIntensity: .35, roughness: .3 })
  const absModule = assembly.add('absModule', {
    ...vehicle,
    pose: (_obj, _state, _timing, motion) => {
      const b = brakeKinematics(motion?.brakeLevel ?? 0, motion?.brakeAbs ?? true, motion?.chassisTime ?? 0)
      absLedMat.color.setHex(b.absModulating ? 0xff9f2e : b.pedalRatio > .05 ? 0xff4d3d : 0x3ec8ff)
      absLedMat.emissive.setHex(b.absModulating ? 0xff6a00 : b.pedalRatio > .05 ? 0xa81c14 : 0x1680b8)
      absLedMat.emissiveIntensity = b.absModulating ? 0.5 + 1.4 * b.absPulse : b.pedalRatio > .05 ? 0.9 : 0.3
    },
  })
  box(absModule, .086, .078, .074, m.milled, .48, .155, -.265, .008) // aluminum valve block
  cylinder(absModule, .034, .062, damperMat, .48, .155, -.208, 'z', 24) // ABS return pump motor
  box(absModule, .084, .074, .026, m.plastic, .48, .155, -.310, .006) // EBD/ABS ECU housing
  box(absModule, .058, .012, .008, absLedMat, .48, .198, -.265, .002) // status indicator strip
  for (let i = 0; i < 4; i++) {
    cylinder(absModule, .0055, .018, m.copper, .45 + i * .019, .202, -.252, 'y', 12)
  }

  // Rigid & flexible hydraulic brake lines to all 4 corners
  const brakeLines = assembly.add('brakeLines', vehicle)
  tube(brakeLines, chassisFlowPaths.masterToAbs, .0045, brakeLineMat, 20)
  tube(brakeLines, chassisFlowPaths.absToFrontLeft, .0042, brakeLineMat, 28)
  tube(brakeLines, chassisFlowPaths.absToFrontRight, .0042, brakeLineMat, 36)
  tube(brakeLines, chassisFlowPaths.absToRearLeft, .0040, brakeLineMat, 40)
  tube(brakeLines, chassisFlowPaths.absToRearRight, .0040, brakeLineMat, 40)

  // Front ventilated discs (258 mm) + stationary floating calipers (steerable with front knuckles!)
  const frontBrakeAssemblies: { steerGroup: T.Group, rotor: T.Group, padIn: T.Mesh, padOut: T.Mesh, side: number }[] = []
  const frontBrakes = assembly.add('frontBrakes', {
    ...vehicle,
    pose: (_obj, state, _timing, motion) => {
      const b = brakeKinematics(motion?.brakeLevel ?? 0, motion?.brakeAbs ?? true, motion?.chassisTime ?? 0)
      const st = steeringKinematics(motion?.steerDeg ?? 0)
      const susp = suspensionKinematics(Boolean(motion?.suspensionBump), motion?.chassisTime ?? 0)
      const kin = gearboxKinematics(state.angle, resolveShift(motion))
      const spin = kin.wheelRad * (b.pedalRatio > .05 ? Math.max(.08, b.wheelSpeedFactor) : 1)
      caliperMat.emissive.setHex(b.absModulating ? 0xff6b1a : 0xd92b1e)
      caliperMat.emissiveIntensity = b.thermalGlow * (b.absModulating ? (.45 + .55 * b.absPulse) : .72)
      discMat.emissive.setHex(0xd44a1c)
      discMat.emissiveIntensity = b.thermalGlow * .38
      for (const item of frontBrakeAssemblies) {
        item.steerGroup.rotation.y = item.side > 0 ? st.leftWheelRad : st.rightWheelRad
        item.steerGroup.position.y = diffY + susp.frontCompressionM
        item.rotor.rotation.x = spin
        const clamp = b.caliperClampMm * 0.001
        item.padIn.position.x = -item.side * (.016 - clamp)
        item.padOut.position.x = item.side * (.016 - clamp)
      }
    },
  })
  for (const side of [1, -1]) {
    const steerGroup = new T.Group()
    steerGroup.position.set(side * .708, diffY, frontAxleZ)
    const rotor = new T.Group()
    // 258 mm ventilated disc rotor (radius 0.129 m)
    sleeve(rotor, .129, .058, .020, discMat, 0, 0, 0, 'x')
    cylinder(rotor, .062, .034, m.forged, side * .006, 0, 0, 'x', 24)
    for (let i = 0; i < 8; i++) {
      const th = (i * Math.PI) / 4
      box(rotor, .022, .005, .042, m.iron, 0, Math.sin(th) * .095, Math.cos(th) * .095).rotation.x = -th
    }
    steerGroup.add(rotor)
    // Stationary caliper body straddling the rear edge of the front rotor
    box(steerGroup, .054, .112, .068, caliperMat, 0, .016, -.106, .010)
    cylinder(steerGroup, .022, .032, m.polish, -side * .022, .016, -.106, 'x', 18) // hydraulic piston
    const padIn = box(steerGroup, .009, .072, .048, shoeMat, -side * .016, .016, -.106, .002)
    const padOut = box(steerGroup, .009, .072, .048, shoeMat, side * .016, .016, -.106, .002)
    frontBrakes.add(steerGroup)
    frontBrakeAssemblies.push({ steerGroup, rotor, padIn, padOut, side })
  }

  // Rear 203 mm drum brakes with animated expanding brake shoes + hydraulic wheel cylinder!
  const rearDrumAssemblies: { group: T.Group, shoeFront: T.Mesh, shoeRear: T.Mesh }[] = []
  const rearBrakes = assembly.add('rearBrakes', {
    ...vehicle,
    pose: (_obj, _state, _timing, motion) => {
      const b = brakeKinematics(motion?.brakeLevel ?? 0, motion?.brakeAbs ?? true, motion?.chassisTime ?? 0)
      const susp = suspensionKinematics(Boolean(motion?.suspensionBump), motion?.chassisTime ?? 0)
      shoeMat.emissive.setHex(0xc93a1a)
      shoeMat.emissiveIntensity = b.thermalGlow * .55
      const expand = b.rearShoeExpandMm * 0.0022
      for (const item of rearDrumAssemblies) {
        item.group.position.y = diffY + susp.rearCompressionM
        item.shoeFront.position.z = .064 + expand
        item.shoeRear.position.z = -.064 - expand
      }
    },
  })
  for (const side of [1, -1]) {
    const group = new T.Group()
    group.position.set(side * .705, diffY, rearAxleZ)
    // Translucent outer 203 mm cast drum so internal shoes & cylinder are visible!
    sleeve(group, .102, .092, .052, drumShellMat, 0, 0, 0, 'x')
    cylinder(group, .098, .008, m.iron, -side * .026, 0, 0, 'x', 28) // backing plate
    cylinder(group, .014, .048, m.milled, 0, .062, 0, 'z', 16) // hydraulic wheel cylinder
    const shoeFront = box(group, .034, .112, .014, shoeMat, 0, -.004, .064, .004)
    const shoeRear = box(group, .034, .112, .014, shoeMat, 0, -.004, -.064, .004)
    cylinder(group, .005, .118, m.polish, 0, .034, 0, 'z', 10) // return spring
    rearBrakes.add(group)
    rearDrumAssemblies.push({ group, shoeFront, shoeRear })
  }

  // =========================================================================
  // 2. SUSPENSION (MCPHERSON DIANTEIRA + EIXO DE TORÇÃO TRASEIRO)
  // =========================================================================
  const frontStruts: { lowerArm: T.Group, spring: T.Mesh, knuckle: T.Group, pistonRod: T.Mesh, side: number }[] = []
  const frontSuspension = assembly.add('frontSuspension', {
    ...vehicle,
    pose: (_obj, _state, _timing, motion) => {
      const st = steeringKinematics(motion?.steerDeg ?? 0)
      const susp = suspensionKinematics(Boolean(motion?.suspensionBump), motion?.chassisTime ?? 0)
      for (const item of frontStruts) {
        item.spring.scale.y = susp.frontSpringScale
        item.spring.position.y = .235 + susp.frontCompressionM * 0.5
        item.pistonRod.position.y = .12 + susp.frontCompressionM * 0.85
        item.lowerArm.rotation.z = item.side * (susp.frontCompressionM / 0.36)
        item.knuckle.position.y = diffY + susp.frontCompressionM
        item.knuckle.rotation.y = item.side > 0 ? st.leftWheelRad : st.rightWheelRad
      }
    },
  })
  // Front subframe cradle (Berço do motor/suspensão)
  box(frontSuspension, .78, .028, .042, m.iron, 0, -.165, frontAxleZ - .14, .006)
  box(frontSuspension, .74, .028, .038, m.iron, 0, -.165, frontAxleZ + .14, .006)
  for (const side of [1, -1]) {
    box(frontSuspension, .042, .028, .32, m.iron, side * .37, -.165, frontAxleZ, .006)
  }
  // Anti-roll sway bar (Barra estabilizadora dianteira)
  tube(frontSuspension, [
    [-.60, -.12, frontAxleZ + .02],
    [-.46, -.15, frontAxleZ - .11],
    [0, -.15, frontAxleZ - .11],
    [.46, -.15, frontAxleZ - .11],
    [.60, -.12, frontAxleZ + .02],
  ], .011, springFrontMat, 36)

  for (const side of [1, -1]) {
    // Lower A-arm (Bandeja inferior) pivoted at subframe
    const lowerArm = new T.Group()
    lowerArm.position.set(side * .35, -.162, frontAxleZ)
    tube(lowerArm, [[0, 0, .11], [side * .31, .02, 0], [0, 0, -.11]], .014, m.forged, 24)
    frontSuspension.add(lowerArm)

    // Steering knuckle (Manga de eixo)
    const knuckle = new T.Group()
    knuckle.position.set(side * .675, diffY, frontAxleZ)
    box(knuckle, .042, .145, .062, m.cast, 0, 0, 0, .010)
    cylinder(knuckle, .036, .048, m.forged, side * .018, 0, 0, 'x', 20)
    // Steering arm extending rearward (-Z) to connect to tie-rod end!
    box(knuckle, .024, .024, .115, m.forged, -side * .028, -.032, -.068, .005)
    frontSuspension.add(knuckle)

    // MacPherson Strut (Torre amortecedor + mola helicoidal coaxial + coxim superior)
    const strutX = side * .635
    const strutTopY = .415
    cylinder(frontSuspension, .050, .026, m.rubber, strutX, strutTopY, frontAxleZ - .015, 'y', 22) // upper mount
    cylinder(frontSuspension, .025, .24, damperMat, side * .662, .07, frontAxleZ - .005, 'y', 18) // lower damper body
    const pistonRod = cylinder(frontSuspension, .011, .28, m.polish, side * .648, .12, frontAxleZ - .010, 'y', 14)
    const spring = buildHelicalSpring(.046, .0068, .25, 6, springFrontMat)
    spring.position.set(side * .648, .235, frontAxleZ - .012)
    spring.rotation.z = side * 0.11
    frontSuspension.add(spring)

    frontStruts.push({ lowerArm, spring, knuckle, pistonRod, side })
  }

  // Rear Torsion Beam Suspension (Eixo de torção traseiro + molas + amortecedores)
  const rearBeamGroup = new T.Group()
  rearBeamGroup.position.set(0, -.095, rearAxleZ + .34) // pivots at trailing-arm chassis bushings
  const rearSprings: T.Mesh[] = []
  const rearSuspension = assembly.add('rearSuspension', {
    ...vehicle,
    pose: (_obj, _state, _timing, motion) => {
      const susp = suspensionKinematics(Boolean(motion?.suspensionBump), motion?.chassisTime ?? 0)
      rearBeamGroup.rotation.x = -susp.rearCompressionM / 0.34
      for (const sp of rearSprings) {
        sp.scale.y = susp.rearSpringScale
        sp.position.y = .085 + susp.rearCompressionM * 0.5
      }
    },
  })
  // Transverse V-profile torsion beam connecting both rear trailing arms
  box(rearBeamGroup, 1.24, .048, .056, m.iron, 0, -.010, -.16, .008)
  for (const side of [1, -1]) {
    // Trailing arm from chassis pivot (z=0) back to rear wheel hub (z=-0.34)
    box(rearBeamGroup, .048, .056, .38, m.forged, side * .60, .016, -.18, .008)
    cylinder(rearBeamGroup, .026, .064, m.rubber, side * .60, 0, 0, 'x', 16) // pivot bushing
    cylinder(rearBeamGroup, .024, .11, m.milled, side * .655, .038, -.34, 'x', 18) // rear spindle hub
    // Rear coil spring & telescopic damper
    const rsp = buildHelicalSpring(.048, .0075, .22, 6, springRearMat)
    rsp.position.set(side * .56, .085, rearAxleZ + .04)
    rearSuspension.add(rsp)
    rearSprings.push(rsp)
    cylinder(rearSuspension, .022, .30, damperMat, side * .62, .11, rearAxleZ - .08, 'y', 16)
    cylinder(rearSuspension, .010, .18, m.polish, side * .62, .24, rearAxleZ - .08, 'y', 12)
  }
  rearSuspension.add(rearBeamGroup)

  // =========================================================================
  // 3. ELECTRO-HYDRAULIC STEERING SYSTEM (VOLANTE · COLUNA · CRUZETA · CREMALHEIRA · ELETROBOMBA)
  // =========================================================================
  // Exact 3-point kinematic chain aligned to the real Sandero steering column centerline (X = 0.333):
  //   Steering wheel hub (.333, .580, -.918) -> Firewall U-joint (.333, .24, -.40) -> Pinion rotary valve (.24, -.04, -.265)
  const pWheel = new T.Vector3(.333, .580, -.918)
  const pUJoint = new T.Vector3(.333, .24, -.40)
  const pPinion = new T.Vector3(.24, -.04, -.265)

  function makeAlignedShaft(from: T.Vector3, to: T.Vector3, radius: number, shaftMat: T.Material, stripeMat: T.Material) {
    const dir = to.clone().sub(from)
    const len = dir.length()
    const mount = new T.Group()
    mount.position.copy(from).addScaledVector(dir, 0.5)
    mount.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize())
    const spin = new T.Group()
    const rod = new T.Mesh(new T.CylinderGeometry(radius, radius, len, 18), shaftMat)
    // Subtle axial stripe so you can clearly see the shaft spin around its OWN centerline!
    const stripe = new T.Mesh(new T.BoxGeometry(radius * .45, len * .94, radius * .6), stripeMat)
    stripe.position.z = radius * .82
    spin.add(rod, stripe)
    mount.add(spin)
    return { mount, spin }
  }

  // Align the steering wheel's local -Z axis directly along the upper column vector (pWheel -> pUJoint)
  // while keeping local +Y upright (lookAt preserves world up, preventing the 180° X-flip of setFromUnitVectors!).
  const upperDir = pUJoint.clone().sub(pWheel).normalize()
  const steerWheelMount = new T.Group()
  steerWheelMount.position.copy(pWheel)
  steerWheelMount.up.set(0, 1, 0)
  steerWheelMount.lookAt(pUJoint)
  const steerWheelSpin = new T.Group()
  steerWheelMount.add(steerWheelSpin)

  const upperShaft = makeAlignedShaft(pWheel, pUJoint, .013, m.polish, springFrontMat)
  const lowerShaft = makeAlignedShaft(pUJoint, pPinion, .012, m.forged, springFrontMat)

  // Protective outer steering column jacket (fixed stationary tube around the upper rotating shaft)
  const jacketDir = pUJoint.clone().sub(pWheel)
  const jacketMount = new T.Group()
  jacketMount.position.copy(pWheel).addScaledVector(jacketDir, 0.42)
  jacketMount.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), upperDir)
  const jacketTube = new T.Mesh(new T.CylinderGeometry(.024, .024, jacketDir.length() * .68, 20, 1, true), damperMat)
  jacketMount.add(jacketTube)

  // Visible universal joint (cruzeta / cardã) at the firewall knee connecting upper & lower shafts
  const uJointSpin = new T.Group()
  const uJointMount = new T.Group()
  uJointMount.position.copy(pUJoint)
  uJointMount.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), upperDir)
  box(uJointSpin, .032, .036, .032, m.milled, 0, 0, 0, .005)
  uJointMount.add(uJointSpin)

  const rackBar = new T.Group()

  function makeDynamicTieRod() {
    const mount = new T.Group()
    const shaft = new T.Mesh(new T.CylinderGeometry(.0085, .0085, 1, 12), m.forged)
    const outerJoint = new T.Mesh(new T.CylinderGeometry(.016, .016, .026, 14), m.milled)
    outerJoint.position.y = 0.5
    mount.add(shaft, outerJoint)
    return { mount, shaft, outerJoint }
  }
  const tieRodLeft = makeDynamicTieRod()
  const tieRodRight = makeDynamicTieRod()
  const upVec = new T.Vector3(0, 1, 0)
  const vFrom = new T.Vector3()
  const vTo = new T.Vector3()
  const vDelta = new T.Vector3()

  function orientTieRod(
    rod: ReturnType<typeof makeDynamicTieRod>,
    side: 1 | -1,
    rackShiftX: number,
    wheelYaw: number,
    suspY: number,
  ) {
    // Inner ball joint on the sliding rack bar
    vFrom.set(side * .33 + rackShiftX, -.088, -.265)
    // Exact rotated outer ball-joint pin on the front steering knuckle's rear steering arm!
    // Knuckle center = (side * .675, diffY + suspY, frontAxleZ), arm local tip = (-side * .028, -.032, -.118)
    const lx = -side * .028
    const lz = -.118
    const c = Math.cos(wheelYaw)
    const s = Math.sin(wheelYaw)
    const wx = side * .675 + (lx * c + lz * s)
    const wy = diffY + suspY - .032
    const wz = frontAxleZ + (-lx * s + lz * c)
    vTo.set(wx, wy, wz)

    vDelta.copy(vTo).sub(vFrom)
    const len = Math.max(.05, vDelta.length())
    rod.mount.position.copy(vFrom).addScaledVector(vDelta, 0.5)
    rod.mount.quaternion.setFromUnitVectors(upVec, vDelta.clone().normalize())
    rod.shaft.scale.set(1, len, 1)
    rod.outerJoint.position.y = len * 0.5
  }

  const steeringSystem = assembly.add('steeringSystem', {
    ...vehicle,
    pose: (_obj, _state, _timing, motion) => {
      const st = steeringKinematics(motion?.steerDeg ?? 0)
      const susp = suspensionKinematics(Boolean(motion?.suspensionBump), motion?.chassisTime ?? 0)
      // All 4 rotating elements spin cleanly around their OWN true centerlines (zero wobble/detachment!)
      // lookAt(pUJoint) points local +Z forward and -Z toward the driver; negative rotZ turns top (+Y) to driver-left (+X).
      steerWheelSpin.rotation.z = -st.steeringWheelRad
      upperShaft.spin.rotation.y = st.steeringWheelRad
      uJointSpin.rotation.y = st.steeringWheelRad
      lowerShaft.spin.rotation.y = st.steeringWheelRad
      rackBar.position.x = st.rackShiftX
      orientTieRod(tieRodLeft, 1, st.rackShiftX, st.leftWheelRad, susp.frontCompressionM)
      orientTieRod(tieRodRight, -1, st.rackShiftX, st.rightWheelRad, susp.frontCompressionM)
    },
  })
  // Volante multifuncional 4 raios Renault Sandero 2017/2018 (face voltada ao motorista em -Z local após lookAt(pUJoint))
  const rim = new T.Mesh(new T.TorusGeometry(.172, .0165, 16, 40), m.rubber)
  steerWheelSpin.add(rim)
  // Miolo central do airbag + anel acetinado
  cylinder(steerWheelSpin, .058, .034, m.plastic, 0, -.004, -.004, 'z', 24)
  const hornRing = new T.Mesh(new T.TorusGeometry(.048, .003, 10, 24), m.polish)
  hornRing.position.set(0, -.004, -.021)
  steerWheelSpin.add(hornRing)
  // 2 raios horizontais superiores com comandos integrados (piloto/limitador à esquerda, áudio à direita)
  box(steerWheelSpin, .324, .028, .016, m.plastic, 0, .004, -.001, .005)
  box(steerWheelSpin, .042, .020, .009, m.milled, .088, .006, -.012, .002)
  box(steerWheelSpin, .042, .020, .009, m.milled, -.088, .006, -.012, .002)
  // 2 raios inferiores em V (4 raios 2017/2018) com aplique cromo-acetinado em U na base (6h)
  const spokeBL = new T.Mesh(new T.BoxGeometry(.024, .128, .015), m.plastic)
  spokeBL.position.set(.043, -.090, -.001)
  spokeBL.rotation.z = 0.24
  const spokeBR = new T.Mesh(new T.BoxGeometry(.024, .128, .015), m.plastic)
  spokeBR.position.set(-.043, -.090, -.001)
  spokeBR.rotation.z = -0.24
  const satinU = new T.Mesh(new T.TorusGeometry(.052, .0065, 10, 20, Math.PI), m.polish)
  satinU.position.set(0, -.078, -.010)
  satinU.rotation.z = Math.PI
  steerWheelSpin.add(spokeBL, spokeBR, satinU)
  // Losango Renault cromado 3D real no centro do volante (voltado ao motorista em -Z local)
  const wheelDiamond = buildRenaultDiamond(0.044, 0.008, m.polish)
  wheelDiamond.position.set(0, -.004, -.024)
  steerWheelSpin.add(wheelDiamond)
  // Marcação sutil 12h no topo do aro para leitura clara do esterçamento
  box(steerWheelSpin, .014, .024, .034, springFrontMat, 0, .172, 0, .003)
  steeringSystem.add(steerWheelMount, jacketMount, upperShaft.mount, uJointMount, lowerShaft.mount)

  // Rack-and-pinion housing (Caixa de direção) mounted across the subframe
  cylinder(steeringSystem, .026, .66, m.cast, 0, -.088, -.265, 'x', 22)
  cylinder(steeringSystem, .026, .095, m.milled, .24, -.058, -.265, 'y', 18) // pinion rotary valve tower directly under lowerShaft!
  // Sliding rack bar & rubber bellows
  cylinder(rackBar, .013, .72, m.polish, 0, -.088, -.265, 'x', 16)
  for (const side of [1, -1]) {
    for (let k = 0; k < 4; k++) {
      sleeve(rackBar, .025 - k * .0015, .014, .012, m.rubber, side * (.33 + k * .014), -.088, -.265, 'x')
    }
  }
  steeringSystem.add(rackBar)

  // Initial pose for dynamic tie rods connecting rack ends directly to front steering knuckle arms
  orientTieRod(tieRodLeft, 1, 0, 0, 0)
  orientTieRod(tieRodRight, -1, 0, 0, 0)
  steeringSystem.add(tieRodLeft.mount, tieRodRight.mount)

  // Independent Electro-Hydraulic Power Steering Pump (Eletrobomba — lower front driver side +X on real Sandero 1.0 SCe!)
  cylinder(steeringSystem, .048, .125, damperMat, .52, -.01, .26, 'y', 22) // electric motor base
  cylinder(steeringSystem, .046, .082, m.plastic, .52, .09, .26, 'y', 22) // fluid reservoir
  cylinder(steeringSystem, .022, .014, steerFluidMat, .52, .137, .26, 'y', 16) // green/cyan cap
  tube(steeringSystem, chassisFlowPaths.steeringPressure, .006, steerFluidMat, 28)
  tube(steeringSystem, chassisFlowPaths.steeringReturn, .0055, m.rubber, 28)
}

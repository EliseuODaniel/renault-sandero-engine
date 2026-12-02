import * as T from 'three'
import { add, bolt, box, cylinder, extrude, housing, roundRect, sleeve, teeth, tube } from '../geometry/shapes'
import { activeGearComponents, forwardGears, gearboxKinematics, gearboxLayout, gearRadii, reverseIdlerAxis, shifterLeverPose, type GearId } from '../kinematics/transmission'
import { washerState } from '../kinematics/washer'
import { deck, degrees, flywheelMount } from '../specifications/b4d'
import type { Assembly } from './assembly'
import { injectorLine } from './fuel-layout'
import { exhaustOutlet } from './ports'
import { buildChassisSystems } from './chassis-systems'
import { buildSanderoExterior } from './sandero-body'

// Model coordinates in metres. +Z is front, +Y is up, +X is driver side (viewer's right from front).
export const frontAxleZ = -.15
export const wheelbase = 2.59
export const rearAxleZ = frontAxleZ - wheelbase
const rearTankZ = rearAxleZ + .31
const batteryPositive = [.525, .308, .018]
const pinionRadius = flywheelMount.ringRadius * 9 / 96
const starterZ = flywheelMount.ringRadius + pinionRadius
const starterTerminal = [.298, .080, starterZ]
const batteryNegative = [.445, .308, .018]
export const batteryCables = {
  starter: [batteryPositive, [.545, .285, .075], [.485, .170, .095], [.395, .091, .095], starterTerminal],
  alternator: [batteryPositive, [.550, .258, -.080], [.445, .148, -.260], [.056, .122, -.338], [-.143, .057, -.187], [-.157, .048, -.143]],
  ground: [batteryNegative, [.425, .192, -.020], [.392, .080, -.046]],
}

const hotInlet: [number, number, number] = [.294, .242, .355]
const coldOutlet: [number, number, number] = [-.294, -.034, .355]
const pumpReturn: [number, number, number] = [-.125, .155, -.088]
const diffY = -.056
const tankX = -.164
const tankTop = -.047
const pumpOut: [number, number, number] = [tankX + .029, tankTop + .034, rearTankZ + .028]
const filterX = -.474
const filterY = -.148
const filterZ = rearTankZ + .411

export const vehicleFlowPaths = {
  starterPinion: [flywheelMount.x + .022, 0, starterZ] as [number, number, number],
  starterEngaged: [flywheelMount.x, 0, starterZ] as [number, number, number],
  airIntake: [
    [.359, .201, .314], [.383, .215, .253], [.369, .269, .197], [.344, .312, .151],
    [.228, .330, .090], [.222, .302, .143], [.207, .267, .188], [.226, .183, .198],
    [.251, .121, .163], [.219, .110, .129], [.157, .110, .129], [.008, .095, .135],
    [-.072, .107, .151], [-.084, .172, .151], [-.091, .218, .112], [-.091, .221, .059],
    [-.091, deck + .004, .014],
  ] as [number, number, number][],
  fuelFeed: [
    [tankX, tankTop - .020, rearTankZ], pumpOut, [-.292, -.015, rearTankZ + .106],
    [-.479, -.103, rearTankZ + .220], [filterX, filterY, filterZ - .069],
    [filterX, filterY, filterZ + .069], [-.484, -.154, -1.75], [-.491, -.154, -.774],
    [-.490, -.097, -.431], [-.415, .113, -.317], [-.325, .214, -.177], [-.202, .253, .034],
    [-.135, injectorLine(2).inlet.y, injectorLine(2).inlet.z],
    [injectorLine(1).inlet.x, injectorLine(1).inlet.y, injectorLine(1).inlet.z],
    [injectorLine(2).inlet.x, injectorLine(2).inlet.y, injectorLine(2).inlet.z],
    [injectorLine(3).inlet.x, injectorLine(3).inlet.y, injectorLine(3).inlet.z],
    [injectorLine(1).nozzle.x, injectorLine(1).nozzle.y, injectorLine(1).nozzle.z],
  ] as [number, number, number][],
  coolantBypass: [
    [-.160, .110, -.079], pumpReturn, [-.039, .163, -.085], [.062, .210, -.075], [.155, deck + .029, -.064],
    [.170, deck + .017, -.083], [.115, .093, -.098], [.079, .093, -.098], [-.039, .163, -.142], pumpReturn,
  ] as [number, number, number][],
  coolantHot: [
    [.155, deck + .029, -.064], [.210, deck + .029, -.073], [.250, .225, -.061],
    [.300, .180, .152], [.302, .219, .292], hotInlet, [.260, .215, .390], [0, .120, .390],
  ] as [number, number, number][],
  coolantCold: [
    [0, .120, .390], [-.260, -.005, .390], coldOutlet, [-.294, -.043, .261], [-.267, .007, .157],
    [-.266, .103, -.088], [-.246, .146, -.145], [-.178, .145, -.123], pumpReturn, [-.160, .110, -.079],
  ] as [number, number, number][],
  beltDrive: [
    [-.223, 0, -.038], [-.223, .016, -.082], [-.223, .031, -.134], [-.223, .080, -.106], [-.223, .110, -.052],
    [-.223, .040, .022], [-.223, -.038, 0], [-.223, 0, -.038],
  ] as [number, number, number][],
  clutchInput: [
    [flywheelMount.x, 0, 0], [flywheelMount.x + .040, 0, 0], [.275, 0, 0], [.354, -.018, -.035],
  ] as [number, number, number][],
  drivetrainLeft: [
    [flywheelMount.x, 0, 0], [.240, 0, 0], [.354, -.018, -.035], [.354, diffY, frontAxleZ],
    [.443, diffY, frontAxleZ], [.590, diffY, frontAxleZ], [.742, diffY, frontAxleZ],
  ] as [number, number, number][],
  drivetrainRight: [
    [.354, diffY, frontAxleZ], [.263, diffY, frontAxleZ], [-.050, diffY, frontAxleZ],
    [-.400, diffY, frontAxleZ], [-.746, diffY, frontAxleZ],
  ] as [number, number, number][],
} as const
const vehicle = { section: 'vehicle', exterior: true } as const

function cooling(a: Assembly) {
  const m = a.material
  const radiator = a.add('radiator', vehicle)
  const z = .390, y = .104
  box(radiator, .545, .325, .026, m.forged, 0, y, z, .005)
  for (const s of [-1, 1]) {
    box(radiator, .046, .367, .048, m.plastic, s * .295, y, z, .009)
    box(radiator, .023, .015, .068, m.rubber, s * .273, y - .181, z, .004)
    box(radiator, .552, .014, .045, m.milled, 0, y + s * .168, z, .002)
  }
  const fins = new T.InstancedMesh(new T.BoxGeometry(.544, .0015, .029), m.milled, 68)
  const transform = new T.Matrix4()
  for (let i = 0; i < fins.count; i++) fins.setMatrixAt(i, transform.makeTranslation(0, y - .160 + i * .0048, z))
  radiator.add(fins)
  for (const [x, y, z] of [hotInlet, coldOutlet]) {
    sleeve(radiator, .016, .012, .041, m.plastic, x, y, z + .010, 'z')
    sleeve(radiator, .019, .015, .005, m.polish, x, y, z - .003, 'z')
  }

  const fanRotor = new T.Group()
  fanRotor.position.set(0, y, z - .068)
  const fan = a.add('fan', { ...vehicle, pose: (_part, state, _timing, motion) => {
    const active = motion?.visual ? motion.visual.fanMoving : true
    const ramp = motion?.visual?.flow === 'coolant' ? Math.max(0, (motion.progress - .18) / .82) : 1
    fanRotor.rotation.z = active ? -degrees(state.angle) * (1.2 + .8 * ramp) : 0
  } })
  sleeve(fan, .163, .147, .021, m.plastic, 0, y, z - .039, 'z')
  for (const side of [-1, 1]) {
    box(fan, .143, .024, .018, m.plastic, side * .211, y, z - .039)
  }
  cylinder(fan, .036, .034, m.iron, 0, y, z - .042, 'z')
  cylinder(fanRotor, .029, .012, m.plastic, 0, 0, .005, 'z')
  const blade = new T.Shape()
  blade.moveTo(.029, -.011)
  blade.quadraticCurveTo(.094, -.035, .141, .004)
  blade.quadraticCurveTo(.147, .023, .129, .041)
  blade.quadraticCurveTo(.075, .017, .029, .014)
  blade.closePath()
  const bladeGeometry = extrude(blade, .004, .0015, 10)
  for (let i = 0; i < 7; i++) add(fanRotor, bladeGeometry, m.plastic, 0, 0, 0).rotation.z = i * Math.PI * 2 / 7
  fan.add(fanRotor)

  const thermostat = a.add('thermostat', vehicle)
  box(thermostat, .041, .054, .039, m.plastic, .155, deck + .029, -.064, .007)
  cylinder(thermostat, .021, .036, m.plastic, .170, deck + .029, -.073, 'x')
  sleeve(thermostat, .016, .011, .031, m.plastic, .199, deck + .029, -.073, 'x')
  for (const offset of [-.020, .020]) bolt(thermostat, m.milled, .175, deck + .029 + offset, -.056, 'x', .0035)

  const reservoir = a.add('expansionTank', vehicle)
  const shell = new T.MeshStandardMaterial({ color: 0xe4e3d5, roughness: .34, transparent: true, opacity: .63, depthWrite: false })
  const coolant = new T.MeshStandardMaterial({ color: 0xcc8b41, roughness: .56 })
  box(reservoir, .133, .103, .112, shell, -.333, .208, -.119, .019)
  box(reservoir, .118, .041, .097, coolant, -.333, .183, -.119, .011)
  box(reservoir, .137, .004, .116, m.ceramic, -.333, .210, -.119, .001)
  cylinder(reservoir, .027, .027, m.plastic, -.320, .275, -.131)
  for (const mark of [.190, .218]) box(reservoir, .028, .0025, .001, m.iron, -.335, mark, -.062, .0005)
  cylinder(reservoir, .009, .017, m.plastic, -.328, .153, -.118)

  const lines = a.add('coolantLines', vehicle)
  tube(lines, [[.210, deck + .029, -.073], [.250, .225, -.061], [.300, .180, .152],
    [.302, .219, .292], hotInlet], .0135, m.rubber, 40)
  tube(lines, [coldOutlet, [-.294, -.043, .261], [-.267, .007, .157], [-.266, .103, -.088],
    [-.246, .146, -.145], [-.178, .145, -.123], pumpReturn], .0135, m.rubber, 48)
  tube(lines, [[-.328, .150, -.118], [-.326, .108, -.122], [-.290, .103, -.104], [-.266, .103, -.088]], .007, m.rubber)
  tube(lines, [[.115, .093, -.098], [.135, .132, -.116], [.162, .171, -.130], [.170, deck + .017, -.083]], .0065, m.rubber)
  tube(lines, [[.079, .093, -.098], [.061, .122, -.125], [-.039, .163, -.142], pumpReturn], .0065, m.rubber)
}

function airSupply(a: Assembly) {
  const m = a.material
  const x = .228, y = .309, z = .090
  const boxBody = a.add('airbox', vehicle)
  box(boxBody, .281, .055, .132, m.plastic, x, y - .009, z, .012)
  box(boxBody, .283, .038, .135, m.plastic, x, y + .031, z, .011)
  box(boxBody, .287, .007, .138, m.forged, x, y + .016, z, .002)
  for (const side of [-1, 1]) box(boxBody, .018, .032, .011, m.iron, x + side * .100, y + .017, z + .070)
  for (let i = 0; i < 7; i++) box(boxBody, .183, .003, .005, m.forged, x, y + .051, z - .046 + .014 * i, .0005)

  const filter = a.add('airfilter', vehicle)
  box(filter, .263, .014, .112, m.cap, x, y + .013, z, .003)
  box(filter, .251, .020, .100, m.ceramic, x, y + .024, z, .002)
  for (let i = 0; i < 37; i++) box(filter, .0025, .008, .100, m.section, x - .119 + .0066 * i, y + .034, z, .0005)

  const ducts = a.add('airduct', vehicle)
  box(ducts, .087, .040, .048, m.iron, .359, .201, .314, .006)
  tube(ducts, [[.359, .201, .310], [.383, .215, .253], [.369, .269, .197], [.344, .312, .151]], .023, m.plastic)
  tube(ducts, [[.222, .302, .143], [.207, .267, .188], [.226, .183, .198],
    [.251, .121, .163], [.219, .110, .129], [.195, .110, .129]], .022, m.rubber, 40)
  for (let i = 0; i < 6; i++) sleeve(ducts, .024, .020, .003, m.plastic, .219 + .003 * i, .242 - .009 * i, .193)
  sleeve(ducts, .024, .022, .005, m.milled, .202, .111, .129, 'x')
}

function fuelSupply(a: Assembly) {
  const m = a.material
  const top = tankTop
  const tank = a.add('fuelTank', vehicle)
  const outline = roundRect(.760, .492, .047)
  housing(tank, outline, .136, m.plastic, tankX, top - .136, rearTankZ, .016)
  box(tank, .710, .012, .472, m.rubber, tankX, top - .108, rearTankZ, .005)
  for (const x of [tankX - .240, tankX + .223]) {
    box(tank, .027, .011, .466, m.forged, x, top - .144, rearTankZ, .002)
  }
  tube(tank, [[tankX - .30, top - .02, rearTankZ - .135], [-.594, .004, rearTankZ - .141],
    [-.697, .112, rearTankZ - .179], [-.723, .179, rearTankZ - .187]], .023, m.rubber)
  cylinder(tank, .032, .018, m.iron, -.724, .183, rearTankZ - .187, 'x')

  const pump = a.add('fuelPump', vehicle)
  cylinder(pump, .059, .018, m.forged, tankX, top + .013, rearTankZ, 'y', 48)
  cylinder(pump, .044, .013, m.ceramic, tankX, top + .027, rearTankZ, 'y')
  cylinder(pump, .036, .104, m.ceramic, tankX, top - .040, rearTankZ, 'y')
  cylinder(pump, .014, .065, m.milled, tankX - .039, top - .050, rearTankZ + .014)
  tube(pump, [[tankX - .039, top - .048, rearTankZ], [tankX - .067, top - .048, rearTankZ],
    [tankX - .101, top - .081, rearTankZ + .040]], .0025, m.milled)
  box(pump, .027, .016, .033, m.plastic, tankX - .105, top - .083, rearTankZ + .040, .004)
  box(pump, .025, .020, .021, m.plastic, tankX - .017, top + .036, rearTankZ - .015)
  cylinder(pump, .008, .026, m.ceramic, pumpOut[0], pumpOut[1], pumpOut[2], 'z')

  const filter = a.add('fuelFilter', vehicle)
  cylinder(filter, .026, .103, m.iron, filterX, filterY, filterZ, 'z', 36)
  for (const s of [-1, 1]) {
    sleeve(filter, .027, .023, .005, m.milled, filterX, filterY, filterZ + s * .048, 'z')
    cylinder(filter, .008, .028, m.plastic, filterX, filterY, filterZ + s * .058, 'z')
  }
  const line = a.add('fuelLine', vehicle)
  const rail = injectorLine(2).inlet
  const fuelTube = new T.MeshStandardMaterial({ color: 0x987449, roughness: .61, metalness: .31 })
  tube(line, [pumpOut, [-.292, -.015, rearTankZ + .106], [-.479, -.103, rearTankZ + .220],
    [filterX, filterY, filterZ - .069]], .005, fuelTube)
  tube(line, [[filterX, filterY, filterZ + .069], [-.484, -.154, -1.75], [-.491, -.154, -.774],
    [-.490, -.097, -.431], [-.415, .113, -.317], [-.325, .214, -.177], [-.202, .253, .034],
    [-.135, rail.y, rail.z]], .005, fuelTube, 64)

  const coldStart = a.add('coldStart', vehicle)
  const shell = new T.MeshStandardMaterial({ color: 0xe5dfc6, roughness: .45, transparent: true, opacity: .7, depthWrite: false })
  const cap = new T.MeshStandardMaterial({ color: 0xa83d31, roughness: .49 })
  box(coldStart, .105, .080, .105, shell, -.286, .219, .154, .014)
  cylinder(coldStart, .023, .015, cap, -.277, .269, .158, 'y', 20)
  tube(coldStart, [[-.283, .182, .152], [-.223, .164, .204], [-.034, .147, .210], [.137, .132, .185],
    [.177, .129, .143]], .0036, m.rubber, 40)
}

function resolveShift(motion?: import('../../scene/view').GuideMotion) {
  const gear: GearId = motion?.visual?.gear ?? motion?.gear ?? '1'
  const fromGear = motion?.visual?.shiftFrom ?? motion?.shiftFrom
  const shiftProgress = motion?.visual?.shiftFrom != null
    ? motion.progress
    : (motion?.shiftProgress ?? 1)
  return { gear, fromGear, shiftProgress }
}

function drivetrain(a: Assembly) {
  const m = a.material
  const internal = { section: 'vehicle', exterior: false } as const
  const { inputAxis, outputAxis, reverseX, reverseInputRadius, reverseOutputRadius, reverseIdlerRadius, reverseRestX, finalPinionX, diffX } = gearboxLayout
  const reverseMat = new T.MeshStandardMaterial({ color: 0xd96852, roughness: .36, metalness: .62 })
  const brassMat = new T.MeshStandardMaterial({ color: 0xe3b448, roughness: .32, metalness: .74 })
  const forkMat = new T.MeshStandardMaterial({ color: 0x6ea6c9, roughness: .42, metalness: .55 })

  const clutch = a.add('clutch', { ...vehicle, pose: (part, state, _timing, motion) => {
    const mode = motion?.visual?.clutch
    const p = motion?.progress ?? 0
    if (mode === 'disengaging') {
      const open = Math.min(1, p / .28)
      part.position.x = .024 * open
      part.rotation.x = open < .15 ? degrees(state.angle) : 0
      return
    }
    if (mode === 'disengaged') {
      part.position.x = .024
      part.rotation.x = 0
      return
    }
    if (mode === 'engaging') {
      const close = Math.max(0, Math.min(1, (p - .10) / .38))
      part.position.x = .024 * (1 - close)
      part.rotation.x = close > .45 ? degrees(state.angle) : 0
      return
    }
    const kin = gearboxKinematics(state.angle, resolveShift(motion))
    part.position.x = .022 * kin.clutchOpen
    part.rotation.x = kin.clutchOpen > .35 ? 0 : kin.inputRad
  } })
  const face = flywheelMount.x + flywheelMount.bodyWidth / 2 + .004
  sleeve(clutch, .095, .046, .008, m.seal, face, 0, 0, 'x')
  cylinder(clutch, .059, .007, m.forged, face + .006, 0, 0, 'x')
  sleeve(clutch, .101, .062, .024, m.cast, face + .018, 0, 0, 'x')
  sleeve(clutch, .052, .020, .009, m.milled, face + .032, 0, 0, 'x')
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6
    bolt(clutch, m.milled, face + .030, .088 * Math.sin(angle), .088 * Math.cos(angle), 'x', .004)
  }

  const gearbox = a.add('transmission', vehicle)
  cylinder(gearbox, .121, .127, m.cast, .262, 0, 0, 'x', 48, .090)
  sleeve(gearbox, .127, .112, .016, m.milled, .196, 0, 0, 'x')
  box(gearbox, .218, .170, .151, m.cast, .409, -.009, -.015, .028)
  box(gearbox, .028, .151, .122, m.forged, .515, -.010, -.022, .009)
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    box(gearbox, .107, .013, .013, m.cast, .265, .100 * Math.sin(angle), .100 * Math.cos(angle)).rotation.x = -angle
    bolt(gearbox, m.forged, .212, .119 * Math.sin(angle), .119 * Math.cos(angle), 'x', .0046)
  }
  cylinder(gearbox, .066, .162, m.cast, diffX, diffY, frontAxleZ, 'x')
  for (const x of [.432, .274]) sleeve(gearbox, .036, .023, .023, m.milled, x, diffY, frontAxleZ, 'x')

  // Internal JH3 Input Shaft (Eixo primário): fixed constant-mesh drive gears 1..5 + straight-cut reverse pinion.
  const activeDriveMat = new T.MeshStandardMaterial({ color: 0xffc845, emissive: 0xb87612, emissiveIntensity: .55, roughness: .28, metalness: .65 })
  const activeDrivenMat = new T.MeshStandardMaterial({ color: 0x4fd1ff, emissive: 0x1278a8, emissiveIntensity: .55, roughness: .28, metalness: .65 })
  const activeSleeveMat = new T.MeshStandardMaterial({ color: 0x4ce08a, emissive: 0x168046, emissiveIntensity: .52, roughness: .32, metalness: .55 })
  const inputRotor = new T.Group()
  inputRotor.position.set(0, inputAxis.y, inputAxis.z)
  const inputForwardGears: { id: GearId, group: T.Group, badge: T.Mesh }[] = []
  const revIn = new T.Group()
  const inputShaft = a.add('inputShaft', { ...internal, pose: (_part, state, _timing, motion) => {
    const shift = resolveShift(motion)
    const kin = gearboxKinematics(state.angle, shift)
    const active = activeGearComponents(shift.gear)
    const isolate = Boolean(motion?.gearboxIsolateActive && !motion?.visual)
    inputRotor.rotation.x = kin.clutchOpen > .5 ? 0 : kin.inputRad
    for (const item of inputForwardGears) {
      const isActive = item.id === active.forwardGear
      item.group.visible = !isolate || isActive
      item.badge.visible = isActive
    }
    revIn.visible = !isolate || active.reverse
  } })
  inputShaft.add(inputRotor)
  cylinder(inputRotor, .0085, .295, m.polish, .360, 0, 0, 'x', 24)
  cylinder(inputRotor, .013, .022, m.forged, .228, 0, 0, 'x', 20)
  for (const g of forwardGears) {
    const r = gearRadii(g).input
    const gearWidth = .012
    const gearGroup = new T.Group()
    gearGroup.position.set(g.x, 0, 0)
    cylinder(gearGroup, r * .88, gearWidth, m.forged, 0, 0, 0, 'x', 28)
    teeth(gearGroup, r, Math.max(10, Math.round(g.inputTeeth * .75)), gearWidth, m.milled)
    box(gearGroup, gearWidth + .001, .0035, Math.max(.006, r * .72), brassMat, 0, 0, r * .42)
    // Luminous golden rim badge showing the active driving gear on the input shaft!
    const badge = new T.Mesh(new T.TorusGeometry(r * .84, .0028, 10, 28), activeDriveMat)
    badge.rotation.y = Math.PI / 2
    badge.position.x = -.0068
    badge.visible = false
    gearGroup.add(badge)
    inputRotor.add(gearGroup)
    inputForwardGears.push({ id: g.id, group: gearGroup, badge })
  }
  // Straight-cut reverse drive pinion on input shaft.
  revIn.position.set(reverseX, 0, 0)
  cylinder(revIn, reverseInputRadius * .86, .011, reverseMat, 0, 0, 0, 'x', 24)
  teeth(revIn, reverseInputRadius, 11, .011, reverseMat)
  box(revIn, .012, .003, reverseInputRadius * .75, brassMat, 0, 0, reverseInputRadius * .4)
  inputRotor.add(revIn)

  // Internal JH3 Output Shaft (Eixo secundário): free-wheeling driven gears 1..5 + reverse gear + final-drive pinion.
  const outputRotor = new T.Group()
  outputRotor.position.set(0, outputAxis.y, outputAxis.z)
  const freeGears: { id: GearId, group: T.Group, ratio: number, badge: T.Mesh }[] = []
  const revOut = new T.Group()
  const outputShaft = a.add('outputShaft', { ...internal, pose: (_part, state, _timing, motion) => {
    const shift = resolveShift(motion)
    const kin = gearboxKinematics(state.angle, shift)
    const active = activeGearComponents(shift.gear)
    const isolate = Boolean(motion?.gearboxIsolateActive && !motion?.visual)
    outputRotor.rotation.x = kin.outputRad
    for (const item of freeGears) {
      const isActive = item.id === active.forwardGear
      item.group.visible = !isolate || isActive
      item.badge.visible = isActive
      item.group.rotation.x = kin.clutchOpen > .5 ? 0 : -kin.inputRad / item.ratio
    }
    revOut.visible = !isolate || active.reverse
  } })
  outputShaft.add(outputRotor)
  cylinder(outputRotor, .0095, .225, m.polish, .398, 0, 0, 'x', 24)
  // Output final-drive pinion feeding the differential crown wheel.
  const finalPinion = new T.Group()
  finalPinion.position.set(finalPinionX, 0, 0)
  cylinder(finalPinion, .016, .016, m.forged, 0, 0, 0, 'x', 24)
  teeth(finalPinion, .019, 14, .016, m.milled)
  box(finalPinion, .017, .0035, .014, brassMat, 0, 0, .009)
  outputRotor.add(finalPinion)
  // Straight-cut reverse driven gear splined to the output shaft.
  revOut.position.set(reverseX, 0, 0)
  sleeve(revOut, reverseOutputRadius * .88, .018, .010, reverseMat, 0, 0, 0, 'x')
  teeth(revOut, reverseOutputRadius, 28, .010, reverseMat)
  box(revOut, .011, .004, reverseOutputRadius * .70, brassMat, 0, 0, reverseOutputRadius * .50)
  outputRotor.add(revOut)
  // Constant-mesh forward driven gears 1..5 (mount independently on outputAxis so each turns at its own ratio).
  for (const g of forwardGears) {
    const r = gearRadii(g).output
    const free = new T.Group()
    free.position.set(g.x, outputAxis.y, outputAxis.z)
    sleeve(free, r * .88, .014, .012, m.cast, 0, 0, 0, 'x')
    teeth(free, r, Math.max(16, Math.round(g.outputTeeth * .75)), .012, m.milled)
    box(free, .013, .0035, r * .66, brassMat, 0, 0, r * .48)
    // Luminous cyan rim badge showing the active driven gear on the output shaft!
    const badge = new T.Mesh(new T.TorusGeometry(r * .84, .0028, 10, 28), activeDrivenMat)
    badge.rotation.y = Math.PI / 2
    badge.position.x = .0068
    badge.visible = false
    free.add(badge)
    outputShaft.add(free)
    freeGears.push({ id: g.id, group: free, ratio: g.ratio, badge })
  }

  // Synchronizer Sleeves & Shift Forks (Luvas sincronizadoras 1/2, 3/4, 5 + haste seletora).
  const makeSleeve = (baseX: number) => {
    const holder = new T.Group()
    holder.position.set(baseX, 0, 0)
    const ring = new T.Group()
    ring.position.set(0, outputAxis.y, outputAxis.z)
    sleeve(ring, .0225, .013, .011, m.forged, 0, 0, 0, 'x')
    sleeve(ring, .020, .014, .003, brassMat, .0065, 0, 0, 'x')
    sleeve(ring, .020, .014, .003, brassMat, -.0065, 0, 0, 'x')
    box(ring, .012, .004, .010, brassMat, 0, .021, 0)
    const glow = new T.Mesh(new T.TorusGeometry(.0235, .0026, 10, 24), activeSleeveMat)
    glow.rotation.y = Math.PI / 2
    glow.visible = false
    ring.add(glow)
    holder.add(ring)
    // Shift fork bridging from the sleeve groove up to the selector rail.
    const fork = new T.Group()
    sleeve(fork, .026, .0225, .005, forkMat, 0, outputAxis.y, outputAxis.z, 'x')
    box(fork, .006, .072, .008, forkMat, 0, outputAxis.y + .046, outputAxis.z + .004)
    cylinder(fork, .006, .014, forkMat, 0, .054, -.024, 'x', 16)
    holder.add(fork)
    return { holder, ring, glow, baseX }
  }
  const s12 = makeSleeve(.342)
  const s34 = makeSleeve(.428)
  const s5 = makeSleeve(.476)
  const synchro = a.add('synchro', { ...internal, pose: (_part, state, _timing, motion) => {
    const shift = resolveShift(motion)
    const kin = gearboxKinematics(state.angle, shift)
    const active = activeGearComponents(shift.gear)
    const isolate = Boolean(motion?.gearboxIsolateActive && !motion?.visual)
    s12.holder.position.x = s12.baseX + kin.sleeves.s12
    s34.holder.position.x = s34.baseX + kin.sleeves.s34
    s5.holder.position.x = s5.baseX + kin.sleeves.s5
    s12.ring.rotation.x = s34.ring.rotation.x = s5.ring.rotation.x = kin.outputRad
    s12.holder.visible = !isolate || active.sleeve === '12'
    s34.holder.visible = !isolate || active.sleeve === '34'
    s5.holder.visible = !isolate || active.sleeve === '5'
    s12.glow.visible = active.sleeve === '12' && !active.neutralDemo
    s34.glow.visible = active.sleeve === '34'
    s5.glow.visible = active.sleeve === '5'
  } })
  // Top selector rail carrying all 3 shift forks.
  cylinder(synchro, .0042, .205, m.polish, .404, .054, -.024, 'x', 16)
  synchro.add(s12.holder, s34.holder, s5.holder)

  // Reverse Idler Shaft & Sliding Straight-Cut Idler Gear (3ª engrenagem da Ré).
  const idlerCarrier = new T.Group()
  const idlerWheel = new T.Group()
  idlerWheel.position.set(0, reverseIdlerAxis.y, reverseIdlerAxis.z)
  cylinder(idlerWheel, reverseIdlerRadius * .86, .012, reverseMat, 0, 0, 0, 'x', 24)
  teeth(idlerWheel, reverseIdlerRadius, 16, .012, reverseMat)
  box(idlerWheel, .013, .004, reverseIdlerRadius * .75, brassMat, 0, 0, reverseIdlerRadius * .46)
  idlerCarrier.add(idlerWheel)
  // Small reverse shift arm showing the axial slide of the idler gear.
  box(idlerCarrier, .006, .042, .007, reverseMat, 0, reverseIdlerAxis.y + .026, reverseIdlerAxis.z)
  const idlerShaft = new T.Mesh(new T.CylinderGeometry(.0055, .0055, .078, 16), m.polish)
  idlerShaft.rotation.z = Math.PI / 2
  idlerShaft.position.set(.358, reverseIdlerAxis.y, reverseIdlerAxis.z)
  const reverseIdler = a.add('reverseIdler', { ...internal, pose: (_part, state, _timing, motion) => {
    const shift = resolveShift(motion)
    const kin = gearboxKinematics(state.angle, shift)
    const active = activeGearComponents(shift.gear)
    const isolate = Boolean(motion?.gearboxIsolateActive && !motion?.visual)
    const showRev = !isolate || active.reverse
    idlerCarrier.visible = showRev
    idlerShaft.visible = showRev
    idlerCarrier.position.x = reverseRestX + (reverseX - reverseRestX) * kin.reverseSlide
    idlerWheel.rotation.x = kin.idlerRad
  } })
  reverseIdler.add(idlerShaft, idlerCarrier)

  // Connected Cabin Manual H-Gate Gear Shifter centered in the Sandero II console tunnel (exact real position!)
  // + Twin Selector/Engage Cables -> Top JH3 Trambulador!
  const shifterBasePos = new T.Vector3(-.021, .132, -.940)
  const towerPos = new T.Vector3(.404, .092, -.024)
  const leverPivot = new T.Group()
  leverPivot.position.copy(shifterBasePos)
  const towerRocker = new T.Group()
  towerRocker.position.copy(towerPos)
  const selectRodEnd = new T.Group()
  selectRodEnd.position.set(shifterBasePos.x + .030, shifterBasePos.y - .022, shifterBasePos.z + .018)
  const engageRodEnd = new T.Group()
  engageRodEnd.position.set(shifterBasePos.x - .010, shifterBasePos.y - .030, shifterBasePos.z + .032)

  const shifter = a.add('gearShifter', { ...vehicle, pose: (_part, _state, _timing, motion) => {
    const shift = resolveShift(motion)
    const pose = shifterLeverPose(shift)
    // Physically tilt the manual H-gate lever: lateral (-1..+1 -> roll Z), foreAft (+1 forward / -1 back -> pitch X).
    leverPivot.rotation.z = -pose.lateral * .24
    leverPivot.rotation.x = pose.foreAft * .28
    // Top gearbox trambulador bell-crank rotates & shifts in exact mechanical sync with the cabin lever!
    towerRocker.rotation.y = pose.lateral * .34
    towerRocker.rotation.z = -pose.foreAft * .26
    selectRodEnd.position.z = shifterBasePos.z + .018 + pose.lateral * .018
    engageRodEnd.position.z = shifterBasePos.z + .032 - pose.foreAft * .022
  } })

  // Cabin shifter console housing + brushed metal H-gate plate (visible 1-3-5 / N / 2-4-R channels!)
  box(shifter, .104, .044, .114, m.plastic, shifterBasePos.x, shifterBasePos.y - .020, shifterBasePos.z, .010)
  box(shifter, .084, .006, .094, m.milled, shifterBasePos.x, shifterBasePos.y + .004, shifterBasePos.z, .003)
  // Dark carved H-gate slots on top of the brushed metal plate (3 longitudinal lanes + central neutral bridge).
  for (const laneX of [-.022, 0, .022]) {
    box(shifter, .0065, .008, .066, m.rubber, shifterBasePos.x + laneX, shifterBasePos.y + .005, shifterBasePos.z, .001)
  }
  box(shifter, .052, .008, .007, m.rubber, shifterBasePos.x, shifterBasePos.y + .005, shifterBasePos.z, .001)
  // Pivot ball + chrome shift shaft + sculpted Renault ergonomic black/silver shift knob!
  const pivotBall = new T.Mesh(new T.SphereGeometry(.016, 16, 14), m.forged)
  leverPivot.add(pivotBall)
  cylinder(leverPivot, .006, .185, m.polish, 0, .095, 0, 'y', 16)
  // Lower sub-pivot linkage arms connecting the shift shaft to the Bowden cables below the console.
  cylinder(leverPivot, .005, .042, m.forged, 0, -.022, 0, 'y', 12)
  box(leverPivot, .034, .008, .008, forkMat, .016, -.022, .006)
  const knob = new T.Mesh(new T.SphereGeometry(.023, 20, 16), m.rubber)
  knob.scale.set(1, 1.16, 1.04)
  knob.position.set(0, .196, 0)
  const knobCap = new T.Mesh(new T.CylinderGeometry(.016, .018, .007, 18), m.milled)
  knobCap.position.set(0, .219, 0)
  const knobRing = new T.Mesh(new T.TorusGeometry(.020, .0025, 10, 20), brassMat)
  knobRing.rotation.x = Math.PI / 2
  knobRing.position.set(0, .178, 0)
  leverPivot.add(knob, knobCap, knobRing)
  shifter.add(leverPivot)

  // Top gearbox selector tower / bell-crank (Trambulador) linking directly down to the JH3 selector rail!
  box(shifter, .054, .038, .056, m.cast, towerPos.x, towerPos.y - .018, towerPos.z, .008)
  cylinder(towerRocker, .007, .044, m.polish, 0, -.014, 0, 'y', 16)
  box(towerRocker, .052, .010, .014, brassMat, 0, .012, 0, .003)
  box(towerRocker, .012, .010, .048, forkMat, -.020, .010, -.018, .003)
  cylinder(towerRocker, .006, .014, brassMat, .024, .014, 0, 'y', 12)
  cylinder(towerRocker, .006, .014, forkMat, -.020, .012, -.040, 'y', 12)
  shifter.add(towerRocker)

  // Twin Bowden shift cables connecting cabin H-gate shifter -> firewall -> top gearbox trambulador!
  // Blue cable = lateral selection (1/2 vs 3/4 vs 5/R), Amber cable = longitudinal engagement (forward/back).
  tube(shifter, [
    [shifterBasePos.x + .026, shifterBasePos.y - .022, shifterBasePos.z + .040],
    [.060, .092, -.700],
    [.180, .068, -.420],
    [.320, .076, -.190],
    [towerPos.x - .020, towerPos.y + .012, towerPos.z - .040],
  ], .0052, forkMat, 40)
  tube(shifter, [
    [shifterBasePos.x - .012, shifterBasePos.y - .028, shifterBasePos.z + .044],
    [.036, .080, -.680],
    [.170, .058, -.400],
    [.335, .078, -.165],
    [towerPos.x + .024, towerPos.y + .014, towerPos.z],
  ], .0052, brassMat, 40)
  shifter.add(selectRodEnd, engageRodEnd)

  // Differential Crown Wheel & Planetary Carrier (Coroa e diferencial dianteiro).
  const diffRotor = new T.Group()
  diffRotor.position.set(diffX, diffY, frontAxleZ)
  const differential = a.add('differential', { ...internal, pose: (_part, state, _timing, motion) => {
    const moving = motion?.visual ? motion.visual.axlesMoving : true
    const kin = gearboxKinematics(state.angle, resolveShift(motion))
    diffRotor.rotation.x = moving ? kin.wheelRad : 0
  } })
  differential.add(diffRotor)
  sleeve(diffRotor, .054, .034, .014, m.forged, -.034, 0, 0, 'x')
  teeth(diffRotor, .057, 36, .014, m.milled)
  box(diffRotor, .016, .005, .044, brassMat, -.034, 0, .034)
  cylinder(diffRotor, .034, .078, m.cast, .004, 0, 0, 'x', 24)
  for (const s of [-1, 1]) {
    cylinder(diffRotor, .014, .012, m.milled, .004, s * .020, 0, 'y', 16)
    cylinder(diffRotor, .015, .012, m.forged, .004 + s * .026, 0, 0, 'x', 16)
  }

  for (const [index, inside, outside] of [[1, .443, .726], [2, .263, -.731]]) {
    const shaft = new T.Group()
    shaft.position.set(0, diffY, frontAxleZ)
    const axle = a.add('axle', { ...vehicle, index, pose: (_part, state, _timing, motion) => {
      const moving = motion?.visual ? motion.visual.axlesMoving : true
      const kin = gearboxKinematics(state.angle, resolveShift(motion))
      shaft.rotation.x = moving ? kin.wheelRad : 0
    } })
    axle.add(shaft)
    cylinder(shaft, .013, Math.abs(inside - outside), m.iron, (inside + outside) / 2, 0, 0, 'x')
    const step = Math.sign(outside - inside)
    for (const [joint, inward] of [[inside, step], [outside, -step]]) {
      cylinder(shaft, .028, .022, m.forged, joint, 0, 0, 'x')
      box(shaft, .018, .006, .012, brassMat, joint, .027, 0)
      for (let ring = 0; ring < 5; ring++) {
        sleeve(shaft, .025 - .002 * ring, .012, .005, m.rubber, joint + inward * (.012 + .007 * ring), 0, 0, 'x')
      }
    }
    cylinder(shaft, .049, .019, m.milled, outside + step * .015, 0, 0, 'x')
    for (let lug = 0; lug < 4; lug++) {
      const theta = lug * Math.PI / 2
      bolt(shaft, m.forged, outside + step * .023, .031 * Math.sin(theta), .031 * Math.cos(theta), 'x', .005)
    }
  }
}

function electrical(a: Assembly) {
  const m = a.material
  // Longitudinal 12V battery positioned forward of the driver-side MacPherson strut tower (Sandero 1.0 SCe layout).
  const battery = a.add('battery', vehicle)
  box(battery, .174, .156, .206, m.plastic, .494, .212, .088, .009)
  box(battery, .180, .026, .212, m.iron, .494, .290, .088, .006)
  box(battery, .182, .009, .212, m.forged, .494, .132, .088)
  for (const [x, y, z] of [batteryPositive, batteryNegative]) cylinder(battery, .009, .019, m.milled, x, y, z, 'y')
  box(battery, .042, .023, .039, m.seal, .528, .316, .016, .004)
  box(battery, .172, .009, .026, m.forged, .494, .308, .092, .002)

  const pinion = new T.Group()
  pinion.position.set(flywheelMount.x, 0, starterZ)
  const starter = a.add('starter', { ...vehicle, pose: (_part, state, _timing, motion) => {
    const mode = motion?.visual?.starter
    const p = motion?.progress ?? 0
    const retractOffset = .021
    if (mode === 'engaging') {
      const engage = Math.max(0, Math.min(1, (p - .12) / .48))
      pinion.position.x = flywheelMount.x + retractOffset * (1 - engage)
      pinion.rotation.x = engage > .65 ? -degrees(state.angle) * (96 / 9) : 0
      return
    }
    if (mode === 'cranking') {
      pinion.position.x = flywheelMount.x
      pinion.rotation.x = -degrees(state.angle) * (96 / 9)
      return
    }
    if (mode === 'disengaging') {
      const retract = Math.max(0, Math.min(1, (p - .22) / .44))
      pinion.position.x = flywheelMount.x + retractOffset * retract
      pinion.rotation.x = retract < .35 ? -degrees(state.angle) * (96 / 9) : 0
      return
    }
    if (mode === 'retracted') {
      pinion.position.x = flywheelMount.x + retractOffset
      pinion.rotation.x = 0
      return
    }
    pinion.position.x = flywheelMount.x
    pinion.rotation.x = 0
  } })
  cylinder(starter, .035, .103, m.iron, .290, 0, starterZ, 'x', 32)
  cylinder(starter, .040, .021, m.cast, .236, 0, starterZ, 'x', 32)
  cylinder(starter, .018, .051, m.cast, .212, 0, starterZ, 'x')
  cylinder(starter, .006, .024, m.polish, .185, 0, starterZ, 'x')
  cylinder(pinion, pinionRadius * .88, .013, m.forged, 0, 0, 0, 'x')
  teeth(pinion, pinionRadius, 9, .013, m.milled)
  starter.add(pinion)
  cylinder(starter, .021, .068, m.forged, .271, .051, starterZ, 'x')
  cylinder(starter, .011, .010, m.copper, starterTerminal[0], .072, starterZ)
  bolt(starter, m.milled, .231, -.028, starterZ + .028, 'x', .005)

  // ECU mounted vertically beside the battery (forward of the driver-side MacPherson strut tower).
  const ecu = a.add('ecu', vehicle)
  box(ecu, .024, .114, .148, m.cast, .606, .216, .088, .006)
  for (let i = 0; i < 10; i++) box(ecu, .005, .006, .120, m.forged, .622, .170 + .010 * i, .088, .001)
  for (const z of [.048, .128]) box(ecu, .036, .025, .046, m.plastic, .586, .267, z, .005)
  const wiring = a.add('powerLines', vehicle)
  tube(wiring, batteryCables.starter, .007, m.seal, 40)
  tube(wiring, batteryCables.alternator, .006, m.seal, 52)
  tube(wiring, batteryCables.ground, .006, m.rubber)
  tube(wiring, [[.586, .266, .048], [.550, .308, -.080], [.397, .324, -.220], [.163, .309, -.131],
    [.152, .298, -.042]], .009, m.rubber, 40)
}

export function exhaustTubing() {
  const { x, y, z } = exhaustOutlet
  const centerIn: [number, number, number] = [.095, -.192, -1.060]
  const centerOut: [number, number, number] = [.095, -.192, -1.441]
  const rearIn = [.277, -.184, rearAxleZ - .110]
  const front = [[x, y - .128, z - .076], [x, .028, -.171], [.077, -.104, -.220], [.109, -.182, -.359],
    [.095, -.192, -.566], centerIn]
  const middle = [centerOut, [.106, -.187, -1.666], [.263, -.174, -1.904], [.278, -.153, rearAxleZ + .214],
    [.277, -.128, rearAxleZ + .038], rearIn]
  const tip = [[.173, -.183, rearAxleZ - .319], [.185, -.186, rearAxleZ - .374], [.205, -.177, rearAxleZ - .467]]
  return { front, middle, tip, centerIn, centerOut }
}

function exhaust(a: Assembly) {
  const m = a.material
  const piping = a.add('exhaustPipe', vehicle)
  const { front, middle, tip, centerIn, centerOut } = exhaustTubing()
  tube(piping, front, .018, m.heat, 50)
  for (let i = 0; i < 12; i++) sleeve(piping, .024, .017, .005, m.forged, .095, -.192, -.580 - .009 * i, 'z')
  tube(piping, middle, .0175, m.forged, 52)

  const resonator = a.add('resonator', vehicle)
  box(resonator, .127, .081, .360, m.milled, .095, -.192, (centerIn[2] + centerOut[2]) / 2, .020)
  for (const end of [centerIn, centerOut]) sleeve(resonator, .032, .017, .026, m.forged, ...end, 'z')

  const muffler = a.add('muffler', vehicle)
  box(muffler, .405, .092, .221, m.milled, .253, -.183, rearAxleZ - .219, .024)
  for (const dz of [-.088, .088]) box(muffler, .403, .005, .009, m.forged, .253, -.133, rearAxleZ - .219 + dz, .002)
  tube(muffler, tip,
    .019, m.forged)
  sleeve(muffler, .020, .017, .028, m.milled, .207, -.177, rearAxleZ - .470, 'z')
}

export const washerFlowPaths = {
  batteryToFuse: [
    [.525, .308, .018],
    [.535, .312, -.160],
    [.540, .305, -.420],
    [.520, .285, -.610],
  ] as [number, number, number][],
  fuseToPump: [
    [.520, .285, -.610],
    [.320, .340, -.520],
    [0, .355, -.475],
    [-.265, .340, -.445],
    [-.348, .288, -.420],
  ] as [number, number, number][],
  frontMain: [
    [-.348, .156, -.396],
    [-.335, .240, -.360],
    [-.270, .440, -.320],
    [-.140, .615, -.285],
  ] as [number, number, number][],
  frontLeftBranch: [
    [-.140, .615, -.285],
    [-.205, .636, -.285],
    [-.240, .650, -.285],
  ] as [number, number, number][],
  frontRightBranch: [
    [-.140, .615, -.285],
    [.060, .634, -.285],
    [.240, .650, -.285],
  ] as [number, number, number][],
  // Trajeto real no Sandero 2018: bomba (-X) -> parede corta-fogo -> soleira direita (fora dos bancos!)
  // -> coluna C direita -> coifa da dobradiça do teto -> bico esguicho no topo da tampa traseira.
  rearLine: [
    [-.348, .156, -.444],
    [-.520, .140, -.500],
    [-.655, -.045, -.640],
    [-.655, -.055, -1.550],
    [-.645, -.020, -2.420],
    [-.610, .420, -2.620],
    [-.520, .960, -2.720],
    [-.260, 1.095, -2.785],
    [-.008, 1.095, -2.845],
    [-.008, 1.082, -2.921],
  ] as [number, number, number][],
  frontNozzles: [
    [-.240, .652, -.285],
    [.240, .652, -.285],
  ] as [number, number, number][],
  rearNozzle: [-.008, 1.082, -2.921] as [number, number, number],
  faultAnchors: {
    fuse: [.520, .295, -.610] as [number, number, number],
    connector: [-.348, .296, -.420] as [number, number, number],
    motor: [-.348, .228, -.420] as [number, number, number],
    diverter: [-.348, .156, -.420] as [number, number, number],
    nozzles: [-.008, .662, -.288] as [number, number, number],
  },
}

function washer(a: Assembly) {
  const m = a.material
  const tankShell = new T.MeshPhysicalMaterial({
    color: 0xdcebf7, roughness: .24, metalness: 0, transmission: .32, transparent: true, opacity: .68,
  })
  const blueFluid = new T.MeshPhysicalMaterial({
    color: 0x35b8ff, roughness: .14, metalness: .04, transparent: true, opacity: .76, emissive: 0x0b4b75, emissiveIntensity: .35,
  })
  const blueCap = new T.MeshStandardMaterial({ color: 0x228be6, roughness: .38, metalness: .08 })
  const fuseBlue = new T.MeshStandardMaterial({ color: 0x2f9eff, roughness: .32, metalness: .15, emissive: 0x1664b8, emissiveIntensity: .45 })
  const whiteSpigot = new T.MeshStandardMaterial({ color: 0xe6ecf2, roughness: .42, metalness: .05 })
  const shuttleMat = new T.MeshStandardMaterial({ color: 0x262a31, roughness: .75, metalness: .04 })
  const glassPane = new T.MeshPhysicalMaterial({
    color: 0x8dc9eb, roughness: .08, metalness: .05, transparent: true, opacity: .15, side: T.DoubleSide, depthWrite: false,
  })

  // 1. Translucent ~3L windshield washer reservoir under the passenger-side cowl (-X, firewall -Z).
  const tank = a.add('washerTank', vehicle)
  box(tank, .175, .165, .148, tankShell, -.465, .232, -.420, .026)
  // Blue washer fluid pool inside the reservoir.
  box(tank, .160, .105, .134, blueFluid, -.465, .204, -.420, .018)
  // Filler neck + iconic blue flip cap rising up to the passenger-side cowl opening.
  cylinder(tank, .022, .082, tankShell, -.470, .350, -.402)
  cylinder(tank, .027, .016, blueCap, -.470, .396, -.402)
  box(tank, .014, .006, .028, blueCap, -.470, .401, -.378, .002)
  // Rubber grommet + intake mesh strainer at lower pump mount port.
  cylinder(tank, .016, .018, m.rubber, -.372, .185, -.420, 'x')

  // 2. Dual-outlet reversible 12V washer pump snapped vertically into the reservoir grommet!
  const impellerGroup = new T.Group()
  impellerGroup.position.set(-.348, .185, -.420)
  for (let i = 0; i < 6; i++) {
    const blade = new T.Mesh(new T.BoxGeometry(.0035, .014, .014), m.copper)
    blade.rotation.y = (i * Math.PI) / 3
    blade.position.set(Math.sin(blade.rotation.y) * .006, 0, Math.cos(blade.rotation.y) * .006)
    impellerGroup.add(blade)
  }
  const impellerHub = new T.Mesh(new T.CylinderGeometry(.006, .006, .018, 16), m.polish)
  impellerGroup.add(impellerHub)

  // Internal rubber diverter shuttle piston inside the twin-outlet "T" chamber at the base of the pump.
  const diverterShuttle = new T.Mesh(new T.CylinderGeometry(.0075, .0075, .018, 16), shuttleMat)
  diverterShuttle.rotation.x = Math.PI / 2
  diverterShuttle.position.set(-.348, .156, -.420)

  const pump = a.add('washerPump', {
    ...vehicle,
    pose: (_object, state, _timing, motion) => {
      const sim = washerState(motion?.washerCommand ?? 'off', motion?.washerFault ?? 'none', motion?.washerPhase ?? state.angle)
      impellerGroup.rotation.y = sim.impellerRad
      diverterShuttle.position.z = -.420 + sim.diverterShift * .011
      diverterShuttle.scale.set(sim.diverterSwollen ? 1.38 : 1, sim.diverterSwollen ? 1.55 : 1, sim.diverterSwollen ? 1.38 : 1)
      shuttleMat.color.setHex(sim.diverterSwollen ? 0xff5a45 : 0x262a31)
      shuttleMat.emissive.setHex(sim.diverterSwollen ? 0x991e12 : 0x000000)
      shuttleMat.emissiveIntensity = sim.diverterSwollen ? .65 : 0
    },
  })
  // Upper 12V DC motor body (semi-transparent cut housing so impeller is visible in X-ray/Cutaway).
  cylinder(pump, .022, .086, m.plastic, -.348, .236, -.420, 'y', 24)
  // Top 2-pin electrical connector plug.
  box(pump, .024, .020, .022, m.rubber, -.348, .289, -.420, .004)
  cylinder(pump, .0025, .010, m.copper, -.353, .295, -.420)
  cylinder(pump, .0025, .010, m.copper, -.343, .295, -.420)
  // Transparent lower pump impeller chamber & diverter valve "T" manifold.
  cylinder(pump, .021, .024, tankShell, -.348, .185, -.420, 'y', 24)
  cylinder(pump, .012, .048, tankShell, -.348, .156, -.420, 'z', 20)
  // White front outlet spigot (+Z) & black rear outlet spigot (-Z) — real Renault dual-outlet color coding!
  cylinder(pump, .0065, .020, whiteSpigot, -.348, .156, -.390, 'z', 14)
  cylinder(pump, .0065, .020, m.rubber, -.348, .156, -.450, 'z', 14)
  pump.add(impellerGroup, diverterShuttle)

  // 3. Interior Fuse Box (driver-side dashboard +X) with highlighted blue 15A F15 fuse + 12V harness!
  const f15Mesh = new T.Mesh(new T.BoxGeometry(.014, .022, .008), fuseBlue)
  f15Mesh.position.set(.520, .295, -.582)
  const fuseBox = a.add('washerFuse', {
    ...vehicle,
    pose: (_object, _state, _timing, motion) => {
      const blown = motion?.washerFault === 'fuse'
      fuseBlue.color.setHex(blown ? 0x6b2824 : 0x2f9eff)
      fuseBlue.emissive.setHex(blown ? 0x55120d : 0x1664b8)
      fuseBlue.emissiveIntensity = blown ? .75 : .45
    },
  })
  box(fuseBox, .112, .118, .054, m.plastic, .520, .285, -.612, .008)
  for (let i = 0; i < 4; i++) {
    box(fuseBox, .012, .018, .007, m.forged, .482 + i * .024, .265, -.582, .001)
  }
  fuseBox.add(f15Mesh)
  tube(fuseBox, washerFlowPaths.batteryToFuse, .0045, m.seal, 28)
  tube(fuseBox, washerFlowPaths.fuseToPump, .0045, m.rubber, 36)

  // 4. Washer fluid hoses (front twin-branch + T-splitter + rear window hose along right sill & C-pillar).
  const lines = a.add('washerLines', vehicle)
  tube(lines, washerFlowPaths.frontMain, .0045, m.rubber, 28)
  tube(lines, washerFlowPaths.frontLeftBranch, .0038, m.rubber, 16)
  tube(lines, washerFlowPaths.frontRightBranch, .0038, m.rubber, 16)
  tube(lines, washerFlowPaths.rearLine, .0042, m.rubber, 72)
  // T-splitter / check valve at the front cowl junction.
  box(lines, .022, .012, .012, whiteSpigot, -.140, .615, -.285, .003)

  // 5. Front cowl/hood spray nozzles + rear upper hatch nozzle + translucent reference glass (only in Washer view!).
  const windshieldRef = new T.Mesh(new T.PlaneGeometry(1.12, .66), glassPane)
  windshieldRef.position.set(-.008, .810, -.660)
  windshieldRef.rotation.x = -1.03
  windshieldRef.visible = false

  const rearGlassRef = new T.Mesh(new T.PlaneGeometry(.96, .35), glassPane)
  rearGlassRef.position.set(-.008, .905, -3.068)
  rearGlassRef.rotation.x = .78
  rearGlassRef.visible = false

  const nozzles = a.add('washerNozzles', {
    ...vehicle,
    pose: (_object, _state, _timing, motion) => {
      const showRefGlass = Boolean(motion?.washerVisible)
      windshieldRef.visible = showRefGlass
      rearGlassRef.visible = showRefGlass
    },
  })
  for (const [nx, ny, nz] of washerFlowPaths.frontNozzles) {
    box(nozzles, .022, .012, .026, m.plastic, nx, ny, nz, .004)
    cylinder(nozzles, .003, .008, m.copper, nx, ny + .005, nz - .009, 'z')
  }
  const [rx, ry, rz] = washerFlowPaths.rearNozzle
  box(nozzles, .022, .014, .024, m.plastic, rx, ry, rz, .004)
  cylinder(nozzles, .003, .009, m.copper, rx, ry - .004, rz - .010, 'z')
  nozzles.add(windshieldRef, rearGlassRef)
}

export function buildVehicle(assembly: Assembly) {
  cooling(assembly)
  airSupply(assembly)
  fuelSupply(assembly)
  drivetrain(assembly)
  electrical(assembly)
  exhaust(assembly)
  washer(assembly)
  buildChassisSystems(assembly, { frontAxleZ, rearAxleZ, diffY, resolveShift })
  buildSanderoExterior(assembly, { frontAxleZ, rearAxleZ, diffY, resolveShift })
  const bounds = new T.Box3(), center = new T.Vector3()
  assembly.parts.filter(part => part.section === 'vehicle').forEach((part, index) => {
    if (part.info.kind === 'carBody') {
      part.offset.set(0, .68, 0)
      return
    }
    if (part.info.kind === 'carEngineBay') {
      part.offset.set(0, .44, .18)
      return
    }
    if (part.info.kind === 'carInterior') {
      part.offset.set(0, .42, -.12)
      return
    }
    if (part.info.kind === 'carWheels') {
      part.offset.set(0, -.12, 0)
      return
    }
    bounds.setFromObject(part.root).getCenter(center)
    part.offset.set(Math.sign(center.x) * .18, .10 + (index % 4) * .095, center.z > -.5 ? .13 : -.13)
  })
}

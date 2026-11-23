import * as T from 'three'
import { add, bolt, box, cylinder, extrude, housing, roundRect, sleeve, teeth, tube } from '../geometry/shapes'
import { deck, degrees, flywheelMount } from '../specifications/b4d'
import type { Assembly } from './assembly'
import { injectorLine } from './fuel-layout'
import { exhaustOutlet } from './ports'

// Model coordinates in metres. +Z is the front. The published wheelbase fixes
// the axle spacing. Component envelopes and hose routing are reconstructions.
export const frontAxleZ = -.15
export const wheelbase = 2.59
export const rearAxleZ = frontAxleZ - wheelbase
const rearTankZ = rearAxleZ + .31
const batteryPositive = [-.54, .294, -.04]
const pinionRadius = flywheelMount.ringRadius * 9 / 96
const starterZ = flywheelMount.ringRadius + pinionRadius
const starterTerminal = [-.298, .080, starterZ]
const batteryNegative = [-.369, .294, -.040]
export const batteryCables = {
  starter: [batteryPositive, [-.563, .281, .015], [-.500, .170, .020], [-.395, .091, .084], starterTerminal],
  alternator: [batteryPositive, [-.566, .252, -.224], [-.452, .139, -.323], [-.056, .122, -.338], [.143, .057, -.187], [.157, .048, -.143]],
  ground: [batteryNegative, [-.366, .188, -.065], [-.392, .080, -.046]],
}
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
  const hotInlet = [-.294, .242, .355]
  const coldOutlet = [.294, -.034, .355]
  for (const [x, y, z] of [hotInlet, coldOutlet]) {
    sleeve(radiator, .016, .012, .041, m.plastic, x, y, z + .010, 'z')
    sleeve(radiator, .019, .015, .005, m.polish, x, y, z - .003, 'z')
  }

  const fan = a.add('fan', vehicle)
  sleeve(fan, .163, .147, .021, m.plastic, 0, y, z - .039, 'z')
  for (const side of [-1, 1]) {
    box(fan, .143, .024, .018, m.plastic, side * .211, y, z - .039)
  }
  cylinder(fan, .036, .034, m.iron, 0, y, z - .042, 'z')
  cylinder(fan, .029, .012, m.plastic, 0, y, z - .063, 'z')
  const blade = new T.Shape()
  blade.moveTo(.029, -.011)
  blade.quadraticCurveTo(.094, -.035, .141, .004)
  blade.quadraticCurveTo(.147, .023, .129, .041)
  blade.quadraticCurveTo(.075, .017, .029, .014)
  blade.closePath()
  const bladeGeometry = extrude(blade, .004, .0015, 10)
  for (let i = 0; i < 7; i++) add(fan, bladeGeometry, m.plastic, 0, y, z - .068).rotation.z = i * Math.PI * 2 / 7

  const thermostat = a.add('thermostat', vehicle)
  box(thermostat, .041, .054, .039, m.plastic, -.155, deck + .029, -.064, .007)
  cylinder(thermostat, .021, .036, m.plastic, -.170, deck + .029, -.073, 'x')
  sleeve(thermostat, .016, .011, .031, m.plastic, -.199, deck + .029, -.073, 'x')
  for (const offset of [-.020, .020]) bolt(thermostat, m.milled, -.175, deck + .029 + offset, -.056, 'x', .0035)

  const reservoir = a.add('expansionTank', vehicle)
  const shell = new T.MeshStandardMaterial({ color: 0xe4e3d5, roughness: .34, transparent: true, opacity: .63, depthWrite: false })
  const coolant = new T.MeshStandardMaterial({ color: 0xcc8b41, roughness: .56 })
  box(reservoir, .133, .103, .112, shell, .333, .208, -.119, .019)
  box(reservoir, .118, .041, .097, coolant, .333, .183, -.119, .011)
  box(reservoir, .137, .004, .116, m.ceramic, .333, .210, -.119, .001)
  cylinder(reservoir, .027, .027, m.plastic, .320, .275, -.131)
  for (const mark of [.190, .218]) box(reservoir, .028, .0025, .001, m.iron, .335, mark, -.062, .0005)
  cylinder(reservoir, .009, .017, m.plastic, .328, .153, -.118)

  const lines = a.add('coolantLines', vehicle)
  tube(lines, [[-.210, deck + .029, -.073], [-.250, .225, -.061], [-.300, .180, .152],
    [-.302, .219, .292], hotInlet], .0135, m.rubber, 40)
  const pumpReturn = [.125, .155, -.088]
  tube(lines, [coldOutlet, [.294, -.043, .261], [.267, .007, .157], [.266, .103, -.088],
    [.246, .146, -.145], [.178, .145, -.123], pumpReturn], .0135, m.rubber, 48)
  tube(lines, [[.328, .150, -.118], [.326, .108, -.122], [.290, .103, -.104], [.266, .103, -.088]], .007, m.rubber)
  tube(lines, [[-.115, .093, -.098], [-.135, .132, -.116], [-.162, .171, -.130], [-.170, deck + .017, -.083]], .0065, m.rubber)
  tube(lines, [[-.079, .093, -.098], [-.061, .122, -.125], [.039, .163, -.142], pumpReturn], .0065, m.rubber)
}

function airSupply(a: Assembly) {
  const m = a.material
  const x = -.228, y = .309, z = .090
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
  box(ducts, .087, .040, .048, m.iron, -.359, .201, .314, .006)
  tube(ducts, [[-.359, .201, .310], [-.383, .215, .253], [-.369, .269, .197], [-.344, .312, .151]], .023, m.plastic)
  tube(ducts, [[-.222, .302, .143], [-.207, .267, .188], [-.226, .183, .198],
    [-.251, .121, .163], [-.219, .110, .129], [-.195, .110, .129]], .022, m.rubber, 40)
  for (let i = 0; i < 6; i++) sleeve(ducts, .024, .020, .003, m.plastic, -.219 - .003 * i, .242 - .009 * i, .193)
  sleeve(ducts, .024, .022, .005, m.milled, -.202, .111, .129, 'x')
}

function fuelSupply(a: Assembly) {
  const m = a.material
  const tankX = -.164, top = -.047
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
  const pumpOut = [tankX + .029, top + .034, rearTankZ + .028]
  cylinder(pump, .008, .026, m.ceramic, pumpOut[0], pumpOut[1], pumpOut[2], 'z')

  const filter = a.add('fuelFilter', vehicle)
  const filterX = -.474, filterY = -.148, filterZ = rearTankZ + .411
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
  box(coldStart, .105, .080, .105, shell, .286, .219, .154, .014)
  cylinder(coldStart, .023, .015, cap, .277, .269, .158, 'y', 20)
  tube(coldStart, [[.283, .182, .152], [.223, .164, .204], [.034, .147, .210], [-.137, .132, .185],
    [-.177, .129, .143]], .0036, m.rubber, 40)
}

function drivetrain(a: Assembly) {
  const m = a.material
  const clutch = a.add('clutch', { ...vehicle, pose: (part, state) => { part.rotation.x = degrees(state.angle) } })
  const face = flywheelMount.x - flywheelMount.bodyWidth / 2 - .004
  sleeve(clutch, .095, .046, .008, m.seal, face, 0, 0, 'x')
  cylinder(clutch, .059, .007, m.forged, face - .006, 0, 0, 'x')
  sleeve(clutch, .101, .062, .024, m.cast, face - .018, 0, 0, 'x')
  sleeve(clutch, .052, .020, .009, m.milled, face - .032, 0, 0, 'x')
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6
    bolt(clutch, m.milled, face - .030, .088 * Math.sin(angle), .088 * Math.cos(angle), 'x', .004)
  }

  const gearbox = a.add('transmission', vehicle)
  cylinder(gearbox, .090, .127, m.cast, -.262, 0, 0, 'x', 48, .121)
  sleeve(gearbox, .127, .112, .016, m.milled, -.196, 0, 0, 'x')
  box(gearbox, .218, .170, .151, m.cast, -.409, -.009, -.015, .028)
  box(gearbox, .028, .151, .122, m.forged, -.515, -.010, -.022, .009)
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    box(gearbox, .107, .013, .013, m.cast, -.265, .100 * Math.sin(angle), .100 * Math.cos(angle)).rotation.x = -angle
    bolt(gearbox, m.forged, -.212, .119 * Math.sin(angle), .119 * Math.cos(angle), 'x', .0046)
  }
  const diffY = -.056
  cylinder(gearbox, .066, .162, m.cast, -.354, diffY, frontAxleZ, 'x')
  for (const x of [-.432, -.274]) sleeve(gearbox, .036, .023, .023, m.milled, x, diffY, frontAxleZ, 'x')

  for (const [index, inside, outside] of [[1, -.443, -.726], [2, -.263, .731]]) {
    const axle = a.add('axle', { ...vehicle, index })
    cylinder(axle, .013, Math.abs(inside - outside), m.iron, (inside + outside) / 2, diffY, frontAxleZ, 'x')
    const step = Math.sign(outside - inside)
    for (const [joint, inward] of [[inside, step], [outside, -step]]) {
      cylinder(axle, .028, .022, m.forged, joint, diffY, frontAxleZ, 'x')
      for (let ring = 0; ring < 5; ring++) {
        sleeve(axle, .025 - .002 * ring, .012, .005, m.rubber, joint + inward * (.012 + .007 * ring), diffY, frontAxleZ, 'x')
      }
    }
    cylinder(axle, .049, .019, m.milled, outside + step * .015, diffY, frontAxleZ, 'x')
  }
}

function electrical(a: Assembly) {
  const m = a.material
  const battery = a.add('battery', vehicle)
  box(battery, .232, .158, .163, m.plastic, -.454, .196, -.102, .009)
  box(battery, .239, .026, .170, m.iron, -.454, .274, -.102, .006)
  box(battery, .240, .009, .170, m.forged, -.454, .115, -.103)
  for (const [x, y, z] of [batteryPositive, batteryNegative]) cylinder(battery, .009, .019, m.milled, x, y, z, 'y')
  box(battery, .042, .023, .039, m.seal, -.544, .302, -.046, .004)
  box(battery, .027, .009, .164, m.forged, -.442, .294, -.102, .002)

  const starter = a.add('starter', vehicle)
  cylinder(starter, .035, .103, m.iron, -.290, 0, starterZ, 'x', 32)
  cylinder(starter, .040, .021, m.cast, -.236, 0, starterZ, 'x', 32)
  cylinder(starter, .018, .051, m.cast, -.212, 0, starterZ, 'x')
  cylinder(starter, .006, .024, m.polish, -.185, 0, starterZ, 'x')
  const pinion = new T.Group()
  pinion.position.set(flywheelMount.x, 0, starterZ)
  cylinder(pinion, pinionRadius * .88, .013, m.forged, 0, 0, 0, 'x')
  teeth(pinion, pinionRadius, 9, .013, m.milled)
  starter.add(pinion)
  cylinder(starter, .021, .068, m.forged, -.271, .051, starterZ, 'x')
  cylinder(starter, .011, .010, m.copper, starterTerminal[0], .072, starterZ)
  bolt(starter, m.milled, -.231, -.028, starterZ + .028, 'x', .005)

  const ecu = a.add('ecu', vehicle)
  box(ecu, .024, .114, .152, m.cast, -.622, .200, -.122, .006)
  for (let i = 0; i < 10; i++) box(ecu, .005, .006, .124, m.forged, -.638, .154 + .010 * i, -.122, .001)
  for (const z of [-.163, -.081]) box(ecu, .036, .025, .049, m.plastic, -.599, .251, z, .005)
  const wiring = a.add('powerLines', vehicle)
  tube(wiring, batteryCables.starter, .007, m.seal, 40)
  tube(wiring, batteryCables.alternator, .006, m.seal, 52)
  tube(wiring, batteryCables.ground, .006, m.rubber)
  tube(wiring, [[-.599, .250, -.081], [-.557, .309, -.260], [-.397, .324, -.255], [-.163, .309, -.131],
    [-.152, .298, -.042]], .009, m.rubber, 40)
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

export function buildVehicle(assembly: Assembly) {
  cooling(assembly)
  airSupply(assembly)
  fuelSupply(assembly)
  drivetrain(assembly)
  electrical(assembly)
  exhaust(assembly)
  const bounds = new T.Box3(), center = new T.Vector3()
  assembly.parts.filter(part => part.section === 'vehicle').forEach((part, index) => {
    bounds.setFromObject(part.root).getCenter(center)
    part.offset.set(Math.sign(center.x) * .18, .10 + (index % 4) * .095, center.z > -.5 ? .13 : -.13)
  })
}

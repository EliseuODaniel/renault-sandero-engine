import * as T from 'three'
import { cylinderIds, cylinderX, deck, degrees, dimensions } from '../specifications/b4d'
import { bolt, box, cylinder, print, sleeve, tube } from '../geometry/shapes'
import { injectorBodyLength, injectorLine } from './fuel-layout'
import { exhaustOutlet, exhaustPort, intakeRunner } from './ports'
import type { Assembly } from './assembly'

export function buildExterior(a: Assembly) {
  const m = a.material
  const intake = a.add('manifold', { exterior: true, section: 'hide', offset: [0, .031, .135] })
  box(intake, .292, .056, .055, m.plastic, -.008, .092, .129, .014)
  box(intake, .273, .005, .056, m.rubber, -.008, .090, .129)
  for (const id of cylinderIds) {
    const x = cylinderX(id)
    tube(intake, intakeRunner(id), .019, m.plastic)
    box(intake, .054, .042, .009, m.plastic, x, .221, .067, .004)
    for (const side of [-1, 1]) bolt(intake, m.milled, x + side * .020, .221, .074, 'z', .0036)
  }
  for (let i = 0; i < 13; i++) box(intake, .003, .021, .009, m.plastic, -.131 + .019 * i, .096, .157, .001)
  print('140034183R', .078, .012, intake, -.052, .105, .163, 'front', '#868b8c')

  const throttle = a.add('throttle', { exterior: true, section: 'hide', offset: [-.074, 0, .146] })
  cylinder(throttle, .025, .017, m.cast, -.157, .110, .129, 'x')
  sleeve(throttle, .0225, .017, .033, m.milled, -.178, .110, .129, 'x')
  sleeve(throttle, .024, .018, .003, m.iron, -.195, .110, .129, 'x')
  cylinder(throttle, .0168, .0014, m.heat, -.182, .110, .129, 'x').rotateX(.6)
  cylinder(throttle, .0021, .035, m.polish, -.182, .110, .129, 'y')
  box(throttle, .030, .024, .022, m.plastic, -.164, .108, .098, .004)

  const rail = a.add('rail', { exterior: true, section: 'hide', offset: [0, .047, .103] })
  const rack = injectorLine(2).inlet
  cylinder(rail, .0062, .230, m.forged, 0, rack.y, rack.z, 'x')
  for (const end of [-1, 1]) {
    cylinder(rail, .0074, .014, m.plastic, end * .114, rack.y, rack.z, 'x', 18)
    box(rail, .012, .018, .019, m.cast, end * .111, rack.y - .009, rack.z - .007)
  }
  sleeve(rail, .006, .0034, .017, m.polish, -.127, rack.y, rack.z, 'x')
  for (const id of cylinderIds) {
    const { nozzle, inlet } = injectorLine(id)
    const injector = a.add('injector', { index: id, exterior: true, section: 'solid', offset: [0, .052, .111] })
    injector.position.set(nozzle.x, nozzle.y, nozzle.z)
    injector.rotation.x = Math.atan2(inlet.z - nozzle.z, inlet.y - nozzle.y)
    cylinder(injector, .0023, .008, m.polish, 0, .004, 0, 'y', 20)
    sleeve(injector, .0036, .0025, .0025, m.rubber, 0, .006)
    cylinder(injector, .0046, .018, m.plastic, 0, .017, 0, 'y', 26)
    const band = a.material.injectorBand
    sleeve(injector, .0048, .0044, .003, band, 0, .0095)
    cylinder(injector, .0038, .008, m.milled, 0, injectorBodyLength - .004, 0, 'y', 20)
    sleeve(injector, .0046, .0038, .0024, m.rubber, 0, injectorBodyLength - .003)
    box(injector, .009, .011, .008, m.plastic, .0056, .020, 0, .0011)
    for (const x of [.0058, .0081]) box(injector, .0009, .0025, .0010, m.milled, x, .019, .0042, .0002)
  }
  const exhaust = a.add('exhaustmanifold', { exterior: true, section: 'clip', offset: [0, .062, 0] })
  const { x: ex, y: ey, z: ez } = exhaustOutlet
  box(exhaust, .263, .041, .049, m.cast, -.002, deck + .024, -.045, .008)
  for (const id of cylinderIds) for (const pair of [-1, 1] as const) {
    tube(exhaust, exhaustPort(id, pair).slice(2), .0095, m.cast, 20)
  }
  box(exhaust, .055, .043, .012, m.milled, ex, ey, ez, .004)
  sleeve(exhaust, .025, .0165, .008, m.cast, ex, ey, ez - .005, 'z')

  const catalyst = a.add('catalyst', { exterior: true, section: 'solid', offset: [0, -.022, -.124] })
  const flangeZ = ez - .013
  box(catalyst, .051, .043, .006, m.forged, ex, ey, flangeZ, .004)
  sleeve(catalyst, .022, .016, .013, m.heat, ex, ey, flangeZ - .005, 'z')
  for (const [dx, dy] of [[-.018, -.013], [.018, -.013], [0, .017]]) {
    bolt(catalyst, m.milled, ex + dx, ey + dy, flangeZ - .006, 'z', .0035)
  }
  tube(catalyst, [[ex, ey, flangeZ - .008], [ex, ey - .012, ez - .041], [ex, ey - .040, ez - .073]], .019, m.heat)
  cylinder(catalyst, .036, .069, m.heat, ex, ey - .069, ez - .076, 'y', 42, .030)
  cylinder(catalyst, .025, .027, m.heat, ex, ey - .112, ez - .076, 'y', 32, .034)
  sleeve(catalyst, .027, .020, .007, m.forged, ex, ey - .128, ez - .076)
  for (const drop of [.042, .094]) sleeve(catalyst, .0365, .031, .0022, m.milled, ex, ey - drop, ez - .076)
  box(catalyst, .077, .095, .004, m.cast, ex, ey - .064, ez - .111, .0038)
  for (const drop of [.031, .047, .063, .079, .095]) {
    box(catalyst, .068, .0035, .007, m.milled, ex, ey - drop, ez - .114)
  }
  cylinder(catalyst, .0055, .014, m.polish, ex + .016, ey - .017, ez - .039, 'y', 6)
  tube(catalyst, [[ex + .016, ey - .011, ez - .039], [.024, ey + .025, ez - .058], [.071, ey + .037, ez - .034]],
    .0025, m.rubber, 18)
  const filter = a.add('oilfilter', { exterior: true, section: 'solid', offset: [-.013, -.042, -.087] })
  cylinder(filter, .027, .053, m.iron, -.101, -.031, -.076, 'z', 28, .025)
  sleeve(filter, .028, .022, .0055, m.milled, -.101, -.031, -.049, 'z')
  for (let i = 0; i < 12; i++) {
    const theta = Math.PI * i / 6
    const tooth = box(filter, .006, .004, .009, m.forged, -.101 + .025 * Math.cos(theta), -.031 + .025 * Math.sin(theta), -.099)
    tooth.rotation.z = theta
  }

  const cooler = a.add('oilcooler', { exterior: true, section: 'solid', offset: [-.051, 0, -.108] })
  const cx = -.097, cy = .047, cz = -.088
  box(cooler, .063, .067, .016, m.cast, cx, cy, cz + .011, .0038)
  for (let fin = 0; fin < 10; fin++) {
    box(cooler, .059, .064, .0025, fin % 2 ? m.milled : m.cast, cx, cy, cz - fin * .0028, .0021)
  }
  for (const x of [cx - .018, cx + .018]) {
    cylinder(cooler, .0073, .019, m.milled, x, cy + .039, cz - .010, 'y', 20)
    sleeve(cooler, .0082, .0071, .0042, m.polish, x, cy + .046, cz - .010)
  }

  const rotor = new T.Group()
  const alternator = a.add('alternator', { exterior: true, section: 'solid', offset: [.108, -.039, -.031],
    pose: (_, state) => { rotor.rotation.x = degrees(state.angle) * .038 / .023 } })
  const ay = .031, az = -.111
  rotor.position.set(.199, ay, az)
  alternator.add(rotor)
  cylinder(rotor, .012, .060, m.polish, -.006, 0, 0, 'x')
  for (let i = 0; i < 7; i++) {
    const theta = i * Math.PI * 2 / 7
    box(rotor, .0045, .009, .009, m.forged, .010, .020 * Math.sin(theta), .020 * Math.cos(theta)).rotation.x = -theta
  }
  cylinder(alternator, .042, .039, m.forged, .182, ay, az, 'x', 32)
  cylinder(alternator, .033, .048, m.copper, .175, ay, az, 'x', 32)
  for (const end of [.152, .204]) sleeve(alternator, .044, .027, .010, m.cast, end, ay, az, 'x')
  for (let i = 0; i < 15; i++) {
    const theta = i / 15 * Math.PI * 2
    box(alternator, .051, .008, .010, m.cast, .177, ay + .036 * Math.sin(theta), az + .036 * Math.cos(theta)).rotation.x = -theta
  }
  sleeve(alternator, .028, .012, .013, m.milled, .207, ay, az, 'x')
  box(alternator, .023, .017, .037, m.cast, .183, -.008, -.077, .004)
  box(alternator, .026, .023, .021, m.plastic, .157, .048, -.143, .005)
  bolt(alternator, m.forged, .202, -.009, -.077, 'x', .0062)

  const impeller = new T.Group()
  impeller.position.set(.160, .110, -.079)
  const pump = a.add('water', { exterior: true, section: 'solid', offset: [.096, .035, -.062],
    pose: (_, state) => { impeller.rotation.x = degrees(state.angle) * .038 / .027 } })
  pump.add(impeller)
  cylinder(impeller, .015, .009, m.milled, 0, 0, 0, 'x')
  for (let i = 0; i < 6; i++) {
    const theta = i * Math.PI / 3
    box(impeller, .009, .015, .004, m.forged, 0, .017 * Math.sin(theta), .017 * Math.cos(theta)).rotation.x = -theta + 1.04
  }
  cylinder(pump, .033, .025, m.cast, .185, .110, -.079, 'x', 32, .034)
  sleeve(pump, .028, .014, .022, m.milled, .203, .110, -.079, 'x')
  tube(pump, [[.181, .130, -.078], [.164, .145, -.090], [.124, .155, -.089]], .013, m.cast)
  for (const [y, z] of [[.138, -.077], [.105, -.111], [.086, -.063]]) bolt(pump, m.polish, .205, y, z, 'x', .0045)

  const hose = a.add('hoses', { exterior: true, section: 'hide', offset: [-.052, .062, -.103] })
  tube(hose, [[.125, .155, -.088], [.09, .149, -.125], [.058, .194, -.156], [-.062, .219, -.14], [-.151, .225, -.105]], .0105, m.rubber)
  tube(hose, [[-.151, .225, -.111], [-.173, .24, -.07], [-.166, .286, -.037], [-.119, .291, -.037]], .0095, m.rubber)
  tube(hose, [[-.115, .093, -.098], [-.131, .120, -.106], [-.103, .154, -.126],
    [-.062, .219, -.140]], .0062, m.rubber)
  tube(hose, [[-.079, .093, -.098], [-.059, .124, -.113], [-.018, .152, -.127],
    [.09, .149, -.125]], .0062, m.rubber)
  sleeve(hose, .012, .010, .005, m.milled, .117, .154, -.093, 'x')

  const sensors = a.add('sensor', { exterior: true, section: 'hide', offset: [0, .061, -.076] })
  for (const [x, y, z] of [[-.128, .225, -.054], [.136, .250, -.058], [-.144, -.006, -.039]]) {
    cylinder(sensors, .0075, .012, m.milled, x, y, z, 'y', 6)
    box(sensors, .017, .011, .015, m.plastic, x, y + .010, z, .0037)
  }
  const wiring = a.add('connector', { exterior: true, section: 'hide', offset: [0, .154, -.037] })
  wiring.position.y = dimensions.camHeight - .261
  tube(wiring, [[-.152, .298, -.042], [-.111, .311, -.050], [0, .311, -.050], [.084, .311, -.054], [.154, .285, -.066]], .0045, m.rubber)
  for (const id of cylinderIds) {
    const x = cylinderX(id)
    tube(wiring, [[x, .311, -.050], [x + .014, .313, -.031], [x + .015, .309, -.016]], .0024, m.rubber, 16)
    box(wiring, .015, .008, .012, m.plastic, x + .015, .310, -.015)
    box(wiring, .006, .002, .005, m.seal, x + .015, .314, -.019, .0006)
  }
}

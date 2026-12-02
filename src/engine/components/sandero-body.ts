import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Assembly } from './assembly'
import { brakeKinematics, exteriorDoorPose, steeringKinematics, suspensionKinematics } from '../kinematics/chassis'
import { gearboxKinematics, type GearId } from '../kinematics/transmission'
import {
  computeClusterTelemetry,
  computeExteriorLights,
  computeWiperAngles,
  defaultPaint,
  defaultWheelStyle,
  sanderoPaints,
  type PaintId,
  type WheelStyle,
} from '../specifications/sandero-trim'
import {
  createDashboardGrainTexture,
  createLiveClusterCanvas,
  createLiveMediaNavCanvas,
  createMercosulPlateTexture,
  createSeatFabricTexture,
} from '../../scene/materials/sandero-textures'
import type { GuideMotion } from '../../scene/view'

const vehicle = { section: 'vehicle', exterior: true } as const

let loadedListeners: (() => void)[] = []
export function onSanderoExteriorLoaded(cb: () => void) {
  loadedListeners.push(cb)
  return () => { loadedListeners = loadedListeners.filter(fn => fn !== cb) }
}

/**
 * Remove ilhas desconexas específicas de um mesh carregado do .glb (não-destrutivo, em tempo de carga),
 * eliminando duplicatas estáticas (ex.: volante Dacia, alavanca de câmbio fixa e limpador traseiro fixo)
 * para que as peças animadas reais assumam exatamente o mesmo lugar sem sobreposição.
 */
function stripMeshIslands(
  mesh: T.Mesh,
  shouldRemove: (center: T.Vector3, size: T.Vector3, vertCount: number) => boolean,
) {
  const geo = mesh.geometry
  const pos = geo.getAttribute('position')
  const index = geo.getIndex()
  if (!pos || !index) return

  const nVerts = pos.count
  const parent = new Int32Array(nVerts)
  for (let i = 0; i < nVerts; i++) parent[i] = i
  const find = (x: number) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]
      x = parent[x]
    }
    return x
  }
  const union = (a: number, b: number) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[ra] = rb
  }

  // Soldagem espacial de 2 mm para separar peças físicas independentes dentro do mesmo sub-mesh
  const weldMap = new Map<string, number>()
  for (let i = 0; i < nVerts; i++) {
    const key = `${Math.round(pos.getX(i) * 500)},${Math.round(pos.getY(i) * 500)},${Math.round(pos.getZ(i) * 500)}`
    const existing = weldMap.get(key)
    if (existing !== undefined) union(i, existing)
    else weldMap.set(key, i)
  }

  const idxArr = index.array
  for (let i = 0; i < idxArr.length; i += 3) {
    union(idxArr[i], idxArr[i + 1])
    union(idxArr[i + 1], idxArr[i + 2])
  }

  type Island = { count: number, min: T.Vector3, max: T.Vector3 }
  const islands = new Map<number, Island>()
  for (let i = 0; i < nVerts; i++) {
    const r = find(i)
    let isl = islands.get(r)
    if (!isl) {
      isl = {
        count: 0,
        min: new T.Vector3(Infinity, Infinity, Infinity),
        max: new T.Vector3(-Infinity, -Infinity, -Infinity),
      }
      islands.set(r, isl)
    }
    isl.count++
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    if (x < isl.min.x) isl.min.x = x
    if (y < isl.min.y) isl.min.y = y
    if (z < isl.min.z) isl.min.z = z
    if (x > isl.max.x) isl.max.x = x
    if (y > isl.max.y) isl.max.y = y
    if (z > isl.max.z) isl.max.z = z
  }

  const removeRoots = new Set<number>()
  const center = new T.Vector3()
  const size = new T.Vector3()
  for (const [root, isl] of islands) {
    center.addVectors(isl.min, isl.max).multiplyScalar(0.5)
    size.subVectors(isl.max, isl.min)
    if (shouldRemove(center, size, isl.count)) removeRoots.add(root)
  }
  if (removeRoots.size === 0) return

  const kept: number[] = []
  for (let i = 0; i < idxArr.length; i += 3) {
    if (!removeRoots.has(find(idxArr[i]))) {
      kept.push(idxArr[i], idxArr[i + 1], idxArr[i + 2])
    }
  }
  geo.setIndex(kept)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
}

/** Constrói o losango cromado tridimensional da Renault (escala parametrizável). */
export function buildRenaultDiamond(height: number, depth: number, material: T.Material): T.Group {
  const g = new T.Group()
  const halfH = height * 0.5
  const halfW = height * 0.37
  const outer = new T.Shape()
  outer.moveTo(0, halfH)
  outer.lineTo(halfW, 0)
  outer.lineTo(0, -halfH)
  outer.lineTo(-halfW, 0)
  outer.closePath()
  const hole = new T.Path()
  hole.moveTo(0, halfH * 0.52)
  hole.lineTo(halfW * 0.44, 0)
  hole.lineTo(0, -halfH * 0.52)
  hole.lineTo(-halfW * 0.44, 0)
  hole.closePath()
  outer.holes.push(hole)
  const geo = new T.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelThickness: depth * 0.25, bevelSize: depth * 0.2, bevelSegments: 2 })
  geo.translate(0, 0, -depth * 0.5)
  const mesh = new T.Mesh(geo, material)
  g.add(mesh)
  return g
}

/** Constrói a calota original Renault Magiceo 15" (Authentique/Expression 1.0 SCe 2018). */
function buildMagiceoHubcap(chromeMat: T.Material): T.Group {
  const cap = new T.Group()
  const steelMat = new T.MeshStandardMaterial({ color: 0x16191f, metalness: 0.45, roughness: 0.62, side: T.DoubleSide })
  const silverMat = new T.MeshStandardMaterial({ color: 0xcbd3dd, metalness: 0.68, roughness: 0.28, side: T.DoubleSide })

  // Roda de aço estampado preta atrás da calota
  const steelDisc = new T.Mesh(new T.CylinderGeometry(0.198, 0.198, 0.032, 28), steelMat)
  steelDisc.rotation.z = Math.PI / 2
  steelDisc.position.x = -0.055
  cap.add(steelDisc)

  // Aro externo prateado da calota Magiceo 15"
  const outerRing = new T.Mesh(new T.TorusGeometry(0.194, 0.015, 10, 32), silverMat)
  outerRing.rotation.y = Math.PI / 2
  outerRing.position.x = -0.076
  cap.add(outerRing)

  // Prato central
  const hubDish = new T.Mesh(new T.CylinderGeometry(0.068, 0.078, 0.018, 24), silverMat)
  hubDish.rotation.z = Math.PI / 2
  hubDish.position.x = -0.080
  cap.add(hubDish)

  // 7 pares de raios duplos característicos da Magiceo 15"
  for (let i = 0; i < 7; i++) {
    const baseAngle = (i / 7) * Math.PI * 2
    for (const offset of [-0.11, 0.11]) {
      const a = baseAngle + offset
      const spoke = new T.Mesh(new T.BoxGeometry(0.011, 0.016, 0.128), silverMat)
      const r = 0.128
      spoke.position.set(-0.078, Math.sin(a) * r, Math.cos(a) * r)
      spoke.rotation.x = -a
      cap.add(spoke)
    }
  }

  // Losango Renault cromado no centro da calota
  const badge = buildRenaultDiamond(0.052, 0.008, chromeMat)
  badge.rotation.y = -Math.PI / 2
  badge.position.set(-0.091, 0, 0)
  cap.add(badge)

  return cap
}

/** Constrói um limpador de para-brisa articulado (pivô na origem). */
function buildWiperArm(length: number, bladeLen: number, mat: T.Material): T.Group {
  const pivot = new T.Group()
  const arm = new T.Mesh(new T.BoxGeometry(length, 0.010, 0.012), mat)
  arm.position.set(-length * 0.5, 0, 0)
  const blade = new T.Mesh(new T.BoxGeometry(bladeLen, 0.016, 0.009), mat)
  blade.position.set(-length * 0.72, 0.004, -0.006)
  pivot.add(arm, blade)
  return pivot
}

/** Constrói o bloco de comando dos vidros elétricos nas portas (evolução 2017/2018 BR). */
function buildDoorWindowSwitchPod(isDriver: boolean, trimMat: T.Material, satinMat: T.Material): T.Group {
  const pod = new T.Group()
  const len = isDriver ? 0.145 : 0.072
  const housing = new T.Mesh(new T.BoxGeometry(0.036, 0.022, len), trimMat)
  const bezel = new T.Mesh(new T.BoxGeometry(0.040, 0.006, len + 0.008), satinMat)
  bezel.position.y = 0.011
  pod.add(housing, bezel)

  const switches = isDriver ? 4 : 1
  for (let i = 0; i < switches; i++) {
    const sw = new T.Mesh(new T.BoxGeometry(0.016, 0.012, 0.020), trimMat)
    const row = Math.floor(i / 2)
    const col = i % 2
    if (isDriver) {
      sw.position.set(col === 0 ? -0.007 : 0.007, 0.015, -0.038 + row * 0.036)
    } else {
      sw.position.set(0, 0.015, 0)
    }
    pod.add(sw)
  }
  if (isDriver) {
    // Botão bloqueio vidros traseiros + joystick de retrovisor
    const lockBtn = new T.Mesh(new T.BoxGeometry(0.014, 0.008, 0.016), satinMat)
    lockBtn.position.set(0, 0.014, 0.042)
    pod.add(lockBtn)
  }
  return pod
}

/**
 * Loads and upgrades the calibrated Renault Sandero 1.0 SCe (2018 BR · B4D HS) 3D model:
 * - Phase 1: Official 2018 BR paints, HD Mercosul plate, Renault 2018 grille/lozenge & tailgate badges,
 *   living headlights/brake/hazard/reverse lamps (tied to F15 fuse!), and animated front/rear wipers.
 * - Phase 2: Live 2018 3-dial white-backlit cluster (RPM, km/h, LCD, GSI, warning lamps) &
 *   live 7" Media Nav Evolution (Eco Scoring / Eco Coaching + dynamic reverse camera guidelines).
 * - Phase 3: Wheel switcher (15" Magiceo hubcap vs 15" Vibe smoked alloy), 2017/2018 door window switch pods,
 *   chrome-ring HVAC vents, rotary A/C knobs, and procedural PBR interior grain & 3D seat fabric.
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

  const hinges: {
    hood?: T.Object3D
    doorLF?: T.Object3D
    doorRF?: T.Object3D
    doorLR?: T.Object3D
    doorRR?: T.Object3D
    boot?: T.Object3D
  } = {}
  const smoothHinge = { hood: 0, doors: 0, boot: 0 }

  // Materiais compartilhados atualizados em tempo real
  const initialPaintSpec = sanderoPaints[defaultPaint]
  const sharedPaintMat = new T.MeshPhysicalMaterial({
    color: initialPaintSpec.hex,
    metalness: initialPaintSpec.metalness,
    roughness: initialPaintSpec.roughness,
    clearcoat: initialPaintSpec.clearcoat,
    clearcoatRoughness: 0.10,
    side: T.DoubleSide,
  })
  const sharedGlassMat = new T.MeshPhysicalMaterial({
    color: 0x0e1824,
    metalness: 0.18,
    roughness: 0.08,
    transparent: true,
    opacity: 0.64,
    clearcoat: 0.9,
    side: T.DoubleSide,
  })
  const chromeMat = new T.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.94, roughness: 0.12, side: T.DoubleSide })
  const satinChromeMat = new T.MeshStandardMaterial({ color: 0xa6b2c2, metalness: 0.72, roughness: 0.28, side: T.DoubleSide })
  const glossBlackMat = new T.MeshStandardMaterial({ color: 0x101318, metalness: 0.25, roughness: 0.18, side: T.DoubleSide })
  const darkTrimMat = new T.MeshStandardMaterial({ color: 0x1a1f27, metalness: 0.12, roughness: 0.62, side: T.DoubleSide })

  // Materiais emissivos aplicados diretamente sobre as lentes curvas reais do .glb (zero blocos salientes!)
  let headlightGlbMat: T.MeshStandardMaterial | undefined
  let taillightGlbMat: T.MeshStandardMaterial | undefined
  const brakeLampMat = new T.MeshStandardMaterial({ color: 0x991818, emissive: 0xff2218, emissiveIntensity: 0.1, roughness: 0.22, side: T.DoubleSide })
  const hazardBtnMat = new T.MeshStandardMaterial({ color: 0x8a1c1c, emissive: 0xff2820, emissiveIntensity: 0.15, roughness: 0.3 })

  // Texturas procedurais HD e PBR
  const plateTexture = createMercosulPlateTexture('SCE 2B18')
  const dashGrainTex = createDashboardGrainTexture()
  const seatFabricTex = createSeatFabricTexture()
  const liveCluster = createLiveClusterCanvas()
  const liveMediaNav = createLiveMediaNavCanvas()

  let appliedPaint: PaintId = defaultPaint
  let appliedWheelStyle: WheelStyle = defaultWheelStyle

  // Limpadores dianteiros apoiados exatamente sobre o plano do para-brisa (inclinação real ~59°)
  const frontWiperMountL = new T.Group()
  frontWiperMountL.position.set(0.355, 0.625, -0.348)
  frontWiperMountL.rotation.set(-1.03, 0.04, 0)
  const frontWiperL = buildWiperArm(0.45, 0.40, darkTrimMat)
  frontWiperMountL.add(frontWiperL)

  const frontWiperMountR = new T.Group()
  frontWiperMountR.position.set(-0.085, 0.622, -0.332)
  frontWiperMountR.rotation.set(-1.03, -0.02, 0)
  const frontWiperR = buildWiperArm(0.41, 0.36, darkTrimMat)
  frontWiperMountR.add(frontWiperR)

  // Limpador traseiro único apoiado no pivô real da tampa traseira (o estático do .glb é removido na carga)
  const rearWiperMount = new T.Group()
  rearWiperMount.position.set(0.0, -0.376, -0.425)
  rearWiperMount.rotation.set(0.78, 0, 0)
  const rearWiper = buildWiperArm(0.29, 0.25, darkTrimMat)
  rearWiper.rotation.z = Math.PI // descansa apontando para +X (como no Sandero real)
  rearWiperMount.add(rearWiper)

  const bootAccessories = new T.Group()
  bootAccessories.add(rearWiperMount)

  function applyPaint(paintId: PaintId) {
    if (paintId === appliedPaint) return
    appliedPaint = paintId
    const p = sanderoPaints[paintId] ?? sanderoPaints[defaultPaint]
    sharedPaintMat.color.setHex(p.hex)
    sharedPaintMat.metalness = p.metalness
    sharedPaintMat.roughness = p.roughness
    sharedPaintMat.clearcoat = p.clearcoat
    sharedPaintMat.needsUpdate = true
  }

  function upgradeBodyMaterials(root: T.Object3D) {
    root.traverse(obj => {
      if (!(obj instanceof T.Mesh)) return
      obj.castShadow = true
      obj.receiveShadow = true
      const mat = obj.material as T.MeshStandardMaterial
      if (mat?.name === 'SanderoPaint') {
        obj.material = sharedPaintMat
      } else if (mat?.name === 'SanderoGlass') {
        obj.material = sharedGlassMat
      } else if (mat?.name === 'Mat_tablice' && plateTexture) {
        obj.material = new T.MeshStandardMaterial({
          map: plateTexture,
          metalness: 0.22,
          roughness: 0.34,
          side: T.DoubleSide,
        })
      } else if (mat?.name === 'Mat_vehiclelights') {
        mat.emissive = new T.Color(0xfff3d4)
        mat.emissiveMap = mat.map
        mat.emissiveIntensity = 0.06
        mat.side = T.DoubleSide
        headlightGlbMat = mat
      } else if (mat?.name === 'Mat_san13_01') {
        mat.emissive = new T.Color(0xff2c1a)
        mat.emissiveMap = mat.map
        mat.emissiveIntensity = 0.08
        mat.side = T.DoubleSide
        taillightGlbMat = mat
      } else if (mat?.name === 'SanderoRedLight') {
        obj.material = brakeLampMat
      }
    })
  }

  const body = assembly.add('carBody', {
    ...vehicle,
    pose: (_object, _state, _timing, motion) => {
      const paintId = motion?.paint ?? defaultPaint
      applyPaint(paintId)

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

      // Iluminação aplicada diretamente nas lentes curvas reais do .glb (faróis, freio, pisca-alerta e ré com F15!)
      const shift = resolveShift(motion)
      const timeSec = motion?.chassisTime ?? 0
      const wheelStyle = motion?.wheelStyle ?? defaultWheelStyle
      const lights = computeExteriorLights({
        headlightsOn: Boolean(motion?.headlights),
        hazardOn: Boolean(motion?.hazardLights),
        brakeLevel: motion?.brakeLevel ?? 0,
        gear: shift.gear,
        wheelStyle,
        washerFault: motion?.washerFault,
        timeSec,
      })
      if (headlightGlbMat) {
        if (lights.hazardBlink && !lights.lowBeam) {
          headlightGlbMat.emissive.setHex(0xffa424)
          headlightGlbMat.emissiveIntensity = 1.15
        } else if (lights.lowBeam) {
          headlightGlbMat.emissive.setHex(lights.hazardBlink ? 0xffe09a : 0xfff4d8)
          headlightGlbMat.emissiveIntensity = lights.hazardBlink ? 1.85 : 1.55
        } else {
          headlightGlbMat.emissive.setHex(0xfff4d8)
          headlightGlbMat.emissiveIntensity = 0.05
        }
      }
      if (taillightGlbMat) {
        if (lights.reverseLight) {
          taillightGlbMat.emissive.setHex(0xfff2dc)
          taillightGlbMat.emissiveIntensity = 1.45
        } else if (lights.hazardBlink) {
          taillightGlbMat.emissive.setHex(0xff9c24)
          taillightGlbMat.emissiveIntensity = 1.35
        } else if (lights.brakeLights > 0) {
          taillightGlbMat.emissive.setHex(0xff2618)
          taillightGlbMat.emissiveIntensity = 0.75 + lights.brakeLights * 1.35
        } else if (lights.tailLights) {
          taillightGlbMat.emissive.setHex(0xff2c1a)
          taillightGlbMat.emissiveIntensity = 0.65
        } else {
          taillightGlbMat.emissive.setHex(0xff2c1a)
          taillightGlbMat.emissiveIntensity = 0.06
        }
      }
      brakeLampMat.emissiveIntensity = lights.brakeLights > 0 ? 0.8 + lights.brakeLights * 1.8 : lights.tailLights ? 0.55 : 0.06
      hazardBtnMat.emissiveIntensity = lights.hazardBlink ? 2.0 : 0.18

      // Limpadores dianteiros e traseiro animados (acionamento manual ou junto com o lavador!)
      const wipers = computeWiperAngles({
        wipersActive: Boolean(motion?.wipersActive),
        washerCommand: motion?.washerCommand,
        washerFault: motion?.washerFault,
        washerVisible: Boolean(motion?.washerVisible),
        timeSec,
      })
      frontWiperL.rotation.z = -0.04 - wipers.frontAngleRad
      frontWiperR.rotation.z = -0.04 - wipers.frontAngleRad * 0.94
      rearWiper.rotation.z = Math.PI - 0.06 - wipers.rearAngleRad
    },
  })

  body.add(frontWiperMountL, frontWiperMountR)

  // Invisible bounding proxy keeps headless Node/Vitest tests valid before GLB loads
  const placeholder = new T.Mesh(
    new T.BoxGeometry(1.73, 1.32, 4.06),
    new T.MeshStandardMaterial({ color: 0x9aa4b2, transparent: true, opacity: 0, depthWrite: false }),
  )
  placeholder.position.set(0, .44, -1.36)
  body.add(placeholder)

  // Separate inspectable parts for the real Engine Bay structure & Cabin Interior!
  const engineBay = assembly.add('carEngineBay', vehicle)
  const cabinInterior = assembly.add('carInterior', {
    ...vehicle,
    pose: (_obj, _state, _timing, motion) => {
      if (!liveCluster && !liveMediaNav) return
      const shift = resolveShift(motion)
      const telemetry = computeClusterTelemetry({
        rpm: motion?.liveRpm ?? 0,
        gear: shift.gear,
        fuel: motion?.fuel ?? 'gasoline',
        engineOn: Boolean(motion?.engineOn),
        brakeLevel: motion?.brakeLevel ?? 0,
        brakeAbs: motion?.brakeAbs ?? true,
        headlightsOn: Boolean(motion?.headlights),
        hazardOn: Boolean(motion?.hazardLights),
        washerFault: motion?.washerFault,
        timeSec: motion?.chassisTime ?? 0,
      })
      liveCluster?.update(telemetry)
      liveMediaNav?.update(telemetry, motion?.steerDeg ?? 0)
    },
  })

  // =========================================================================
  // FASE 2 & 3 · CABINE VIVA 2018 (CLUSTER 3 MOSTRADORES & MEDIA NAV 7" ENCAIXADOS NO PAINEL REAL)
  // =========================================================================
  // Obs.: As 4 saídas de ar redondas com anéis prateados e os 3 seletores giratórios do A/C
  // já existem moldados na malha real do SanderoInterior — mantemos os originais sem duplicar!
  const cockpit2018 = new T.Group()

  // 1) Quadro de instrumentos 2018 (3 mostradores ao vivo encaixados no nicho real de Mat_a8d09f03)
  const clusterGroup = new T.Group()
  clusterGroup.position.set(0.334, 0.597, -0.662)
  clusterGroup.rotation.set(-0.32, Math.PI + 0.072, 0, 'YXZ')
  if (liveCluster) {
    const clusterScreen = new T.Mesh(
      new T.PlaneGeometry(0.304, 0.094),
      new T.MeshBasicMaterial({ map: liveCluster.texture, side: T.DoubleSide }),
    )
    clusterGroup.add(clusterScreen)
  }
  cockpit2018.add(clusterGroup)

  // 2) Central Multimídia Media Nav Evolution 7" centralizada no vão real do console (X = -0.033)
  //    Fica exatamente entre os 2 difusores centrais originais (Y = 0.508) e os 3 botões do A/C (Y = 0.298)
  const mediaNavGroup = new T.Group()
  mediaNavGroup.position.set(-0.033, 0.402, -0.766)
  mediaNavGroup.rotation.x = -0.05
  const navFrame = new T.Mesh(new T.BoxGeometry(0.184, 0.100, 0.012), glossBlackMat)
  const navTrim = new T.Mesh(new T.BoxGeometry(0.192, 0.108, 0.006), satinChromeMat)
  navTrim.position.z = 0.003
  mediaNavGroup.add(navTrim, navFrame)
  if (liveMediaNav) {
    const navScreen = new T.Mesh(
      new T.PlaneGeometry(0.162, 0.084),
      new T.MeshBasicMaterial({ map: liveMediaNav.texture, side: T.DoubleSide }),
    )
    navScreen.position.z = -0.0075
    navScreen.rotation.y = Math.PI
    mediaNavGroup.add(navScreen)
  }
  cockpit2018.add(mediaNavGroup)

  // 3) Botão luminoso do pisca-alerta encaixado discretamente logo abaixo do Media Nav
  const hazardBtn = new T.Mesh(new T.BoxGeometry(0.024, 0.013, 0.008), hazardBtnMat)
  hazardBtn.position.set(-0.033, 0.344, -0.762)
  cockpit2018.add(hazardBtn)

  cabinInterior.add(cockpit2018)

  // =========================================================================
  // FASE 3 · RODAS 185/65 R15 (CALOTA MAGICEO 15" VS LIGA LEVE VIBE 15" FUMÊ)
  // =========================================================================
  const wheelUnits: {
    hubHolder: T.Group
    spinGroup: T.Group
    caliperSlot: T.Group
    alloyMeshes: T.Mesh[]
    magiceoCap?: T.Group
    baseY: number
    side: number
    front: boolean
  }[] = []

  const wheelCoords: readonly [number, number, boolean][] = [
    [-.752, frontAxleZ, true],
    [.752, frontAxleZ, true],
    [-.746, rearAxleZ, false],
    [.746, rearAxleZ, false],
  ]

  const caliperHighlightMat = new T.MeshStandardMaterial({ color: 0xc94228, roughness: .36, metalness: .56, side: T.DoubleSide })

  function applyWheelStyle(style: WheelStyle) {
    appliedWheelStyle = style
    for (const unit of wheelUnits) {
      const showMagiceo = style === 'magiceo'
      for (const m of unit.alloyMeshes) m.visible = !showMagiceo
      if (unit.magiceoCap) unit.magiceoCap.visible = showMagiceo
    }
  }

  const wheels = assembly.add('carWheels', {
    ...vehicle,
    pose: (_object, state, _timing, motion) => {
      const nextStyle = motion?.wheelStyle ?? defaultWheelStyle
      if (nextStyle !== appliedWheelStyle) applyWheelStyle(nextStyle)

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
    wheelUnits.push({ hubHolder, spinGroup, caliperSlot, alloyMeshes: [], baseY: diffY, side: Math.sign(wx), front })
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

      // Fase 3 · Comandos dos vidros elétricos nas portas (novidade 2017/2018 BR — abrem junto com cada porta!)
      if (doorLF) {
        const podLF = buildDoorWindowSwitchPod(true, darkTrimMat, satinChromeMat)
        podLF.position.set(-0.145, 0.135, -0.34)
        doorLF.add(podLF)
      }
      if (doorRF) {
        const podRF = buildDoorWindowSwitchPod(false, darkTrimMat, satinChromeMat)
        podRF.position.set(0.145, 0.135, -0.34)
        doorRF.add(podRF)
      }
      if (doorLR) {
        const podLR = buildDoorWindowSwitchPod(false, darkTrimMat, satinChromeMat)
        podLR.position.set(-0.135, 0.135, -0.26)
        doorLR.add(podLR)
      }
      if (doorRR) {
        const podRR = buildDoorWindowSwitchPod(false, darkTrimMat, satinChromeMat)
        podRR.position.set(0.135, 0.135, -0.26)
        doorRR.add(podRR)
      }

      // Remove o limpador traseiro estático do .glb e acopla o limpador animado único à tampa
      if (bootNode) {
        bootNode.traverse(obj => {
          if (!(obj instanceof T.Mesh)) return
          const mat = obj.material as T.MeshStandardMaterial
          if (mat?.name === 'SanderoTrimBlack') {
            stripMeshIslands(obj, (ctr, sz) =>
              ctr.x > 0.05 && ctr.y < -0.30 && ctr.y > -0.45 && sz.x > 0.25 && sz.y < 0.10,
            )
          }
        })
        bootNode.add(bootAccessories)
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
          if (!(obj instanceof T.Mesh)) return
          obj.castShadow = false
          obj.receiveShadow = true
          const mat = obj.material as T.MeshStandardMaterial
          if (mat?.name === 'SanderoCabinDark') {
            // Remove volante Dacia estático + alavanca de câmbio estática do .glb
            // (substituídos pelo volante Renault 2018 giratório e pelo câmbio manual animado!)
            stripMeshIslands(obj, (ctr, sz) => {
              const isStaticWheel = ctr.x > 0.25 && ctr.x < 0.42 && ctr.y > 0.48 && ctr.y < 0.68 && ctr.z < -0.86
              const isStaticShifter = ctr.x > -0.08 && ctr.x < 0.04 && ctr.y > 0.14 && ctr.y < 0.28 && ctr.z < -0.88 && ctr.z > -1.00 && sz.y > 0.22
              return isStaticWheel || isStaticShifter
            })
            obj.material = new T.MeshStandardMaterial({
              color: 0x1d222a,
              roughness: 0.76,
              metalness: 0.06,
              bumpMap: dashGrainTex ?? undefined,
              bumpScale: 0.0024,
              side: T.DoubleSide,
            })
          } else if (mat?.name === 'SanderoCabinAccent') {
            // Remove emblema Dacia e apliques estáticos do volante antigo
            stripMeshIslands(obj, ctr => ctr.x > 0.25 && ctr.x < 0.42 && ctr.z < -0.88)
            obj.material = satinChromeMat
          } else if (mat?.name === 'Mat_a8d09f03') {
            // Oculta mostradores estáticos antigos (substituídos pelo cluster 2018 vivo no mesmo plano)
            obj.visible = false
          } else if (mat?.name === 'Mat_carp' && seatFabricTex) {
            obj.material = new T.MeshStandardMaterial({
              map: seatFabricTex,
              roughness: 0.90,
              metalness: 0.02,
              side: T.DoubleSide,
            })
          }
        })
        cabinInterior.add(interiorNode)
      }

      if (wheelNode) {
        const vibeAlloyMat = new T.MeshStandardMaterial({
          color: 0x5c6573, // Liga leve 15" fumê (Sandero Vibe 1.0 SCe)
          metalness: 0.80,
          roughness: 0.26,
          side: T.DoubleSide,
        })
        wheelUnits.forEach((unit) => {
          const instance = wheelNode.clone(true)
          instance.traverse(obj => {
            if (!(obj instanceof T.Mesh)) return
            obj.castShadow = true
            obj.receiveShadow = true
            const mat = obj.material as T.MeshStandardMaterial
            if (mat?.name === 'SanderoAlloy') {
              obj.material = vibeAlloyMat
              unit.alloyMeshes.push(obj)
            } else if (mat?.name === 'Mat_freio' && !unit.front) {
              // Sandero 1.0 SCe 2018 usa tambor 203 mm atrás (não disco!)
              obj.visible = false
            } else if (mat?.name === 'Mat_zastava tire') {
              mat.roughness = 0.88
              mat.metalness = 0.03
              if (dashGrainTex) {
                mat.bumpMap = dashGrainTex
                mat.bumpScale = 0.003
              }
            }
          })
          const magiceo = buildMagiceoHubcap(chromeMat)
          instance.add(magiceo)
          unit.magiceoCap = magiceo
          if (unit.side > 0) instance.rotation.y = Math.PI
          unit.spinGroup.add(instance)
        })
        applyWheelStyle(appliedWheelStyle)
      }

      if (caliperNode) {
        caliperNode.traverse(obj => {
          if (obj instanceof T.Mesh) {
            obj.material = caliperHighlightMat
            obj.castShadow = false
            obj.receiveShadow = true
          }
        })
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

import * as T from 'three'
import type { HighQualityComposer } from './postprocessing'
import { applySelectiveGhosting, createGhostMaterial } from './visibility-rules'
import { createAnnotations3D, type Annotation3DTarget } from './annotations-3d'
import { createFaultOverlay3D } from '../effects/fault-overlay-3d'
import { createCameraDirector } from '../camera/director'
import { Assembly, type Part } from '../../engine/components/assembly'
import { buildLower } from '../../engine/components/lower'
import { buildHead } from '../../engine/components/head'
import { buildDistribution } from '../../engine/components/drivetrain'
import { buildExterior } from '../../engine/components/exterior'
import type { PartInfo, PartKind } from '../../engine/components/catalog'
import { buildVehicle } from '../../engine/components/vehicle'
import { onSanderoExteriorLoaded } from '../../engine/components/sandero-body'
import { vehicleSystems, type VehicleView } from '../../engine/components/vehicle-systems'
import { clearShapeCache } from '../../engine/geometry/shapes'
import type { EngineState } from '../../engine/kinematics/mechanism'
import type { SoundCue } from '../../audio/synth'
import { cylinderX, deck, valveSeat } from '../../engine/specifications/b4d'
import type { Timing } from '../../engine/timing/cycle'
import { addStudio } from '../lighting/studio'
import { createFuelSpray } from '../effects/fuel'
import { createCurrent } from '../effects/current'
import { createDriveFlows } from '../effects/drive-flows'
import { createChassisFlows } from '../effects/chassis-flows'
import { createWasherFlows } from '../effects/washer-flows'
import { createLubrication } from '../effects/lubrication'
import { createGases } from '../effects/gases'
import { makeCamera } from '../camera/orbit'
import { showsOil, defaultCarLayers, type CameraFocus, type GuideMotion, type SceneOptions } from '../view'

type Frame = { state: EngineState, timing: Timing, options: SceneOptions, motion?: GuideMotion }
type Callbacks = {
  soundCues: () => SoundCue[]
  frame: () => Frame
  parts: (parts: PartInfo[]) => void
  select: (id: string) => void
  resetView?: () => void
  status: (state: 'ready' | 'lost') => void
}

export function mountViewport(host: HTMLElement, labelLayer: HTMLElement, callbacks: Callbacks) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  renderer.localClippingEnabled = true
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = T.PCFShadowMap
  const marker = document.createElement('div')
  marker.className = 'flow-sound-marker'
  marker.hidden = true
  const caption = document.createElement('span')
  marker.append(caption)
  labelLayer.append(marker)
  const hoverTip = document.createElement('div')
  hoverTip.className = 'hover-tooltip'
  hoverTip.hidden = true
  const hoverTitle = document.createElement('strong')
  const hoverRole = document.createElement('span')
  const hoverHint = document.createElement('small')
  hoverHint.textContent = 'Clique: inspecionar · 2×: focar'
  hoverTip.append(hoverTitle, hoverRole, hoverHint)
  labelLayer.append(hoverTip)
  const anchor = new T.Vector3()
  const canvas = renderer.domElement
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', 'Modelo tridimensional do motor Renault')
  host.prepend(canvas)

  const scene = new T.Scene()
  const rig = makeCamera(canvas)
  const director = createCameraDirector(rig)
  const { camera, controls } = rig
  canvas.dataset.navigation = 'orbit'
  const held = new Set<string>()
  const movementKeys = 'wasdqe'
  const rotationKeys = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown'])
  const travel = (forward: number, sideways = 0, vertical = 0, fraction = 1) => {
    rig.travel(forward, sideways, vertical, fraction)
    needsRender = true
  }
  const look = (yaw: number, pitch: number) => {
    rig.look(yaw, pitch)
    needsRender = true
  }
  const preventContextMenu = (event: MouseEvent) => {
    event.preventDefault()
  }
  function globalKeydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.target as HTMLElement | null
    const tag = target?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
    if (document.querySelector('[role="dialog"]')) return
    const key = event.key.toLowerCase()
    if (key === 'f') {
      event.preventDefault()
      focusPart(index.get(callbacks.frame().options.selected))
      return
    }
    if (rotationKeys.has(key)) {
      const role = target?.getAttribute('role')
      if (tag === 'BUTTON' || role === 'tab' || role === 'slider') return
      event.preventDefault()
      if (!held.has(key)) look(.035 * (+(key === 'arrowleft') - +(key === 'arrowright')),
        .035 * (+(key === 'arrowup') - +(key === 'arrowdown')))
      held.add(key)
      return
    }
    if (key.length !== 1 || !movementKeys.includes(key)) return
    event.preventDefault()
    if (!held.has(key)) travel(+(key === 'w') - +(key === 's'), +(key === 'd') - +(key === 'a'), +(key === 'e') - +(key === 'q'))
    held.add(key)
  }
  const releaseKey = (event: KeyboardEvent) => held.delete(event.key.toLowerCase())
  const releaseKeys = () => held.clear()
  canvas.addEventListener('contextmenu', preventContextMenu)
  canvas.addEventListener('blur', releaseKeys)
  window.addEventListener('keydown', globalKeydown)
  window.addEventListener('keyup', releaseKey)
  window.addEventListener('blur', releaseKeys)
  const studio = addStudio(scene, renderer)
  const engine = new Assembly()
  buildLower(engine)
  const updateLobes = buildHead(engine)
  buildDistribution(engine)
  buildExterior(engine)
  buildVehicle(engine)
  scene.add(engine.root)
  const gases = createGases(scene)
  const currentFlow = createCurrent(scene)
  const driveFlows = createDriveFlows(scene)
  const chassisFlows = createChassisFlows(scene)
  const washerFlows = createWasherFlows(scene)
  const oil = createLubrication(scene)
  const fuel = createFuelSpray(scene)
  const faultOverlay = createFaultOverlay3D(scene)
  const ghostMat = createGhostMaterial()
  const inspectable = engine.parts.filter(p => p.section !== 'cap' || p.info.kind === 'chamber')
  callbacks.parts(inspectable.map(p => p.info))
  const index = new Map(engine.parts.map(p => [p.info.id, p]))
  const visibleMeshes: T.Mesh[] = []
  const originals = new Map<T.Mesh, T.Material>()
  function registerPartMeshes() {
    for (const part of engine.parts) part.object.traverse(object => {
      if (object instanceof T.Mesh && !originals.has(object)) {
        object.userData.owner = part
        originals.set(object, object.material)
      }
    })
  }
  registerPartMeshes()
  const offSanderoLoaded = onSanderoExteriorLoaded(() => {
    registerPartMeshes()
    for (const kind of ['carBody', 'carEngineBay', 'carInterior'] as const) {
      const part = engine.parts.find(p => p.info.kind === kind)
      if (part) vehiclePlanes.set(part.info.id, new T.Plane(new T.Vector3(-1, 0, 0), 0))
    }
    if (previous) applyOptions(previous)
    needsShadow = true
    needsRender = true
  })

  let pipeline: HighQualityComposer | undefined
  let loadingPipeline = false
  let disposed = false
  function ensureHighQuality() {
    if (pipeline || loadingPipeline || disposed) return
    loadingPipeline = true
    void import('./postprocessing').then(({ createHighQualityComposer }) => {
      loadingPipeline = false
      if (disposed) return
      pipeline = createHighQualityComposer(renderer, scene, camera, width, height)
      pipeline.composer.setPixelRatio(ratio)
      pipeline.setSize(width, height)
      needsRender = true
    }).catch(() => {
      loadingPipeline = false
    })
  }

  const labelTargets = ['piston-1', 'piston-2', 'piston-3', 'crank', 'intakecam', 'chain', 'manifold', 'cover', 'rail',
    'injector-1', 'injector-2', 'injector-3', 'radiator', 'expansionTank', 'airbox', 'airfilter', 'fuelTank',
    'fuelPump', 'coldStart', 'battery', 'starter', 'ecu', 'clutch', 'transmission', 'gearShifter', 'muffler',
    'washerTank', 'washerPump', 'washerFuse', 'washerNozzles', 'carBody', 'carEngineBay', 'carInterior', 'carWheels',
    'brakeBooster', 'absModule', 'frontBrakes', 'rearBrakes', 'frontSuspension', 'rearSuspension', 'steeringSystem']
  const labelParts = labelTargets.flatMap(id => {
    const part = index.get(id)
    return part ? [part] : []
  })
  const annotations = createAnnotations3D(labelLayer, 6)
  const annotationVectors = Array.from({ length: 6 }, () => new T.Vector3())
  const annotationCandidates: { part: Part, distSq: number, priority: number }[] = []
  const annotationTargets: Annotation3DTarget[] = []
  const camWorldPos = new T.Vector3()
  const faultCenter = new T.Vector3()
  function getPartCenter(kind: PartKind): T.Vector3 | null {
    const part = engine.parts.find(p => p.info.kind === kind && p.root.visible && p.section !== 'cap')
      ?? engine.parts.find(p => p.info.kind === kind && p.root.visible)
    if (!part) return null
    partBounds.setFromObject(part.root)
    if (partBounds.isEmpty()) return null
    return partBounds.getCenter(faultCenter)
  }

  const ray = new T.Raycaster()
  const coords = new T.Vector2()
  const outline = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({
    color: 0xffce58, transparent: true, opacity: .64, depthTest: true,
  }))
  outline.matrixAutoUpdate = false
  outline.frustumCulled = false
  outline.visible = false
  scene.add(outline)
  const emptyOutline = outline.geometry
  const edgeCache = new Map<T.BufferGeometry, T.EdgesGeometry>()
  let needsRender = true
  let needsShadow = true
  const cameraChanged = () => { needsRender = true }
  controls.addEventListener('change', cameraChanged)
  let hovered: T.Mesh | undefined
  let previous: SceneOptions | undefined
  let pointerDown: [number, number] | undefined
  let dragging = false
  function pick(event: MouseEvent) {
    const rect = canvas.getBoundingClientRect()
    coords.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2)
    ray.setFromCamera(coords, camera)
    let translucent: T.Mesh | undefined
    for (const { object, point } of ray.intersectObjects(visibleMeshes, false)) {
      const mesh = object as T.Mesh
      const material = mesh.material as T.Material
      if (originals.get(mesh)?.transparent || material.clippingPlanes?.some(plane => plane.distanceToPoint(point) < 0)) continue
      if (!material.transparent) return mesh
      translucent ??= mesh
    }
    return translucent
  }
  function clearHover() {
    if (hovered) needsRender = true
    hovered = undefined
    outline.visible = false
    hoverTip.hidden = true
    canvas.style.cursor = ''
  }
  function pointerMove(event: PointerEvent) {
    if (pointerDown && Math.hypot(event.clientX - pointerDown[0], event.clientY - pointerDown[1]) > 5) {
      dragging = true
      hoverTip.hidden = true
    }
    if (event.pointerType !== 'mouse' || dragging || event.buttons) return
    const mesh = pick(event)
    if (!mesh) { clearHover(); return }
    needsRender = true
    hovered = mesh
    if (!edgeCache.has(mesh.geometry)) edgeCache.set(mesh.geometry, new T.EdgesGeometry(mesh.geometry, 28))
    outline.geometry = edgeCache.get(mesh.geometry)!
    outline.material.clippingPlanes = (mesh.material as T.Material).clippingPlanes
    outline.visible = !('isInstancedMesh' in mesh)
    canvas.style.cursor = 'pointer'
    const part = mesh.userData.owner as Part | undefined
    if (part) {
      const rect = canvas.getBoundingClientRect()
      const px = event.clientX - rect.left
      const py = event.clientY - rect.top
      hoverTitle.textContent = part.info.name
      const shortRole = part.info.role.length > 88 ? `${part.info.role.slice(0, 85).trimEnd()}…` : part.info.role
      hoverRole.textContent = shortRole
      hoverTip.hidden = false
      const flipX = px > rect.width * 0.64
      const flipY = py > rect.height * 0.72
      hoverTip.style.left = `${Math.round(px)}px`
      hoverTip.style.top = `${Math.round(py)}px`
      hoverTip.dataset.alignX = flipX ? 'left' : 'right'
      hoverTip.dataset.alignY = flipY ? 'top' : 'bottom'
    } else {
      hoverTip.hidden = true
    }
  }
  function start(event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary) return
    canvas.focus({ preventScroll: true })
    pointerDown = [event.clientX, event.clientY]
    dragging = false

  }
  function finish(event: PointerEvent) {
    if (!event.isPrimary) return
    if (pointerDown && !dragging && event.button === 0) {
      const part = pick(event)?.userData.owner as Part | undefined
      if (part) {
        const canonical = inspectable.find(p => p === part || (p.info.kind === part.info.kind && p.info.index === part.info.index && part.section === 'cap'))
        if (canonical) callbacks.select(canonical.info.id)
      }
    }
    pointerDown = undefined
    dragging = false
  }
  function cancelPointer() {
    pointerDown = undefined
    dragging = false
  }
  function focusPart(part: Part | undefined) {
    if (!part?.root.visible) return
    partBounds.setFromObject(part.root)
    rig.focus(partBounds, callbacks.frame().options.camera)
  }
  function doubleClick(event: MouseEvent) {
    const part = pick(event)?.userData.owner as Part | undefined
    if (part?.root.visible) {
      focusPart(part)
      return
    }
    callbacks.resetView?.()
  }
  canvas.addEventListener('pointermove', pointerMove)
  canvas.addEventListener('pointerleave', clearHover)
  canvas.addEventListener('pointerdown', start)
  canvas.addEventListener('pointerup', finish)
  canvas.addEventListener('pointercancel', cancelPointer)
  canvas.addEventListener('lostpointercapture', cancelPointer)
  canvas.addEventListener('dblclick', doubleClick)

  const variants = new Map<string, T.Material>()
  function appearance(material: T.Material, clip: T.Plane | undefined, fade: boolean, opacity: number) {
    if (!clip && !fade) return material
    const key = `${material.uuid}/${clip?.normal.x ?? 'none'}/${clip?.constant ?? ''}/${fade}`
    let variant = variants.get(key)
    if (!variant) {
      variant = material.clone()
      if (clip) {
        variant.clippingPlanes = [clip]
        variant.clipShadows = true
        variant.side = T.DoubleSide
      }
      if (fade) {
        variant.transparent = true
        variant.depthWrite = false
      }
      variants.set(key, variant)
    }
    if (fade) variant.opacity = opacity
    return variant
  }

  const labelPoint = new T.Vector3()
  const bounds = new T.Box3()
  const partBounds = new T.Box3()
  const explode = new T.Vector3()
  const nearby = new Set(['plug', 'head', 'chamber', 'piston', 'liner', 'intake', 'exhaust', 'spring', 'tappet', 'rod'])
  const didacticSolid = new Set<PartKind>(['piston', 'pin', 'rod', 'rings', 'intake', 'exhaust', 'spring', 'tappet', 'plug', 'injector', 'crank', 'intakecam', 'exhaustcam', 'rail', 'oilpump'])
  const activeWorkingParts = new Set<PartKind>([
    'piston', 'rings', 'pin', 'rod', 'crank', 'flywheel', 'bearings',
    'intakecam', 'exhaustcam', 'lobe', 'intake', 'exhaust', 'tappet', 'spring',
    'chain', 'sprocket', 'phaser', 'guide',
    'plug', 'coil', 'injector', 'rail',
    'oilpump', 'chainjet', 'belt', 'pulley', 'alternator', 'water',
    'fuelPump', 'airfilter', 'fan', 'starter', 'clutch', 'inputShaft', 'outputShaft', 'synchro', 'reverseIdler', 'differential', 'gearShifter', 'axle', 'battery',
    'washerPump', 'washerFuse', 'washerLines', 'washerNozzles', 'carWheels',
    'brakeBooster', 'absModule', 'frontBrakes', 'rearBrakes', 'frontSuspension', 'rearSuspension', 'steeringSystem',
  ])
  const fuelView = new Set(['rail', 'injector', 'manifold', 'throttle', 'head', 'intake', 'liner', 'piston', 'chamber', 'plug', 'block'])
  const installedEngine = new Set<PartKind>(['block', 'head', 'sump', 'cover', 'timingcover'])
  const xrayInternal = new Set<PartKind>(['fuelPump', 'airfilter', 'clutch', 'inputShaft', 'outputShaft', 'synchro', 'reverseIdler', 'differential', 'gearShifter', 'starter', 'alternator', 'thermostat', 'water', 'oilpump', 'rail', 'injector', 'washerPump', 'washerFuse', 'washerNozzles', 'carWheels', 'brakeBooster', 'absModule', 'brakeLines', 'frontBrakes', 'rearBrakes', 'frontSuspension', 'rearSuspension', 'steeringSystem'])
  const sectionable = new Set<PartKind>(['radiator', 'expansionTank', 'airbox', 'fuelTank', 'coldStart', 'battery', 'transmission', 'resonator', 'muffler', 'washerTank', 'carBody', 'carEngineBay', 'carInterior'])
  const vehiclePlanes = new Map(engine.parts.filter(part => part.section === 'vehicle' && sectionable.has(part.info.kind)).map(part => [
    part.info.id, new T.Plane(new T.Vector3(-1, 0, 0), partBounds.setFromObject(part.root).getCenter(labelPoint).x),
  ]))
  const systemParts = (view: VehicleView): readonly PartKind[] | undefined =>
    view === 'overview' ? undefined : vehicleSystems[view].parts
  function applyOptions(options: SceneOptions) {
    const highlightOil = options.oilHighlight && showsOil(options)
    clearHover()
    visibleMeshes.length = 0
    const injection = options.mode === 'injection'
    const combustion = options.mode === 'combustion'
    const didactic = Boolean(options.didactic) && !options.guideVisual
    const stripHousing = Boolean(options.stripHousing) && !options.guideVisual && options.mode !== 'isolated'
    const vehicle = options.vehicleScope
    const focusedParts = vehicle ? systemParts(options.vehicleView) : undefined
    const cut = options.mode === 'cutaway' || combustion || didactic
    const guide = options.guideVisual
    const guideFocus = guide ? new Set<PartKind>(guide.focusParts) : undefined
    const guideReveal = guide?.revealParts ? new Set<PartKind>(guide.revealParts) : undefined
    const guideTransition = guide?.transitionParts ? new Set<PartKind>(guide.transitionParts) : undefined
    const layers = options.layers ?? defaultCarLayers
    for (const part of engine.parts) {
      const { root, section, exterior, info } = part
      const isolated = options.mode === 'isolated' && options.selected === info.id
      const inExterior = vehicle && options.vehicleView === 'exterior'
      if (info.kind === 'carBody' && !isolated && (!inExterior || (!guide && !layers.body))) {
        root.visible = false
        continue
      }
      if (info.kind === 'carEngineBay' && !isolated && (!inExterior || (!guide && !layers.engineBay))) {
        root.visible = false
        continue
      }
      // Keep cabin interior visible in Montado / Explodida (when layer active), and hide in Corte técnico / Raio X with full body so internal mechanics stay clean.
      if (info.kind === 'carInterior' && !isolated && (!inExterior || (!guide && !layers.interior) || (layers.body && (options.mode === 'cutaway' || options.mode === 'xray')))) {
        root.visible = false
        continue
      }
      if (info.kind === 'carWheels' && !isolated && (!(vehicle && (options.vehicleView === 'exterior' || options.vehicleView === 'chassis')) || (!guide && !layers.wheels))) {
        root.visible = false
        continue
      }
      if (info.kind === 'transmission' && vehicle && options.vehicleView === 'drivetrain' && options.gearboxHideCase && !options.guideVisual && !isolated) {
        root.visible = false
        continue
      }
      const focus = !focusedParts || focusedParts.includes(info.kind)
      const vehiclePart = section === 'vehicle'
      const clip = cut ? vehiclePart ? vehiclePlanes.get(info.id) : section === 'clip' ? engine.sectionPlane : undefined : undefined
      const reveal = vehicle && (info.kind === 'airbox' && (options.selected === 'airfilter' || options.vehicleView === 'intake')
        || info.kind === 'fuelTank' && (options.selected === 'fuelPump' || options.vehicleView === 'fuel')
        || info.kind === 'transmission' && (options.selected === 'clutch' || options.selected === 'flywheel' || options.vehicleView === 'drivetrain')
        || info.kind === 'washerTank' && (options.selected === 'washerPump' || options.vehicleView === 'washer'))
      if (guide) {
        const isFocus = guideFocus!.has(info.kind) && section !== 'cap'
        const isReveal = !!guideReveal?.has(info.kind) && section !== 'cap'
        const isBridge = !!guideTransition?.has(info.kind) && section !== 'cap'
        const visibleContext = !vehiclePart ? (cut ? !(section === 'hide') : section !== 'cap') : (focus || isFocus || isReveal || isBridge)
        root.visible = isFocus || isReveal || isBridge || visibleContext
        const solid = isFocus && !isReveal
        const fade = !solid
        const opacity = isReveal ? .18 : isBridge ? .42 : highlightOil ? .07 : .11
        part.object.traverse(object => {
          if (!(object instanceof T.Mesh)) return
          object.material = appearance(originals.get(object)!, clip, fade, opacity)
          object.castShadow = !fade && !originals.get(object)!.transparent
          if (root.visible) visibleMeshes.push(object)
        })
        continue
      }
      if (didactic) {
        if (vehiclePart) {
          root.visible = false
          continue
        }
        const sameCylinder = info.index == null || info.index === options.cylinder
        if (stripHousing) {
          root.visible = activeWorkingParts.has(info.kind) && section !== 'cap'
          const fade = !sameCylinder || !didacticSolid.has(info.kind) && info.kind !== 'lobe' && info.kind !== 'chain' && info.kind !== 'sprocket' && info.kind !== 'phaser'
          const opacity = highlightOil ? .14 : .24
          part.object.traverse(object => {
            if (!(object instanceof T.Mesh)) return
            object.material = appearance(originals.get(object)!, undefined, fade, opacity)
            object.castShadow = !fade && !originals.get(object)!.transparent
            if (root.visible) visibleMeshes.push(object)
          })
          continue
        }
        const isSolid = didacticSolid.has(info.kind) && sameCylinder && section !== 'cap'
        root.visible = section !== 'cap' && !(cut && section === 'hide')
        const fade = !isSolid
        const opacity = highlightOil ? .06 : info.kind === 'sump' ? .14 : info.kind === 'block' || info.kind === 'head' || info.kind === 'liner' ? .11 : .15
        part.object.traverse(object => {
          if (!(object instanceof T.Mesh)) return
          object.material = appearance(originals.get(object)!, clip, fade, opacity)
          object.castShadow = !fade && !originals.get(object)!.transparent
          if (root.visible) visibleMeshes.push(object)
        })
        continue
      }
      if (stripHousing) {
        const allowPart = activeWorkingParts.has(info.kind) && section !== 'cap'
        root.visible = allowPart && (vehiclePart ? vehicle && focus : (!vehicle || focus || options.vehicleView === 'overview'))
        const fade = Boolean(highlightOil) && !['oilpump', 'bearings', 'chainjet', 'crank'].includes(info.kind)
        const opacity = .22
        part.object.traverse(object => {
          if (!(object instanceof T.Mesh)) return
          object.material = appearance(originals.get(object)!, undefined, fade, opacity)
          object.castShadow = !fade && !originals.get(object)!.transparent
          if (root.visible) visibleMeshes.push(object)
        })
        continue
      }
      root.visible = options.mode === 'flow' ? (
        info.index === options.cylinder && ['piston', 'intake', 'exhaust', 'plug', 'injector', 'rod'].includes(info.kind)
        || ['exhaustmanifold', 'catalyst'].includes(info.kind)
        || vehiclePart && vehicle && vehicleSystems.exhaust.parts.some(kind => kind === info.kind)
      ) : options.mode === 'isolated' ? isolated
        : vehicle && options.vehicleView === 'lubrication' ? focus
        : vehiclePart ? vehicle && focus
        : vehicle && info.kind === 'hoses' ? false
        : vehicle && !cut && !injection && options.mode !== 'exploded' && options.mode !== 'xray'
          ? installedEngine.has(info.kind) || focus && section !== 'cap' && (exterior || info.kind === 'flywheel')
        : injection ? section !== 'cap' && fuelView.has(info.kind)
        : combustion && (info.kind === 'rail' || info.kind === 'injector') ? false
        : section === 'cap' ? cut
        : !(cut && section === 'hide')
      const teachingTarget = options.teaching && info.id === options.selected && section !== 'cap'
      if (teachingTarget && options.mode !== 'isolated') root.visible = true
      const fade = !isolated && !teachingTarget && (options.teaching || highlightOil || options.mode === 'flow' && (vehiclePart || info.kind === 'exhaustmanifold' || info.kind === 'catalyst')
        || options.mode === 'xray' && exterior && !(vehicle && focus && xrayInternal.has(info.kind))
        || injection && info.kind !== 'rail' && info.kind !== 'injector' && !(info.kind === 'intake' && info.index === options.cylinder)
        || combustion && (info.index != null && info.index !== options.cylinder || !nearby.has(info.kind))
        || vehicle && (reveal || !focus || vehiclePart && (combustion || injection)))
      const opacity = options.teaching ? .12 : highlightOil ? .055 : options.mode === 'xray' ? options.opacity : injection ? .10 : .15
      part.object.traverse(object => {
        if (!(object instanceof T.Mesh)) return
        object.material = appearance(originals.get(object)!, clip, fade, opacity)
        object.castShadow = !fade && !originals.get(object)!.transparent
        if (root.visible) visibleMeshes.push(object)
      })
    }
    applySelectiveGhosting(engine.parts, options.ghostParts, options.highlightParts, ghostMat)
  }

  let width = 1, height = 1, ratio = 1, adaptive = 1.5, quality: SceneOptions['quality'] = 'auto'
  function resize() {
    needsRender = true
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    rig.resize(width / height)
    ratio = Math.min(window.devicePixelRatio, quality === 'low' ? 1 : quality === 'high' ? 2 : adaptive)
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    if (pipeline) {
      pipeline.composer.setPixelRatio(ratio)
      pipeline.setSize(width, height)
    }
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  rig.frame('studio')
  let lost = false
  const contextLost = (event: Event) => {
    event.preventDefault()
    lost = true
    callbacks.status('lost')
  }
  const restored = () => {
    studio.refreshEnvironment()
    lost = false
    needsShadow = true
    resize()
    callbacks.status('ready')
  }
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', restored)

  let last = performance.now(), frameId = 0, average = 1 / 60, frames = 0
  let hingeAnimUntil = 0
  let previousAngle: number | undefined
  let previousTiming: Timing | undefined
  let previousProgress: number | undefined
  let previousTransition: number | undefined
  let partMotion = false
  function draw(now: number) {
    frameId = requestAnimationFrame(draw)
    const elapsed = Math.min(.1, Math.max(0, (now - last) / 1000))
    last = now
    const { state, timing, options, motion } = callbacks.frame()
    const currentMotion: GuideMotion = motion ?? { visual: options.guideVisual, progress: 0, transition: 1, entering: false }
    if (lost) return
    if (held.size && elapsed > 0) {
      const step = (plus: string, minus: string) => +held.has(plus) - +held.has(minus)
      const yaw = step('arrowleft', 'arrowright'), pitch = step('arrowup', 'arrowdown')
      if (yaw || pitch) look(yaw * elapsed * 1.45, pitch * elapsed * 1.45)
      const forward = step('w', 's'), sideways = step('d', 'a'), vertical = step('e', 'q')
      if (forward || sideways || vertical) travel(forward, sideways, vertical, elapsed * 12)
    }
    const { mode } = options
    if (options.quality !== quality) {
      quality = options.quality
      renderer.shadowMap.enabled = quality !== 'low'
      needsShadow = true
      if (quality === 'high') ensureHighQuality()
      resize()
    }
    average += (elapsed - average) * .04
    frames++
    if (frames === 75 && quality === 'auto' && window.devicePixelRatio > 1 && width < 900 && average > 1 / 48 && adaptive > 1) {
      adaptive = 1
      resize()
    } else if (frames % 100 === 0 && quality === 'auto' && window.devicePixelRatio > 1) {
      const target = average > .024 ? 1 : average < .017 ? 1.5 : adaptive
      if (target !== adaptive) { adaptive = target; resize() }
    }
    const changed = previous == null || previous.mode !== mode || previous.selected !== options.selected
      || previous.teaching !== options.teaching || previous.oilHighlight !== options.oilHighlight || previous.opacity !== options.opacity || previous.cylinder !== options.cylinder
      || previous.vehicleView !== options.vehicleView || previous.vehicleScope !== options.vehicleScope
      || previous.systemFlows !== options.systemFlows || previous.gasFuelFlows !== options.gasFuelFlows || previous.gear !== options.gear
      || previous.gearboxIsolateActive !== options.gearboxIsolateActive || previous.gearboxHideCase !== options.gearboxHideCase
      || previous.didactic !== options.didactic || previous.stripHousing !== options.stripHousing
      || previous.washerCommand !== options.washerCommand || previous.washerFault !== options.washerFault
      || previous.hoodOpen !== options.hoodOpen || previous.doorsOpen !== options.doorsOpen || previous.bootOpen !== options.bootOpen
      || previous.brakeLevel !== options.brakeLevel || previous.brakeAbs !== options.brakeAbs
      || previous.steerDeg !== options.steerDeg || previous.suspensionBump !== options.suspensionBump
      || previous.layers !== options.layers
      || previous.paint !== options.paint || previous.wheelStyle !== options.wheelStyle
      || previous.headlights !== options.headlights || previous.hazardLights !== options.hazardLights
      || previous.wipersActive !== options.wipersActive
      || previous.ghostParts !== options.ghostParts
      || previous.highlightParts !== options.highlightParts
      || previous.activeFault !== options.activeFault
      || previous.guideVisual?.stepIndex !== options.guideVisual?.stepIndex
      || !!previous.guideVisual !== !!options.guideVisual
    if (previous != null && previous.paint !== options.paint) {
      // Refresh cached cloned variants (e.g. cutaway / xray) so dynamic paint color propagates immediately
      for (const variant of variants.values()) variant.dispose()
      variants.clear()
    }
    if (previous != null && (previous.hoodOpen !== options.hoodOpen || previous.doorsOpen !== options.doorsOpen || previous.bootOpen !== options.bootOpen)) {
      hingeAnimUntil = now + 1150
    }
    if (changed) applyOptions(options)
    const washerVisible = Boolean(options.vehicleScope && options.vehicleView === 'washer' && !options.guideVisual)
    const washerAnimating = washerVisible && ((options.washerCommand ?? 'front') !== 'off' || Boolean(options.washerFault && options.washerFault !== 'none'))
    const hingeAnimating = now < hingeAnimUntil
    const brakesAnimating = Boolean(options.vehicleScope && options.vehicleView === 'brakes' && !options.guideVisual && (options.brakeLevel ?? 0) > 0.02)
    const exteriorLiveAnimating = Boolean(options.vehicleScope && options.vehicleView === 'exterior' && (options.hazardLights || options.wipersActive))
    const chassisAnimating = Boolean(options.vehicleScope && (options.vehicleView === 'chassis' || options.vehicleView === 'exterior') && !options.guideVisual && (Boolean(options.suspensionBump) || exteriorLiveAnimating || (options.vehicleView === 'chassis' && options.systemFlows !== false)))
    const effectiveMotion: GuideMotion = {
      ...currentMotion,
      ...(washerVisible ? {
        washerCommand: options.washerCommand ?? 'front',
        washerFault: options.washerFault ?? 'none',
        washerPhase: state.angle + (now / 1000) * 140,
      } : {}),
      washerVisible,
      hoodOpen: options.hoodOpen,
      doorsOpen: options.doorsOpen,
      bootOpen: options.bootOpen,
      brakeLevel: options.brakeLevel,
      brakeAbs: options.brakeAbs,
      steerDeg: options.steerDeg,
      suspensionBump: options.suspensionBump,
      paint: options.paint,
      wheelStyle: options.wheelStyle,
      headlights: options.headlights,
      hazardLights: options.hazardLights,
      wipersActive: options.wipersActive,
      chassisTime: now / 1000,
    }
    const poseChanged = changed || washerAnimating || hingeAnimating || brakesAnimating || chassisAnimating || previousAngle !== state.angle || previousTiming !== timing
      || previousProgress !== currentMotion.progress || previousTransition !== currentMotion.transition
      || (currentMotion.shiftProgress != null && currentMotion.shiftProgress < 1)
    if (poseChanged) {
      updateLobes(timing)
      for (const part of engine.parts) if (part.root.visible) part.pose?.(part.object, state, timing, effectiveMotion)
      previousAngle = state.angle
      previousTiming = timing
      previousProgress = currentMotion.progress
      previousTransition = currentMotion.transition
      needsShadow = true
    }
    if (previous?.explosion !== options.explosion || previous?.mode !== mode) partMotion = true
    if (partMotion) {
      const blend = 1 - Math.exp(-elapsed * 9)
      partMotion = false
      for (const part of engine.parts) {
        explode.copy(part.offset).multiplyScalar(mode === 'exploded' ? options.explosion : 0)
        if (part.root.position.distanceToSquared(explode) > 1e-8) {
          part.root.position.lerp(explode, blend)
          partMotion = true
        } else part.root.position.copy(explode)
      }
      needsShadow = true
    }
    if (previous == null || previous.mode !== mode || previous.cameraRevision !== options.cameraRevision || previous.vehicleScope !== options.vehicleScope
      || previous.didactic !== options.didactic
      || (options.didactic && previous.cylinder !== options.cylinder)
      || previous.guideVisual?.stepIndex !== options.guideVisual?.stepIndex
      || (options.guideVisual && previous.camera !== options.camera)
      || (mode === 'isolated' && previous.selected !== options.selected)
      || (options.vehicleScope && previous.vehicleView !== options.vehicleView)
      || (mode === 'flow' && (previous.camera !== options.camera || previous.cylinder !== options.cylinder))
      || ((mode === 'combustion' || mode === 'injection') && previous.cylinder !== options.cylinder)) {
      controls.maxDistance = options.vehicleScope || mode === 'isolated' ? 13 : 3.2
      const initialFrame = previous == null
      const userChangedPreset = previous != null && previous.camera !== options.camera
        && previous.guideVisual?.stepIndex === options.guideVisual?.stepIndex
        && previous.didactic === options.didactic
      if (options.camera === 'cockpit') {
        rig.focusAt([.13, .45, -.76], [.14, .42, -.90], .92, initialFrame)
      } else if (options.guideVisual && !userChangedPreset) {
        const { target, direction, distance } = options.guideVisual.cameraFocus
        rig.focusAt(target, direction, distance, initialFrame)
      } else if (options.didactic && !userChangedPreset) {
        rig.focusAt([cylinderX(options.cylinder), .105, .004], [-.44, .10, .89], .60, initialFrame)
      } else if (mode === 'isolated' && index.has(options.selected)) {
        bounds.setFromObject(index.get(options.selected)!.root)
        if (!bounds.isEmpty()) rig.focus(bounds, options.camera)
      } else if (mode === 'injection') {
        rig.frame(options.camera, .51, new T.Vector3(cylinderX(options.cylinder), .217, .084), initialFrame)
      } else if (mode === 'combustion' || mode === 'flow' && !options.vehicleScope) {
        rig.frame(options.camera, .40, new T.Vector3(cylinderX(options.cylinder), deck - .014, .002), initialFrame)
      } else if (options.vehicleScope && options.vehicleView === 'drivetrain' && !userChangedPreset) {
        rig.focusAt([.22, .08, -.34], [.58, .32, .75], camera.aspect >= 1.4 ? 1.52 : 2.02, initialFrame)
      } else if (options.vehicleScope && options.vehicleView === 'exterior' && !userChangedPreset) {
        rig.focusAt([0, .30, -1.36], [.68, .26, .69], camera.aspect >= 1.4 ? 5.55 : 7.2, initialFrame)
      } else if (options.vehicleScope && options.vehicleView === 'washer' && !userChangedPreset) {
        rig.focusAt([-.02, .25, -.46], [.26, .46, .85], camera.aspect >= 1.4 ? 1.72 : 2.30, initialFrame)
      } else if (options.vehicleScope && options.vehicleView === 'brakes' && !userChangedPreset) {
        rig.focusAt([.15, .04, -1.15], [.72, .42, .56], camera.aspect >= 1.4 ? 4.20 : 5.60, initialFrame)
      } else if (options.vehicleScope && options.vehicleView === 'chassis' && !userChangedPreset) {
        rig.focusAt([0, .06, -1.15], [.66, .34, .67], camera.aspect >= 1.4 ? 4.35 : 5.80, initialFrame)
      } else if (options.vehicleScope) {
        bounds.makeEmpty()
        const focus = systemParts(options.vehicleView)
        for (const part of engine.parts) {
          if (part.root.visible && (!focus || focus.includes(part.info.kind))) {
            bounds.union(partBounds.setFromObject(part.root))
            if (mode === 'exploded') bounds.union(partBounds.translate(part.offset))
          }
        }
        if (!bounds.isEmpty()) rig.focus(bounds, options.camera, camera.aspect >= 1.4 ? 2.65 : 3.7)
      } else {
        const separated = mode === 'exploded'
        rig.frame(options.camera, separated ? 1.77 : 1.16, new T.Vector3(0, separated ? .146 : .122, 0), initialFrame)
      }
    }
    const faultAnimating = Boolean(options.activeFault && options.activeFault.partKinds.length > 0)
    needsRender ||= needsShadow || washerAnimating || hingeAnimating || brakesAnimating || chassisAnimating || faultAnimating || previous !== options || currentMotion.entering
      || (currentMotion.shiftProgress != null && currentMotion.shiftProgress < 1)
    previous = options
    studio.platform.visible = !options.vehicleScope && mode !== 'exploded' && mode !== 'isolated' && mode !== 'injection'
    if (rig.update(elapsed)) needsRender = true
    // Project the acoustic source even if only the camera or the cue changed.
    const cueTime = performance.now()
    const cue = mode === 'flow' ? callbacks.soundCues().reduce<SoundCue | undefined>((latest, item) =>
      item.id === options.cylinder && item.at <= cueTime && cueTime - item.at < 1150 &&
      (!latest || item.at > latest.at) ? item : latest, undefined) : undefined
    marker.hidden = !cue
    if (cue) {
      const exhaust = cue.kind === 'exhaust'
      camera.updateMatrixWorld()
      anchor.set(cylinderX(cue.id) + (exhaust ? valveSeat.pairOffset : 0),
        exhaust ? valveSeat.height : deck - .004, exhaust ? -valveSeat.sideOffset : 0).project(camera)
      const inView = Math.abs(anchor.x) <= 1 && Math.abs(anchor.y) <= 1 && Math.abs(anchor.z) <= 1
      const x = inView ? (1 + anchor.x) * width / 2 : width / 2
      marker.style.left = x + 'px'
      marker.style.top = (inView ? (1 - anchor.y) * height / 2 : height * .3) + 'px'
      marker.dataset.kind = cue.kind
      marker.classList.toggle('offscreen', !inView)
      marker.classList.toggle('align-left', x > width / 2)
      caption.textContent = 'Cil. ' + cue.id + (exhaust ? ' · Gases saindo pela válvula' : ' · Queima faz o bloco vibrar') +
        (inView ? '' : ' (fora da vista)')
    }
    if (!needsRender) return
    needsRender = false
    renderer.shadowMap.needsUpdate = needsShadow
    needsShadow = false
    const oilSystem = options.vehicleScope && options.vehicleView === 'lubrication'
    const circuit = options.vehicleScope && options.vehicleView === 'electrical'
      && (options.teaching || options.systemFlows !== false && ['xray', 'cutaway', 'assembly'].includes(options.mode))
      ? options.selected : undefined
    const electricMode = options.guideVisual?.current
      ?? (circuit === 'alternator' ? 'charge' : ['starter','battery','powerLines'].includes(circuit ?? '') ? 'start' : circuit ? 'charge' : undefined)
    currentFlow(electricMode, state.angle)
    driveFlows.update(state.angle, currentMotion, options)
    chassisFlows.update(options, now / 1000)
    washerFlows.update(state.angle, options, now / 1000, camera)
    oil(showsOil(options), state.angle, oilSystem || options.oilHighlight ? options.oilStage ?? 'all' : 'all',
      Boolean(options.oilHighlight || oilSystem), state, options.didactic ? options.cylinder : options.stripHousing ? 0 : undefined)
    gases.update(state, timing, options, ratio)
    fuel.update(state, timing, options, ratio)
    faultOverlay.update(options.activeFault, getPartCenter, now / 1000, camera)
    camera.updateMatrixWorld()
    if (hovered && outline.visible) outline.matrix.copy(hovered.matrixWorld)
    if (options.labels) {
      camera.getWorldPosition(camWorldPos)
      annotationCandidates.length = 0
      const faultKinds = options.activeFault?.partKinds
      for (let i = 0; i < labelParts.length; i++) {
        const part = labelParts[i]
        if (!part.root.visible || (mode === 'assembly' && !part.exterior)) continue
        bounds.setFromObject(part.root)
        if (bounds.isEmpty()) continue
        bounds.getCenter(labelPoint)
        const isSelected = part.info.id === options.selected
        const isFault = Boolean(faultKinds?.includes(part.info.kind))
        const priority = isSelected ? 0 : isFault ? 1 : 2
        annotationCandidates.push({ part, distSq: labelPoint.distanceToSquared(camWorldPos), priority })
      }
      annotationCandidates.sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.distSq - b.distSq))
      annotationTargets.length = 0
      const limit = Math.min(annotationCandidates.length, annotationVectors.length)
      for (let i = 0; i < limit; i++) {
        const { part, priority } = annotationCandidates[i]
        const pos = annotationVectors[i]
        bounds.setFromObject(part.root).getCenter(pos)
        const isFault = priority === 1
        annotationTargets.push({
          id: part.info.id,
          label: part.info.name,
          position: pos,
          active: part.info.id === options.selected,
          severity: isFault ? options.activeFault?.severity : 'info',
        })
      }
      annotations.update(annotationTargets, camera, width, height, ray, visibleMeshes)
    } else {
      annotations.clear()
    }
    if (quality === 'high' && pipeline) pipeline.composer.render()
    else renderer.render(scene, camera)
  }
  frameId = requestAnimationFrame(draw)
  callbacks.status('ready')

  function dispose() {
    disposed = true
    offSanderoLoaded()
    director.cancel()
    cancelAnimationFrame(frameId)
    observer.disconnect()
    controls.removeEventListener('change', cameraChanged)
    controls.dispose()
    canvas.removeEventListener('contextmenu', preventContextMenu)
    canvas.removeEventListener('blur', releaseKeys)
    window.removeEventListener('keydown', globalKeydown)
    window.removeEventListener('keyup', releaseKey)
    window.removeEventListener('blur', releaseKeys)
    canvas.removeEventListener('pointercancel', cancelPointer)
    canvas.removeEventListener('lostpointercapture', cancelPointer)
    canvas.removeEventListener('dblclick', doubleClick)
    canvas.removeEventListener('pointermove', pointerMove)
    canvas.removeEventListener('pointerleave', clearHover)
    canvas.removeEventListener('pointerdown', start)
    canvas.removeEventListener('pointerup', finish)
    canvas.removeEventListener('webglcontextlost', contextLost)
    canvas.removeEventListener('webglcontextrestored', restored)
    marker.remove()
    hoverTip.remove()
    annotations.dispose()
    faultOverlay.dispose()
    ghostMat.dispose()
    const geometries = new Set<T.BufferGeometry>([emptyOutline])
    const materials = new Set<T.Material>([...originals.values(), ...variants.values()])
    const textures = new Set<T.Texture>([engine.material.texture])
    scene.traverse(object => {
      if (object instanceof T.Mesh || object instanceof T.Points || object instanceof T.Line) {
        geometries.add(object.geometry)
        materials.add(object.material)
        if (object instanceof T.InstancedMesh) object.dispose()
      }
    })
    for (const edge of edgeCache.values()) geometries.add(edge)
    for (const material of materials) {
      for (const prop of Object.values(material)) if (prop instanceof T.Texture) textures.add(prop)
      material.dispose()
    }
    for (const texture of textures) texture.dispose()
    for (const geometry of geometries) geometry.dispose()
    clearShapeCache()
    pipeline?.dispose()
    studio.dispose()
    studio.key.shadow.dispose()
    renderer.dispose()
    canvas.remove()
  }
  const flyTo = (focus: CameraFocus, immediate?: boolean) => {
    needsRender = true
    return director.flyTo(focus, immediate)
  }
  return { dispose, look, focusSelected: () => focusPart(index.get(callbacks.frame().options.selected)), flyTo }
}

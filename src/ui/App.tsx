import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {
  Activity,
  Aperture,
  BookOpen,
  Box,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Crosshair,
  Droplet,
  Eye,
  EyeOff,
  Flame,
  Layers3,
  Maximize,
  Minimize,
  Mouse,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Sliders,
  Tags,
  Wrench,
  Waves,
  X,
} from 'lucide-react'
import { createSynth, type SoundCue } from '../audio/synth'
import { dtcCatalog } from '../data/diagnostics/dtc-catalog'
import { diagnosticTreesP1 } from '../data/diagnostics/trees-p1'
import { diagnosticTreesP2 } from '../data/diagnostics/trees-p2'
import { repairGuidesP1 } from '../data/guides/diy-p1'
import { repairGuidesP2 } from '../data/guides/diy-p2'
import type { FuseBoxLocation, PillarId, QuickLocatePoint } from '../data/schema'
import type { PartInfo, PartKind } from '../engine/components/catalog'
import { fuelTint } from '../engine/components/fuel-layout'
import { vehicleSystems, type VehicleView } from '../engine/components/vehicle-systems'
import { connections } from '../engine/connections'
import { advanceClip, clipProgress, cycleClip, driveClip, gearboxClip, type CycleClip } from '../engine/cycle-playback'
import { engineState } from '../engine/kinematics/mechanism'
import { acousticLoad, advanceRevs, revTarget } from '../engine/kinematics/revs'
import type { GearId } from '../engine/kinematics/transmission'
import { families, lessonMeta, stepsFor, type Lesson } from '../engine/lessons'
import { specification as spec, wrap, type CylinderId } from '../engine/specifications/b4d'
import { defaultPaint, defaultWheelStyle } from '../engine/specifications/sandero-trim'
import {
  levelMeta,
  resolveExplorationLevel,
  resolveStoryChapter,
  storyChapters,
  type ExplorationLevel,
  type StoryChapterId,
} from '../engine/storytelling'
import { defaultFuel, type Fuel } from '../engine/telemetry/performance'
import {
  burnDuration,
  defaultTiming,
  firingAngle,
  ignitionAge,
  injectionPulse,
  injectionWindow,
  mixtureInflow,
  sparkDuration,
  valveWindow,
} from '../engine/timing/cycle'
import { mountViewport } from '../scene/rendering/viewport'
import {
  defaultCarLayers,
  modes,
  type CameraFocus,
  type CarLayerId,
  type Mode,
  type SceneOptions,
} from '../scene/view'
import { useWorkspace, workspaceStore } from '../state/workspace-store'
import { TouchPartPill } from './components/TouchPartPill'
import { format, IconButton, Range } from './controls/inputs'
import { Telemetry } from './dashboard/Telemetry'
import { InspectorDrawer, type InspectorTab } from './layout/InspectorDrawer'
import { MobilePeekSheet } from './layout/MobilePeekSheet'
import { TopNav } from './layout/TopNav'
import { TransportDock } from './layout/TransportDock'
import { BrakesControl, ExteriorControl, SuspensionSteeringControl } from './panels/ChassisControl'
import { Dialog } from './panels/Dialog'
import { DidacticBar } from './panels/DidacticBar'
import { GearboxControl } from './panels/GearboxControl'
import type { GlobalSearchResult } from './panels/GlobalSearch'
import { LessonDetail } from './panels/LessonDetail'
import { Parts } from './panels/Parts'
import { StoryNav } from './panels/StoryNav'
import type { AnimatedGuideId } from './panels/UnderstandHub'
import { WasherControl } from './panels/WasherControl'

const ReferenceHub = lazy(() =>
  import('./panels/ReferenceHub').then(m => ({ default: m.ReferenceHub })),
)
const DiagnosticHub = lazy(() =>
  import('./panels/DiagnosticHub').then(m => ({ default: m.DiagnosticHub })),
)
const RepairGuideStepper = lazy(() =>
  import('./panels/RepairGuideStepper').then(m => ({ default: m.RepairGuideStepper })),
)
const UnderstandHub = lazy(() =>
  import('./panels/UnderstandHub').then(m => ({ default: m.UnderstandHub })),
)
const GlobalSearch = lazy(() =>
  import('./panels/GlobalSearch').then(m => ({ default: m.GlobalSearch })),
)
const SettingsDialog = lazy(() =>
  import('./panels/SettingsDialog').then(m => ({ default: m.SettingsDialog })),
)
const Charts = lazy(() =>
  import('./panels/Charts').then(m => ({ default: m.Charts })),
)

const allDiagnosticTrees = [...diagnosticTreesP1, ...diagnosticTreesP2] as const
const allRepairGuides = [...repairGuidesP1, ...repairGuidesP2] as const

const structureModes: readonly Mode[] = ['cutaway', 'assembly', 'xray', 'exploded']
const carStructureModes: readonly Mode[] = ['assembly', 'cutaway', 'xray', 'exploded']
const cylinderModes: readonly Mode[] = ['injection', 'combustion', 'flow', 'isolated']
const modeIconsById: Record<Mode, typeof Box> = {
  assembly: Box,
  cutaway: Layers3,
  xray: Aperture,
  exploded: ScanLine,
  combustion: Flame,
  injection: Droplet,
  flow: Activity,
  isolated: Crosshair,
}
const carQuickSystems: readonly { id: VehicleView; label: string }[] = [
  { id: 'exterior', label: 'Carro externo' },
  { id: 'overview', label: 'Cofre e assoalho' },
  { id: 'drivetrain', label: 'Câmbio' },
  { id: 'brakes', label: 'Freios ABS' },
  { id: 'chassis', label: 'Suspensão' },
  { id: 'washer', label: 'Lavador' },
  { id: 'lubrication', label: 'Lubrificação' },
  { id: 'fuel', label: 'Combustível' },
  { id: 'cooling', label: 'Arrefecimento' },
  { id: 'intake', label: 'Admissão' },
  { id: 'electrical', label: 'Elétrica' },
  { id: 'exhaust', label: 'Escapamento' },
]

const flameInspectionAge = Math.round((burnDuration * 2) / 3)
const defaultCamera = (mode: Mode, vehicleScope: boolean): SceneOptions['camera'] =>
  mode === 'flow'
    ? 'exhaust'
    : mode === 'injection'
      ? 'fuel'
      : mode === 'combustion'
        ? 'chamber'
        : vehicleScope
          ? 'vehicle'
          : 'studio'

const initialOptions: SceneOptions = {
  mode: 'assembly',
  opacity: 0.26,
  explosion: 0.7,
  selected: 'carBody',
  cylinder: 1,
  labels: false,
  quality: 'auto',
  particles: 0.8,
  camera: 'vehicle',
  cameraRevision: 0,
  vehicleView: 'exterior',
  vehicleScope: true,
  systemFlows: true,
  gasFuelFlows: true,
  gear: '1',
  gearboxIsolateActive: false,
  gearboxHideCase: false,
  washerCommand: 'front',
  washerFault: 'none',
  hoodOpen: false,
  doorsOpen: false,
  bootOpen: false,
  brakeLevel: 0.45,
  brakeAbs: true,
  steerDeg: 0,
  suspensionBump: false,
  layers: defaultCarLayers,
  paint: defaultPaint,
  wheelStyle: defaultWheelStyle,
  headlights: false,
  hazardLights: false,
  wipersActive: false,
}

const layerPeelOrder: readonly CarLayerId[] = ['body', 'interior', 'engineBay', 'wheels']
const layerNames: Record<CarLayerId, string> = {
  body: 'Lataria',
  interior: 'Cabine',
  engineBay: 'Cofre',
  wheels: 'Rodas',
}
const initialAngle = 19

type KnowTabId = 'controls' | 'parts' | 'reference' | 'telemetry'
type UnderstandTabId = 'hub' | 'didactic' | 'telemetry'
type FixTabId = 'diagnostic' | 'parts'

type ViewportHandle = ReturnType<typeof mountViewport> & {
  flyTo?: (focus: CameraFocus) => void
}

function resolveSelectedPartFallback(
  parts: readonly PartInfo[],
  currentSelected: string,
  vehicleScope: boolean,
  vehicleView: VehicleView,
): string {
  if (parts.length === 0) return currentSelected
  const allowedKinds =
    vehicleScope && vehicleView !== 'overview'
      ? new Set<PartKind>(vehicleSystems[vehicleView].parts)
      : null

  const current = parts.find(p => p.id === currentSelected)
  if (current) {
    if (!allowedKinds || allowedKinds.has(current.kind)) {
      if (vehicleScope || current.kind !== 'carBody') return current.id
    }
  }

  if (allowedKinds) {
    const match = parts.find(p => allowedKinds.has(p.kind))
    if (match) return match.id
  }

  if (!vehicleScope) {
    const enginePreferred = parts.find(p => p.kind === 'piston' || p.kind === 'block')
    if (enginePreferred) return enginePreferred.id
  }

  return parts[0]?.id ?? currentSelected
}

function PanelFallback() {
  return (
    <div className="panel-loading" role="status" style={{ padding: '16px', opacity: 0.75, fontSize: '0.84rem' }}>
      Carregando módulo…
    </div>
  )
}

export function App() {
  const workspace = useWorkspace()
  const [options, setOptions] = useState(initialOptions)
  const [timing, setTiming] = useState(defaultTiming)
  const [angle, setAngle] = useState(initialAngle)
  const [target, setTarget] = useState<number>(spec.idleRpm)
  const [liveRpm, setLiveRpm] = useState(0)
  const [pedalDown, setPedalDown] = useState(false)
  const [rate, setRate] = useState(0.01)
  const [fuel, setFuel] = useState<Fuel>(defaultFuel)
  const [manualStoryId, setManualStoryId] = useState<StoryChapterId>()
  const [on, setOn] = useState(false)
  const [paused, setPaused] = useState(false)
  const [sound, setSound] = useState(true)
  const [volume] = useState(0.42)
  const [fullscreen, setFullscreen] = useState(false)
  const [knowTab, setKnowTab] = useState<KnowTabId>('controls')
  const [understandTab, setUnderstandTab] = useState<UnderstandTabId>('hub')
  const [fixTab, setFixTab] = useState<FixTabId>('diagnostic')
  const [dialog, setDialog] = useState<'settings' | 'charts' | 'shortcuts'>()
  const [hudHidden, setHudHidden] = useState(false)
  const [inspectorExpanded, setInspectorExpanded] = useState(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'lost' | 'error'>('loading')
  const [parts, setParts] = useState<PartInfo[]>([])
  const [lastClickedPartKind, setLastClickedPartKind] = useState<PartKind | null>(null)
  const [touchPillOpen, setTouchPillOpen] = useState(false)

  const stage = useRef<HTMLElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<ViewportHandle | undefined>(undefined)
  const cues = useRef<SoundCue[]>([])
  const [synth] = useState(createSynth)
  const simulation = useRef({ angle: initialAngle, rpm: 0, sampleTime: 0 })
  const playback = useRef<
    | {
        lesson: Lesson
        clip: CycleClip
        entering: boolean
        transitionElapsed: number
        transitionDuration: number
      }
    | undefined
  >(undefined)
  const [stepProgress, setStepProgress] = useState(0)
  const [inTransition, setInTransition] = useState(false)
  const [gear, setGear] = useState<GearId>('1')
  const [shifting, setShifting] = useState(false)
  const shiftState = useRef<{ from?: GearId; to: GearId; elapsed: number; duration: number }>({
    to: '1',
    elapsed: 1,
    duration: 0.92,
  })
  const current = useRef({ options, timing, on, paused, target, rate, sound, volume, pedalDown, fuel })
  current.current = { options, timing, on, paused, target, rate, sound, volume, pedalDown, fuel }

  const tint = modes.find(m => m.id === options.mode)!
  const system = options.vehicleView === 'overview' ? undefined : vehicleSystems[options.vehicleView]
  const systemKinds: readonly PartKind[] | undefined = options.vehicleScope ? system?.parts : undefined
  const [guide, setGuide] = useState<{ lesson: Lesson; index: number }>()
  const lessonSteps = guide ? stepsFor(guide.lesson, timing) : []
  const step = guide && lessonSteps[guide.index]
  const activePart = parts.find(p => p.id === options.selected)
  const family = families.find(f => activePart && f.parts.includes(activePart.kind))

  const activeGuide = useMemo(
    () => (workspace.activeGuideId ? allRepairGuides.find(g => g.id === workspace.activeGuideId) ?? null : null),
    [workspace.activeGuideId],
  )

  function endLesson() {
    const wasCycle = guide?.lesson === 'cycle'
    playback.current = undefined
    setGuide(undefined)
    setInTransition(false)
    setStepProgress(0)
    change({
      teaching: false,
      guideVisual: undefined,
      oilHighlight: false,
      ...(wasCycle ? { mode: 'cutaway' as const, camera: 'studio' as const, cameraRevision: options.cameraRevision + 1 } : {}),
    })
  }

  const change = (patch: Partial<SceneOptions>) => setOptions(o => ({ ...o, ...patch }))

  useEffect(() => {
    let close: (() => void) | undefined
    const audio = synth
    try {
      const viewport = mountViewport(stage.current!, labels.current!, {
        soundCues: () => cues.current,
        parts: setParts,
        select: id => {
          playback.current = undefined
          setGuide(undefined)
          setInTransition(false)
          setStepProgress(0)
          setOptions(o => ({ ...o, teaching: false, guideVisual: undefined, oilHighlight: false, selected: id }))
          setParts(prev => {
            const found = prev.find(p => p.id === id)
            if (found) setLastClickedPartKind(found.kind)
            return prev
          })
          setTouchPillOpen(true)
          if (workspaceStore.getSnapshot().pillar === 'know') {
            setKnowTab('parts')
          }
        },
        resetView: () => shortcutHandlers.current.showOverview(),
        status: setStatus,
        frame: () => {
          const { options, timing } = current.current
          const segment = playback.current
          const transition =
            segment && segment.transitionDuration > 0
              ? Math.min(1, segment.transitionElapsed / segment.transitionDuration)
              : 1
          const entering = Boolean(segment && (segment.entering || transition < 1))
          const progress = segment ? (segment.entering ? 0 : clipProgress(segment.clip, simulation.current.angle)) : 0
          const shift = shiftState.current
          const shiftProgress = shift.duration > 0 ? Math.min(1, shift.elapsed / shift.duration) : 1
          return {
            state: engineState(simulation.current.angle, timing),
            timing,
            options,
            motion: {
              visual: options.guideVisual,
              progress,
              transition,
              entering,
              gear: shift.to,
              shiftFrom: shift.from,
              shiftProgress,
              gearboxIsolateActive: options.gearboxIsolateActive,
              washerCommand: options.washerCommand,
              washerFault: options.washerFault,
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
              engineOn: current.current.on && !current.current.paused,
              liveRpm: current.current.on ? simulation.current.rpm : 0,
              fuel: current.current.fuel,
              throttleDown: current.current.pedalDown,
            },
          }
        },
      }) as ViewportHandle
      close = viewport.dispose
      viewportRef.current = viewport
    } catch (error) {
      console.error('Falha ao iniciar o visualizador 3D', error)
      setStatus('error')
    }
    let lastFrame = performance.now()
    let frame = 0
    function update(now: number) {
      frame = requestAnimationFrame(update)
      const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000))
      lastFrame = now
      const { timing, on, paused, target, rate, sound, volume, pedalDown } = current.current
      const shift = shiftState.current
      if (shift.elapsed < shift.duration && !document.hidden) {
        shift.elapsed = Math.min(shift.duration, shift.elapsed + dt)
        if (shift.elapsed >= shift.duration) setShifting(false)
      }
      if (!on || paused || document.hidden) return
      const clock = simulation.current
      const rpmGoal = revTarget(target, pedalDown)
      const rpmBefore = clock.rpm
      let from = clock.angle
      clock.rpm = advanceRevs(rpmBefore, rpmGoal, dt)
      const segment = playback.current
      if (segment) {
        const scaledDt = (dt * rate) / 0.01
        const nextFrame = advanceClip(segment.clip, clock.angle, scaledDt, segment.entering)
        clock.angle = nextFrame.angle
        from = nextFrame.from
        segment.entering = nextFrame.entering
        if (segment.transitionElapsed < segment.transitionDuration) {
          segment.transitionElapsed = Math.min(segment.transitionDuration, segment.transitionElapsed + dt)
        }
      } else {
        clock.angle += 3 * (rpmBefore + clock.rpm) * rate * dt
      }
      if (sound && volume > 0 && clock.angle > from) {
        audio.play(
          {
            rpm: clock.rpm,
            from,
            angle: clock.angle,
            frameTime: now,
            elapsed: dt,
            rate,
            timing,
            load: acousticLoad(clock.rpm, rpmGoal),
            volume,
            solo:
              segment?.lesson === 'cycle' || current.current.options.mode === 'flow'
                ? current.current.options.cylinder
                : undefined,
          },
          current.current.options.mode === 'flow'
            ? cue => {
                cues.current = cues.current.filter(item => item.at > now - 1150)
                cues.current.push(cue)
              }
            : undefined,
        )
      }
      clock.sampleTime += dt
      if (clock.sampleTime >= 1 / 20) {
        setAngle(wrap(clock.angle, 720))
        setLiveRpm(Math.round(clock.rpm))
        if (segment) {
          const transitioningNow = segment.entering || segment.transitionElapsed < segment.transitionDuration
          setInTransition(transitioningNow)
          setStepProgress(segment.entering ? 0 : clipProgress(segment.clip, clock.angle))
        }
        clock.sampleTime = 0
      }
    }
    frame = requestAnimationFrame(update)
    const onFullscreen = () => setFullscreen(document.fullscreenElement === stage.current)
    const releasePedal = () => setPedalDown(false)
    const onVisibility = () => {
      if (document.hidden) {
        releasePedal()
        cues.current = []
        audio.silence()
      }
    }
    window.addEventListener('blur', releasePedal)
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => {
      cancelAnimationFrame(frame)
      close?.()
      viewportRef.current = undefined
      audio.dispose()
      window.removeEventListener('blur', releasePedal)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('fullscreenchange', onFullscreen)
    }
  }, [synth])

  useEffect(() => {
    if (!sound || !on || paused || !volume) synth.silence()
  }, [sound, volume, on, paused, synth])

  useEffect(() => {
    cues.current = []
    synth.silence()
  }, [options.mode, options.cylinder, synth])

  useEffect(() => {
    if (!on || paused || !sound || !volume) cues.current = []
  }, [on, paused, sound, volume])

  const shortcutHandlers = useRef({
    togglePlay: () => {},
    selectLevel: (_level: ExplorationLevel) => {},
    toggleLabels: () => {},
    toggleFlows: () => {},
    toggleHud: () => {},
    showOverview: () => {},
    toggleSound: () => {},
    openShortcuts: () => {},
    escape: () => {},
  })
  shortcutHandlers.current = {
    togglePlay: () => {
      if (on) runOrPause()
      else power()
    },
    selectLevel,
    toggleLabels: () => change({ labels: !options.labels }),
    toggleFlows: () => {
      const next = !(options.systemFlows !== false && options.gasFuelFlows !== false)
      change({ systemFlows: next, gasFuelFlows: next })
    },
    toggleHud: () => setHudHidden(v => !v),
    showOverview,
    toggleSound,
    openShortcuts: () => setDialog(d => (d === 'shortcuts' ? undefined : 'shortcuts')),
    escape: () => {
      if (workspace.searchOpen) {
        workspaceStore.setSearchOpen(false)
        return
      }
      if (hudHidden) {
        setHudHidden(false)
        return
      }
      if (guide) endLesson()
    },
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        workspaceStore.setSearchOpen(!workspaceStore.getSnapshot().searchOpen)
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const targetEl = event.target as HTMLElement | null
      const tag = targetEl?.tagName
      const isEditable =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(targetEl?.isContentEditable)
      if (isEditable) return
      if (dialog && event.key !== '?') return
      if (event.key === 'Escape') {
        shortcutHandlers.current.escape()
        return
      }
      if (event.key === '?') {
        event.preventDefault()
        shortcutHandlers.current.openShortcuts()
        return
      }
      if (event.key === ' ') {
        if (tag === 'BUTTON' || tag === 'A') return
        event.preventDefault()
        shortcutHandlers.current.togglePlay()
        return
      }
      const lower = event.key.toLowerCase()
      if (lower === '1') shortcutHandlers.current.selectLevel('car')
      else if (lower === '2') shortcutHandlers.current.selectLevel('engine')
      else if (lower === '3') shortcutHandlers.current.selectLevel('cylinder')
      else if (lower === 'l') shortcutHandlers.current.toggleLabels()
      else if (lower === 'v') shortcutHandlers.current.toggleFlows()
      else if (lower === 'h') shortcutHandlers.current.toggleHud()
      else if (lower === 'r') shortcutHandlers.current.showOverview()
      else if (lower === 'm') shortcutHandlers.current.toggleSound()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dialog])

  function enableSound() {
    void synth.enable().catch(() => setSound(false))
  }

  function toggleSound() {
    setSound(!sound)
    if (sound) synth.silence()
    else enableSound()
  }

  function findPart(kind: PartKind, cylinder = options.cylinder) {
    return parts.find(p => p.kind === kind && p.index === cylinder) ?? parts.find(p => p.kind === kind)
  }

  function focusPartsIn3D(
    partKinds: readonly PartKind[],
    cameraFocus?: CameraFocus,
    severity?: 'info' | 'attention' | 'stop-now',
  ) {
    const primaryKind = partKinds[0]
    const matchedPart = primaryKind ? findPart(primaryKind) : undefined
    const ghostBody = Boolean(primaryKind && primaryKind !== 'carBody')

    change({
      ...(matchedPart ? { selected: matchedPart.id } : {}),
      vehicleScope: true,
      hoodOpen: ghostBody ? true : options.hoodOpen,
      ghostParts: ghostBody ? ['carBody'] : undefined,
      activeFault:
        partKinds.length > 0 && severity
          ? {
              partKinds,
              severity,
              label: matchedPart?.name ?? primaryKind,
            }
          : undefined,
    })

    if (cameraFocus && viewportRef.current?.flyTo) {
      viewportRef.current.flyTo(cameraFocus)
    } else if (matchedPart) {
      requestAnimationFrame(() => viewportRef.current?.focusSelected())
    }
  }

  function handleSelectPillar(nextPillar: PillarId) {
    workspaceStore.setPillar(nextPillar)
    if (nextPillar !== 'fix') {
      change({ activeFault: undefined, ghostParts: undefined })
    }
  }

  function setMode(mode: Mode) {
    setManualStoryId(undefined)
    endLesson()
    const isMicro = ['injection', 'combustion', 'flow', 'isolated'].includes(mode)
    const nextVehicleScope = isMicro ? false : options.vehicleScope
    const nextView: VehicleView = isMicro ? 'overview' : options.vehicleView
    change({
      didactic: false,
      mode,
      vehicleScope: nextVehicleScope,
      vehicleView: nextView,
      selected: resolveSelectedPartFallback(parts, options.selected, nextVehicleScope, nextView),
      camera: defaultCamera(mode, nextVehicleScope),
    })
    if (mode === 'flow') {
      change({ didactic: false, vehicleScope: false, vehicleView: 'overview', particles: Math.max(0.6, options.particles) })
      setKnowTab('telemetry')
      inspectOpening(options.cylinder)
    }
    if (mode === 'isolated') setKnowTab('parts')
    if (mode === 'combustion' || mode === 'injection') setKnowTab('telemetry')
    if (mode === 'injection' && (!on || paused)) inspectPulse(options.cylinder)
    if (mode === 'combustion' && (!on || paused)) inspectIgnition(options.cylinder, flameInspectionAge)
  }

  function selectLevel(level: ExplorationLevel) {
    setManualStoryId(undefined)
    endLesson()
    if (level === 'car') {
      const mode: Mode = options.vehicleScope && carStructureModes.includes(options.mode) ? options.mode : 'assembly'
      const nextView: VehicleView = options.vehicleScope ? options.vehicleView : 'exterior'
      change({
        didactic: false,
        vehicleScope: true,
        mode,
        vehicleView: nextView,
        selected: resolveSelectedPartFallback(parts, options.selected, true, nextView),
        camera: 'vehicle',
        cameraRevision: options.cameraRevision + 1,
      })
      return
    }
    if (level === 'engine') {
      const mode: Mode = !options.vehicleScope && structureModes.includes(options.mode) ? options.mode : 'cutaway'
      change({
        didactic: false,
        vehicleScope: false,
        vehicleView: 'overview',
        mode,
        selected: resolveSelectedPartFallback(parts, options.selected, false, 'overview'),
        camera: 'studio',
        cameraRevision: options.cameraRevision + 1,
      })
      return
    }
    if (!options.didactic && !cylinderModes.includes(options.mode)) {
      change({
        didactic: true,
        mode: 'cutaway',
        vehicleScope: false,
        vehicleView: 'overview',
        selected: resolveSelectedPartFallback(parts, options.selected, false, 'overview'),
        camera: 'studio',
        cameraRevision: options.cameraRevision + 1,
        particles: Math.max(0.85, options.particles),
        oilStage: 'all',
      })
      if (workspace.pillar === 'understand') setUnderstandTab('didactic')
    }
  }

  function setVehicleView(vehicleView: VehicleView) {
    setManualStoryId(undefined)
    endLesson()
    const preferredSelected =
      vehicleView === 'overview'
        ? 'radiator'
        : vehicleView === 'washer'
          ? 'washerPump'
          : vehicleView === 'exterior'
            ? 'carBody'
            : vehicleSystems[vehicleView].parts[0]
    change({
      didactic: false,
      vehicleScope: true,
      vehicleView,
      ...(vehicleView === 'exterior'
        ? { mode: 'assembly' as const, camera: 'vehicle' as const, cameraRevision: options.cameraRevision + 1 }
        : {}),
      ...(vehicleView === 'lubrication' ? { mode: 'xray' as const, camera: 'studio' as const, oilStage: 'all' as const } : {}),
      ...(vehicleView === 'washer'
        ? {
            mode: 'xray' as const,
            camera: 'vehicle' as const,
            cameraRevision: options.cameraRevision + 1,
            washerCommand: options.washerCommand ?? 'front',
            washerFault: options.washerFault ?? 'none',
          }
        : {}),
      ...(vehicleView === 'brakes'
        ? {
            mode: 'xray' as const,
            camera: 'vehicle' as const,
            cameraRevision: options.cameraRevision + 1,
            brakeLevel: options.brakeLevel ?? 0.45,
            brakeAbs: options.brakeAbs ?? true,
          }
        : {}),
      ...(vehicleView === 'chassis'
        ? { mode: 'assembly' as const, camera: 'vehicle' as const, cameraRevision: options.cameraRevision + 1 }
        : {}),
      selected: resolveSelectedPartFallback(parts, preferredSelected, true, vehicleView),
    })
  }

  function resetAll() {
    playback.current = undefined
    cues.current = []
    synth.silence()
    setGuide(undefined)
    setInTransition(false)
    setStepProgress(0)
    setManualStoryId(undefined)
    setOn(false)
    setPaused(false)
    setPedalDown(false)
    setTarget(spec.idleRpm)
    setLiveRpm(0)
    setRate(0.01)
    setFuel(defaultFuel)
    setTiming(defaultTiming)
    setGear('1')
    setShifting(false)
    shiftState.current = { to: '1', elapsed: 1, duration: 0.92 }
    simulation.current = { angle: initialAngle, rpm: 0, sampleTime: 0 }
    setAngle(initialAngle)
    setKnowTab('controls')
    setUnderstandTab('hub')
    setFixTab('diagnostic')
    setDialog(undefined)
    setHudHidden(false)
    setInspectorExpanded(false)
    setTouchPillOpen(false)
    workspaceStore.resetWorkspace()
    setOptions(o => ({ ...initialOptions, layers: { ...defaultCarLayers }, cameraRevision: o.cameraRevision + 1 }))
  }

  function toggleLayer(layer: CarLayerId) {
    setManualStoryId(undefined)
    setOptions(o => {
      const currentLayers = o.layers ?? defaultCarLayers
      return { ...o, layers: { ...currentLayers, [layer]: !currentLayers[layer] } }
    })
  }

  function peelNextLayer() {
    setManualStoryId(undefined)
    setOptions(o => {
      const currentLayers = o.layers ?? defaultCarLayers
      const next = layerPeelOrder.find(id => currentLayers[id])
      if (next) return { ...o, layers: { ...currentLayers, [next]: false } }
      return { ...o, stripHousing: true }
    })
  }

  function restoreLayers() {
    setManualStoryId(undefined)
    change({ layers: { ...defaultCarLayers }, stripHousing: false })
  }

  function toggleDidacticView() {
    const next = !options.didactic
    setManualStoryId(undefined)
    endLesson()
    if (next) {
      change({
        didactic: true,
        mode: 'cutaway',
        vehicleScope: false,
        vehicleView: 'overview',
        camera: 'studio',
        cameraRevision: options.cameraRevision + 1,
        particles: Math.max(0.85, options.particles),
        oilStage: 'all',
      })
      if (!on || paused) {
        if (sound) enableSound()
        simulation.current.rpm = spec.idleRpm
        simulation.current.sampleTime = 0
        setLiveRpm(spec.idleRpm)
        setTarget(spec.idleRpm)
        setRate(0.05)
        setOn(true)
        setPaused(false)
      }
    } else {
      change({ didactic: false, oilHighlight: false, camera: 'studio', cameraRevision: options.cameraRevision + 1 })
    }
  }

  function selectStoryChapter(id: StoryChapterId) {
    const chapter = storyChapters.find(item => item.id === id)
    if (!chapter) return
    setManualStoryId(id)
    endLesson()
    const { target: t } = chapter
    const nextCylinder = t.cylinder ?? options.cylinder
    change({
      didactic: Boolean(t.didactic),
      stripHousing: Boolean(t.stripHousing),
      mode: t.mode,
      vehicleScope: t.vehicleScope,
      vehicleView: t.vehicleView,
      camera: t.camera,
      cameraRevision: options.cameraRevision + 1,
      selected: t.selected,
      cylinder: nextCylinder,
      oilHighlight: Boolean(t.oilHighlight),
      oilStage: t.oilHighlight ? 'all' : options.oilStage,
      systemFlows: true,
      particles: Math.max(0.85, options.particles),
    })
    if (t.mode === 'injection' && (!on || paused)) inspectPulse(nextCylinder)
    if (t.mode === 'combustion' && (!on || paused)) inspectIgnition(nextCylinder, flameInspectionAge)
    if (t.mode === 'flow' && (!on || paused)) inspectOpening(nextCylinder)
    if (t.runEngine && (!on || paused)) {
      if (sound) enableSound()
      simulation.current.rpm = spec.idleRpm
      simulation.current.sampleTime = 0
      setLiveRpm(spec.idleRpm)
      if (t.didactic || t.stripHousing) setRate(0.05)
      setOn(true)
      setPaused(false)
    }
  }

  function showOverview() {
    endLesson()
    const detail = options.mode === 'isolated' || options.mode === 'injection' || options.mode === 'combustion'
    const mode = detail ? (options.vehicleScope ? 'assembly' : 'cutaway') : options.mode
    change({
      mode,
      vehicleView: 'overview',
      activeFault: undefined,
      ghostParts: undefined,
      camera: defaultCamera(mode, options.vehicleScope),
      cameraRevision: options.cameraRevision + 1,
    })
  }

  function inspectOpening(cylinder: CylinderId) {
    const open = valveWindow('exhaust', timing).open
    seek(wrap(firingAngle(cylinder) + (open + 180) / 2, 720))
  }

  function inspectPulse(cylinder: CylinderId) {
    const pulse = injectionWindow(timing)
    seek(wrap(firingAngle(cylinder) + pulse.start + pulse.duration / 2, 720))
  }

  function inspectIgnition(cylinder: CylinderId, age: number) {
    seek(wrap(firingAngle(cylinder) - timing.advance + age, 720))
  }

  function selectCylinder(cylinder: CylinderId) {
    endLesson()
    change({ cylinder })
    if (options.mode === 'flow' && (!on || paused)) inspectOpening(cylinder)
    if (options.mode === 'injection' && (!on || paused)) inspectPulse(cylinder)
    if (options.mode === 'combustion' && (!on || paused)) inspectIgnition(cylinder, flameInspectionAge)
  }

  function seek(value: number) {
    cues.current = []
    synth.silence()
    setPedalDown(false)
    simulation.current.angle = value
    setAngle(value)
    setPaused(true)
  }

  function runOrPause() {
    if (guide && !playback.current) endLesson()
    setAngle(wrap(simulation.current.angle, 720))
    setPedalDown(false)
    if (!paused) synth.silence()
    else if (on && sound) enableSound()
    setPaused(!paused)
  }

  function power() {
    if (guide) endLesson()
    setPedalDown(false)
    const clock = simulation.current
    if (on) {
      synth.silence()
      clock.rpm = 0
      setLiveRpm(0)
      setAngle(wrap(clock.angle, 720))
      setOn(false)
    } else {
      if (sound) enableSound()
      clock.rpm = spec.idleRpm
      clock.sampleTime = 0
      setLiveRpm(spec.idleRpm)
      setOn(true)
      setPaused(false)
    }
  }

  function present(part: PartInfo, phase: number, systemTarget?: VehicleView, pausedAtStep = false) {
    const cylinder = part.index === 1 || part.index === 2 || part.index === 3 ? part.index : options.cylinder
    const mode: Mode = systemTarget
      ? 'xray'
      : part.kind === 'injector'
        ? 'injection'
        : ['chamber', 'plug', 'intake', 'exhaust'].includes(part.kind)
          ? 'combustion'
          : 'cutaway'
    change({
      selected: part.id,
      teaching: true,
      guideVisual: undefined,
      mode,
      cylinder,
      vehicleScope: !!systemTarget,
      vehicleView: systemTarget ?? 'overview',
      oilHighlight: systemTarget === 'lubrication',
      oilStage: part.kind === 'sump' ? 'suction' : 'all',
      camera: defaultCamera(mode, !!systemTarget),
      cameraRevision: options.cameraRevision + 1,
    })
    seek(wrap(firingAngle(cylinder) + phase, 720))
    if (!pausedAtStep) {
      setRate(0.01)
      setTarget(spec.idleRpm)
      simulation.current.rpm = spec.idleRpm
      setLiveRpm(spec.idleRpm)
      setOn(true)
      setPaused(false)
      if (sound) enableSound()
    }
  }

  function demonstrate(part: PartInfo) {
    playback.current = undefined
    setGuide(undefined)
    setInTransition(false)
    setStepProgress(0)
    const group = families.find(f => f.parts.includes(part.kind))
    const injection = injectionWindow(timing)
    const phase =
      part.kind === 'injector'
        ? injection.start + injection.duration / 2
        : part.kind === 'plug'
          ? 721 - timing.advance
          : part.kind === 'intake'
            ? valveWindow('intake', timing).center
            : part.kind === 'exhaust'
              ? valveWindow('exhaust', timing).center
              : 60
    present(part, phase, part.kind === 'injector' ? undefined : group?.system)
  }

  function shiftGear(nextGear: GearId) {
    if (nextGear === shiftState.current.to && shiftState.current.elapsed >= shiftState.current.duration) return
    shiftState.current = { from: shiftState.current.to, to: nextGear, elapsed: 0, duration: 0.92 }
    setGear(nextGear)
    setShifting(true)
    change({ gear: nextGear })
  }

  function visit(lesson: Lesson, index: number, restart = false) {
    setManualStoryId(undefined)
    change({ didactic: false })
    const steps = stepsFor(lesson, timing)
    const next = steps[index]
    const part = next && findPart(next.kind, lesson === 'cycle' ? options.cylinder : 1)
    if (!next || !part) return
    const oldPosition = simulation.current.angle
    const sameGuide = !restart && guide?.lesson === lesson
    const prevStep = sameGuide && guide.index !== index ? steps[guide.index] : undefined
    const transitioning = Boolean(prevStep)
    playback.current = undefined
    setGuide({ lesson, index })

    if (lesson === 'cycle') {
      const cylinder = options.cylinder
      const clip = cycleClip(index, timing, firingAngle(cylinder), oldPosition)
      const position = transitioning ? oldPosition : clip.start
      const entering = transitioning && (position < clip.start || position > clip.end)
      seek(wrap(position, 720))
      simulation.current.angle = position
      playback.current = {
        lesson,
        clip,
        entering,
        transitionElapsed: entering ? 0 : 1,
        transitionDuration: entering ? 0.9 : 0,
      }
      setInTransition(entering)
      setStepProgress(entering ? 0 : clipProgress(clip, position))
      change({
        selected: part.id,
        teaching: true,
        guideVisual: undefined,
        oilHighlight: false,
        mode: 'flow',
        cylinder,
        vehicleScope: false,
        vehicleView: 'overview',
        camera: 'exhaust',
        cameraRevision: restart ? options.cameraRevision + 1 : options.cameraRevision,
        particles: Math.max(0.6, options.particles),
      })
      if (!sameGuide) setRate(0.01)
      setTarget(spec.idleRpm)
      simulation.current.rpm = spec.idleRpm
      setLiveRpm(spec.idleRpm)
      setOn(true)
      setPaused(false)
      if (sound) enableSound()
      return
    }

    const drive = next.drive!
    const cylinder: CylinderId = 1
    const clip =
      lesson === 'gearbox'
        ? gearboxClip(index, firingAngle(cylinder), oldPosition)
        : driveClip(index, timing, firingAngle(cylinder), oldPosition)
    const position = transitioning ? oldPosition : clip.start
    const entering = transitioning && Math.abs(position - clip.start) > 0.5
    const transitionDuration = transitioning ? 0.95 : 0
    seek(wrap(position, 720))
    simulation.current.angle = position
    playback.current = {
      lesson,
      clip,
      entering,
      transitionElapsed: 0,
      transitionDuration,
    }
    if (drive.gear) {
      shiftState.current = { to: drive.gear, elapsed: 1, duration: 0.92 }
      setGear(drive.gear)
      setShifting(false)
    }
    setInTransition(transitioning)
    setStepProgress(entering ? 0 : clipProgress(clip, position))
    change({
      selected: part.id,
      teaching: true,
      mode: drive.mode,
      cylinder,
      vehicleScope: true,
      vehicleView: next.system ?? 'overview',
      oilHighlight: drive.flow === 'lubrication',
      oilStage: 'all',
      gear: drive.gear ?? options.gear ?? '1',
      camera: 'vehicle',
      cameraRevision: options.cameraRevision + 1,
      particles: Math.max(0.65, options.particles),
      guideVisual: {
        stepIndex: index,
        flow: drive.flow,
        focusParts: drive.focusParts,
        revealParts: drive.revealParts,
        starter: drive.starter,
        clutch: drive.clutch,
        axlesMoving: drive.axlesMoving,
        fanMoving: drive.fanMoving,
        current: drive.current,
        gear: drive.gear,
        shiftFrom: drive.shiftFrom,
        cameraFocus: drive.cameraFocus,
        transitionFrom: prevStep?.drive?.handoffPoint,
        transitionTo: transitioning ? drive.handoffPoint : undefined,
        transitionParts: prevStep?.drive ? [prevStep.kind] : undefined,
      },
    })
    if (!sameGuide) setRate(0.01)
    setTarget(spec.idleRpm)
    simulation.current.rpm = spec.idleRpm
    setLiveRpm(spec.idleRpm)
    setOn(true)
    setPaused(false)
    if (sound) enableSound()
  }

  function handleLocatePoint(point: QuickLocatePoint) {
    if (point.partKind !== 'carBody') {
      change({ hoodOpen: true })
    }
    focusPartsIn3D([point.partKind], point.cameraFocus)
  }

  function handleLocateFuseBox(anchorPart: PartKind, box: FuseBoxLocation) {
    change({ hoodOpen: box === 'engine-bay', doorsOpen: box === 'cabin' })
    focusPartsIn3D([anchorPart])
  }

  function handleOpenRepairGuide(guideId: string) {
    workspaceStore.setPillar('fix')
    workspaceStore.setActiveGuide(guideId, 0)
    const foundGuide = allRepairGuides.find(g => g.id === guideId)
    const firstStep = foundGuide?.steps[0]
    if (firstStep && firstStep.partKinds.length > 0) {
      focusPartsIn3D(firstStep.partKinds, firstStep.cameraFocus, 'attention')
    }
  }

  function handleDiagnosePart(kind: PartKind) {
    workspaceStore.setPillar('fix')
    workspaceStore.setActiveGuide(null)
    const matchingTree = allDiagnosticTrees.find(t =>
      t.hypotheses.some(h => h.partKind === kind) ||
      Object.values(t.nodes).some(n => n.focusParts.includes(kind)),
    )
    if (matchingTree) {
      workspaceStore.setActiveDiagnostic(matchingTree.id, matchingTree.entryNodeId)
      const entryNode = matchingTree.nodes[matchingTree.entryNodeId]
      if (entryNode && entryNode.focusParts.length > 0) {
        focusPartsIn3D(entryNode.focusParts, entryNode.cameraFocus, matchingTree.severity)
      }
    } else {
      workspaceStore.setActiveDiagnostic(null)
      focusPartsIn3D([kind])
    }
  }

  function handleGlobalSearchSelect(result: GlobalSearchResult) {
    workspaceStore.setSearchOpen(false)
    if (result.kind === 'part') {
      workspaceStore.setPillar('know')
      setKnowTab('parts')
      focusPartsIn3D([result.partKind])
      return
    }
    if (result.kind === 'locate') {
      workspaceStore.setPillar('know')
      workspaceStore.setActiveReferenceTab('locate')
      setKnowTab('reference')
      handleLocatePoint(result.point)
      return
    }
    if (result.kind === 'fuse') {
      workspaceStore.setPillar('know')
      workspaceStore.setActiveReferenceTab('fuses')
      setKnowTab('reference')
      handleLocateFuseBox(result.fuse.anchorPart, result.fuse.box)
      return
    }
    if (result.kind === 'maintenance') {
      workspaceStore.setPillar('know')
      workspaceStore.setActiveReferenceTab('maintenance')
      setKnowTab('reference')
      if (result.item.partKinds.length > 0) focusPartsIn3D(result.item.partKinds)
      return
    }
    if (result.kind === 'diagnostic') {
      workspaceStore.setPillar('fix')
      workspaceStore.setActiveGuide(null)
      workspaceStore.setActiveDiagnostic(result.tree.id, result.tree.entryNodeId)
      const entryNode = result.tree.nodes[result.tree.entryNodeId]
      if (entryNode && entryNode.focusParts.length > 0) {
        focusPartsIn3D(entryNode.focusParts, entryNode.cameraFocus, result.tree.severity)
      }
      return
    }
    if (result.kind === 'dtc') {
      workspaceStore.setPillar('fix')
      workspaceStore.setActiveGuide(null)
      const tree = allDiagnosticTrees.find(t => t.id === result.dtc.diagnosticTreeId)
      if (tree) {
        workspaceStore.setActiveDiagnostic(tree.id, tree.entryNodeId)
      }
      if (result.dtc.relatedParts.length > 0) {
        focusPartsIn3D(result.dtc.relatedParts, undefined, 'attention')
      }
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await stage.current?.requestFullscreen()
    } catch {
      setFullscreen(false)
    }
  }

  const effectiveTarget = revTarget(target, pedalDown)
  const engine = engineState(angle, timing)
  const statusLabel = !on ? 'Desligado' : paused ? 'Pausado' : 'Em funcionamento'
  const currentCylinder = engine.cylinders[options.cylinder - 1]
  const sinceIgnition = ignitionAge(currentCylinder.phase, timing)
  const sparking = sinceIgnition < sparkDuration
  const burning = sinceIgnition < burnDuration
  const activeStoryChapter =
    (manualStoryId && storyChapters.find(item => item.id === manualStoryId)) ??
    resolveStoryChapter(options, guide)
  const activeLevel = resolveExplorationLevel(options)
  const activeScale = levelMeta[activeLevel]
  const carLayers = options.layers ?? defaultCarLayers
  const activeLayersList = layerPeelOrder.filter(id => carLayers[id])
  const hiddenLayerLabels = layerPeelOrder.filter(id => !carLayers[id]).map(id => layerNames[id])

  const knowTabs: readonly InspectorTab[] = [
    { id: 'controls', label: 'Controles', icon: <Sliders size={14} /> },
    { id: 'parts', label: 'Peças', icon: <Box size={14} /> },
    { id: 'reference', label: 'Referência', icon: <BookOpen size={14} /> },
    { id: 'telemetry', label: 'Telemetria', icon: <Activity size={14} /> },
  ]

  const understandTabs: readonly InspectorTab[] = [
    { id: 'hub', label: 'Aprender', icon: <BookOpen size={14} /> },
    { id: 'didactic', label: 'Corte 720°', icon: <Eye size={14} /> },
    { id: 'telemetry', label: 'Telemetria', icon: <Activity size={14} /> },
  ]

  const fixTabs: readonly InspectorTab[] = [
    { id: 'diagnostic', label: activeGuide ? 'Guia DIY' : 'Diagnóstico', icon: <Wrench size={14} /> },
    { id: 'parts', label: 'Peças', icon: <Box size={14} /> },
  ]

  const activeInspectorTabs =
    workspace.pillar === 'know' ? knowTabs : workspace.pillar === 'understand' ? understandTabs : fixTabs

  const activeInspectorTabId =
    workspace.pillar === 'know' ? knowTab : workspace.pillar === 'understand' ? understandTab : fixTab

  const handleSelectInspectorTab = (id: string) => {
    if (workspace.pillar === 'know') setKnowTab(id as KnowTabId)
    else if (workspace.pillar === 'understand') setUnderstandTab(id as UnderstandTabId)
    else setFixTab(id as FixTabId)
  }

  const washerControlElement = (
    <WasherControl
      command={options.washerCommand ?? 'front'}
      fault={options.washerFault ?? 'none'}
      angle={angle}
      onCommand={washerCommand => change({ washerCommand })}
      onFault={washerFault => change({ washerFault })}
      onFocusPart={partId => {
        change({ selected: partId })
        requestAnimationFrame(() => viewportRef.current?.focusSelected())
      }}
    />
  )

  const didacticBarElement = (
    <DidacticBar
      angle={angle}
      rpm={liveRpm}
      cylinder={options.cylinder}
      timing={timing}
      fuel={fuel}
      highlightOil={Boolean(options.oilHighlight)}
      stripHousing={Boolean(options.stripHousing)}
      showGasFuelFlows={options.gasFuelFlows !== false}
      onToggleOil={() => change({ oilHighlight: !options.oilHighlight })}
      onToggleHousing={() => change({ stripHousing: !options.stripHousing })}
      onToggleGasFuelFlows={() => change({ gasFuelFlows: options.gasFuelFlows === false })}
      onInspectPhase={phase => seek(wrap(firingAngle(options.cylinder) + phase, 720))}
      onScrubAngle={deg => seek(deg)}
      onClose={() =>
        change({
          didactic: false,
          oilHighlight: false,
          camera: 'studio',
          cameraRevision: options.cameraRevision + 1,
        })
      }
    />
  )

  const renderKnowControls = () => {
    if (options.didactic) return didacticBarElement
    if (options.vehicleScope && options.vehicleView === 'exterior') {
      return (
        <ExteriorControl
          hoodOpen={Boolean(options.hoodOpen)}
          doorsOpen={Boolean(options.doorsOpen)}
          bootOpen={Boolean(options.bootOpen)}
          steerDeg={options.steerDeg ?? 0}
          layers={carLayers}
          stripHousing={Boolean(options.stripHousing)}
          paint={options.paint ?? defaultPaint}
          wheelStyle={options.wheelStyle ?? defaultWheelStyle}
          headlights={Boolean(options.headlights)}
          hazardLights={Boolean(options.hazardLights)}
          wipersActive={Boolean(options.wipersActive)}
          inCockpit={options.camera === 'cockpit'}
          onToggleHood={() => change({ hoodOpen: !options.hoodOpen })}
          onToggleDoors={() => change({ doorsOpen: !options.doorsOpen })}
          onToggleBoot={() => change({ bootOpen: !options.bootOpen })}
          onSteer={steerDeg => change({ steerDeg })}
          onToggleLayer={toggleLayer}
          onToggleHousing={() => change({ stripHousing: !options.stripHousing })}
          onPeelNextLayer={peelNextLayer}
          onRestoreLayers={restoreLayers}
          onPaint={paint => change({ paint })}
          onWheelStyle={wheelStyle => change({ wheelStyle })}
          onToggleHeadlights={() => change({ headlights: !options.headlights })}
          onToggleHazard={() => change({ hazardLights: !options.hazardLights })}
          onToggleWipers={() => change({ wipersActive: !options.wipersActive })}
          onEnterCockpit={() => {
            if (options.camera === 'cockpit') {
              change({ camera: 'vehicle', cameraRevision: options.cameraRevision + 1 })
            } else {
              change({
                camera: 'cockpit',
                cameraRevision: options.cameraRevision + 1,
                mode: 'assembly',
                layers: { ...carLayers, interior: true },
              })
            }
          }}
          onFocusPart={partId => {
            change({ selected: partId, hoodOpen: true })
            setKnowTab('parts')
            requestAnimationFrame(() => viewportRef.current?.focusSelected())
          }}
        />
      )
    }
    if (options.vehicleScope && options.vehicleView === 'drivetrain') {
      return (
        <GearboxControl
          gear={gear}
          shifting={shifting}
          rpm={on && !paused ? liveRpm : target}
          fuel={fuel}
          isolateActive={Boolean(options.gearboxIsolateActive)}
          hideCase={Boolean(options.gearboxHideCase)}
          slowMo={on && !paused && rate <= 0.05}
          onShift={shiftGear}
          onToggleIsolate={() =>
            change({
              gearboxIsolateActive: !options.gearboxIsolateActive,
              ...(!options.gearboxIsolateActive ? { mode: 'xray' as const } : {}),
            })
          }
          onToggleHideCase={() => change({ gearboxHideCase: !options.gearboxHideCase })}
          onToggleSlowMo={() => {
            if (on && !paused && rate <= 0.05) {
              setRate(0.25)
            } else {
              if (sound) enableSound()
              simulation.current.rpm = spec.idleRpm
              simulation.current.sampleTime = 0
              setLiveRpm(spec.idleRpm)
              setTarget(spec.idleRpm)
              setRate(0.01)
              setOn(true)
              setPaused(false)
            }
          }}
          onFocusGearbox={() => change({ camera: 'vehicle', cameraRevision: options.cameraRevision + 1 })}
          onOpenGuide={() => visit('gearbox', 0, true)}
        />
      )
    }
    if (options.vehicleScope && options.vehicleView === 'brakes') {
      return (
        <BrakesControl
          brakeLevel={options.brakeLevel ?? 0.45}
          brakeAbs={options.brakeAbs ?? true}
          onBrakeLevel={brakeLevel => change({ brakeLevel })}
          onToggleAbs={() => change({ brakeAbs: !(options.brakeAbs ?? true) })}
          onFocusPart={partId => {
            change({ selected: partId })
            setKnowTab('parts')
            requestAnimationFrame(() => viewportRef.current?.focusSelected())
          }}
        />
      )
    }
    if (options.vehicleScope && options.vehicleView === 'chassis') {
      return (
        <SuspensionSteeringControl
          steerDeg={options.steerDeg ?? 0}
          suspensionBump={Boolean(options.suspensionBump)}
          onSteer={steerDeg => change({ steerDeg })}
          onToggleBump={() => change({ suspensionBump: !options.suspensionBump })}
          onFocusPart={partId => {
            change({ selected: partId })
            setKnowTab('parts')
            requestAnimationFrame(() => viewportRef.current?.focusSelected())
          }}
        />
      )
    }
    if (options.vehicleScope && options.vehicleView === 'washer') {
      return washerControlElement
    }
    return didacticBarElement
  }

  const partsPanelElement = (
    <Parts
      key={options.vehicleScope ? options.vehicleView : 'engine'}
      parts={systemKinds ? parts.filter(part => systemKinds.includes(part.kind)) : parts}
      searchAllParts={parts}
      selected={options.selected}
      audienceLevel={workspace.audienceLevel}
      onAudienceLevelChange={level => workspaceStore.setAudienceLevel(level)}
      onSelect={selected => {
        endLesson()
        change({ selected })
      }}
      isolate={() => setMode('isolated')}
      demonstrate={demonstrate}
      onFocus={() => viewportRef.current?.focusSelected()}
      onLocatePart={kind => focusPartsIn3D([kind])}
      onDiagnosePart={handleDiagnosePart}
    />
  )

  const telemetryElement = (
    <Telemetry
      rpm={liveRpm}
      engine={engine}
      angle={angle}
      timing={timing}
      cylinder={options.cylinder}
      onCylinder={selectCylinder}
      fuel={fuel}
      onFuel={setFuel}
      onCharts={() => setDialog('charts')}
    />
  )

  const renderInspectorContent = () => {
    if (workspace.pillar === 'know') {
      if (knowTab === 'controls') return renderKnowControls()
      if (knowTab === 'parts') return partsPanelElement
      if (knowTab === 'reference') {
        return (
          <Suspense fallback={<PanelFallback />}>
            <ReferenceHub
              initialTab={workspace.activeReferenceTab}
              onFocusPart={kind => focusPartsIn3D([kind])}
              onLocatePoint={handleLocatePoint}
              onLocateFuseBox={handleLocateFuseBox}
              onOpenGuide={handleOpenRepairGuide}
            />
          </Suspense>
        )
      }
      return telemetryElement
    }

    if (workspace.pillar === 'understand') {
      if (understandTab === 'didactic') return didacticBarElement
      if (understandTab === 'telemetry') return telemetryElement
      return (
        <Suspense fallback={<PanelFallback />}>
          <UnderstandHub
            audienceLevel={workspace.audienceLevel}
            onChangeAudienceLevel={level => workspaceStore.setAudienceLevel(level)}
            lastClickedPartKind={lastClickedPartKind}
            onFocusParts={(partKinds, cameraFocus) => focusPartsIn3D(partKinds, cameraFocus)}
            onStartAnimatedGuide={(guideId: AnimatedGuideId) => visit(guideId, 0, true)}
            storySlot={
              <StoryNav
                chapter={activeStoryChapter}
                fuel={fuel}
                onSelectChapter={selectStoryChapter}
                onOpenGuide={lesson => visit(lesson, 0, true)}
                onSwitchToFree={() => handleSelectPillar('know')}
              />
            }
          />
        </Suspense>
      )
    }

    // Pillar: fix (Diagnosticar & Consertar)
    if (fixTab === 'parts') return partsPanelElement

    if (activeGuide) {
      return (
        <Suspense fallback={<PanelFallback />}>
          <RepairGuideStepper
            guide={activeGuide}
            stepIndex={workspace.activeGuideStep}
            onStepChange={idx => workspaceStore.setActiveGuideStep(idx)}
            onBack={() => {
              workspaceStore.setActiveGuide(null)
              change({ activeFault: undefined, ghostParts: undefined })
            }}
            onFocusParts={(partKinds, cameraFocus) => focusPartsIn3D(partKinds, cameraFocus, 'attention')}
          />
        </Suspense>
      )
    }

    return (
      <Suspense fallback={<PanelFallback />}>
        <DiagnosticHub
          trees={allDiagnosticTrees}
          dtcs={dtcCatalog}
          guides={allRepairGuides}
          audienceLevel={workspace.audienceLevel}
          activeTreeId={workspace.activeDiagnosticId}
          activeNodeId={workspace.activeDiagnosticNodeId}
          onSelectTree={treeId => {
            if (!treeId) {
              workspaceStore.setActiveDiagnostic(null)
              change({ activeFault: undefined, ghostParts: undefined })
              return
            }
            const tree = allDiagnosticTrees.find(t => t.id === treeId)
            workspaceStore.setActiveDiagnostic(treeId, tree?.entryNodeId ?? null)
            const entryNode = tree ? tree.nodes[tree.entryNodeId] : undefined
            if (tree && entryNode && entryNode.focusParts.length > 0) {
              focusPartsIn3D(entryNode.focusParts, entryNode.cameraFocus, tree.severity)
            }
          }}
          onSelectNode={nodeId => {
            workspaceStore.setActiveDiagnosticNodeId(nodeId)
            const tree = allDiagnosticTrees.find(t => t.id === workspace.activeDiagnosticId)
            const node = tree?.nodes[nodeId]
            if (tree && node && node.focusParts.length > 0) {
              focusPartsIn3D(node.focusParts, node.cameraFocus, tree.severity)
            }
          }}
          onOpenGuide={handleOpenRepairGuide}
          onFocusParts={(partKinds, cameraFocus) => {
            const tree = allDiagnosticTrees.find(t => t.id === workspace.activeDiagnosticId)
            focusPartsIn3D(partKinds, cameraFocus, tree?.severity ?? 'attention')
          }}
          washerSlot={washerControlElement}
        />
      </Suspense>
    )
  }

  return (
    <div className="app-shell">
      <TopNav
        pillar={workspace.pillar}
        onSelectPillar={handleSelectPillar}
        onOpenSearch={() => workspaceStore.setSearchOpen(true)}
        onReset={resetAll}
        onOpenHelp={() => setDialog('shortcuts')}
        onOpenSettings={() => setDialog('settings')}
      />

      <main>
        <div className={`workspace workspace-2col${inspectorExpanded ? ' is-inspector-expanded' : ''}`}>
          <div className="viewer-column">
            <div className="systems-strip" aria-label="Escala, sistemas e estilo visual">
              <div className="systems-strip-top">
                <div className="scale-switch" role="group" aria-label="Escala de visualização">
                  <button
                    type="button"
                    data-level="car"
                    aria-pressed={activeLevel === 'car'}
                    onClick={() => selectLevel('car')}
                  >
                    <Car size={14} /> <span>1 · Carro</span>
                  </button>
                  <button
                    type="button"
                    data-level="engine"
                    aria-pressed={activeLevel === 'engine'}
                    onClick={() => selectLevel('engine')}
                  >
                    <Cpu size={14} /> <span>2 · Motor</span>
                  </button>
                  <button
                    type="button"
                    data-level="cylinder"
                    aria-pressed={activeLevel === 'cylinder'}
                    onClick={() => selectLevel('cylinder')}
                  >
                    <Eye size={14} /> <span>3 · Cilindro</span>
                  </button>
                </div>

                <div className="subnav-pills" role="group" aria-label="Estilo visual">
                  {activeLevel === 'car' &&
                    carStructureModes.map(id => {
                      const item = modes.find(m => m.id === id)!
                      const Icon = modeIconsById[id]
                      return (
                        <button
                          type="button"
                          key={id}
                          data-mode={id}
                          aria-pressed={options.mode === id}
                          onClick={() => setMode(id)}
                        >
                          <Icon size={14} /> <span>{item.label}</span>
                        </button>
                      )
                    })}
                  {activeLevel === 'engine' &&
                    structureModes.map(id => {
                      const item = modes.find(m => m.id === id)!
                      const Icon = modeIconsById[id]
                      return (
                        <button
                          type="button"
                          key={id}
                          data-mode={id}
                          aria-pressed={options.mode === id}
                          onClick={() => setMode(id)}
                        >
                          <Icon size={14} /> <span>{item.label}</span>
                        </button>
                      )
                    })}
                  {activeLevel === 'cylinder' && (
                    <>
                      <button
                        type="button"
                        data-mode="didactic"
                        aria-pressed={Boolean(options.didactic)}
                        onClick={() => !options.didactic && toggleDidacticView()}
                      >
                        <Eye size={14} /> <span>Corte didático</span>
                      </button>
                      {cylinderModes.map(id => {
                        const item = modes.find(m => m.id === id)!
                        const Icon = modeIconsById[id]
                        return (
                          <button
                            type="button"
                            key={id}
                            data-mode={id}
                            aria-pressed={!options.didactic && options.mode === id}
                            onClick={() => setMode(id)}
                          >
                            <Icon size={14} /> <span>{item.label}</span>
                          </button>
                        )
                      })}
                    </>
                  )}
                </div>
              </div>

              {activeLevel === 'car' && (
                <div className="systems-strip-systems">
                  <div className="system-chips" role="group" aria-label="Sistemas do veículo">
                    {carQuickSystems.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        className="secondary systems-chip"
                        aria-pressed={options.vehicleView === item.id}
                        onClick={() => setVehicleView(item.id)}
                      >
                        {item.id === 'exterior' && <Car size={13} />}
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <section
              ref={stage}
              className={`stage${guide ? ' guided' : ''}${hudHidden ? ' hud-hidden' : ''}`}
              data-testid="stage"
              data-state={status}
              data-mode={options.mode}
              data-scope={options.vehicleScope ? 'vehicle' : 'engine'}
              data-didactic={options.didactic ? 'true' : 'false'}
              data-housing={options.stripHousing ? 'stripped' : 'full'}
              data-gas-fuel-flows={options.gasFuelFlows === false ? 'hidden' : 'visible'}
              data-layers={activeLayersList.join(',')}
              data-level={activeLevel}
              data-pillar={workspace.pillar}
              data-hud={hudHidden ? 'hidden' : 'visible'}
              aria-label="Visualizador 3D"
            >
              <div className="stage-grid" aria-hidden="true" />
              <div ref={labels} className="labels-layer" />
              {hudHidden && (
                <button type="button" className="hud-restore" onClick={() => setHudHidden(false)}>
                  <Eye size={14} /> Mostrar HUD (H)
                </button>
              )}

              <div className="stage-top">
                <div className="view-readout">
                  <span>
                    {guide && step
                      ? lessonMeta[guide.lesson].title
                      : options.didactic
                        ? 'Micro · Corte didático 3D'
                        : `${activeScale.scale} · ${tint.label}`}
                  </span>
                  <small>
                    {guide && step
                      ? `Etapa ${guide.index + 1} de ${lessonSteps.length} · ${step.title}`
                      : options.stripHousing
                        ? 'Sem carcaça · apenas peças internas em ação'
                        : options.vehicleScope && options.vehicleView === 'exterior' && hiddenLayerLabels.length > 0
                          ? `Sem ${hiddenLayerLabels.join(', ').toLowerCase()} · mecânica exposta`
                          : options.vehicleScope
                            ? system?.label ?? 'Cofre e assoalho'
                            : options.didactic
                              ? `Cilindro ${options.cylinder} · Válvulas, gasolina, fumaça e óleo`
                              : tint.detail}
                  </small>
                </div>

                <div className="stage-tools">
                  <label className="camera-select" title="Posição da câmera">
                    <select
                      aria-label="Posição da câmera"
                      value={options.camera}
                      onChange={event =>
                        change({
                          camera: event.target.value as SceneOptions['camera'],
                          cameraRevision: options.cameraRevision + 1,
                        })
                      }
                    >
                      <option value="studio">Perspectiva</option>
                      <option value="front">Frontal</option>
                      <option value="top">Superior</option>
                      <option value="timing">Distribuição</option>
                      <option value="exhaust">Escape</option>
                      <option value="fuel">Detalhe do injetor</option>
                      <option value="chamber">Detalhe da câmara</option>
                      <option value="vehicle">Cofre e assoalho</option>
                      <option value="cockpit">Cockpit (Motorista)</option>
                    </select>
                    <ChevronDown size={13} />
                  </label>
                  <button
                    type="button"
                    className="stage-flows-btn"
                    data-testid="toggle-flows"
                    aria-pressed={options.systemFlows !== false && options.gasFuelFlows !== false}
                    title="Mostrar ou ocultar todos os fluxos 3D (V)"
                    onClick={() => {
                      const next = !(options.systemFlows !== false && options.gasFuelFlows !== false)
                      change({ systemFlows: next, gasFuelFlows: next })
                    }}
                  >
                    <Waves size={14} /> <span>Fluxos</span>
                  </button>
                  <IconButton
                    label="Rótulos 3D (L)"
                    pressed={options.labels}
                    onClick={() => change({ labels: !options.labels })}
                  >
                    <Tags size={16} />
                  </IconButton>
                  <IconButton
                    label="Modo foco · ocultar HUD (H)"
                    pressed={hudHidden}
                    onClick={() => setHudHidden(v => !v)}
                  >
                    <EyeOff size={16} />
                  </IconButton>
                  <button type="button" className="camera-overview" onClick={showOverview}>
                    <RotateCcw size={15} /> Ver tudo
                  </button>
                  <IconButton
                    label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                    onClick={() => void toggleFullscreen()}
                  >
                    {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
                  </IconButton>
                </div>
              </div>

              {status !== 'ready' && (
                <div className="stage-empty" role="status">
                  {status === 'loading'
                    ? 'Preparando o motor 3D…'
                    : status === 'lost'
                      ? 'Aguardando a recuperação da sessão WebGL…'
                      : 'WebGL 2 indisponível neste navegador.'}
                </div>
              )}

              {!options.didactic && !guide && options.mode === 'flow' && (
                <div className="mode-overlay combustion-note">
                  <strong>
                    Cilindro {options.cylinder} · {currentCylinder.stroke.name} · {Math.floor(currentCylinder.phase)}°
                  </strong>
                  <p>
                    Pistão {currentCylinder.phase % 360 < 180 ? 'descendo' : 'subindo'} · Escape{' '}
                    {format(currentCylinder.exhaust * 1000, 2)} mm
                  </p>
                  <div className="inspection-actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        seek(wrap(firingAngle(options.cylinder) + injectionWindow(timing).start - 1, 720))
                        setTarget(spec.idleRpm)
                        simulation.current.rpm = spec.idleRpm
                        setLiveRpm(spec.idleRpm)
                        setRate(0.01)
                        setOn(true)
                        setPaused(false)
                        if (sound) enableSound()
                      }}
                    >
                      Reproduzir ciclo
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        change({ vehicleScope: false, vehicleView: 'overview', camera: 'fuel' })
                        inspectPulse(options.cylinder)
                      }}
                    >
                      Ver injeção
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        change({ vehicleScope: false, vehicleView: 'overview', camera: 'chamber' })
                        inspectIgnition(options.cylinder, flameInspectionAge)
                      }}
                    >
                      Queima
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        change({ vehicleScope: false, vehicleView: 'overview', camera: 'exhaust' })
                        inspectOpening(options.cylinder)
                      }}
                    >
                      Ver abertura
                    </button>
                  </div>
                </div>
              )}

              {!options.didactic && !guide && options.mode === 'combustion' && (
                <div
                  className="mode-overlay combustion-note"
                  style={{ '--phase': burning ? '#ffad54' : currentCylinder.stroke.color } as CSSProperties}
                >
                  <strong>
                    Cilindro {options.cylinder} · {sparking ? 'Centelha' : burning ? 'Frente de chama' : currentCylinder.stroke.name}
                  </strong>
                  <p>
                    {sparking
                      ? 'A vela acende a mistura comprimida.'
                      : burning
                        ? 'A chama se espalha a partir da vela.'
                        : currentCylinder.stroke.help}
                  </p>
                  <div className="inspection-actions">
                    <button type="button" className="secondary" onClick={() => inspectIgnition(options.cylinder, 1)}>
                      Ver centelha
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => inspectIgnition(options.cylinder, flameInspectionAge)}
                    >
                      Ver chama
                    </button>
                    <button type="button" className="secondary" onClick={() => setMode('flow')}>
                      Ver escape
                    </button>
                  </div>
                </div>
              )}

              {!options.didactic && !guide && options.mode === 'injection' && (
                <div className="mode-overlay injection-note" style={{ '--phase': fuelTint } as CSSProperties}>
                  <strong>
                    Injetor {options.cylinder} · {injectionPulse(currentCylinder.phase, timing) > 0 ? 'Pulverizando' : 'Fechado'}
                  </strong>
                  <p>
                    {mixtureInflow(currentCylinder.phase, currentCylinder.intake, timing) > 0.01
                      ? 'Mistura entrando no cilindro pelas válvulas de admissão.'
                      : 'O jato dourado pulveriza combustível no duto, antes das válvulas.'}
                  </p>
                  <div className="inspection-actions">
                    <button type="button" className="secondary" onClick={() => inspectPulse(options.cylinder)}>
                      Congelar jato
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => seek(wrap(firingAngle(options.cylinder) + valveWindow('intake', timing).center, 720))}
                    >
                      Ver mistura entrar
                    </button>
                  </div>
                </div>
              )}

              {!options.didactic && !guide && options.mode === 'exploded' && (
                <div className="mode-overlay">
                  <Range
                    label="Desmontagem"
                    value={options.explosion * 100}
                    max={100}
                    display={`${Math.round(options.explosion * 100)}%`}
                    onChange={value => change({ explosion: value / 100 })}
                    compact
                  />
                </div>
              )}

              {!options.didactic && !guide && options.mode === 'xray' && (
                <div className="mode-overlay">
                  <Range
                    label="Transparência"
                    value={Math.round((1 - options.opacity) * 100)}
                    min={5}
                    max={95}
                    display={`${Math.round((1 - options.opacity) * 100)}%`}
                    onChange={value => change({ opacity: 1 - value / 100 })}
                    compact
                  />
                </div>
              )}

              {touchPillOpen && activePart && (
                <div className="stage-touch-pill">
                  <TouchPartPill
                    partName={activePart.name}
                    partSubtitle={activePart.subtitle}
                    onOpenDetails={() => {
                      setTouchPillOpen(false)
                      workspaceStore.setPillar('know')
                      setKnowTab('parts')
                      workspaceStore.setMobileSheetState('half')
                    }}
                    onFocus={() => viewportRef.current?.focusSelected()}
                    onDiagnose={() => {
                      setTouchPillOpen(false)
                      handleDiagnosePart(activePart.kind)
                      workspaceStore.setMobileSheetState('half')
                    }}
                    onClose={() => setTouchPillOpen(false)}
                  />
                </div>
              )}

              <div className="stage-foot">
                <div className="camera-dock">
                  <div className="camera-modes" role="group" aria-label="Navegação da câmera">
                    <button
                      type="button"
                      className="focus-selection"
                      onClick={() => viewportRef.current?.focusSelected()}
                      title="Enquadrar peça selecionada (F)"
                    >
                      <Crosshair size={14} /> Focar peça
                    </button>
                  </div>
                  <span className="navigation-hint">
                    <Mouse size={14} />{' '}
                    Arraste: girar · Dir. ou Shift: mover · Scroll: zoom · 2× clique: focar/resetar
                  </span>
                </div>
                <span className="axis" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <b>X</b>
                  <b>Y</b>
                  <b>Z</b>
                </span>
              </div>
            </section>

            {guide && step && activePart && (
              <section className="lesson-panel is-guided" aria-label="Guia animado em execução">
                <div className="guide-shell">
                  <div className="guide-head">
                    <div className="guide-identity">
                      <span className="guide-name">{lessonMeta[guide.lesson].title}</span>
                      <span className="guide-counter">
                        Etapa {guide.index + 1} de {lessonSteps.length}
                      </span>
                      <span className="guide-state" data-transitioning={inTransition ? 'true' : 'false'}>
                        {inTransition ? 'Em transição' : 'Repetindo etapa'}
                      </span>
                    </div>
                    <div className="guide-utilities">
                      <button
                        type="button"
                        className="secondary guide-utility"
                        onClick={() => visit(guide.lesson, 0, true)}
                      >
                        <RotateCcw size={14} /> Reiniciar
                      </button>
                      <button type="button" className="secondary guide-exit" onClick={endLesson}>
                        <X size={14} /> Sair do guia
                      </button>
                    </div>
                  </div>
                  <div className="guide-progress" aria-hidden="true">
                    <i style={{ width: `${((guide.index + 1) / lessonSteps.length) * 100}%` }} />
                  </div>
                  <div className="guide-body">
                    <div className="guide-main">
                      <div className="guide-copy">
                        <h2 className="guide-title">{step.title}</h2>
                        <p className="guide-observe">{step.text}</p>
                        <div className="functional-path" aria-label="Relação funcional">
                          {step.drive ? (
                            <>
                              <span>{step.drive.source}</span>
                              <b aria-hidden="true">→</b>
                              <strong>{step.drive.pathLabel}</strong>
                              <b aria-hidden="true">→</b>
                              <span>{step.drive.responder}</span>
                            </>
                          ) : (
                            <>
                              <span>{connections[activePart.kind][0]}</span>
                              <b aria-hidden="true">→</b>
                              <strong>{activePart.name}</strong>
                              <b aria-hidden="true">→</b>
                              <span>{connections[activePart.kind][1]}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="guide-controls">
                        <button
                          type="button"
                          className="secondary"
                          disabled={guide.index === 0}
                          onClick={() => visit(guide.lesson, guide.index - 1)}
                        >
                          <ChevronLeft size={15} /> Anterior
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => visit(guide.lesson, guide.index, true)}
                        >
                          <RefreshCw size={14} /> Repetir
                        </button>
                        <button
                          type="button"
                          className="guide-primary"
                          disabled={guide.index === lessonSteps.length - 1}
                          onClick={() => visit(guide.lesson, guide.index + 1)}
                        >
                          Próximo <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="guide-diagram">
                      <LessonDetail
                        kind={activePart.kind}
                        family={family?.title}
                        cylinder={currentCylinder}
                        angle={angle}
                        disengaged={step.drive?.clutch === 'disengaging' || step.drive?.clutch === 'disengaged'}
                        progress={guide.lesson !== 'cycle' ? stepProgress : undefined}
                        gear={step.drive?.gear}
                      />
                    </div>
                  </div>
                </div>
              </section>
            )}

            <TransportDock
              running={on}
              paused={paused}
              soundOn={sound}
              targetRpm={pedalDown ? effectiveTarget : target}
              manualAngleDeg={angle}
              speedScale={rate}
              minRpm={spec.idleRpm}
              maxRpm={spec.rpmLimit}
              compact={workspace.pillar === 'know' && options.vehicleScope && options.vehicleView === 'exterior' && !on}
              statusText={`Motor ${statusLabel.toLowerCase()} · B4D HS 1.0 SCe`}
              onToggleRun={power}
              onTogglePause={runOrPause}
              onToggleSound={toggleSound}
              onTargetRpm={rpm => {
                setPedalDown(false)
                setTarget(rpm)
              }}
              onManualAngle={deg => {
                if (guide) endLesson()
                seek(deg)
              }}
              onSpeedScale={setRate}
              onAccelerateStart={() => setPedalDown(true)}
              onAccelerateEnd={() => setPedalDown(false)}
              onDecelerateStart={() => {
                setPedalDown(false)
                setTarget(spec.idleRpm)
              }}
              onDecelerateEnd={() => {}}
            />
          </div>

          <InspectorDrawer
            tabs={activeInspectorTabs}
            activeTab={activeInspectorTabId}
            onSelectTab={handleSelectInspectorTab}
            ariaLabel="Inspetor técnico"
            expanded={inspectorExpanded}
            onToggleExpanded={() => setInspectorExpanded(v => !v)}
          >
            {renderInspectorContent()}
          </InspectorDrawer>
        </div>

        <MobilePeekSheet
          state={workspace.mobileSheetState}
          onStateChange={next => workspaceStore.setMobileSheetState(next)}
          title={
            workspace.pillar === 'know'
              ? 'Conhecer'
              : workspace.pillar === 'understand'
                ? 'Entender'
                : 'Diagnosticar & Consertar'
          }
          subtitle={activePart ? activePart.name : statusLabel}
          tabs={activeInspectorTabs}
          activeTab={activeInspectorTabId}
          onSelectTab={handleSelectInspectorTab}
        >
          {renderInspectorContent()}
        </MobilePeekSheet>

        <footer className="footnote">
          <span>Renault Sandero 1.0 SCe 2018 · B4D HS · JH3</span>
          <span>
            Ciclo Otto 4 tempos <b>·</b> Ignição 1–2–3
          </span>
        </footer>
      </main>

      <Suspense fallback={null}>
        <GlobalSearch
          open={workspace.searchOpen}
          onOpenChange={open => workspaceStore.setSearchOpen(open)}
          diagnosticTrees={allDiagnosticTrees}
          dtcEntries={dtcCatalog}
          onSelectResult={handleGlobalSearchSelect}
        />
      </Suspense>

      {dialog === 'charts' && (
        <Dialog title="Gráficos da simulação" close={() => setDialog(undefined)}>
          <Suspense fallback={<PanelFallback />}>
            <Charts fuel={fuel} rpm={liveRpm} cylinder={options.cylinder} angle={angle} timing={timing} />
          </Suspense>
        </Dialog>
      )}

      {dialog === 'shortcuts' && (
        <Dialog title="Atalhos e navegação 3D" close={() => setDialog(undefined)}>
          <div className="shortcuts-grid">
            <section>
              <h3>Simulação e visualização</h3>
              <dl className="shortcut-list">
                <div>
                  <dt>
                    <kbd>Ctrl+K</kbd>
                  </dt>
                  <dd>Abrir busca global (peças, sintomas, DTCs, fusíveis)</dd>
                </div>
                <div>
                  <dt>
                    <kbd>Espaço</kbd>
                  </dt>
                  <dd>Ligar, pausar ou retomar motor</dd>
                </div>
                <div>
                  <dt>
                    <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>
                  </dt>
                  <dd>Alternar escala (Carro · Motor · Cilindro)</dd>
                </div>
                <div>
                  <dt>
                    <kbd>L</kbd>
                  </dt>
                  <dd>Mostrar ou ocultar Rótulos 3D</dd>
                </div>
                <div>
                  <dt>
                    <kbd>V</kbd>
                  </dt>
                  <dd>Mostrar ou ocultar todos os Fluxos 3D</dd>
                </div>
                <div>
                  <dt>
                    <kbd>H</kbd>
                  </dt>
                  <dd>Modo foco (ocultar/mostrar HUD na cena)</dd>
                </div>
                <div>
                  <dt>
                    <kbd>R</kbd>
                  </dt>
                  <dd>Enquadrar tudo (Ver tudo)</dd>
                </div>
                <div>
                  <dt>
                    <kbd>M</kbd>
                  </dt>
                  <dd>Silenciar ou ativar áudio sintético</dd>
                </div>
                <div>
                  <dt>
                    <kbd>?</kbd>
                  </dt>
                  <dd>Abrir ou fechar esta tela de atalhos</dd>
                </div>
                <div>
                  <dt>
                    <kbd>Esc</kbd>
                  </dt>
                  <dd>Fechar busca, sair do guia ou restaurar HUD</dd>
                </div>
              </dl>
            </section>
            <section>
              <h3>Câmera e inspeção 3D</h3>
              <dl className="shortcut-list">
                <div>
                  <dt>
                    <kbd>Arrastar esq.</kbd>
                  </dt>
                  <dd>Girar câmera ao redor do modelo</dd>
                </div>
                <div>
                  <dt>
                    <kbd>Arrastar dir.</kbd> / <kbd>Shift</kbd>
                  </dt>
                  <dd>Mover câmera lateralmente (pan)</dd>
                </div>
                <div>
                  <dt>
                    <kbd>Scroll</kbd>
                  </dt>
                  <dd>Aproximar ou afastar no cursor</dd>
                </div>
                <div>
                  <dt>
                    <kbd>Clique</kbd>
                  </dt>
                  <dd>Selecionar e abrir ficha da peça</dd>
                </div>
                <div>
                  <dt>
                    <kbd>Duplo clique</kbd>
                  </dt>
                  <dd>Focar peça (ou resetar vista no fundo)</dd>
                </div>
                <div>
                  <dt>
                    <kbd>F</kbd>
                  </dt>
                  <dd>Focar peça selecionada</dd>
                </div>
                <div>
                  <dt>
                    <kbd>W</kbd>
                    <kbd>A</kbd>
                    <kbd>S</kbd>
                    <kbd>D</kbd>
                  </dt>
                  <dd>Deslizar câmera e foco horizontalmente</dd>
                </div>
                <div>
                  <dt>
                    <kbd>Q</kbd> / <kbd>E</kbd>
                  </dt>
                  <dd>Subir ou descer na vertical da tela</dd>
                </div>
              </dl>
            </section>
          </div>
        </Dialog>
      )}

      {dialog === 'settings' && (
        <Suspense fallback={null}>
          <SettingsDialog
            fuel={fuel}
            onFuelChange={setFuel}
            audienceLevel={workspace.audienceLevel}
            onAudienceLevelChange={level => workspaceStore.setAudienceLevel(level)}
            quality={options.quality}
            onQualityChange={quality => change({ quality })}
            particles={options.particles}
            onParticlesChange={particles => change({ particles })}
            timing={timing}
            onTimingChange={nextTiming => {
              if (guide) endLesson()
              setTiming(nextTiming)
            }}
            onResetTiming={() => setTiming(defaultTiming)}
            onClose={() => setDialog(undefined)}
          />
        </Suspense>
      )}
    </div>
  )
}

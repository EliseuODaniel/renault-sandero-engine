import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  Activity, Aperture, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, Box, Car, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Compass, Cpu, Crosshair, Droplet, Eye, EyeOff, Flame, Keyboard, Layers3,
  Maximize, Minimize, Mouse, Pause, Play, Power, RefreshCw, RotateCcw, ScanLine, Settings2, Tags, Volume2, VolumeX, X,
} from 'lucide-react'
import { createSynth, type SoundCue } from '../audio/synth'
import { oilStages, type OilStage } from '../engine/components/lubrication'
import { fuelTint } from '../engine/components/fuel-layout'
import type { PartInfo, PartKind } from '../engine/components/catalog'
import { vehicleSystems, type VehicleSystem, type VehicleView } from '../engine/components/vehicle-systems'
import { acousticLoad, advanceRevs, revTarget } from '../engine/kinematics/revs'
import { effectiveCompressionRatio, engineState } from '../engine/kinematics/mechanism'
import { mm, rodAdjustment, specification as spec, wrap, type CylinderId } from '../engine/specifications/b4d'
import { defaultPaint, defaultWheelStyle } from '../engine/specifications/sandero-trim'
import { defaultFuel, type Fuel } from '../engine/telemetry/performance'
import { levelMeta, resolveExplorationLevel, resolveStoryChapter, storyChapters, type ExplorationLevel, type StoryChapterId } from '../engine/storytelling'
import { burnDuration, defaultTiming, firingAngle, ignitionAge, injectionPulse, injectionWindow, mixtureInflow, sparkDuration, valveWindow, type Timing } from '../engine/timing/cycle'
import { mountViewport } from '../scene/rendering/viewport'
import { showsOil, defaultNavigation, defaultCarLayers, modes, type CarLayerId, type Mode, type Navigation, type SceneOptions } from '../scene/view'
import { format, IconButton, Range } from './controls/inputs'
import { Pedals } from './controls/Pedals'
import { Telemetry } from './dashboard/Telemetry'
import { Charts } from './panels/Charts'
import { Dialog } from './panels/Dialog'
import { advanceClip, clipProgress, cycleClip, driveClip, gearboxClip, type CycleClip } from '../engine/cycle-playback'
import { connections } from '../engine/connections'
import type { GearId } from '../engine/kinematics/transmission'
import { families, lessonMeta, stepsFor, type Lesson } from '../engine/lessons'
import { DidacticBar } from './panels/DidacticBar'
import { BrakesControl, ExteriorControl, SuspensionSteeringControl } from './panels/ChassisControl'
import { GearboxControl } from './panels/GearboxControl'
import { WasherControl } from './panels/WasherControl'
import { LessonDetail } from './panels/LessonDetail'
import { Parts } from './panels/Parts'
import { StoryNav } from './panels/StoryNav'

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
const navigationModes = { walk: 'Drone', orbit: 'Girar' } as const
const carQuickSystems: readonly { id: VehicleView, label: string }[] = [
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
const playbackRates = [.01, .05, .1, .25, .5, 1]
const flameInspectionAge = Math.round(burnDuration * 2 / 3)
const defaultCamera = (mode: Mode, vehicleScope: boolean): SceneOptions['camera'] =>
  mode === 'flow' ? 'exhaust' : mode === 'injection' ? 'fuel' : mode === 'combustion' ? 'chamber' : vehicleScope ? 'vehicle' : 'studio'
const initialOptions: SceneOptions = {
  mode: 'assembly', opacity: .26, explosion: .7, selected: 'carBody', cylinder: 1,
  labels: false, quality: 'auto', particles: .8, camera: 'vehicle', cameraRevision: 0,
  vehicleView: 'exterior', vehicleScope: true, systemFlows: true, gasFuelFlows: true, gear: '1',
  gearboxIsolateActive: false, gearboxHideCase: false,
  washerCommand: 'front', washerFault: 'none',
  hoodOpen: false, doorsOpen: false, bootOpen: false,
  brakeLevel: 0.45, brakeAbs: true, steerDeg: 0, suspensionBump: false,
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

export function App() {
  const [options, setOptions] = useState(initialOptions)
  const [timing, setTiming] = useState(defaultTiming)
  const [angle, setAngle] = useState(initialAngle)
  const [target, setTarget] = useState<number>(spec.idleRpm)
  const [liveRpm, setLiveRpm] = useState(0)
  const [pedalDown, setPedalDown] = useState(false)
  const [rate, setRate] = useState(.01)
  const [fuel, setFuel] = useState<Fuel>(defaultFuel)
  const [experience, setExperience] = useState<'free' | 'story'>('free')
  const [manualStoryId, setManualStoryId] = useState<StoryChapterId>()
  const [on, setOn] = useState(false)
  const [paused, setPaused] = useState(false)
  const [sound, setSound] = useState(true)
  const [volume, setVolume] = useState(.42)
  const [fullscreen, setFullscreen] = useState(false)
  const [navigation, setNavigation] = useState<Navigation>(defaultNavigation)
  const [pane, setPane] = useState<'telemetry' | 'parts'>('telemetry')
  const [dialog, setDialog] = useState<'settings' | 'charts' | 'reference' | 'shortcuts'>()
  const [hudHidden, setHudHidden] = useState(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'lost' | 'error'>('loading')
  const [parts, setParts] = useState<PartInfo[]>([])
  const stage = useRef<HTMLElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const cameraNavigation = useRef<Pick<ReturnType<typeof mountViewport>, 'look' | 'navigate' | 'focusSelected'> | undefined>(undefined)
  const cues = useRef<SoundCue[]>([])
  const [synth] = useState(createSynth)
  const simulation = useRef({ angle: initialAngle, rpm: 0, sampleTime: 0 })
  const playback = useRef<{
    lesson: Lesson
    clip: CycleClip
    entering: boolean
    transitionElapsed: number
    transitionDuration: number
  } | undefined>(undefined)
  const [stepProgress, setStepProgress] = useState(0)
  const [inTransition, setInTransition] = useState(false)
  const [gear, setGear] = useState<GearId>('1')
  const [shifting, setShifting] = useState(false)
  const shiftState = useRef<{ from?: GearId, to: GearId, elapsed: number, duration: number }>({ to: '1', elapsed: 1, duration: .92 })
  const current = useRef({ options, timing, on, paused, target, rate, sound, volume, pedalDown, fuel })
  current.current = { options, timing, on, paused, target, rate, sound, volume, pedalDown, fuel }
  const tint = modes.find(m => m.id === options.mode)!
  const system = options.vehicleView === 'overview' ? undefined : vehicleSystems[options.vehicleView]
  const systemKinds: readonly PartKind[] | undefined = options.vehicleScope ? system?.parts : undefined
  const [guide, setGuide] = useState<{ lesson: Lesson, index: number }>()
  const lessonSteps = guide ? stepsFor(guide.lesson, timing) : []
  const step = guide && lessonSteps[guide.index]
  const activePart = parts.find(p => p.id === options.selected)
  const family = families.find(f => activePart && f.parts.includes(activePart.kind))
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
  const adjust = (patch: Partial<Timing>) => {
    if (guide) endLesson()
    setTiming(t => ({ ...t, ...patch }))
  }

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
          setPane('parts')
        },
        status: setStatus,
        frame: () => {
          const { options, timing } = current.current
          const segment = playback.current
          const transition = segment && segment.transitionDuration > 0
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
      })
      close = viewport.dispose
      cameraNavigation.current = viewport
    } catch (error) {
      console.error('Falha ao iniciar o visualizador 3D', error)
      setStatus('error')
    }
    let lastFrame = performance.now(), frame = 0
    function update(now: number) {
      frame = requestAnimationFrame(update)
      const dt = Math.min(.1, Math.max(0, (now - lastFrame) / 1000))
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
        const scaledDt = dt * rate / .01
        const frame = advanceClip(segment.clip, clock.angle, scaledDt, segment.entering)
        clock.angle = frame.angle
        from = frame.from
        segment.entering = frame.entering
        if (segment.transitionElapsed < segment.transitionDuration) {
          segment.transitionElapsed = Math.min(segment.transitionDuration, segment.transitionElapsed + dt)
        }
      } else clock.angle += 3 * (rpmBefore + clock.rpm) * rate * dt
      if (sound && volume > 0 && clock.angle > from) audio.play({
        rpm: clock.rpm, from, angle: clock.angle, frameTime: now, elapsed: dt,
        rate, timing, load: acousticLoad(clock.rpm, rpmGoal), volume,
        solo: (segment?.lesson === 'cycle' || current.current.options.mode === 'flow') ? current.current.options.cylinder : undefined,
      }, current.current.options.mode === 'flow' ? cue => {
        cues.current = cues.current.filter(item => item.at > now - 1150)
        cues.current.push(cue)
      } : undefined)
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
      cameraNavigation.current = undefined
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
    toggleHud: () => {},
    showOverview: () => {},
    toggleSound: () => {},
    openShortcuts: () => {},
    escape: () => {},
  })
  shortcutHandlers.current = {
    togglePlay: () => { if (on) runOrPause(); else power() },
    selectLevel,
    toggleLabels: () => change({ labels: !options.labels }),
    toggleHud: () => setHudHidden(v => !v),
    showOverview,
    toggleSound,
    openShortcuts: () => setDialog(d => d === 'shortcuts' ? undefined : 'shortcuts'),
    escape: () => {
      if (hudHidden) { setHudHidden(false); return }
      if (guide) endLesson()
    },
  }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      const isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable)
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
  function setMode(mode: Mode) {
    setManualStoryId(undefined)
    endLesson()
    const isMicro = ['injection', 'combustion', 'flow', 'isolated'].includes(mode)
    const nextVehicleScope = isMicro ? false : options.vehicleScope
    change({
      didactic: false,
      mode,
      vehicleScope: nextVehicleScope,
      ...(isMicro ? { vehicleView: 'overview' as const } : {}),
      camera: defaultCamera(mode, nextVehicleScope),
    })
    if (mode === 'flow') {
      change({ didactic: false, vehicleScope: false, vehicleView: 'overview', particles: Math.max(.6, options.particles) })
      setPane('telemetry')
      inspectOpening(options.cylinder)
    }
    if (mode === 'isolated') setPane('parts')
    if (mode === 'combustion' || mode === 'injection') setPane('telemetry')
    if (mode === 'injection' && (!on || paused)) inspectPulse(options.cylinder)
    if (mode === 'combustion' && (!on || paused)) inspectIgnition(options.cylinder, flameInspectionAge)
  }

  function selectLevel(level: ExplorationLevel) {
    setExperience('free')
    setManualStoryId(undefined)
    endLesson()
    if (level === 'car') {
      const mode: Mode = options.vehicleScope && carStructureModes.includes(options.mode) ? options.mode : 'assembly'
      change({
        didactic: false,
        vehicleScope: true,
        mode,
        vehicleView: options.vehicleScope ? options.vehicleView : 'exterior',
        camera: 'vehicle',
        cameraRevision: options.cameraRevision + 1,
      })
      setPane('parts')
      return
    }
    if (level === 'engine') {
      const mode: Mode = !options.vehicleScope && structureModes.includes(options.mode) ? options.mode : 'cutaway'
      change({
        didactic: false,
        vehicleScope: false,
        vehicleView: 'overview',
        mode,
        selected: options.selected === 'carBody' ? 'piston-2' : options.selected,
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
        camera: 'studio',
        cameraRevision: options.cameraRevision + 1,
        particles: Math.max(.85, options.particles),
        oilStage: 'all',
      })
      setPane('telemetry')
    }
  }

  function switchExperience(next: 'free' | 'story') {
    setExperience(next)
    if (next === 'story') {
      selectStoryChapter(storyChapters[0].id)
    } else {
      setManualStoryId(undefined)
    }
  }

  function setVehicleView(vehicleView: VehicleView) {
    setManualStoryId(undefined)
    endLesson()
    change({
      didactic: false,
      vehicleScope: true,
      vehicleView,
      ...(vehicleView === 'exterior' ? { mode: 'assembly' as const, camera: 'vehicle' as const, cameraRevision: options.cameraRevision + 1 } : {}),
      ...(vehicleView === 'lubrication' ? { mode: 'xray' as const, camera: 'studio' as const, oilStage: 'all' as const } : {}),
      ...(vehicleView === 'washer' ? { mode: 'xray' as const, camera: 'vehicle' as const, cameraRevision: options.cameraRevision + 1, washerCommand: options.washerCommand ?? 'front', washerFault: options.washerFault ?? 'none' } : {}),
      ...(vehicleView === 'brakes' ? { mode: 'xray' as const, camera: 'vehicle' as const, cameraRevision: options.cameraRevision + 1, brakeLevel: options.brakeLevel ?? 0.45, brakeAbs: options.brakeAbs ?? true } : {}),
      ...(vehicleView === 'chassis' ? { mode: 'assembly' as const, camera: 'vehicle' as const, cameraRevision: options.cameraRevision + 1 } : {}),
      selected: vehicleView === 'overview' ? 'radiator' : vehicleView === 'washer' ? 'washerPump' : vehicleView === 'exterior' ? 'carBody' : vehicleSystems[vehicleView].parts[0],
    })
    setPane('parts')
  }

  function resetAll() {
    playback.current = undefined
    cues.current = []
    synth.silence()
    setGuide(undefined)
    setInTransition(false)
    setStepProgress(0)
    setExperience('free')
    setManualStoryId(undefined)
    setOn(false)
    setPaused(false)
    setPedalDown(false)
    setTarget(spec.idleRpm)
    setLiveRpm(0)
    setRate(.01)
    setFuel(defaultFuel)
    setTiming(defaultTiming)
    setGear('1')
    setShifting(false)
    shiftState.current = { to: '1', elapsed: 1, duration: .92 }
    simulation.current = { angle: initialAngle, rpm: 0, sampleTime: 0 }
    setAngle(initialAngle)
    setPane('telemetry')
    setDialog(undefined)
    setHudHidden(false)
    setNavigation(defaultNavigation)
    cameraNavigation.current?.navigate(defaultNavigation)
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
        particles: Math.max(.85, options.particles),
        oilStage: 'all',
      })
      setPane('telemetry')
      if (!on || paused) {
        if (sound) enableSound()
        simulation.current.rpm = spec.idleRpm
        simulation.current.sampleTime = 0
        setLiveRpm(spec.idleRpm)
        setTarget(spec.idleRpm)
        setRate(.05)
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
    setExperience('story')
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
      particles: Math.max(.85, options.particles),
    })
    if (t.mode === 'injection' && (!on || paused)) inspectPulse(nextCylinder)
    if (t.mode === 'combustion' && (!on || paused)) inspectIgnition(nextCylinder, flameInspectionAge)
    if (t.mode === 'flow' && (!on || paused)) inspectOpening(nextCylinder)
    if (t.runEngine && (!on || paused)) {
      if (sound) enableSound()
      simulation.current.rpm = spec.idleRpm
      simulation.current.sampleTime = 0
      setLiveRpm(spec.idleRpm)
      if (t.didactic || t.stripHousing) setRate(.05)
      setOn(true)
      setPaused(false)
    }
  }

  function selectNavigation(mode: Navigation) {
    setNavigation(mode)
    cameraNavigation.current?.navigate(mode)
    if (mode === 'walk') stage.current?.querySelector('canvas')?.focus({ preventScroll: true })
  }

  function turnCamera(yaw: number, pitch: number) {
    cameraNavigation.current?.look(yaw, pitch)
    stage.current?.querySelector('canvas')?.focus({ preventScroll: true })
  }

  function showOverview() {
    endLesson()
    const detail = options.mode === 'isolated' || options.mode === 'injection' || options.mode === 'combustion'
    const mode = detail ? options.vehicleScope ? 'assembly' : 'cutaway' : options.mode
    change({ mode, vehicleView: 'overview', camera: defaultCamera(mode, options.vehicleScope), cameraRevision: options.cameraRevision + 1 })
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
  function findPart(kind: PartKind, cylinder = options.cylinder) {
    return parts.find(p => p.kind === kind && p.index === cylinder) ?? parts.find(p => p.kind === kind)
  }

  function present(part: PartInfo, phase: number, system?: VehicleSystem, pausedAtStep = false) {
    const cylinder = part.index === 1 || part.index === 2 || part.index === 3 ? part.index : options.cylinder
    const mode: Mode = system ? 'xray' : part.kind === 'injector' ? 'injection'
      : ['chamber','plug','intake','exhaust'].includes(part.kind) ? 'combustion' : 'cutaway'
    change({ selected: part.id, teaching: true, guideVisual: undefined, mode, cylinder, vehicleScope: !!system,
      vehicleView: system ?? 'overview', oilHighlight: system === 'lubrication',
      oilStage: part.kind === 'sump' ? 'suction' : 'all', camera: defaultCamera(mode, !!system),
      cameraRevision: options.cameraRevision + 1 })
    seek(wrap(firingAngle(cylinder) + phase, 720))
    if (!pausedAtStep) {
      setRate(.01)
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
    const phase = part.kind === 'injector' ? injection.start + injection.duration / 2
      : part.kind === 'plug' ? 721 - timing.advance : part.kind === 'intake' ? valveWindow('intake', timing).center
      : part.kind === 'exhaust' ? valveWindow('exhaust', timing).center : 60
    present(part, phase, part.kind === 'injector' ? undefined : group?.system)
  }

  function shiftGear(nextGear: GearId) {
    if (nextGear === shiftState.current.to && shiftState.current.elapsed >= shiftState.current.duration) return
    shiftState.current = { from: shiftState.current.to, to: nextGear, elapsed: 0, duration: .92 }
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
        transitionDuration: entering ? .9 : 0,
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
        particles: Math.max(.6, options.particles),
      })
      if (!sameGuide) setRate(.01)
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
    const clip = lesson === 'gearbox'
      ? gearboxClip(index, firingAngle(cylinder), oldPosition)
      : driveClip(index, timing, firingAngle(cylinder), oldPosition)
    const position = transitioning ? oldPosition : clip.start
    const entering = transitioning && Math.abs(position - clip.start) > .5
    const transitionDuration = transitioning ? .95 : 0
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
      shiftState.current = { to: drive.gear, elapsed: 1, duration: .92 }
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
      particles: Math.max(.65, options.particles),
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
    if (!sameGuide) setRate(.01)
    setTarget(spec.idleRpm)
    simulation.current.rpm = spec.idleRpm
    setLiveRpm(spec.idleRpm)
    setOn(true)
    setPaused(false)
    if (sound) enableSound()
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await stage.current?.requestFullscreen()
    } catch { setFullscreen(false) }
  }

  const effectiveTarget = revTarget(target, pedalDown)
  const engine = engineState(angle, timing)
  const statusLabel = !on ? 'Desligado' : paused ? 'Pausado' : 'Em funcionamento'
  const currentCylinder = engine.cylinders[options.cylinder - 1]
  const sinceIgnition = ignitionAge(currentCylinder.phase, timing)
  const sparking = sinceIgnition < sparkDuration
  const burning = sinceIgnition < burnDuration
  const activeStoryChapter = (manualStoryId && storyChapters.find(item => item.id === manualStoryId))
    ?? resolveStoryChapter(options, guide)
  const activeLevel = resolveExplorationLevel(options)
  const activeScale = levelMeta[activeLevel]
  const carLayers = options.layers ?? defaultCarLayers
  const activeLayersList = layerPeelOrder.filter(id => carLayers[id])
  const hiddenLayerLabels = layerPeelOrder.filter(id => !carLayers[id]).map(id => layerNames[id])

  return <div className="app-shell">
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-group">
          <span className="brand-mark" aria-hidden="true"><Box size={18} strokeWidth={1.7} /></span>
          <div className="brand-title">
            <div className="kicker"><i /> SANDERO 2018 <span /> BRASIL</div>
            <h1>RENAULT 1.0 <em>SCe</em></h1>
          </div>
          <dl className="hero-spec" aria-label="Especificações do motor">
            <div><dt>Código</dt><dd>B4D HS</dd></div>
            <div><dt>Cilindrada</dt><dd>999 <small>cm³</small></dd></div>
            <div><dt>Arquitetura</dt><dd>3 cil. <small>·</small> 12V</dd></div>
          </dl>
        </div>
        <nav aria-label="Ferramentas do simulador">
          <button type="button" className="top-button top-shortcuts" onClick={() => setDialog('shortcuts')} title="Atalhos de teclado (?)">
            <Keyboard size={16} /> <span>Atalhos</span>
          </button>
          <button type="button" className="top-button top-reset" onClick={resetAll} title="Voltar ao início de tudo">
            <RotateCcw size={15} /> <span>Reiniciar</span>
          </button>
          <button type="button" className="top-button" onClick={() => setDialog('reference')}>
            <CircleHelp size={16} /> <span>Ficha técnica</span>
          </button>
          <button type="button" className="top-button" onClick={() => setDialog('settings')}>
            <Settings2 size={16} /> <span>Ajustes</span>
          </button>
        </nav>
      </div>
    </header>

    <main>
      <div className="workspace">
        <div className="viewer">
          <div className="nav-header">
            <div className="experience-switch" role="group" aria-label="Modo de experiência">
              <button
                type="button"
                aria-pressed={experience === 'free'}
                onClick={() => switchExperience('free')}
              >
                <Compass size={15} /> Exploração livre
              </button>
              <button
                type="button"
                aria-pressed={experience === 'story'}
                onClick={() => switchExperience('story')}
              >
                <BookOpen size={15} /> Storytelling
              </button>
            </div>

            {experience === 'free' && !guide && (
              <div className="scale-switch" role="group" aria-label="Escala de visualização">
                <button type="button" data-level="car" aria-pressed={activeLevel === 'car'} onClick={() => selectLevel('car')}>
                  <Car size={14} /> <span>1 · Carro</span>
                </button>
                <button type="button" data-level="engine" aria-pressed={activeLevel === 'engine'} onClick={() => selectLevel('engine')}>
                  <Cpu size={14} /> <span>2 · Motor</span>
                </button>
                <button type="button" data-level="cylinder" aria-pressed={activeLevel === 'cylinder'} onClick={() => selectLevel('cylinder')}>
                  <Eye size={14} /> <span>3 · Cilindro</span>
                </button>
              </div>
            )}
          </div>

          {experience === 'free' && !guide && (
            <div className="subnav-bar" aria-label="Opções do nível atual">
              {activeLevel === 'car' && (
                <>
                  <div className="subnav-car-lead">
                    <label className="camera-select">
                      <select aria-label="Sistema do veículo" value={options.vehicleView}
                        onChange={event => setVehicleView(event.target.value as VehicleView)}>
                        <option value="overview">Visão geral</option>
                        {(Object.keys(vehicleSystems) as VehicleSystem[]).map(id => <option key={id} value={id}>{vehicleSystems[id].label}</option>)}
                      </select><ChevronDown size={14} />
                    </label>
                    <div className="system-chips" role="group" aria-label="Atalhos de sistemas do carro">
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
                  <div className="subnav-pills" role="group" aria-label="Estilo visual do carro">
                    {carStructureModes.map(id => {
                      const item = modes.find(m => m.id === id)!
                      const Icon = modeIconsById[id]
                      return (
                        <button type="button" key={id} data-mode={id} aria-pressed={options.mode === id} onClick={() => setMode(id)}>
                          <Icon size={14} /> <span>{item.label}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="subnav-extras">
                    {options.vehicleView === 'lubrication' && (
                      <label className="camera-select">
                        <select aria-label="Etapa da lubrificação" value={options.oilStage ?? 'all'} onChange={e => change({ oilStage: e.target.value as OilStage | 'all' })}>
                          <option value="all">Circuito completo</option>
                          {Object.entries(oilStages).map(([id, stage]) => <option key={id} value={id}>{stage.label}</option>)}
                        </select><ChevronDown size={14} />
                      </label>
                    )}
                    {['assembly', 'cutaway', 'xray'].includes(options.mode) && options.vehicleView !== 'lubrication' && (
                      <button type="button" className="secondary systems-toggle" aria-pressed={options.systemFlows !== false}
                        onClick={() => change({ systemFlows: options.systemFlows === false })}>
                        Fluxos 3D
                      </button>
                    )}
                    <button type="button" className="secondary systems-toggle" aria-pressed={Boolean(options.stripHousing)}
                      onClick={() => change({ stripHousing: !options.stripHousing })}>
                      Sem carcaça
                    </button>
                    {(!on || paused) && (
                      <button type="button" className="systems-run" onClick={() => on ? runOrPause() : power()}>
                        <Play size={13} /> {on ? 'Retomar fluxos' : 'Animar fluxos'}
                      </button>
                    )}
                  </div>
                  {options.vehicleView === 'lubrication' && ['assembly','cutaway','xray'].includes(options.mode) && (
                    <div className="oil-legend">
                      <strong>Circuito de óleo</strong>
                      <span>Azul · aspiração · Âmbar · pressão · Verde · retorno ao cárter</span>
                    </div>
                  )}
                </>
              )}

              {activeLevel === 'engine' && (
                <>
                  <div className="subnav-pills" role="group" aria-label="Vista do motor">
                    {structureModes.map(id => {
                      const item = modes.find(m => m.id === id)!
                      const Icon = modeIconsById[id]
                      return (
                        <button type="button" key={id} data-mode={id} aria-pressed={options.mode === id} onClick={() => setMode(id)}>
                          <Icon size={14} /> <span>{item.label}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="subnav-extras">
                    <button type="button" className="secondary systems-toggle" aria-pressed={Boolean(options.stripHousing)}
                      onClick={() => change({ stripHousing: !options.stripHousing })}>
                      Sem carcaça
                    </button>
                    <button type="button" className="secondary systems-toggle" aria-pressed={options.gasFuelFlows !== false}
                      onClick={() => change({ gasFuelFlows: options.gasFuelFlows === false })}>
                      Gases e combustível
                    </button>
                    {showsOil(options) && (
                      <button type="button" className="secondary systems-toggle" aria-pressed={!!options.oilHighlight}
                        onClick={() => change({ oilHighlight: !options.oilHighlight })}>
                        Destacar óleo
                      </button>
                    )}
                    {showsOil(options) && options.oilHighlight && (
                      <label className="camera-select">
                        <select aria-label="Etapa da lubrificação" value={options.oilStage ?? 'all'}
                          onChange={e => change({ oilStage: e.target.value as OilStage | 'all' })}>
                          <option value="all">Circuito completo</option>
                          {Object.entries(oilStages).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
                        </select><ChevronDown size={14} />
                      </label>
                    )}
                  </div>
                </>
              )}

              {activeLevel === 'cylinder' && (
                <>
                  <div className="subnav-pills" role="group" aria-label="Inspeção do cilindro">
                    <button type="button" data-mode="didactic" aria-pressed={Boolean(options.didactic)} onClick={() => !options.didactic && toggleDidacticView()}>
                      <Eye size={14} /> <span>Corte didático</span>
                    </button>
                    {cylinderModes.map(id => {
                      const item = modes.find(m => m.id === id)!
                      const Icon = modeIconsById[id]
                      return (
                        <button type="button" key={id} data-mode={id} aria-pressed={!options.didactic && options.mode === id} onClick={() => setMode(id)}>
                          <Icon size={14} /> <span>{item.label}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="subnav-extras">
                    {options.mode !== 'isolated' && (
                      <>
                        <button type="button" className="secondary systems-toggle" aria-pressed={Boolean(options.stripHousing)}
                          onClick={() => change({ stripHousing: !options.stripHousing })}>
                          Sem carcaça
                        </button>
                        <button type="button" className="secondary systems-toggle" aria-pressed={options.gasFuelFlows !== false}
                          onClick={() => change({ gasFuelFlows: options.gasFuelFlows === false })}>
                          Gases e combustível
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          <section ref={stage} className={`stage${guide ? ' guided' : ''}${hudHidden ? ' hud-hidden' : ''}`} data-testid="stage" data-state={status} data-mode={options.mode}
            data-scope={options.vehicleScope ? 'vehicle' : 'engine'} data-didactic={options.didactic ? 'true' : 'false'}
            data-housing={options.stripHousing ? 'stripped' : 'full'} data-gas-fuel-flows={options.gasFuelFlows === false ? 'hidden' : 'visible'}
            data-layers={activeLayersList.join(',')}
            data-level={activeLevel} data-experience={experience} data-hud={hudHidden ? 'hidden' : 'visible'} aria-label="Visualizador 3D">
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
                    : experience === 'story'
                      ? `Capítulo ${activeStoryChapter.number} · ${levelMeta[activeStoryChapter.level].scale}`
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
                  <select aria-label="Posição da câmera" value={options.camera} onChange={event => change({ camera: event.target.value as SceneOptions['camera'], cameraRevision: options.cameraRevision + 1 })}>
                    <option value="studio">Perspectiva</option>
                    <option value="front">Frontal</option>
                    <option value="top">Superior</option>
                    <option value="timing">Distribuição</option>
                    <option value="exhaust">Escape</option>
                    <option value="fuel">Detalhe do injetor</option>
                    <option value="chamber">Detalhe da câmara</option>
                    <option value="vehicle">Cofre e assoalho</option>
                    <option value="cockpit">Cockpit (Motorista)</option>
                  </select><ChevronDown size={13} />
                </label>
                <IconButton label="Rótulos 3D (L)" pressed={options.labels} onClick={() => change({ labels: !options.labels })}><Tags size={16} /></IconButton>
                <IconButton label="Modo foco · ocultar HUD (H)" pressed={hudHidden} onClick={() => setHudHidden(v => !v)}><EyeOff size={16} /></IconButton>
                <button type="button" className="camera-overview" onClick={showOverview}><RotateCcw size={15} /> Ver tudo</button>
                <IconButton label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}</IconButton>
              </div>
            </div>
            {status !== 'ready' && <div className="stage-empty" role="status">
              {status === 'loading' ? 'Preparando o motor 3D…' : status === 'lost' ? 'Aguardando a recuperação da sessão WebGL…' : 'WebGL 2 indisponível neste navegador.'}
            </div>}
            {!options.didactic && !guide && options.mode === 'flow' && <div className="mode-overlay combustion-note">
              <strong>Cilindro {options.cylinder} · {currentCylinder.stroke.name} · {Math.floor(currentCylinder.phase)}°</strong>
              <p>Você ouve só o cilindro {options.cylinder}. Em 0,01×, acompanhe a marca de cada som.</p>
              <p>Pistão {currentCylinder.phase % 360 < 180 ? 'descendo' : 'subindo'} · Escape {format(currentCylinder.exhaust * 1000, 2)} mm</p>
              <p>{options.vehicleScope ? 'Os pontos verdes percorrem o escapamento e saem pela ponteira. Velocidade ilustrativa.' : 'Dourado indica combustível, azul indica admissão e verde acompanha os gases saindo pelas válvulas.'}</p>
              <div className="inspection-actions">
                <button className="secondary" onClick={() => {
                  seek(wrap(firingAngle(options.cylinder) + injectionWindow(timing).start - 1, 720))
                  setTarget(spec.idleRpm)
                  simulation.current.rpm = spec.idleRpm
                  setLiveRpm(spec.idleRpm)
                  setRate(.01)
                  setOn(true)
                  setPaused(false)
                  if (sound) enableSound()
                }}>Reproduzir ciclo</button>
                <button className="secondary" onClick={() => { change({ vehicleScope: false, vehicleView: 'overview', camera: 'fuel' }); inspectPulse(options.cylinder) }}>Ver injeção</button>
                <button className="secondary" onClick={() => { change({ vehicleScope: false, vehicleView: 'overview', camera: 'chamber' }); inspectIgnition(options.cylinder, flameInspectionAge) }}>Queima</button>
                <button className="secondary" onClick={() => { change({ vehicleScope: false, vehicleView: 'overview', camera: 'exhaust' }); inspectOpening(options.cylinder) }}>Ver abertura</button>
                <button className="secondary" onClick={() => { change({ vehicleScope: true, vehicleView: 'exhaust', camera: 'vehicle' }); if (!on || paused) seek(wrap(firingAngle(options.cylinder) + valveWindow('exhaust', timing).open + 420, 720)) }}>Até a ponteira</button>
                <button className="secondary" onClick={() => { change({ vehicleScope: true }); setVehicleView('lubrication') }}>Ver lubrificação</button>
              </div>
            </div>}
            {!options.didactic && !guide && options.mode === 'combustion' && <div className="mode-overlay combustion-note" style={{ '--phase': burning ? '#ffad54' : currentCylinder.stroke.color } as CSSProperties}>
              <strong>Cilindro {options.cylinder} · {sparking ? 'Centelha' : burning ? 'Frente de chama' : currentCylinder.stroke.name}</strong>
              <p>{sparking ? 'A vela acende a mistura comprimida.' : burning ? 'A chama se espalha a partir da vela.' : currentCylinder.stroke.help}</p>
              <div className="inspection-actions">
                <button type="button" className="secondary" onClick={() => inspectIgnition(options.cylinder, 1)}>Ver centelha</button>
                <button type="button" className="secondary" onClick={() => inspectIgnition(options.cylinder, flameInspectionAge)}>Ver chama</button>
                <button className="secondary" onClick={() => setMode('flow')}>Ver escape</button>
              </div>
            </div>}
            {!options.didactic && !guide && options.mode === 'injection' && <div className="mode-overlay injection-note" style={{ '--phase': fuelTint } as CSSProperties}>
              <strong>Injetor {options.cylinder} · {injectionPulse(currentCylinder.phase, timing) > 0 ? 'Pulverizando' : 'Fechado'}</strong>
              <p>{mixtureInflow(currentCylinder.phase, currentCylinder.intake, timing) > .01
                ? 'Mistura entrando no cilindro pelas válvulas de admissão.'
                : 'O jato dourado pulveriza combustível no duto, antes das válvulas.'}</p>
              <div className="inspection-actions">
                <button type="button" className="secondary" onClick={() => inspectPulse(options.cylinder)}>Congelar jato</button>
                <button type="button" className="secondary" onClick={() => seek(wrap(firingAngle(options.cylinder) + valveWindow('intake', timing).center, 720))}>Ver mistura entrar</button>
              </div>
            </div>}
            {!options.didactic && !guide && options.mode === 'exploded' && <div className="mode-overlay"><Range label="Desmontagem" value={options.explosion * 100} max={100} display={`${Math.round(options.explosion * 100)}%`} onChange={value => change({ explosion: value / 100 })} compact /></div>}
            {!options.didactic && !guide && options.mode === 'xray' && <div className="mode-overlay"><Range label="Transparência" value={Math.round((1 - options.opacity) * 100)} min={5} max={95} display={`${Math.round((1 - options.opacity) * 100)}%`} onChange={value => change({ opacity: 1 - value / 100 })} compact /></div>}
            <div className="stage-foot">
              <div className="camera-dock">
                <div className="camera-modes" role="group" aria-label="Navegação da câmera">
                  {(Object.keys(navigationModes) as Navigation[]).map(mode =>
                    <button key={mode} type="button" aria-pressed={navigation === mode} onClick={() => selectNavigation(mode)}>{navigationModes[mode]}</button>
                  )}
                  <button type="button" className="focus-selection" onClick={() => cameraNavigation.current?.focusSelected()} title="Enquadrar peça selecionada"><Crosshair size={14} /> Focar peça</button>
                </div>
                <span className="navigation-hint"><Mouse size={14} /> {navigation === 'walk'
                  ? 'Arraste para girar · Setas para olhar · WASD para voar · Q/E na vertical da tela'
                  : 'Arraste para girar · Q/E para mover na vertical da tela'}</span>
              </div>
              <div className="camera-arrows" role="group" aria-label="Girar a câmera">
                <IconButton label="Olhar para a esquerda" onClick={() => turnCamera(.16, 0)}><ArrowLeft size={16} /></IconButton>
                <IconButton label="Olhar para cima" onClick={() => turnCamera(0, .16)}><ArrowUp size={16} /></IconButton>
                <IconButton label="Olhar para baixo" onClick={() => turnCamera(0, -.16)}><ArrowDown size={16} /></IconButton>
                <IconButton label="Olhar para a direita" onClick={() => turnCamera(-.16, 0)}><ArrowRight size={16} /></IconButton>
              </div>
              <span className="axis" aria-hidden="true"><i /><i /><i /><b>X</b><b>Y</b><b>Z</b></span>
            </div>
          </section>
          {options.didactic && !guide && (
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
              onClose={() => change({ didactic: false, oilHighlight: false, camera: 'studio', cameraRevision: options.cameraRevision + 1 })}
            />
          )}
          {!options.didactic && options.vehicleScope && options.vehicleView === 'drivetrain' && !guide && (
            <GearboxControl
              gear={gear}
              shifting={shifting}
              rpm={on && !paused ? liveRpm : target}
              fuel={fuel}
              isolateActive={Boolean(options.gearboxIsolateActive)}
              hideCase={Boolean(options.gearboxHideCase)}
              slowMo={on && !paused && rate <= .05}
              onShift={shiftGear}
              onToggleIsolate={() => change({
                gearboxIsolateActive: !options.gearboxIsolateActive,
                ...(!options.gearboxIsolateActive ? { mode: 'xray' as const } : {}),
              })}
              onToggleHideCase={() => change({ gearboxHideCase: !options.gearboxHideCase })}
              onToggleSlowMo={() => {
                if (on && !paused && rate <= .05) {
                  setRate(.25)
                } else {
                  if (sound) enableSound()
                  simulation.current.rpm = spec.idleRpm
                  simulation.current.sampleTime = 0
                  setLiveRpm(spec.idleRpm)
                  setTarget(spec.idleRpm)
                  setRate(.01)
                  setOn(true)
                  setPaused(false)
                }
              }}
              onFocusGearbox={() => change({ camera: 'vehicle', cameraRevision: options.cameraRevision + 1 })}
              onOpenGuide={() => visit('gearbox', 0, true)}
            />
          )}
          {!options.didactic && options.vehicleScope && options.vehicleView === 'exterior' && !guide && (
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
                setPane('parts')
                requestAnimationFrame(() => cameraNavigation.current?.focusSelected())
              }}
            />
          )}
          {!options.didactic && options.vehicleScope && options.vehicleView === 'brakes' && !guide && (
            <BrakesControl
              brakeLevel={options.brakeLevel ?? 0.45}
              brakeAbs={options.brakeAbs ?? true}
              onBrakeLevel={brakeLevel => change({ brakeLevel })}
              onToggleAbs={() => change({ brakeAbs: !(options.brakeAbs ?? true) })}
              onFocusPart={partId => {
                change({ selected: partId })
                setPane('parts')
                requestAnimationFrame(() => cameraNavigation.current?.focusSelected())
              }}
            />
          )}
          {!options.didactic && options.vehicleScope && options.vehicleView === 'chassis' && !guide && (
            <SuspensionSteeringControl
              steerDeg={options.steerDeg ?? 0}
              suspensionBump={Boolean(options.suspensionBump)}
              onSteer={steerDeg => change({ steerDeg })}
              onToggleBump={() => change({ suspensionBump: !options.suspensionBump })}
              onFocusPart={partId => {
                change({ selected: partId })
                setPane('parts')
                requestAnimationFrame(() => cameraNavigation.current?.focusSelected())
              }}
            />
          )}
          {!options.didactic && options.vehicleScope && options.vehicleView === 'washer' && !guide && (
            <WasherControl
              command={options.washerCommand ?? 'front'}
              fault={options.washerFault ?? 'none'}
              angle={angle}
              onCommand={washerCommand => change({ washerCommand })}
              onFault={washerFault => change({ washerFault })}
              onFocusPart={partId => {
                change({ selected: partId })
                setPane('parts')
                requestAnimationFrame(() => cameraNavigation.current?.focusSelected())
              }}
            />
          )}
          {!guide && experience === 'story' ? (
            <StoryNav
              chapter={activeStoryChapter}
              fuel={fuel}
              onSelectChapter={selectStoryChapter}
              onOpenGuide={lesson => visit(lesson, 0, true)}
              onSwitchToFree={() => switchExperience('free')}
            />
          ) : (
            <section className={`lesson-panel${guide ? ' is-guided' : ''}`} aria-label="Aprender com o motor">
              {guide && step && activePart ? (
                <div className="guide-shell">
                  <div className="guide-head">
                    <div className="guide-identity">
                      <span className="guide-name">{lessonMeta[guide.lesson].title}</span>
                      <span className="guide-counter">Etapa {guide.index + 1} de {lessonSteps.length}</span>
                      <span className="guide-state" data-transitioning={inTransition ? 'true' : 'false'}>
                        {inTransition ? 'Em transição' : 'Repetindo etapa'}
                      </span>
                    </div>
                    <div className="guide-utilities">
                      <button type="button" className="guide-switch" onClick={() => visit(guide.lesson === 'cycle' ? 'drive' : guide.lesson === 'drive' ? 'gearbox' : 'drive', 0, true)}>
                        {guide.lesson === 'cycle' ? 'Da partida ao movimento' : guide.lesson === 'drive' ? 'Câmbio e marchas' : 'Da partida ao movimento'}
                      </button>
                      <button type="button" className="secondary guide-utility" onClick={() => visit(guide.lesson, 0, true)}>
                        <RotateCcw size={14} /> Voltar ao início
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
                            <><span>{step.drive.source}</span><b aria-hidden="true">→</b><strong>{step.drive.pathLabel}</strong><b aria-hidden="true">→</b><span>{step.drive.responder}</span></>
                          ) : (
                            <><span>{connections[activePart.kind][0]}</span><b aria-hidden="true">→</b><strong>{activePart.name}</strong><b aria-hidden="true">→</b><span>{connections[activePart.kind][1]}</span></>
                          )}
                        </div>
                      </div>
                      <div className="guide-controls">
                        <button type="button" className="secondary" disabled={guide.index === 0} onClick={() => visit(guide.lesson, guide.index - 1)}>
                          <ChevronLeft size={15} /> Anterior
                        </button>
                        <button type="button" className="secondary" onClick={() => visit(guide.lesson, guide.index, true)}>
                          <RefreshCw size={14} /> Repetir etapa
                        </button>
                        <button type="button" className="guide-primary" disabled={guide.index === lessonSteps.length - 1} onClick={() => visit(guide.lesson, guide.index + 1)}>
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
              ) : (
                <>
                  <div className="lesson-actions">
                    <strong>Aprender com o motor</strong>
                    <button type="button" className="secondary" disabled={!parts.length} onClick={() => visit('cycle', 0, true)}>Ciclo de um cilindro</button>
                    <button type="button" className="secondary" disabled={!parts.length} onClick={() => visit('drive', 0, true)}>Da partida ao movimento</button>
                    <button type="button" className="secondary" disabled={!parts.length} onClick={() => visit('gearbox', 0, true)}>Câmbio e marchas</button>
                    {options.teaching && <button type="button" className="secondary" onClick={endLesson}>Sair da demonstração</button>}
                  </div>
                  {options.teaching && activePart && <div className="lesson-detail">
                    <strong>{activePart.name}</strong>
                    <p>{activePart.role}</p>
                    {family && <p>{family.explanation}</p>}
                    <div className="functional-path" aria-label="Relação funcional">
                      <span>{connections[activePart.kind][0]}</span><b aria-hidden="true">→</b><strong>{activePart.name}</strong><b aria-hidden="true">→</b><span>{connections[activePart.kind][1]}</span>
                    </div>
                    {['battery','starter','powerLines','alternator'].includes(activePart.kind) && <small>{activePart.kind === 'alternator'
                      ? 'Recarga · alternador → positivo da bateria. Retorno pelo negativo e massa.'
                      : 'Partida · positivo da bateria → arranque → massa do motor → negativo da bateria.'} Pontos mostram a corrente convencional. Retorno pela estrutura esquemático.</small>}
                    <LessonDetail kind={activePart.kind} family={family?.title} cylinder={currentCylinder} angle={angle} disengaged={false} />
                    <div className="lesson-actions">{family?.parts.filter(k => k !== activePart.kind).map(kind => {
                      const related = findPart(kind)
                      return related && <button type="button" className="secondary" key={kind} onClick={() => demonstrate(related)}>{related.name}</button>
                    })}</div>
                  </div>}
                </>
              )}
            </section>
          )}
          <section className="transport" aria-label="Controles de simulação">
            <div className="transport-actions">
              <button className={`power ${on ? 'online' : ''}`} onClick={power}><Power size={17} /> {on ? 'Desligar' : 'Ligar motor'}</button>
              <IconButton label={paused ? 'Retomar simulação' : 'Pausar simulação'} onClick={runOrPause}>{paused ? <Play size={17} /> : <Pause size={17} />}</IconButton>
              <IconButton label={sound ? 'Silenciar áudio sintético' : 'Ativar áudio sintético'} pressed={sound} onClick={toggleSound}>{sound ? <Volume2 size={17} /> : <VolumeX size={17} />}</IconButton>
            </div>
            <div className={`transport-sliders${on ? ' is-running' : ''}`}>
              {on && <Range label="Volume do motor" value={volume * 100} max={100} display={`${Math.round(volume * 100)}%`} onChange={value => setVolume(value / 100)} compact />}
              <Range label="RPM alvo" value={pedalDown ? effectiveTarget : target} max={spec.rpmLimit}
                display={`${format(pedalDown ? effectiveTarget : target)} rpm`} onChange={value => { setPedalDown(false); setTarget(value) }} />
              <Range label="Ângulo manual" value={Math.floor(angle)} max={720} display={`${Math.floor(angle)}°`} onChange={value => { if (guide) endLesson(); seek(value) }} />
            </div>
            <label className="speed"><span>Velocidade</span>
              <span className="select-wrap"><select aria-label="Velocidade da animação" value={rate} onChange={event => setRate(+event.target.value)}>
                {playbackRates.map(r => <option key={r} value={r}>{String(r).replace('.', ',')}×</option>)}
              </select><ChevronDown size={14} /></span>
            </label>
            {on && (
              <Pedals available={on && !paused} held={pedalDown} hold={setPedalDown}
                tap={() => setTarget(value => Math.min(spec.rpmLimit, Math.max(spec.idleRpm, value) + 500))}
                release={() => { setPedalDown(false); setTarget(spec.idleRpm) }} />
            )}
          </section>
        </div>

        <aside className="dashboard" aria-label="Painel de inspeção">
          <div className="panel-tabs">
            <button aria-pressed={pane === 'telemetry'} onClick={() => setPane('telemetry')}><Activity size={16} /> Telemetria</button>
            <button aria-pressed={pane === 'parts'} onClick={() => setPane('parts')}><Box size={16} /> Peças</button>
          </div>
          <div className="panel-content">
            {pane === 'telemetry' ? <Telemetry rpm={liveRpm} engine={engine} angle={angle} timing={timing}
              cylinder={options.cylinder} onCylinder={selectCylinder} fuel={fuel} onFuel={setFuel} onCharts={() => setDialog('charts')} />
              : <Parts key={options.vehicleScope ? options.vehicleView : 'engine'}
                parts={systemKinds ? parts.filter(part => systemKinds.includes(part.kind)) : parts}
                selected={options.selected} onSelect={selected => { endLesson(); change({ selected }) }}
                isolate={() => setMode('isolated')} demonstrate={demonstrate}
                onFocus={() => cameraNavigation.current?.focusSelected()} />}
          </div>
          <div className="panel-footer"><i className={on && !paused ? 'live' : ''} /> {statusLabel}</div>
        </aside>
      </div>

      <footer className="footnote"><span>Modelo 3D educacional</span><span>Ciclo Otto de quatro tempos <b>·</b> Ignição 1–2–3</span></footer>
    </main>

    {dialog === 'charts' && <Dialog title="Gráficos da simulação" close={() => setDialog(undefined)}>
      <Charts fuel={fuel} rpm={liveRpm} cylinder={options.cylinder} angle={angle} timing={timing} />
    </Dialog>}
    {dialog === 'reference' && <Dialog title="Ficha técnica" close={() => setDialog(undefined)}>
      <div className="reference">
        <p>Renault Sandero 2018 brasileiro · B4D HS (B4D 401) · BR10DE HighSpec Flex Fuel X52</p>
        <dl className="readouts">
          <div><dt>Diâmetro × curso</dt><dd>71 × 84,1 mm</dd></div>
          <div><dt>Taxa de compressão</dt><dd>12:1 (B4D HS)</dd></div>
          <div><dt>Potência de catálogo</dt><dd>{spec.ethanol.powerCv} / {spec.gasoline.powerCv} cv a {format(spec.peakPowerRpm)} rpm</dd></div>
          <div><dt>Torque máximo</dt><dd>10,5 / 10,2 kgfm a 3.500 rpm</dd></div>
          <div><dt>Distribuição</dt><dd>DOHC, 12V, corrente, dupla fase variável</dd></div>
          <div><dt>Câmbio</dt><dd>Manual JH3 · 5 marchas (4,09 / 2,24 / 1,39 / 1,03 / 0,82 · Ré 3,53) · dif. 4,93:1</dd></div>
          <div><dt>Dimensões (C × L × A)</dt><dd>4.060 × 1.733 × 1.536 mm · entre-eixos 2.590 mm</dd></div>
          <div><dt>Freios</dt><dd>Discos ventilados 258 mm (D) / Tambores 203 mm (T) · ABS + EBD</dd></div>
          <div><dt>Direção</dt><dd>Eletro-hidráulica · diâmetro de giro 10,6 m</dd></div>
          <div><dt>Suspensão</dt><dd>McPherson (D) · Eixo de torção (T) · pneus 185/65 R15</dd></div>
        </dl>
        <p>Valores de etanol e gasolina, respectivamente. O gráfico segue o catálogo brasileiro a {format(spec.peakPowerRpm)} rpm. O manual de 2018 lista {format(spec.manualPowerRpm)} rpm e registra avanço inicial de {spec.initialTiming}° ± 2°.</p>
        <p>Os ângulos das válvulas, a pressão e as curvas fora dos picos são aproximações didáticas.</p>
        <p>O coletor de escape integra o cabeçote, com o catalisador fixado à saída comum. O óleo troca calor com o líquido de arrefecimento.</p>
      </div>
    </Dialog>}
    {dialog === 'shortcuts' && <Dialog title="Atalhos e navegação 3D" close={() => setDialog(undefined)}>
      <div className="shortcuts-grid">
        <section>
          <h3>Simulação e visualização</h3>
          <dl className="shortcut-list">
            <div><dt><kbd>Espaço</kbd></dt><dd>Ligar, pausar ou retomar motor</dd></div>
            <div><dt><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></dt><dd>Alternar escala (Carro · Motor · Cilindro)</dd></div>
            <div><dt><kbd>L</kbd></dt><dd>Mostrar ou ocultar Rótulos 3D</dd></div>
            <div><dt><kbd>H</kbd></dt><dd>Modo foco (ocultar/mostrar HUD na cena)</dd></div>
            <div><dt><kbd>R</kbd></dt><dd>Enquadrar tudo (Ver tudo)</dd></div>
            <div><dt><kbd>M</kbd></dt><dd>Silenciar ou ativar áudio sintético</dd></div>
            <div><dt><kbd>?</kbd></dt><dd>Abrir ou fechar esta tela de atalhos</dd></div>
            <div><dt><kbd>Esc</kbd></dt><dd>Sair do guia ou restaurar HUD</dd></div>
          </dl>
        </section>
        <section>
          <h3>Câmera e inspeção 3D</h3>
          <dl className="shortcut-list">
            <div><dt><kbd>Arrastar</kbd></dt><dd>Girar câmera ao redor do modelo</dd></div>
            <div><dt><kbd>Scroll</kbd></dt><dd>Aproximar ou afastar no cursor</dd></div>
            <div><dt><kbd>Clique</kbd></dt><dd>Selecionar e abrir ficha da peça</dd></div>
            <div><dt><kbd>Duplo clique</kbd></dt><dd>Enquadrar peça sob o cursor</dd></div>
            <div><dt><kbd>F</kbd></dt><dd>Focar peça selecionada</dd></div>
            <div><dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Voar com a câmera (modo Drone)</dd></div>
            <div><dt><kbd>Q</kbd> / <kbd>E</kbd></dt><dd>Subir ou descer na vertical da tela</dd></div>
            <div><dt><kbd>Setas</kbd></dt><dd>Olhar para os lados, cima e baixo</dd></div>
          </dl>
        </section>
      </div>
    </Dialog>}
    {dialog === 'settings' && <Dialog title="Ajustes" close={() => setDialog(undefined)}>
      <div className="setting-grid">
        <section>
          <h3>Sincronismo didático</h3>
          <Range label="Avanço de ignição" value={timing.advance} max={32} display={`${timing.advance}° APMS`} onChange={advance => adjust({ advance })} compact />
          <Range label="Fase de admissão" value={timing.intakePhase} min={-20} max={30} display={`${timing.intakePhase}°`} onChange={intakePhase => adjust({ intakePhase })} compact />
          <Range label="Fase de escape" value={timing.exhaustPhase} min={-20} max={30} display={`${timing.exhaustPhase}°`} onChange={exhaustPhase => adjust({ exhaustPhase })} compact />
          <Range label="Duração da abertura" value={timing.duration} min={180} max={246} display={`${timing.duration}°`} onChange={duration => adjust({ duration })} compact />
          <Range label="Abertura máxima" value={timing.lift * 1000} min={3} max={9} step={.5} display={`${format(timing.lift * 1000, 1)} mm`} onChange={lift => adjust({ lift: mm(lift) })} compact />
          <Range label="Comprimento da biela" value={Math.round(timing.rodLength * 10000) / 10}
            min={rodAdjustment.min} max={rodAdjustment.max} step={rodAdjustment.step}
            display={`${format(timing.rodLength * 1000, 1)} mm`} onChange={rodLength => adjust({ rodLength: mm(rodLength) })} compact />
          <p className="setting-note">Taxa geométrica calculada com esta biela <strong>{format(effectiveCompressionRatio(timing.rodLength), 2)}:1</strong></p>
          <button className="secondary" onClick={() => setTiming(defaultTiming)}><RotateCcw size={15} /> Restaurar sincronismo</button>
        </section>
        <section>
          <h3>Visualização e áudio</h3>
          <label className="setting-select">Combustível<span className="select-wrap"><select aria-label="Combustível" value={fuel} onChange={event => setFuel(event.target.value as Fuel)}><option value="gasoline">Gasolina</option><option value="ethanol">Etanol</option></select><ChevronDown size={14} /></span></label>
          <label className="setting-select">Qualidade<span className="select-wrap"><select aria-label="Qualidade gráfica" value={options.quality} onChange={event => change({ quality: event.target.value as SceneOptions['quality'] })}><option value="auto">Adaptativa</option><option value="high">Alta · AO e bloom</option><option value="low">Baixa</option></select><ChevronDown size={14} /></span></label>
          <Range label="Densidade de partículas" value={options.particles * 100} max={100} display={`${Math.round(options.particles * 100)}%`} onChange={value => change({ particles: value / 100 })} compact />
          <p className="setting-note">O som acompanha a animação. Em câmera lenta, ouça a vibração da queima perto do topo e, depois, o pulso da abertura do escape perto do fim da descida.</p>
        </section>
      </div>
    </Dialog>}
  </div>
}

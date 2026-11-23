import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  Activity, Aperture, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Box, ChevronDown, CircleHelp, Crosshair, Droplet, Flame, Layers3,
  Maximize, Minimize, Mouse, Network, Pause, Play, Power, RotateCcw, ScanLine, Settings2, Tags, Volume2, VolumeX,
} from 'lucide-react'
import { createSynth, type SoundCue } from '../audio/synth'
import { oilStages, type OilStage } from '../engine/components/lubrication'
import { fuelTint } from '../engine/components/fuel-layout'
import type { PartInfo, PartKind } from '../engine/components/catalog'
import { vehicleSystems, type VehicleSystem, type VehicleView } from '../engine/components/vehicle-systems'
import { acousticLoad, advanceRevs, revTarget } from '../engine/kinematics/revs'
import { effectiveCompressionRatio, engineState } from '../engine/kinematics/mechanism'
import { mm, rodAdjustment, specification as spec, wrap, type CylinderId } from '../engine/specifications/b4d'
import type { Fuel } from '../engine/telemetry/performance'
import { burnDuration, defaultTiming, firingAngle, ignitionAge, injectionPulse, injectionWindow, mixtureInflow, sparkDuration, valveWindow, type Timing } from '../engine/timing/cycle'
import { mountViewport } from '../scene/rendering/viewport'
import { showsOil, defaultNavigation, modes, type Mode, type Navigation, type SceneOptions } from '../scene/view'
import { format, IconButton, Range } from './controls/inputs'
import { Pedals } from './controls/Pedals'
import { Telemetry } from './dashboard/Telemetry'
import { Charts } from './panels/Charts'
import { Dialog } from './panels/Dialog'
import { advanceClip, cycleClip, type CycleClip } from '../engine/cycle-playback'
import { connections } from '../engine/connections'
import { families, stepsFor, type Lesson } from '../engine/lessons'
import { LessonDetail } from './panels/LessonDetail'
import { Parts } from './panels/Parts'

const modeIcons = [Box, Layers3, Aperture, ScanLine, Flame, Droplet, Activity, Crosshair]
const navigationModes = { walk: 'Drone', orbit: 'Girar' } as const
const playbackRates = [.01, .1, .25, .5, 1]
const flameInspectionAge = Math.round(burnDuration * 2 / 3)
const defaultCamera = (mode: Mode, vehicleScope: boolean): SceneOptions['camera'] =>
  mode === 'flow' ? 'exhaust' : mode === 'injection' ? 'fuel' : mode === 'combustion' ? 'chamber' : vehicleScope ? 'vehicle' : 'studio'
const initialOptions: SceneOptions = {
  mode: 'cutaway', opacity: .26, explosion: .7, selected: 'piston-2', cylinder: 1,
  labels: false, quality: 'auto', particles: .8, camera: 'studio', cameraRevision: 0,
  vehicleView: 'overview', vehicleScope: false,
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
  const [fuel, setFuel] = useState<Fuel>('ethanol')
  const [on, setOn] = useState(false)
  const [paused, setPaused] = useState(false)
  const [sound, setSound] = useState(true)
  const [volume, setVolume] = useState(.42)
  const [fullscreen, setFullscreen] = useState(false)
  const [navigation, setNavigation] = useState<Navigation>(defaultNavigation)
  const [pane, setPane] = useState<'telemetry' | 'parts'>('telemetry')
  const [dialog, setDialog] = useState<'settings' | 'charts' | 'reference'>()
  const [status, setStatus] = useState<'loading' | 'ready' | 'lost' | 'error'>('loading')
  const [parts, setParts] = useState<PartInfo[]>([])
  const stage = useRef<HTMLElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const cameraNavigation = useRef<Pick<ReturnType<typeof mountViewport>, 'look' | 'navigate' | 'focusSelected'> | undefined>(undefined)
  const cues = useRef<SoundCue[]>([])
  const [synth] = useState(createSynth)
  const simulation = useRef({ angle: initialAngle, rpm: 0, sampleTime: 0 })
  const playback = useRef<{ clip: CycleClip, entering: boolean } | undefined>(undefined)
  const current = useRef({ options, timing, on, paused, target, rate, sound, volume, pedalDown })
  current.current = { options, timing, on, paused, target, rate, sound, volume, pedalDown }
  const tint = modes.find(m => m.id === options.mode)!
  const system = options.vehicleView === 'overview' ? undefined : vehicleSystems[options.vehicleView]
  const systemKinds: readonly PartKind[] | undefined = options.vehicleScope ? system?.parts : undefined
  const [guide, setGuide] = useState<{ lesson: Lesson, index: number }>()
  const lessonSteps = guide ? stepsFor(guide.lesson, timing) : []
  const step = guide && lessonSteps[guide.index]
  const activePart = parts.find(p => p.id === options.selected)
  const family = families.find(f => activePart && f.parts.includes(activePart.kind))
  function endLesson() {
    playback.current = undefined
    setGuide(undefined)
    change({ teaching: false })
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
          setOptions(o => ({ ...o, teaching: false, selected: id }))
          setPane('parts')
        },
        status: setStatus,
        frame: () => {
          const { options, timing } = current.current
          return { state: engineState(simulation.current.angle, timing), timing, options }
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
      if (!on || paused || document.hidden) return
      const clock = simulation.current
      const rpmGoal = revTarget(target, pedalDown)
      const rpmBefore = clock.rpm
      let from = clock.angle
      clock.rpm = advanceRevs(rpmBefore, rpmGoal, dt)
      const segment = playback.current
      if (segment) {
        const frame = advanceClip(segment.clip, clock.angle, dt * rate / .01, segment.entering)
        clock.angle = frame.angle
        from = frame.from
        segment.entering = frame.entering
      } else clock.angle += 3 * (rpmBefore + clock.rpm) * rate * dt
      if (sound && volume > 0 && clock.angle > from) audio.play({
        rpm: clock.rpm, from, angle: clock.angle, frameTime: now, elapsed: dt,
        rate, timing, load: acousticLoad(clock.rpm, rpmGoal), volume,
        solo: segment || current.current.options.mode === 'flow' ? current.current.options.cylinder : undefined,
      }, current.current.options.mode === 'flow' ? cue => {
        cues.current = cues.current.filter(item => item.at > now - 1150)
        cues.current.push(cue)
      } : undefined)
      clock.sampleTime += dt
      if (clock.sampleTime >= 1 / 20) {
        setAngle(wrap(clock.angle, 720))
        setLiveRpm(Math.round(clock.rpm))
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

  function enableSound() {
    void synth.enable().catch(() => setSound(false))
  }

  function toggleSound() {
    setSound(!sound)
    if (sound) synth.silence()
    else enableSound()
  }
  function setMode(mode: Mode) {
    endLesson()
    change({ mode, camera: defaultCamera(mode, options.vehicleScope) })
    if (mode === 'flow') {
      change({ vehicleScope: false, vehicleView: 'overview', particles: Math.max(.6, options.particles) })
      setPane('telemetry')
      inspectOpening(options.cylinder)
    }
    if (mode === 'isolated') setPane('parts')
    if (mode === 'combustion' || mode === 'injection') setPane('telemetry')
    if (mode === 'injection' && (!on || paused)) inspectPulse(options.cylinder)
    if (mode === 'combustion' && (!on || paused)) inspectIgnition(options.cylinder, flameInspectionAge)
  }

  function toggleVehicleScope() {
    endLesson()
    const vehicleScope = !options.vehicleScope
    const mode = vehicleScope ? 'assembly' : options.mode
    change({ vehicleScope, mode, camera: defaultCamera(mode, vehicleScope), vehicleView: 'overview' })
    if (vehicleScope) setVehicleView('overview')
  }

  function setVehicleView(vehicleView: VehicleView) {
    endLesson()
    change({ vehicleView, ...(vehicleView === 'lubrication' ? { mode: 'xray' as const, camera: 'studio' as const, oilStage: 'all' as const } : {}), selected: vehicleView === 'overview' ? 'radiator' : vehicleSystems[vehicleView].parts[0] })
    setPane('parts')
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
    change({ selected: part.id, teaching: true, mode, cylinder, vehicleScope: !!system,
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
    const group = families.find(f => f.parts.includes(part.kind))
    const injection = injectionWindow(timing)
    const phase = part.kind === 'injector' ? injection.start + injection.duration / 2
      : part.kind === 'plug' ? 721 - timing.advance : part.kind === 'intake' ? valveWindow('intake', timing).center
      : part.kind === 'exhaust' ? valveWindow('exhaust', timing).center : 60
    present(part, phase, part.kind === 'injector' ? undefined : group?.system)
  }

  function visit(lesson: Lesson, index: number) {
    const next = stepsFor(lesson, timing)[index]
    const part = next && findPart(next.kind)
    if (!part) return
    const oldPosition = simulation.current.angle
    const transitioning = guide?.lesson === 'cycle' && lesson === 'cycle' && guide.index !== index
    playback.current = undefined
    setGuide({ lesson, index })
    if (lesson !== 'cycle') {
      present(part, next.phase, next.system, true)
      return
    }
    const cylinder = options.cylinder
    const clip = cycleClip(index, timing, firingAngle(cylinder), oldPosition)
    const position = transitioning ? oldPosition : clip.start
    seek(wrap(position, 720))
    simulation.current.angle = position
    playback.current = { clip, entering: transitioning && (position < clip.start || position > clip.end) }
    change({ selected: part.id, teaching: true, mode: 'flow', cylinder, vehicleScope: false,
      vehicleView: 'overview', camera: 'exhaust', particles: Math.max(.6, options.particles) })
    setRate(.01)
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

  return <>
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <span className="brand-mark"><Box size={19} strokeWidth={1.65} /></span>
          <span>Simulador <strong>SCe</strong></span>
        </div>
        <nav aria-label="Ferramentas do simulador">
          <button className="top-button" onClick={() => setDialog('reference')}><CircleHelp size={17} /> Ficha técnica</button>
          <button className="top-button" onClick={() => setDialog('settings')}><Settings2 size={17} /> Ajustes</button>
        </nav>
      </div>
    </header>

    <main>
      <div className="hero-heading">
        <div>
          <div className="kicker"><i /> SANDERO 2018 <span /> BRASIL</div>
          <h1>RENAULT 1.0 <em>SCe</em></h1>
        </div>
        <dl className="hero-spec" aria-label="Especificações do motor">
          <div><dt>Código</dt><dd>B4D HS</dd></div>
          <div><dt>Cilindrada</dt><dd>999 <small>cm³</small></dd></div>
          <div><dt>Arquitetura</dt><dd>3 cil. <small>·</small> 12V</dd></div>
        </dl>
      </div>

      <div className="workspace">
        <div className="viewer">
          <div className="mode-bar" aria-label="Modo de visualização">
            {modes.map(({ id, label }, i) => {
              const Icon = modeIcons[i]
              return <button type="button" data-mode={id} key={id} aria-pressed={options.mode === id} onClick={() => setMode(id)}><Icon size={16} /> <span>{label}</span></button>
            })}
            <button type="button" data-mode="systems" aria-pressed={options.vehicleScope} onClick={toggleVehicleScope}><Network size={16} /> <span>Sistemas</span></button>
          </div>
          {options.vehicleScope && <div className="systems-bar">
            <label className="camera-select">
              <select aria-label="Sistema do veículo" value={options.vehicleView}
                onChange={event => setVehicleView(event.target.value as VehicleView)}>
                <option value="overview">Visão geral</option>
                {(Object.keys(vehicleSystems) as VehicleSystem[]).map(id => <option key={id} value={id}>{vehicleSystems[id].label}</option>)}
              </select><ChevronDown size={14} />
            </label>
            {options.vehicleView === 'lubrication' && !options.oilHighlight && <label className="camera-select"><select aria-label="Etapa da lubrificação" value={options.oilStage ?? 'all'} onChange={e => change({ oilStage: e.target.value as OilStage | 'all' })}>
              <option value="all">Circuito completo</option>
              {Object.entries(oilStages).map(([id, stage]) => <option key={id} value={id}>{stage.label}</option>)}
            </select></label>}
            <span>{system?.route ?? 'Conjuntos do cofre ao assoalho · Geometria e roteamento aproximados'}</span>
            {options.vehicleScope && options.vehicleView === 'lubrication' && ['assembly','cutaway','xray'].includes(options.mode) && <div className="oil-legend">
              <strong>Circuito de óleo</strong><p>Azul · aspiração pelo pescador<br/>Âmbar · distribuição sob pressão<br/>Verde · retorno ao cárter por gravidade</p>
              <small>Galerias e velocidade ilustrativas. Ligue o motor para acompanhar o fluxo.</small>
            </div>}
          </div>}
          {showsOil(options) && <div className="oil-controls">
            <button type="button" className="secondary" aria-pressed={!!options.oilHighlight}
              onClick={() => change({ oilHighlight: !options.oilHighlight })}>Destacar óleo</button>
            {options.oilHighlight ? <label>Mostrar <select aria-label="Etapa da lubrificação" value={options.oilStage ?? 'all'}
              onChange={e => change({ oilStage: e.target.value as OilStage | 'all' })}>
              <option value="all">Circuito completo</option>
              {Object.entries(oilStages).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
            </select></label> : null}
            <span>Azul · cárter à bomba　 Âmbar · distribuição　 Verde · retorno</span>
          </div>}
          <section ref={stage} className="stage" data-testid="stage" data-state={status} data-mode={options.mode}
            data-scope={options.vehicleScope ? 'vehicle' : 'engine'} aria-label="Visualizador 3D">
            <div className="stage-grid" aria-hidden="true" />
            <div ref={labels} className="labels-layer" />
            <div className="stage-top">
              <div className="view-readout"><span>{tint.label}</span><small>{options.vehicleScope ? system?.label ?? 'Cofre e assoalho' : tint.detail}</small></div>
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
                  </select><ChevronDown size={13} />
                </label>
                <IconButton label="Rótulos 3D" pressed={options.labels} onClick={() => change({ labels: !options.labels })}><Tags size={16} /></IconButton>
                <button type="button" className="camera-overview" onClick={showOverview}><RotateCcw size={15} /> Ver tudo</button>
                <IconButton label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}</IconButton>
              </div>
            </div>
            {status !== 'ready' && <div className="stage-empty" role="status">
              {status === 'loading' ? 'Preparando o motor 3D…' : status === 'lost' ? 'Aguardando a recuperação da sessão WebGL…' : 'WebGL 2 indisponível neste navegador.'}
            </div>}
            {options.mode === 'flow' && guide?.lesson !== 'cycle' && <div className="mode-overlay combustion-note">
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
            {options.mode === 'combustion' && <div className="mode-overlay combustion-note" style={{ '--phase': burning ? '#ffad54' : currentCylinder.stroke.color } as CSSProperties}>
              <strong>Cilindro {options.cylinder} · {sparking ? 'Centelha' : burning ? 'Frente de chama' : currentCylinder.stroke.name}</strong>
              <p>{sparking ? 'A vela acende a mistura comprimida.' : burning ? 'A chama se espalha a partir da vela.' : currentCylinder.stroke.help}</p>
              <div className="inspection-actions">
                <button type="button" className="secondary" onClick={() => inspectIgnition(options.cylinder, 1)}>Ver centelha</button>
                <button type="button" className="secondary" onClick={() => inspectIgnition(options.cylinder, flameInspectionAge)}>Ver chama</button>
                <button className="secondary" onClick={() => setMode('flow')}>Ver escape</button>
              </div>
            </div>}
            {options.mode === 'injection' && <div className="mode-overlay injection-note" style={{ '--phase': fuelTint } as CSSProperties}>
              <strong>Injetor {options.cylinder} · {injectionPulse(currentCylinder.phase, timing) > 0 ? 'Pulverizando' : 'Fechado'}</strong>
              <p>{mixtureInflow(currentCylinder.phase, currentCylinder.intake, timing) > .01
                ? 'Mistura entrando no cilindro pelas válvulas de admissão.'
                : 'O jato dourado pulveriza combustível no duto, antes das válvulas.'}</p>
              <div className="inspection-actions">
                <button type="button" className="secondary" onClick={() => inspectPulse(options.cylinder)}>Congelar jato</button>
                <button type="button" className="secondary" onClick={() => seek(wrap(firingAngle(options.cylinder) + valveWindow('intake', timing).center, 720))}>Ver mistura entrar</button>
              </div>
            </div>}
            {options.mode === 'exploded' && <div className="mode-overlay"><Range label="Desmontagem" value={options.explosion * 100} max={100} display={`${Math.round(options.explosion * 100)}%`} onChange={value => change({ explosion: value / 100 })} compact /></div>}
            {options.mode === 'xray' && <div className="mode-overlay"><Range label="Transparência" value={Math.round((1 - options.opacity) * 100)} min={5} max={95} display={`${Math.round((1 - options.opacity) * 100)}%`} onChange={value => change({ opacity: 1 - value / 100 })} compact /></div>}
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
          <section className="lesson-panel" aria-label="Aprender com o motor">
            <div className="lesson-actions">
              <strong>Aprender com o motor</strong>
              <button className="secondary" disabled={!parts.length} onClick={() => visit('cycle', 0)}>Ciclo de um cilindro</button>
              <button className="secondary" disabled={!parts.length} onClick={() => visit('drive', 0)}>Da partida ao movimento</button>
              {options.teaching && <button className="secondary" onClick={endLesson}>Sair da demonstração</button>}
            </div>
            {options.teaching && activePart && <div className="lesson-detail">
              <strong>{step ? step.title : activePart.name}</strong>
              <p>{step ? step.text : activePart.role}</p>
              {!step && <p>{family?.explanation}</p>}
              <div className="functional-path" aria-label="Relação funcional">
                <span>{connections[activePart.kind][0]}</span><b aria-hidden="true">→</b><strong>{activePart.name}</strong><b aria-hidden="true">→</b><span>{connections[activePart.kind][1]}</span>
              </div>
              {['battery','starter','powerLines','alternator'].includes(activePart.kind) && <small>{activePart.kind === 'alternator'
                ? 'Recarga · alternador → positivo da bateria. Retorno pelo negativo e massa.'
                : 'Partida · positivo da bateria → arranque → massa do motor → negativo da bateria.'} Pontos mostram a corrente convencional. Retorno pela estrutura esquemático.</small>}
              <LessonDetail kind={activePart.kind} family={family?.title} cylinder={currentCylinder} angle={angle} disengaged={step?.title === 'Desacoplar'} />
              {guide && step ? <>
                <small>{guide.lesson === 'cycle' ? (playback.current?.entering ? 'Em transição' : 'Trecho em repetição') : step.system ? 'Percurso esquemático' : 'Posição calculada'} · {activePart.name}
                  {guide.lesson === 'cycle' && <> · Cilindro {options.cylinder} · {format(currentCylinder.phase, 1)}° · Escape {format(currentCylinder.exhaust * 1000, 2)} mm</>}</small>
                <div className="lesson-actions"><button className="secondary" disabled={guide.index === 0} onClick={() => visit(guide.lesson, guide.index - 1)}>Anterior</button>
                  <span>{guide.index + 1} / {lessonSteps.length}</span>
                  <button className="secondary" onClick={() => visit(guide.lesson, guide.index)}>Repetir etapa</button>
                  <button className="secondary" disabled={guide.index === lessonSteps.length - 1} onClick={() => visit(guide.lesson, guide.index + 1)}>Próximo</button>
                </div></> : <div className="lesson-actions">{family?.parts.filter(k => k !== activePart.kind).map(kind => {
                  const related = findPart(kind)
                  return related && <button className="secondary" key={kind} onClick={() => demonstrate(related)}>{related.name}</button>
                })}</div>}
            </div>}
          </section>
          <section className="transport" aria-label="Controles de simulação">
            <div className="transport-actions">
              <button className={`power ${on ? 'online' : ''}`} onClick={power}><Power size={17} /> {on ? 'Desligar' : 'Ligar motor'}</button>
              <IconButton label={paused ? 'Retomar simulação' : 'Pausar simulação'} onClick={runOrPause}>{paused ? <Play size={17} /> : <Pause size={17} />}</IconButton>
              <IconButton label={sound ? 'Silenciar áudio sintético' : 'Ativar áudio sintético'} pressed={sound} onClick={toggleSound}>{sound ? <Volume2 size={17} /> : <VolumeX size={17} />}</IconButton>
            </div>
            <div className="transport-sliders">
              <Range label="Volume do motor" value={volume * 100} max={100} display={`${Math.round(volume * 100)}%`} onChange={value => setVolume(value / 100)} compact />
              <Range label="RPM alvo" value={pedalDown ? effectiveTarget : target} max={spec.rpmLimit}
                display={`${format(pedalDown ? effectiveTarget : target)} rpm`} onChange={value => { setPedalDown(false); setTarget(value) }} />
              <Range label="Ângulo manual" value={Math.floor(angle)} max={720} display={`${Math.floor(angle)}°`} onChange={value => { if (guide) endLesson(); seek(value) }} />
            </div>
            <label className="speed"><span>Velocidade</span>
              <span className="select-wrap"><select aria-label="Velocidade da animação" value={rate} onChange={event => setRate(+event.target.value)}>
                {playbackRates.map(r => <option key={r} value={r}>{String(r).replace('.', ',')}×</option>)}
              </select><ChevronDown size={14} /></span>
            </label>
            <Pedals available={on && !paused} held={pedalDown} hold={setPedalDown}
              tap={() => setTarget(value => Math.min(spec.rpmLimit, Math.max(spec.idleRpm, value) + 500))}
              release={() => { setPedalDown(false); setTarget(spec.idleRpm) }} />
          </section>
        </div>

        <aside className="dashboard" aria-label="Painel de inspeção">
          <div className="panel-tabs">
            <button aria-pressed={pane === 'telemetry'} onClick={() => setPane('telemetry')}><Activity size={16} /> Telemetria</button>
            <button aria-pressed={pane === 'parts'} onClick={() => setPane('parts')}><Box size={16} /> Peças</button>
          </div>
          <div className="panel-content">
            {pane === 'telemetry' ? <Telemetry rpm={liveRpm} engine={engine} angle={angle} timing={timing}
              cylinder={options.cylinder} onCylinder={selectCylinder} fuel={fuel} onCharts={() => setDialog('charts')} />
              : <Parts key={options.vehicleScope ? options.vehicleView : 'engine'}
                parts={systemKinds ? parts.filter(part => systemKinds.includes(part.kind)) : parts}
                selected={options.selected} onSelect={selected => { endLesson(); change({ selected }) }}
                isolate={() => setMode('isolated')} demonstrate={demonstrate} />}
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
          <div><dt>Taxa de compressão</dt><dd>12:1</dd></div>
          <div><dt>Potência de catálogo</dt><dd>{spec.ethanol.powerCv} / {spec.gasoline.powerCv} cv a {format(spec.peakPowerRpm)} rpm</dd></div>
          <div><dt>Torque máximo</dt><dd>10,5 / 10,2 kgfm a 3.500 rpm</dd></div>
          <div><dt>Distribuição</dt><dd>DOHC, 12V, dupla fase variável</dd></div>
          <div><dt>Alimentação</dt><dd>Injeção multiponto sequencial</dd></div>
        </dl>
        <p>Valores de etanol e gasolina, respectivamente. O gráfico segue o catálogo brasileiro a {format(spec.peakPowerRpm)} rpm. O manual de 2018 lista {format(spec.manualPowerRpm)} rpm e registra avanço inicial de {spec.initialTiming}° ± 2°.</p>
        <p>Os ângulos das válvulas, a pressão e as curvas fora dos picos são aproximações didáticas.</p>
        <p>O coletor de escape integra o cabeçote, com o catalisador fixado à saída comum. O óleo troca calor com o líquido de arrefecimento.</p>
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
          <label className="setting-select">Combustível<span className="select-wrap"><select aria-label="Combustível" value={fuel} onChange={event => setFuel(event.target.value as Fuel)}><option value="ethanol">Etanol</option><option value="gasoline">Gasolina</option></select><ChevronDown size={14} /></span></label>
          <label className="setting-select">Qualidade<span className="select-wrap"><select aria-label="Qualidade gráfica" value={options.quality} onChange={event => change({ quality: event.target.value as SceneOptions['quality'] })}><option value="auto">Adaptativa</option><option value="high">Alta · AO e bloom</option><option value="low">Baixa</option></select><ChevronDown size={14} /></span></label>
          <Range label="Densidade de partículas" value={options.particles * 100} max={100} display={`${Math.round(options.particles * 100)}%`} onChange={value => change({ particles: value / 100 })} compact />
          <p className="setting-note">O som acompanha a animação. Em câmera lenta, ouça a vibração da queima perto do topo e, depois, o pulso da abertura do escape perto do fim da descida.</p>
        </section>
      </div>
    </Dialog>}
  </>
}

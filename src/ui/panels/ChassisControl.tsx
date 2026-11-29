import { Activity, Car, Compass, Crosshair, Disc, DoorOpen, Gauge, ShieldAlert } from 'lucide-react'
import { brakeKinematics, chassisSpec, steeringKinematics } from '../../engine/kinematics/chassis'
import { Range } from '../controls/inputs'

type ExteriorProps = {
  hoodOpen: boolean
  doorsOpen: boolean
  bootOpen: boolean
  steerDeg: number
  onToggleHood: () => void
  onToggleDoors: () => void
  onToggleBoot: () => void
  onSteer: (deg: number) => void
  onFocusPart: (partId: string) => void
}

export function ExteriorControl({
  hoodOpen,
  doorsOpen,
  bootOpen,
  steerDeg,
  onToggleHood,
  onToggleDoors,
  onToggleBoot,
  onSteer,
  onFocusPart,
}: ExteriorProps) {
  return (
    <section className="chassis-panel" aria-label="Aberturas e direção do Sandero 2018">
      <div className="chassis-head">
        <div>
          <span className="chassis-kicker">CARROCERIA ARTICULADA · COFRE E CABINE REAIS · SANDERO 2018</span>
          <strong>Abra o capô, as portas ou o porta-malas e esterce as rodas</strong>
        </div>
        <button type="button" className="secondary chassis-focus-btn" onClick={() => onFocusPart('carEngineBay')}>
          <Crosshair size={14} /> Focar cofre 3D
        </button>
      </div>
      <div className="chassis-actions">
        <button type="button" className="chassis-pill-btn" aria-pressed={hoodOpen} onClick={onToggleHood}>
          <Car size={14} /> {hoodOpen ? 'Fechar capô' : 'Abrir capô'}
        </button>
        <button type="button" className="chassis-pill-btn" aria-pressed={doorsOpen} onClick={onToggleDoors}>
          <DoorOpen size={14} /> {doorsOpen ? 'Fechar portas' : 'Abrir portas'}
        </button>
        <button type="button" className="chassis-pill-btn" aria-pressed={bootOpen} onClick={onToggleBoot}>
          <DoorOpen size={14} /> {bootOpen ? 'Fechar porta-malas' : 'Abrir porta-malas'}
        </button>
        <div className="chassis-inline-slider">
          <Range
            label="Esterçamento das rodas"
            value={steerDeg}
            min={-chassisSpec.maxWheelSteerDeg}
            max={chassisSpec.maxWheelSteerDeg}
            display={`${steerDeg > 0 ? '+' : ''}${Math.round(steerDeg)}°`}
            onChange={onSteer}
            compact
          />
        </div>
      </div>
    </section>
  )
}

type BrakesProps = {
  brakeLevel: number
  brakeAbs: boolean
  onBrakeLevel: (level: number) => void
  onToggleAbs: () => void
  onFocusPart: (partId: string) => void
}

export function BrakesControl({
  brakeLevel,
  brakeAbs,
  onBrakeLevel,
  onToggleAbs,
  onFocusPart,
}: BrakesProps) {
  const sim = brakeKinematics(brakeLevel, brakeAbs, 0.5)
  const presets = [
    { label: 'Solto', value: 0 },
    { label: 'Frenagem leve', value: 0.35 },
    { label: 'Frenagem forte', value: 0.72 },
    { label: 'Emergência (ABS)', value: 1 },
  ]

  return (
    <section className="chassis-panel" aria-label="Sistema de freios ABS e EBD">
      <div className="chassis-head">
        <div>
          <span className="chassis-kicker">FREIOS HIDRÁULICOS DUPLO CIRCUITO · BOSCH ABS + EBD · SANDERO 2018</span>
          <strong>{sim.statusLabel}</strong>
        </div>
        <button type="button" className="secondary chassis-focus-btn" onClick={() => onFocusPart('absModule')}>
          <Crosshair size={14} /> Focar módulo ABS
        </button>
      </div>

      <div className="chassis-actions">
        <div className="chassis-presets" role="group" aria-label="Intensidade do pedal de freio">
          {presets.map(p => (
            <button
              key={p.label}
              type="button"
              className="chassis-pill-btn"
              aria-pressed={Math.abs(brakeLevel - p.value) < 0.05}
              onClick={() => onBrakeLevel(p.value)}
            >
              <Disc size={14} /> {p.label}
            </button>
          ))}
        </div>
        <button type="button" className="chassis-pill-btn" aria-pressed={brakeAbs} onClick={onToggleAbs}>
          <ShieldAlert size={14} /> ABS / EBD {brakeAbs ? 'ativo' : 'desligado'}
        </button>
      </div>

      <div className="chassis-slider-row">
        <Range
          label="Pressão no pedal de freio"
          value={Math.round(brakeLevel * 100)}
          min={0}
          max={100}
          display={`${Math.round(brakeLevel * 100)}%`}
          onChange={v => onBrakeLevel(v / 100)}
          compact
        />
      </div>

      <dl className="chassis-metrics" aria-label="Telemetria do sistema de freios">
        <div>
          <dt><Gauge size={12} /> Cilindro mestre (DOT 4)</dt>
          <dd>{Math.round(sim.masterPressureBar)} bar</dd>
        </div>
        <div>
          <dt>Discos dianteiros (258 mm · 70%)</dt>
          <dd>{Math.round(sim.frontPressureBar)} bar · pinça fixa</dd>
        </div>
        <div>
          <dt>Tambores traseiros (203 mm · 30%)</dt>
          <dd>{Math.round(sim.rearPressureBar)} bar · EBD</dd>
        </div>
        <div>
          <dt>Modulação ABS</dt>
          <dd>{sim.absModulating ? 'Atuando (pulsos)' : brakeAbs ? 'Em prontidão' : 'Desativado'}</dd>
        </div>
      </dl>
    </section>
  )
}

type SuspensionSteeringProps = {
  steerDeg: number
  suspensionBump: boolean
  onSteer: (deg: number) => void
  onToggleBump: () => void
  onFocusPart: (partId: string) => void
}

export function SuspensionSteeringControl({
  steerDeg,
  suspensionBump,
  onSteer,
  onToggleBump,
  onFocusPart,
}: SuspensionSteeringProps) {
  const st = steeringKinematics(steerDeg)
  const presets = [
    { label: 'Esquerda (-32°)', deg: 32 },
    { label: 'Centro (0°)', deg: 0 },
    { label: 'Direita (+32°)', deg: -32 },
  ]

  return (
    <section className="chassis-panel" aria-label="Suspensão McPherson e direção eletro-hidráulica">
      <div className="chassis-head">
        <div>
          <span className="chassis-kicker">DIREÇÃO ELETRO-HIDRÁULICA (10,6 M) · MCPHERSON + EIXO DE TORÇÃO</span>
          <strong>{st.directionLabel}</strong>
        </div>
        <button type="button" className="secondary chassis-focus-btn" onClick={() => onFocusPart('steeringSystem')}>
          <Crosshair size={14} /> Focar cremalheira
        </button>
      </div>

      <div className="chassis-actions">
        <div className="chassis-presets" role="group" aria-label="Ângulo de direção">
          {presets.map(p => (
            <button
              key={p.label}
              type="button"
              className="chassis-pill-btn"
              aria-pressed={Math.abs(steerDeg - p.deg) < 1}
              onClick={() => onSteer(p.deg)}
            >
              <Compass size={14} /> {p.label}
            </button>
          ))}
        </div>
        <button type="button" className="chassis-pill-btn" aria-pressed={suspensionBump} onClick={onToggleBump}>
          <Activity size={14} /> {suspensionBump ? 'Parar teste de lombada' : 'Testar lombada / suspensão'}
        </button>
      </div>

      <div className="chassis-slider-row">
        <Range
          label="Volante / esterçamento"
          value={steerDeg}
          min={-chassisSpec.maxWheelSteerDeg}
          max={chassisSpec.maxWheelSteerDeg}
          display={`${steerDeg > 0 ? 'Esq ' : steerDeg < 0 ? 'Dir ' : ''}${Math.abs(Math.round(steerDeg))}°`}
          onChange={onSteer}
          compact
        />
      </div>

      <dl className="chassis-metrics" aria-label="Telemetria de direção e suspensão">
        <div>
          <dt>Eletrobomba assistida</dt>
          <dd>{Math.round(st.pumpAssistBar)} bar (12 V)</dd>
        </div>
        <div>
          <dt>Deslocamento cremalheira</dt>
          <dd>{(st.rackShiftX * 1000).toFixed(1)} mm</dd>
        </div>
        <div>
          <dt>Geometria Ackermann</dt>
          <dd>Esq {(st.leftWheelRad * 180 / Math.PI).toFixed(1)}° · Dir {(st.rightWheelRad * 180 / Math.PI).toFixed(1)}°</dd>
        </div>
        <div>
          <dt>Diâmetro de giro</dt>
          <dd>{Number.isFinite(st.turningRadiusM) ? `${(st.turningRadiusM * 2).toFixed(1)} m` : 'Reto (mín. 10,6 m)'}</dd>
        </div>
      </dl>
    </section>
  )
}

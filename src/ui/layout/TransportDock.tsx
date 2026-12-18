import { Gauge, Pause, Play, Power, Volume2, VolumeX } from 'lucide-react'
import { Range } from '../controls/inputs'

export type TransportDockProps = {
  running: boolean
  paused: boolean
  soundOn: boolean
  targetRpm: number
  manualAngleDeg: number
  speedScale: number
  minRpm?: number
  maxRpm?: number
  compact?: boolean
  statusText?: string
  onToggleRun: () => void
  onTogglePause: () => void
  onToggleSound: () => void
  onTargetRpm: (rpm: number) => void
  onManualAngle: (deg: number) => void
  onSpeedScale: (scale: number) => void
  onAccelerateStart?: () => void
  onAccelerateEnd?: () => void
  onDecelerateStart?: () => void
  onDecelerateEnd?: () => void
}

export function TransportDock({
  running,
  paused,
  soundOn,
  targetRpm,
  manualAngleDeg,
  speedScale,
  minRpm = 800,
  maxRpm = 6200,
  compact = false,
  statusText,
  onToggleRun,
  onTogglePause,
  onToggleSound,
  onTargetRpm,
  onManualAngle,
  onSpeedScale,
  onAccelerateStart,
  onAccelerateEnd,
  onDecelerateStart,
  onDecelerateEnd,
}: TransportDockProps) {
  if (compact && !running) {
    return (
      <div className="transport-dock is-compact" role="region" aria-label="Controle rápido do motor">
        <div className="transport-compact-info">
          <Gauge size={15} />
          <span>{statusText ?? 'Motor desligado · B4D HS 1.0 SCe em repouso'}</span>
        </div>
        <button
          type="button"
          className="transport-primary-btn"
          onClick={onToggleRun}
        >
          <Power size={15} />
          <span>Ligar motor</span>
        </button>
      </div>
    )
  }

  return (
    <div className={`transport-dock${running ? ' is-running' : ''}`} role="region" aria-label="Controles do motor">
      <div className="transport-buttons">
        <button
          type="button"
          className={`transport-primary-btn${running ? ' is-active' : ''}`}
          aria-pressed={running}
          onClick={onToggleRun}
        >
          <Power size={15} />
          <span>{running ? 'Desligar' : 'Ligar motor'}</span>
        </button>

        <button
          type="button"
          className="transport-icon-btn"
          aria-pressed={paused}
          disabled={!running}
          onClick={onTogglePause}
          title={paused ? 'Retomar animação' : 'Pausar animação'}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
          <span>{paused ? 'Retomar' : 'Pausar'}</span>
        </button>

        <button
          type="button"
          className="transport-icon-btn"
          aria-pressed={soundOn}
          onClick={onToggleSound}
          title={soundOn ? 'Silenciar áudio do motor' : 'Ativar áudio do motor'}
        >
          {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
          <span>Som</span>
        </button>

        {running && (onAccelerateStart || onDecelerateStart) && (
          <div className="transport-pedals" role="group" aria-label="Pedais">
            <button
              type="button"
              className="transport-pedal-btn is-accel"
              onPointerDown={onAccelerateStart}
              onPointerUp={onAccelerateEnd}
              onPointerLeave={onAccelerateEnd}
              onPointerCancel={onAccelerateEnd}
            >
              Acelerar
            </button>
            <button
              type="button"
              className="transport-pedal-btn is-brake"
              onPointerDown={onDecelerateStart}
              onPointerUp={onDecelerateEnd}
              onPointerLeave={onDecelerateEnd}
              onPointerCancel={onDecelerateEnd}
            >
              Desacelerar
            </button>
          </div>
        )}
      </div>

      <div className="transport-sliders">
        <Range
          label="RPM alvo"
          value={Math.round(targetRpm)}
          min={minRpm}
          max={maxRpm}
          step={50}
          display={`${Math.round(targetRpm)} rpm`}
          onChange={onTargetRpm}
          compact
        />
        <Range
          label="Ângulo manual"
          value={Math.round(manualAngleDeg)}
          min={0}
          max={720}
          step={1}
          display={`${Math.round(manualAngleDeg)}°`}
          onChange={onManualAngle}
          compact
        />
        <Range
          label="Velocidade"
          value={Math.round(speedScale * 100)}
          min={10}
          max={200}
          step={5}
          display={`${(speedScale).toFixed(2)}×`}
          onChange={v => onSpeedScale(v / 100)}
          compact
        />
      </div>
    </div>
  )
}

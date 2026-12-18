import { ChevronDown, ChevronUp, Droplet, Flame, Layers3, Wind, X } from 'lucide-react'
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { computeDidacticCutawayFrame, didacticInspectionPhases } from '../../engine/cutaway-visual'
import type { CylinderId } from '../../engine/specifications/b4d'
import { fuelLabels, type Fuel } from '../../engine/telemetry/performance'
import type { Timing } from '../../engine/timing/cycle'
import { format } from '../controls/inputs'

const OTTO_BANDS = [
  { id: 'intake', label: 'Admissão', range: '0–180°', start: 0, end: 180, color: '#38bdf8' },
  { id: 'compression', label: 'Compressão', range: '180–360°', start: 180, end: 360, color: '#f59e0b' },
  { id: 'combustion', label: 'Combustão', range: '360–540°', start: 360, end: 540, color: '#ef4444' },
  { id: 'exhaust', label: 'Escape', range: '540–720°', start: 540, end: 720, color: '#94a3b8' },
] as const

function clampCycleAngle(deg: number): number {
  if (!Number.isFinite(deg)) return 0
  return Math.max(0, Math.min(720, deg))
}

export function DidacticBar({
  angle,
  rpm,
  cylinder,
  timing,
  fuel,
  highlightOil,
  stripHousing,
  showGasFuelFlows,
  onToggleOil,
  onToggleHousing,
  onToggleGasFuelFlows,
  onInspectPhase,
  onScrubAngle,
  onClose,
}: {
  angle: number
  rpm: number
  cylinder: CylinderId
  timing: Timing
  fuel: Fuel
  highlightOil: boolean
  stripHousing: boolean
  showGasFuelFlows: boolean
  onToggleOil: () => void
  onToggleHousing: () => void
  onToggleGasFuelFlows: () => void
  onInspectPhase: (phase: number) => void
  onScrubAngle?: (deg: number) => void
  onClose: () => void
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [scrubbing, setScrubbing] = useState(false)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const snapshot = computeDidacticCutawayFrame(angle, cylinder, timing, fuel, rpm)
  const phases = didacticInspectionPhases(timing)
  const intakeMm = snapshot.cylinder.intake * 1000
  const exhaustMm = snapshot.cylinder.exhaust * 1000
  const maxLiftMm = Math.max(1, timing.lift * 1000)
  const normalizedAngle = ((snapshot.phase % 720) + 720) % 720
  const markerPercent = (normalizedAngle / 720) * 100

  const emitAngle = (deg: number) => {
    const next = clampCycleAngle(deg)
    if (onScrubAngle) {
      onScrubAngle(next)
    } else {
      onInspectPhase(next)
    }
  }

  const angleFromClientX = (clientX: number): number => {
    const el = trackRef.current
    if (!el) return normalizedAngle
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return normalizedAngle
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    return Math.round(ratio * 720)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setScrubbing(true)
    emitAngle(angleFromClientX(event.clientX))
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!scrubbing) return
    emitAngle(angleFromClientX(event.clientX))
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!scrubbing) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setScrubbing(false)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 30 : 5
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault()
      emitAngle((normalizedAngle + step) % 720)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault()
      emitAngle((normalizedAngle - step + 720) % 720)
    } else if (event.key === 'Home') {
      event.preventDefault()
      emitAngle(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      emitAngle(720)
    }
  }

  return (
    <section className={`didactic-bar${collapsed ? ' is-collapsed' : ''}`} aria-label="Corte didático 3D do cilindro">
      <div className="didactic-bar-head">
        <div className="didactic-phase-chip" style={{ '--phase': snapshot.cylinder.stroke.color } as CSSProperties}>
          <span className="didactic-dot" />
          <strong>Corte didático 3D · Cilindro {cylinder} · {snapshot.cylinder.stroke.name}</strong>
          <small>{Math.floor(snapshot.phase)}° · {format(snapshot.pressureBar, 1)} bar · {fuelLabels[fuel]}</small>
        </div>
        <div className="chassis-head-actions">
          <button
            type="button"
            className="secondary tray-collapse-btn"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(v => !v)}
          >
            {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{collapsed ? 'Expandir' : 'Recolher'}</span>
          </button>
          <button type="button" className="secondary didactic-exit" onClick={onClose}>
            <X size={14} /> Sair do corte didático
          </button>
        </div>
      </div>

      {!collapsed && <>
      <div className="didactic-scrubber">
        <div className="didactic-scrubber-head">
          <span>Ciclo Otto 4 tempos · arraste para inspecionar</span>
          <strong>{Math.round(normalizedAngle)}° / 720° · {snapshot.cylinder.stroke.name}</strong>
        </div>
        <div
          ref={trackRef}
          className={`didactic-scrubber-track${scrubbing ? ' is-scrubbing' : ''}`}
          role="slider"
          tabIndex={0}
          aria-label="Ângulo do ciclo Otto de 0 a 720 graus"
          aria-valuemin={0}
          aria-valuemax={720}
          aria-valuenow={Math.round(normalizedAngle)}
          aria-valuetext={`${Math.round(normalizedAngle)} graus, ${snapshot.cylinder.stroke.name}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          style={{
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '2px',
            height: '28px',
            borderRadius: '8px',
            overflow: 'visible',
            cursor: scrubbing ? 'grabbing' : 'grab',
            userSelect: 'none',
            touchAction: 'none',
          }}
        >
          {OTTO_BANDS.map(band => {
            const isCurrent = normalizedAngle >= band.start && normalizedAngle < band.end
            return (
              <div
                key={band.id}
                className="didactic-scrubber-band"
                data-active={isCurrent ? 'true' : 'false'}
                style={{
                  background: band.color,
                  opacity: isCurrent ? 0.92 : 0.36,
                  borderRadius: '5px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  fontWeight: isCurrent ? 700 : 500,
                  color: '#0b1120',
                  padding: '0 4px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  transition: 'opacity 120ms ease',
                }}
                title={`${band.label} (${band.range})`}
              >
                <span>{band.label}</span>
              </div>
            )
          })}
          <div
            className="didactic-scrubber-thumb"
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '-3px',
              bottom: '-3px',
              left: `${markerPercent}%`,
              width: '12px',
              transform: 'translateX(-50%)',
              borderRadius: '999px',
              background: '#f8fafc',
              border: '2px solid #0f172a',
              boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
              pointerEvents: 'none',
            }}
          />
        </div>
        <div
          className="didactic-scrubber-ticks"
          aria-hidden="true"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '10px',
            opacity: 0.72,
            marginTop: '3px',
          }}
        >
          <span>0° PMS</span>
          <span>180° PMI</span>
          <span>360° PMS</span>
          <span>540° PMI</span>
          <span>720° PMS</span>
        </div>
      </div>

      <div className="didactic-meters">
        <div className="didactic-meter" data-active={snapshot.intakeOpenRatio > 0.05 ? 'true' : 'false'}>
          <div className="didactic-meter-head">
            <span>Válvula de admissão</span>
            <strong>{format(intakeMm, 1)} mm</strong>
          </div>
          <div className="didactic-bar-track"><i className="intake" style={{ width: `${(intakeMm / maxLiftMm) * 100}%` }} /></div>
          <small>{snapshot.intakeStatus}</small>
        </div>

        <div className="didactic-meter" data-active={snapshot.exhaustOpenRatio > 0.05 ? 'true' : 'false'}>
          <div className="didactic-meter-head">
            <span>Válvula de escape</span>
            <strong>{format(exhaustMm, 1)} mm</strong>
          </div>
          <div className="didactic-bar-track"><i className="exhaust" style={{ width: `${(exhaustMm / maxLiftMm) * 100}%` }} /></div>
          <small>{snapshot.exhaustStatus}</small>
        </div>

        <div className="didactic-meter" data-active={highlightOil ? 'true' : 'false'}>
          <div className="didactic-meter-head">
            <span>Lubrificação 3D (óleo)</span>
            <strong>{highlightOil ? 'Em destaque' : 'Ativa'}</strong>
          </div>
          <div className="didactic-bar-track"><i className="oil" style={{ width: `${Math.round(snapshot.oilSplashEnergy * 100)}%` }} /></div>
          <small>{snapshot.lubricationStatus}</small>
        </div>
      </div>

      <div className="didactic-actions" role="group" aria-label="Momentos do corte didático 3D">
        <button type="button" className="secondary" onClick={() => onInspectPhase(phases.intakeFuel)}>
          <Wind size={13} /> Admissão + gasolina
        </button>
        <button type="button" className="secondary" onClick={() => onInspectPhase(phases.ignition)}>
          <Flame size={13} /> Centelha + queima
        </button>
        <button type="button" className="secondary" onClick={() => onInspectPhase(phases.exhaustSmoke)}>
          <Wind size={13} /> Escape + fumaça
        </button>
        <button
          type="button"
          className="secondary"
          aria-pressed={highlightOil}
          onClick={onToggleOil}
        >
          <Droplet size={13} /> Destacar lubrificação
        </button>
        <button
          type="button"
          className="secondary"
          aria-pressed={stripHousing}
          onClick={onToggleHousing}
        >
          <Layers3 size={13} /> Remover carcaça
        </button>
        <button
          type="button"
          className="secondary"
          aria-pressed={showGasFuelFlows}
          onClick={onToggleGasFuelFlows}
        >
          <Wind size={13} /> Gases e combustível
        </button>
      </div>
      </>}
    </section>
  )
}

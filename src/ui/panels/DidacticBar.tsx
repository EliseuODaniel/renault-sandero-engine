import { ChevronDown, ChevronUp, Droplet, Flame, Layers3, Wind, X } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { computeDidacticCutawayFrame, didacticInspectionPhases } from '../../engine/cutaway-visual'
import type { CylinderId } from '../../engine/specifications/b4d'
import { fuelLabels, type Fuel } from '../../engine/telemetry/performance'
import type { Timing } from '../../engine/timing/cycle'
import { format } from '../controls/inputs'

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
  onClose: () => void
}) {
  const [collapsed, setCollapsed] = useState(false)
  const snapshot = computeDidacticCutawayFrame(angle, cylinder, timing, fuel, rpm)
  const phases = didacticInspectionPhases(timing)
  const intakeMm = snapshot.cylinder.intake * 1000
  const exhaustMm = snapshot.cylinder.exhaust * 1000
  const maxLiftMm = Math.max(1, timing.lift * 1000)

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

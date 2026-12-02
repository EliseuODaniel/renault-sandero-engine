import { Activity, ChevronRight } from 'lucide-react'
import type { CSSProperties } from 'react'
import { chamberPressure } from '../../engine/combustion/pressure'
import type { EngineState } from '../../engine/kinematics/mechanism'
import { specification, type CylinderId } from '../../engine/specifications/b4d'
import { fuelLabels, performanceAt, type Fuel } from '../../engine/telemetry/performance'
import { strokes, type Timing } from '../../engine/timing/cycle'
import { format } from '../controls/inputs'

function Gauge({ rpm }: { rpm: number }) {
  return <div className="gauge">
    <div className="gauge-caption">Rotação do motor</div>
    <div className="rpm-line"><strong data-testid="effective-rpm">{format(rpm)}</strong><span>RPM</span></div>
    <div className="rpm-ticks" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) =>
        <i key={i} className={rpm > 0 && i < 36 * rpm / specification.rpmLimit ? 'active' : i > 31 ? 'redline' : ''} />)}
    </div>
    <div className="gauge-scale"><span>0</span><span>2.000</span><span>4.000</span><span>6.500</span></div>
  </div>
}

export function Telemetry({ rpm, engine, angle, cylinder, onCylinder, onCharts, fuel, onFuel, timing }: {
  rpm: number, engine: EngineState, angle: number, cylinder: CylinderId, onCylinder: (id: CylinderId) => void,
  onCharts: () => void, fuel: Fuel, onFuel?: (fuel: Fuel) => void, timing: Timing
}) {
  const t = performanceAt(rpm, fuel)
  const selected = engine.cylinders[cylinder - 1]
  return <>
    <Gauge rpm={rpm} />
    <section className="cylinder-section">
      <div className="panel-label"><h3>Ciclo por cilindro</h3><span>0–720°</span></div>
      {engine.cylinders.map(c => <button className="cylinder-card" key={c.id} onClick={() => onCylinder(c.id)}
        aria-pressed={c.id === cylinder} aria-label={`Cilindro ${c.id}`}>
        <span className="cylinder-number">{String(c.id).padStart(2, '0')}</span>
        <span className="cylinder-info">
          <span className="cylinder-name" style={{ '--phase': c.stroke.color } as CSSProperties}>{c.stroke.name}</span>
          <span className="phase-track" aria-hidden="true">
            {strokes.map((stroke, i) => <i key={stroke.name} style={{ background: stroke.color, opacity: Math.floor(c.phase / 180) === i ? 1 : .22 }} />)}
            <b style={{ left: `${c.phase / 7.2}%` }} />
          </span>
        </span>
        <span className="cylinder-metric">{format(c.drop * 1000, 1)}<small> mm</small></span>
      </button>)}
    </section>
    <dl className="readouts">
      <div>
        <dt>Combustível</dt>
        <dd className="fuel-value">
          <span data-testid="telemetry-fuel">{fuelLabels[fuel]}</span>
          {onFuel && (
            <button
              type="button"
              className="fuel-swap-btn"
              title={`Trocar para ${fuel === 'gasoline' ? 'Etanol (82 cv)' : 'Gasolina (79 cv)'}`}
              onClick={() => onFuel(fuel === 'gasoline' ? 'ethanol' : 'gasoline')}
            >
              {fuel === 'gasoline' ? '→ Etanol' : '→ Gasolina'}
            </button>
          )}
        </dd>
      </div>
      <div><dt>Virabrequim</dt><dd data-testid="telemetry-angle">{format(angle, 0)}°</dd></div>
      <div><dt>Avanço</dt><dd>{timing.advance}° APMS</dd></div>
      <div><dt>Ignições</dt><dd>{format(t.firingHz, 1)} Hz</dd></div>
      <div><dt>Vel. média do pistão</dt><dd>{format(t.meanSpeed, 2)} m/s</dd></div>
      <div><dt>Admissão / escape</dt><dd>{format(selected.intake * 1000, 1)} / {format(selected.exhaust * 1000, 1)} mm</dd></div>
      <div><dt>Pressão teórica</dt><dd>{format(chamberPressure(selected, timing), 1)} bar</dd></div>
      <div><dt>Potência a plena carga</dt><dd>{format(t.power, 1)} cv</dd></div>
      <div><dt>Torque a plena carga</dt><dd>{format(t.torque, 1)} N·m</dd></div>
    </dl>
    <p className="telemetry-note">Potência e torque estimados pela curva.</p>
    <button type="button" className="charts-button" onClick={onCharts}><Activity size={16} /> Gráficos da simulação <ChevronRight size={16} /></button>
  </>
}

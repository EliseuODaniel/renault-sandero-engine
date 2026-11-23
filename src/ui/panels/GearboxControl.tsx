import { ArrowLeftRight, BookOpen } from 'lucide-react'
import { finalDriveRatio, gears, transmissionMetrics, type GearId } from '../../engine/kinematics/transmission'
import { performanceAt, type Fuel } from '../../engine/telemetry/performance'
import { format } from '../controls/inputs'

type Props = {
  gear: GearId
  shifting: boolean
  rpm: number
  fuel: Fuel
  onShift: (gear: GearId) => void
  onOpenGuide: () => void
}

const topRow: readonly GearId[] = ['1', '3', '5']
const bottomRow: readonly GearId[] = ['2', '4', 'R']

export function GearboxControl({ gear, shifting, rpm, fuel, onShift, onOpenGuide }: Props) {
  const perf = performanceAt(rpm, fuel)
  const metrics = transmissionMetrics(gear, rpm, perf.torque)
  const isReverse = gear === 'R'
  const isNeutral = gear === 'N'

  return (
    <section className="gearbox-panel" aria-label="Câmbio manual JH3">
      <div className="gearbox-head">
        <div>
          <span className="gearbox-kicker">CÂMBIO MANUAL JH3 · 5 MARCHAS + RÉ</span>
          <strong>{metrics.gear.label}</strong>
        </div>
        <button type="button" className="secondary gearbox-guide-btn" onClick={onOpenGuide}>
          <BookOpen size={14} /> Guia: Câmbio e marchas
        </button>
      </div>

      <div className="gearbox-grid">
        <div className="h-shifter" role="group" aria-label="Seletor de marchas">
          <div className="h-row">
            {topRow.map(id => (
              <button key={id} type="button" className="gear-btn" aria-pressed={gear === id} onClick={() => onShift(id)}>
                <span>{id}ª</span>
                <small>{String(gears[id].ratio.toFixed(2)).replace('.', ',')}:1</small>
              </button>
            ))}
          </div>
          <div className="h-neutral-rail">
            <button type="button" className="gear-btn neutral" aria-pressed={gear === 'N'} onClick={() => onShift('N')}>
              <span>N · Ponto morto</span>
            </button>
          </div>
          <div className="h-row">
            {bottomRow.map(id => (
              <button
                key={id}
                type="button"
                className={`gear-btn${id === 'R' ? ' reverse' : ''}`}
                aria-pressed={gear === id}
                onClick={() => onShift(id)}
              >
                <span>{id === 'R' ? 'Ré' : `${id}ª`}</span>
                <small>{id === 'R' ? '-3,55:1' : `${String(gears[id].ratio.toFixed(2)).replace('.', ',')}:1`}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="gearbox-info">
          <p className="gearbox-summary">{metrics.gear.summary}</p>
          <p className="gearbox-detail">{metrics.gear.detail}</p>
          {isReverse && (
            <div className="reverse-callout">
              <ArrowLeftRight size={14} />
              <span><strong>Diferença da Ré:</strong> usa uma 3ª engrenagem intermediária de dentes retos sem sincronizador — 2 inversões de sentido fazem as rodas girarem para trás.</span>
            </div>
          )}
          <dl className="gearbox-metrics">
            <div>
              <dt>Relação total</dt>
              <dd>{isNeutral ? 'Desacoplada' : `${format(Math.abs(metrics.totalRatio), 2)}:1 (${format(finalDriveRatio, 2)} dif.)`}</dd>
            </div>
            <div>
              <dt>Sentido e rodas</dt>
              <dd data-direction={metrics.direction}>
                {shifting ? 'Trocando…' : isNeutral ? 'Paradas · 0 rpm' : `${isReverse ? '← Ré' : 'Frente →'} · ${format(Math.abs(metrics.wheelRpm), 0)} rpm`}
              </dd>
            </div>
            <div>
              <dt>Torque nas rodas</dt>
              <dd>{isNeutral ? '0 Nm' : `${format(metrics.wheelTorqueNm, 0)} Nm`}</dd>
            </div>
            <div>
              <dt>Velocidade ({format(rpm)} rpm)</dt>
              <dd>{isNeutral ? '0 km/h' : `${isReverse ? '-' : ''}${format(Math.abs(metrics.speedKmh), 1)} km/h`}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  )
}

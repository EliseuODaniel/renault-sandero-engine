import { ArrowLeftRight, BookOpen, ChevronDown, ChevronUp, Crosshair, Eye, Gauge, Layers3 } from 'lucide-react'
import { useState } from 'react'
import { finalDriveRatio, gears, transmissionMetrics, type GearId } from '../../engine/kinematics/transmission'
import { performanceAt, type Fuel } from '../../engine/telemetry/performance'
import { format } from '../controls/inputs'

type Props = {
  gear: GearId
  shifting: boolean
  rpm: number
  fuel: Fuel
  isolateActive: boolean
  hideCase: boolean
  slowMo: boolean
  onShift: (gear: GearId) => void
  onToggleIsolate: () => void
  onToggleHideCase: () => void
  onToggleSlowMo: () => void
  onFocusGearbox: () => void
  onOpenGuide: () => void
}

const topRow: readonly GearId[] = ['1', '3', '5']
const bottomRow: readonly GearId[] = ['2', '4', 'R']

export function GearboxControl({
  gear,
  shifting,
  rpm,
  fuel,
  isolateActive,
  hideCase,
  slowMo,
  onShift,
  onToggleIsolate,
  onToggleHideCase,
  onToggleSlowMo,
  onFocusGearbox,
  onOpenGuide,
}: Props) {
  const [collapsed, setCollapsed] = useState(false)
  const perf = performanceAt(rpm, fuel)
  const metrics = transmissionMetrics(gear, rpm, perf.torque)
  const isReverse = gear === 'R'
  const isNeutral = gear === 'N'
  const maxTeeth = 45

  return (
    <section className={`gearbox-panel${collapsed ? ' is-collapsed' : ''}`} aria-label="Câmbio manual JH3">
      <div className="gearbox-head">
        <div>
          <span className="gearbox-kicker">CÂMBIO MANUAL JH3 · ALAVANCA EM H CONECTADA · 5 MARCHAS + RÉ</span>
          <strong>{metrics.gear.label}</strong>
        </div>
        <div className="gearbox-head-actions">
          <button type="button" className="secondary gearbox-guide-btn" onClick={onFocusGearbox}>
            <Crosshair size={14} /> Focar câmbio
          </button>
          <button type="button" className="secondary gearbox-guide-btn" onClick={onOpenGuide}>
            <BookOpen size={14} /> Guia: Câmbio e marchas
          </button>
          <button
            type="button"
            className="secondary tray-collapse-btn"
            aria-expanded={!collapsed}
            title={collapsed ? 'Expandir painel do câmbio' : 'Recolher painel do câmbio'}
            onClick={() => setCollapsed(v => !v)}
          >
            {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{collapsed ? 'Expandir' : 'Recolher'}</span>
          </button>
        </div>
      </div>

      {!collapsed && <>

      <div className="gearbox-simplify-bar" role="group" aria-label="Simplificações didáticas do câmbio">
        <button
          type="button"
          className="secondary gearbox-filter-btn"
          aria-pressed={isolateActive}
          onClick={onToggleIsolate}
        >
          <Eye size={14} /> Só engrenagens da marcha
        </button>
        <button
          type="button"
          className="secondary gearbox-filter-btn"
          aria-pressed={hideCase}
          onClick={onToggleHideCase}
        >
          <Layers3 size={14} /> Sem carcaça do câmbio
        </button>
        <button
          type="button"
          className="secondary gearbox-filter-btn"
          aria-pressed={slowMo}
          onClick={onToggleSlowMo}
        >
          <Gauge size={14} /> Câmera lenta (ver dentes)
        </button>
      </div>

      <div className="gearbox-color-legend" aria-label="Legenda de cores das engrenagens 3D">
        <span><i className="gb-dot-drive" /> Motora (primário)</span>
        <span><i className="gb-dot-driven" /> Movida (secundário)</span>
        <span><i className="gb-dot-sleeve" /> Luva travada</span>
        <span><i className="gb-dot-rev" /> 3ª engrenagem da Ré</span>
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
                <small>{`${format(gears[id].ratio, 2)}:1`}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="gearbox-info">
          <p className="gearbox-summary">{metrics.gear.summary}</p>
          <p className="gearbox-detail">{metrics.gear.detail}</p>

          <div className="gearbox-flow-strip" aria-label="Caminho mecânico da marcha ativa">
            {isNeutral ? (
              <span>
                Alavanca em <strong>N</strong> → cabos centralizam as luvas → <strong>eixo primário gira (↻)</strong>, mas <strong>eixo secundário e rodas ficam parados</strong>.
              </span>
            ) : isReverse ? (
              <span>
                Alavanca na <strong>Ré</strong> → garfo desliza a <strong>3ª engrenagem</strong> → Primário ({metrics.gear.inputTeeth}d ↻) → <strong>Intermediária ({metrics.gear.idlerTeeth}d ↺)</strong> → Secundário ({metrics.gear.outputTeeth}d ↻ invertido!) → <strong>Rodas para trás</strong>.
              </span>
            ) : (
              <span>
                Alavanca em <strong>{metrics.gear.short}</strong> → cabos/trambulador movem a <strong>luva {metrics.gear.sleeve}</strong> → Motora ({metrics.gear.inputTeeth}d ↻) → Movida ({metrics.gear.outputTeeth}d ↺) → Diferencial ({format(finalDriveRatio, 2)}:1) → <strong>Rodas para frente</strong>.
              </span>
            )}
          </div>

          {!isNeutral && (
            <div className="gearbox-teeth-compare" aria-label="Comparação de tamanho das engrenagens">
              <div>
                <span>Motora ({metrics.gear.inputTeeth} dentes)</span>
                <div className="gb-bar-track"><i className="drive" style={{ width: `${Math.round((metrics.gear.inputTeeth / maxTeeth) * 100)}%` }} /></div>
              </div>
              {isReverse && metrics.gear.idlerTeeth && (
                <div>
                  <span>3ª Intermediária ({metrics.gear.idlerTeeth} dentes)</span>
                  <div className="gb-bar-track"><i className="reverse" style={{ width: `${Math.round((metrics.gear.idlerTeeth / maxTeeth) * 100)}%` }} /></div>
                </div>
              )}
              <div>
                <span>Movida ({metrics.gear.outputTeeth} dentes)</span>
                <div className="gb-bar-track"><i className="driven" style={{ width: `${Math.round((metrics.gear.outputTeeth / maxTeeth) * 100)}%` }} /></div>
              </div>
            </div>
          )}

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
      </>}
    </section>
  )
}

import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import type { AudienceLevel } from '../../data/schema'
import { mm } from '../../engine/specifications/b4d'
import { fuelLabels, type Fuel } from '../../engine/telemetry/performance'
import { defaultTiming, type Timing } from '../../engine/timing/cycle'
import type { SceneOptions } from '../../scene/view'
import { Range, format } from '../controls/inputs'
import { Dialog } from './Dialog'

export type SettingsTab = 'basic' | 'engineering'

export type SettingsDialogProps = {
  fuel: Fuel
  onFuelChange: (fuel: Fuel) => void
  audienceLevel: AudienceLevel
  onAudienceLevelChange: (level: AudienceLevel) => void
  quality: SceneOptions['quality']
  onQualityChange: (quality: SceneOptions['quality']) => void
  particles: number
  onParticlesChange: (particles: number) => void
  timing: Timing
  onTimingChange: (timing: Timing) => void
  onResetTiming?: () => void
  initialTab?: SettingsTab
  onClose: () => void
}

const QUALITY_OPTIONS: readonly { id: SceneOptions['quality']; label: string }[] = [
  { id: 'auto', label: 'Automática' },
  { id: 'high', label: 'Alta' },
  { id: 'low', label: 'Leve' },
]

const AUDIENCE_OPTIONS: readonly { id: AudienceLevel; label: string }[] = [
  { id: 'basic', label: 'Leigo' },
  { id: 'technical', label: 'Mecânico' },
]

const FUEL_OPTIONS: readonly Fuel[] = ['gasoline', 'ethanol']

export function SettingsDialog({
  fuel,
  onFuelChange,
  audienceLevel,
  onAudienceLevelChange,
  quality,
  onQualityChange,
  particles,
  onParticlesChange,
  timing,
  onTimingChange,
  onResetTiming,
  initialTab = 'basic',
  onClose,
}: SettingsDialogProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab)

  const patchTiming = (patch: Partial<Timing>) => {
    onTimingChange({ ...timing, ...patch })
  }

  const handleResetTiming = () => {
    if (onResetTiming) {
      onResetTiming()
    } else {
      onTimingChange({ ...defaultTiming })
    }
  }

  return (
    <Dialog title="Ajustes" close={onClose}>
      <div className="settings-dialog">
        <div
          className="settings-tabs"
          role="tablist"
          aria-label="Categorias de ajustes"
        >
          <button
            type="button"
            id="settings-tab-basic"
            role="tab"
            aria-selected={tab === 'basic'}
            aria-controls="settings-panel-basic"
            className={tab === 'basic' ? 'settings-tab active' : 'settings-tab'}
            onClick={() => setTab('basic')}
          >
            Básico
          </button>
          <button
            type="button"
            id="settings-tab-engineering"
            role="tab"
            aria-selected={tab === 'engineering'}
            aria-controls="settings-panel-engineering"
            className={tab === 'engineering' ? 'settings-tab active' : 'settings-tab'}
            onClick={() => setTab('engineering')}
          >
            Engenharia / Sincronismo
          </button>
        </div>

        {tab === 'basic' ? (
          <div
            id="settings-panel-basic"
            role="tabpanel"
            aria-labelledby="settings-tab-basic"
            className="settings-panel"
          >
            <div className="settings-grid">
              <section className="settings-group">
                <div className="settings-label">Combustível (Flex)</div>
                <p className="settings-hint">Alterna curvas de potência/torque (79 cv Gasolina · 82 cv Etanol).</p>
                <div className="segmented" role="group" aria-label="Combustível">
                  {FUEL_OPTIONS.map(option => (
                    <button
                      key={option}
                      type="button"
                      className={fuel === option ? 'active' : undefined}
                      aria-pressed={fuel === option}
                      onClick={() => onFuelChange(option)}
                    >
                      {fuelLabels[option]}
                    </button>
                  ))}
                </div>
              </section>

              <section className="settings-group">
                <div className="settings-label">Profundidade dos textos</div>
                <p className="settings-hint">Linguagem didática para leigos ou termos técnicos de oficina.</p>
                <div className="segmented" role="group" aria-label="Profundidade dos textos">
                  {AUDIENCE_OPTIONS.map(option => (
                    <button
                      key={option.id}
                      type="button"
                      className={audienceLevel === option.id ? 'active' : undefined}
                      aria-pressed={audienceLevel === option.id}
                      onClick={() => onAudienceLevelChange(option.id)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="settings-group">
                <div className="settings-label">Qualidade gráfica</div>
                <p className="settings-hint">Automática equilibra nitidez e 60 fps; Alta ativa pós-processamento.</p>
                <div className="segmented" role="group" aria-label="Qualidade gráfica">
                  {QUALITY_OPTIONS.map(option => (
                    <button
                      key={option.id}
                      type="button"
                      className={quality === option.id ? 'active' : undefined}
                      aria-pressed={quality === option.id}
                      onClick={() => onQualityChange(option.id)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="settings-group">
                <Range
                  label="Densidade de partículas 3D"
                  value={particles}
                  min={0}
                  max={2}
                  step={0.1}
                  display={`${format(particles * 100, 0)}%`}
                  onChange={onParticlesChange}
                />
              </section>
            </div>
          </div>
        ) : (
          <div
            id="settings-panel-engineering"
            role="tabpanel"
            aria-labelledby="settings-tab-engineering"
            className="settings-panel"
          >
            <div className="settings-grid">
              <section className="settings-group">
                <Range
                  label="Avanço de ignição"
                  value={timing.advance}
                  min={0}
                  max={40}
                  step={0.5}
                  display={`${format(timing.advance, 1)}° APMS`}
                  onChange={advance => patchTiming({ advance })}
                />
              </section>

              <section className="settings-group">
                <Range
                  label="Fase VVT admissão"
                  value={timing.intakePhase}
                  min={-25}
                  max={25}
                  step={1}
                  display={`${timing.intakePhase > 0 ? '+' : ''}${format(timing.intakePhase, 0)}°`}
                  onChange={intakePhase => patchTiming({ intakePhase })}
                />
              </section>

              <section className="settings-group">
                <Range
                  label="Fase VVT escape"
                  value={timing.exhaustPhase}
                  min={-25}
                  max={25}
                  step={1}
                  display={`${timing.exhaustPhase > 0 ? '+' : ''}${format(timing.exhaustPhase, 0)}°`}
                  onChange={exhaustPhase => patchTiming({ exhaustPhase })}
                />
              </section>

              <section className="settings-group">
                <Range
                  label="Duração do comando"
                  value={timing.duration}
                  min={180}
                  max={280}
                  step={2}
                  display={`${format(timing.duration, 0)}°`}
                  onChange={duration => patchTiming({ duration })}
                />
              </section>

              <section className="settings-group">
                <Range
                  label="Levante da válvula"
                  value={timing.lift * 1000}
                  min={4}
                  max={12}
                  step={0.2}
                  display={`${format(timing.lift * 1000, 1)} mm`}
                  onChange={liftMm => patchTiming({ lift: mm(liftMm) })}
                />
              </section>

              <section className="settings-group">
                <Range
                  label="Comprimento da biela"
                  value={timing.rodLength * 1000}
                  min={120}
                  max={150}
                  step={0.5}
                  display={`${format(timing.rodLength * 1000, 1)} mm`}
                  onChange={rodMm => patchTiming({ rodLength: mm(rodMm) })}
                />
              </section>
            </div>

            <div className="settings-footer">
              <button
                type="button"
                className="secondary settings-reset-btn"
                onClick={handleResetTiming}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Restaurar padrão B4D HS</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  )
}

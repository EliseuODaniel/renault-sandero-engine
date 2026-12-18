import {
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  Gauge,
  Package,
  Square,
  Wrench,
} from 'lucide-react'
import { useState } from 'react'
import type { RepairGuide } from '../../data/schema'
import type { PartKind } from '../../engine/components/catalog'
import type { CameraFocus } from '../../scene/view'
import { SafetyGateBanner } from '../components/SafetyGateBanner'

export interface RepairGuideStepperProps {
  guide: RepairGuide
  stepIndex: number
  onStepChange: (i: number) => void
  onBack: () => void
  onFocusParts: (parts: readonly PartKind[], cameraFocus?: CameraFocus) => void
}

const DIFFICULTY_LABELS: Record<RepairGuide['difficulty'], { label: string; color: string }> = {
  easy: { label: 'Fácil', color: '#86efac' },
  medium: { label: 'Intermediário', color: '#fcd34d' },
  'shop-only': { label: 'Oficina especializada', color: '#fca5a5' },
}

export function RepairGuideStepper({
  guide,
  stepIndex,
  onStepChange,
  onBack,
  onFocusParts,
}: RepairGuideStepperProps) {
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({})

  const totalSteps = guide.steps.length
  const clampedIndex = Math.max(0, Math.min(stepIndex, Math.max(0, totalSteps - 1)))
  const currentStep = guide.steps[clampedIndex]
  const diffMeta = DIFFICULTY_LABELS[guide.difficulty]

  function goToStep(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= totalSteps) return
    onStepChange(nextIndex)
    const step = guide.steps[nextIndex]
    if (step && step.partKinds.length > 0) {
      onFocusParts(step.partKinds, step.cameraFocus)
    }
  }

  function togglePostCheck(idx: number) {
    setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
  }

  return (
    <section
      className="repair-guide-stepper"
      aria-label={`Guia de reparo: ${guide.title}`}
      style={{ display: 'grid', gap: '12px' }}
    >
      {/* Top navigation & iFixit-style header */}
      <div style={{ display: 'grid', gap: '8px' }}>
        <button
          type="button"
          onClick={onBack}
          style={{
            justifySelf: 'start',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 10px',
            borderRadius: '7px',
            background: 'var(--inset, #0f1318)',
            border: '1px solid var(--border, #262d38)',
            fontSize: '0.78rem',
            color: 'var(--muted, #9aa4b2)',
          }}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Voltar ao diagnóstico</span>
        </button>

        <div
          style={{
            display: 'grid',
            gap: '8px',
            padding: '12px',
            borderRadius: 'var(--radius, 10px)',
            background: 'var(--panel-elevated, #1b2029)',
            border: '1px solid var(--border, #262d38)',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '0.98rem', lineHeight: 1.3 }}>{guide.title}</h3>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '0.76rem',
              fontFamily: 'var(--mono, monospace)',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 8px',
                borderRadius: '999px',
                background: 'var(--inset, #0f1318)',
                border: '1px solid var(--border, #262d38)',
                color: diffMeta.color,
              }}
            >
              <Gauge size={12} aria-hidden="true" />
              {diffMeta.label}
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 8px',
                borderRadius: '999px',
                background: 'var(--inset, #0f1318)',
                border: '1px solid var(--border, #262d38)',
                color: '#e5e7eb',
              }}
            >
              <Clock size={12} aria-hidden="true" />
              ~{guide.estimatedMinutes} min
            </span>
          </div>
        </div>
      </div>

      {/* Safety gate */}
      <SafetyGateBanner gate={guide.safetyGate} warning={guide.safetyBanner} />

      {/* Tools, Parts/Fluids & Torques */}
      <div
        style={{
          display: 'grid',
          gap: '10px',
          padding: '10px 12px',
          borderRadius: 'var(--radius, 10px)',
          background: 'var(--inset, #0f1318)',
          border: '1px solid var(--border, #262d38)',
          fontSize: '0.8rem',
        }}
      >
        {guide.tools.length > 0 && (
          <div style={{ display: 'grid', gap: '4px' }}>
            <strong
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.74rem',
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'var(--muted, #9aa4b2)',
              }}
            >
              <Wrench size={13} aria-hidden="true" />
              Ferramentas
            </strong>
            <ul style={{ margin: 0, paddingLeft: '18px', display: 'grid', gap: '2px' }}>
              {guide.tools.map((tool) => (
                <li key={tool}>{tool}</li>
              ))}
            </ul>
          </div>
        )}

        {guide.partsAndFluids.length > 0 && (
          <div style={{ display: 'grid', gap: '4px' }}>
            <strong
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.74rem',
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'var(--muted, #9aa4b2)',
              }}
            >
              <Package size={13} aria-hidden="true" />
              Peças e fluidos
            </strong>
            <div style={{ display: 'grid', gap: '4px' }}>
              {guide.partsAndFluids.map((item) => (
                <div
                  key={`${item.label}-${item.spec}`}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '4px',
                    padding: '5px 8px',
                    borderRadius: '6px',
                    background: 'var(--panel, #151920)',
                    border: '1px solid var(--border, #262d38)',
                  }}
                >
                  <span>
                    <strong>{item.label}</strong> — {item.spec}
                  </span>
                  {item.oem && (
                    <code
                      style={{
                        fontFamily: 'var(--mono, monospace)',
                        fontSize: '0.73rem',
                        color: 'var(--accent, #f2c84b)',
                      }}
                    >
                      OEM {item.oem}
                    </code>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {guide.torques.length > 0 && (
          <div style={{ display: 'grid', gap: '4px' }}>
            <strong
              style={{
                fontSize: '0.74rem',
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'var(--muted, #9aa4b2)',
              }}
            >
              Torques críticos
            </strong>
            <div style={{ display: 'grid', gap: '4px' }}>
              {guide.torques.map((t) => (
                <div
                  key={t.fastener}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    background: 'var(--panel, #151920)',
                  }}
                >
                  <span>{t.fastener}</span>
                  <strong
                    style={{
                      fontFamily: 'var(--mono, monospace)',
                      color: 'var(--accent, #f2c84b)',
                    }}
                  >
                    {t.value}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Stepper */}
      {totalSteps > 0 && currentStep && (
        <div
          style={{
            display: 'grid',
            gap: '10px',
            padding: '12px',
            borderRadius: 'var(--radius, 10px)',
            background: 'var(--panel-elevated, #1b2029)',
            border: '1px solid var(--border-strong, #374151)',
          }}
        >
          {/* Step pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }} role="tablist" aria-label="Passos do procedimento">
            {guide.steps.map((s, idx) => {
              const active = idx === clampedIndex
              return (
                <button
                  key={`${s.title}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => goToStep(idx)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontFamily: 'var(--mono, monospace)',
                    fontWeight: active ? 700 : 500,
                    background: active ? 'var(--accent-soft, rgba(242, 200, 75, 0.14))' : 'var(--inset, #0f1318)',
                    border: `1px solid ${active ? 'var(--accent, #f2c84b)' : 'var(--border, #262d38)'}`,
                    color: active ? 'var(--accent, #f2c84b)' : 'var(--muted, #9aa4b2)',
                  }}
                >
                  {idx + 1}
                </button>
              )
            })}
          </div>

          <div style={{ display: 'grid', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <strong style={{ fontSize: '0.9rem' }}>
                Passo {clampedIndex + 1}/{totalSteps}: {currentStep.title}
              </strong>
              {currentStep.partKinds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onFocusParts(currentStep.partKinds, currentStep.cameraFocus)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    background: 'var(--inset, #0f1318)',
                    border: '1px solid var(--border-strong, #374151)',
                    fontSize: '0.74rem',
                    color: 'var(--accent, #f2c84b)',
                    flexShrink: 0,
                  }}
                >
                  <Crosshair size={13} aria-hidden="true" />
                  Focar 3D
                </button>
              )}
            </div>

            <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.5, color: '#e5e7eb' }}>
              {currentStep.instruction}
            </p>

            {currentStep.caution && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '7px',
                  padding: '7px 9px',
                  borderRadius: '7px',
                  background: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(245, 158, 11, 0.36)',
                  color: '#fde68a',
                  fontSize: '0.78rem',
                  lineHeight: 1.4,
                }}
              >
                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                <span>{currentStep.caution}</span>
              </div>
            )}
          </div>

          {/* Prev / Next */}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
            <button
              type="button"
              disabled={clampedIndex === 0}
              onClick={() => goToStep(clampedIndex - 1)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 11px',
                borderRadius: '7px',
                background: 'var(--inset, #0f1318)',
                border: '1px solid var(--border, #262d38)',
                fontSize: '0.8rem',
                opacity: clampedIndex === 0 ? 0.45 : 1,
                cursor: clampedIndex === 0 ? 'not-allowed' : 'pointer',
              }}
            >
              <ChevronLeft size={15} aria-hidden="true" />
              Anterior
            </button>

            <button
              type="button"
              disabled={clampedIndex >= totalSteps - 1}
              onClick={() => goToStep(clampedIndex + 1)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 11px',
                borderRadius: '7px',
                background: clampedIndex >= totalSteps - 1 ? 'var(--inset, #0f1318)' : 'var(--accent-soft, rgba(242, 200, 75, 0.14))',
                border: `1px solid ${clampedIndex >= totalSteps - 1 ? 'var(--border, #262d38)' : 'var(--accent, #f2c84b)'}`,
                color: clampedIndex >= totalSteps - 1 ? 'var(--muted, #9aa4b2)' : 'var(--accent, #f2c84b)',
                fontSize: '0.8rem',
                fontWeight: 600,
                opacity: clampedIndex >= totalSteps - 1 ? 0.45 : 1,
                cursor: clampedIndex >= totalSteps - 1 ? 'not-allowed' : 'pointer',
              }}
            >
              Próximo
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Post-repair checklist */}
      {guide.postCheck.length > 0 && (
        <div
          style={{
            display: 'grid',
            gap: '6px',
            padding: '10px 12px',
            borderRadius: 'var(--radius, 10px)',
            background: 'var(--inset, #0f1318)',
            border: '1px solid var(--border, #262d38)',
          }}
        >
          <strong
            style={{
              fontSize: '0.74rem',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--muted, #9aa4b2)',
            }}
          >
            Checklist pós-reparo
          </strong>
          <div style={{ display: 'grid', gap: '5px' }}>
            {guide.postCheck.map((item, idx) => {
              const checked = !!checkedItems[idx]
              return (
                <button
                  key={`${item}-${idx}`}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => togglePostCheck(idx)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    textAlign: 'left',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    background: checked ? 'rgba(22, 163, 74, 0.12)' : 'var(--panel, #151920)',
                    border: `1px solid ${checked ? 'rgba(34, 197, 94, 0.4)' : 'var(--border, #262d38)'}`,
                    color: checked ? '#bbf7d0' : '#e5e7eb',
                    fontSize: '0.8rem',
                    lineHeight: 1.4,
                  }}
                >
                  {checked ? (
                    <CheckSquare size={15} style={{ flexShrink: 0, marginTop: '1px', color: '#4ade80' }} aria-hidden="true" />
                  ) : (
                    <Square size={15} style={{ flexShrink: 0, marginTop: '1px', color: 'var(--muted, #9aa4b2)' }} aria-hidden="true" />
                  )}
                  <span style={{ textDecoration: checked ? 'line-through' : 'none' }}>{item}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}

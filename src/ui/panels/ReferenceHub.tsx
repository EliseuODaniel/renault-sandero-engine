import { useState } from 'react'
import {
  criticalTorques,
  fluidSpecs,
  oemConsumables,
  vehicleQuickSpecs,
} from '../../data/reference/fluids-torques'
import type { FuseBoxLocation, QuickLocatePoint, ReferenceTabId } from '../../data/schema'
import type { PartKind } from '../../engine/components/catalog'
import { FuseBoxMap } from './FuseBoxMap'
import { MaintenanceSchedule } from './MaintenanceSchedule'
import { QuickLocate } from './QuickLocate'

const TABS: readonly { id: ReferenceTabId; label: string }[] = [
  { id: 'specs', label: 'Fluidos & Torques' },
  { id: 'maintenance', label: 'Revisões' },
  { id: 'fuses', label: 'Fusíveis & Relés' },
  { id: 'locate', label: 'Onde fica?' },
]

export interface ReferenceHubProps {
  initialTab?: ReferenceTabId
  onFocusPart?: (partKind: PartKind) => void
  onLocatePoint?: (point: QuickLocatePoint) => void
  onLocateFuseBox?: (anchorPart: PartKind, box: FuseBoxLocation) => void
  onOpenGuide?: (guideId: string) => void
  onClose?: () => void
}

export function ReferenceHub({
  initialTab = 'specs',
  onFocusPart,
  onLocatePoint,
  onLocateFuseBox,
  onOpenGuide,
  onClose,
}: ReferenceHubProps) {
  const [tab, setTab] = useState<ReferenceTabId>(initialTab)

  return (
    <section
      aria-label="Central de Referência do Renault Sandero 1.0 SCe 2018"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
            Referência Técnica · Sandero 1.0 SCe 2018 (B4D HS · JH3)
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: '#94a3b8' }}>
            Especificações verificadas, revisões, caixa de fusíveis e localização no 3D
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar referência"
            style={{
              padding: '5px 10px',
              borderRadius: 8,
              border: '1px solid rgba(148,163,184,0.35)',
              background: 'rgba(15,23,42,0.65)',
              color: '#e2e8f0',
              cursor: 'pointer',
            }}
          >
            Fechar
          </button>
        )}
      </header>

      <nav role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: '7px 12px',
              borderRadius: 8,
              border: '1px solid rgba(148,163,184,0.35)',
              background: tab === t.id ? 'rgba(37,99,235,0.32)' : 'rgba(15,23,42,0.55)',
              color: '#f8fafc',
              fontSize: 13,
              fontWeight: tab === t.id ? 700 : 500,
              cursor: 'pointer',
            }}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'specs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Ficha rápida */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 }}>
            {vehicleQuickSpecs.map((spec) => (
              <button
                key={spec.id}
                type="button"
                onClick={() => onFocusPart?.(spec.partKind)}
                style={{
                  textAlign: 'left',
                  padding: '9px 11px',
                  borderRadius: 9,
                  border: '1px solid rgba(148,163,184,0.25)',
                  background: 'rgba(15,23,42,0.65)',
                  color: '#f8fafc',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: 11, color: '#94a3b8' }}>{spec.label}</div>
                <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>{spec.value}</div>
                <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 4 }}>{spec.detail}</div>
              </button>
            ))}
          </div>

          {/* Fluidos */}
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Fluidos e Capacidades</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {fluidSpecs.map((f) => (
                <div
                  key={f.id}
                  style={{
                    borderRadius: 9,
                    border: '1px solid rgba(148,163,184,0.25)',
                    background: 'rgba(15,23,42,0.65)',
                    padding: '9px 11px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <strong style={{ fontSize: 13 }}>{f.system}</strong>
                    <button
                      type="button"
                      onClick={() => onFocusPart?.(f.partKind)}
                      style={{
                        padding: '2px 8px',
                        borderRadius: 6,
                        border: '1px solid rgba(56,189,248,0.45)',
                        background: 'rgba(14,165,233,0.16)',
                        color: '#e0f2fe',
                        fontSize: 11,
                        cursor: 'pointer',
                      }}
                    >
                      Ver no 3D
                    </button>
                  </div>
                  <div style={{ fontSize: 12, color: '#e2e8f0' }}>
                    <strong>{f.capacity}</strong> · {f.spec}
                  </div>
                  {f.oemRef && <div style={{ fontSize: 11, color: '#94a3b8' }}>{f.oemRef}</div>}
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>Intervalo: {f.interval}</div>
                  {f.warning && <div style={{ fontSize: 11, color: '#fde68a' }}>Atenção: {f.warning}</div>}
                </div>
              ))}
            </div>
          </div>

          {/* Consumíveis OEM */}
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Peças de Revisão (OEM & Equivalentes)</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {oemConsumables.map((item) => (
                <div
                  key={item.id}
                  style={{
                    borderRadius: 8,
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(15,23,42,0.6)',
                    padding: '8px 10px',
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{item.item}</strong>
                    <span style={{ color: '#38bdf8', fontFamily: 'monospace' }}>OEM {item.oemCode}</span>
                  </div>
                  <div style={{ color: '#cbd5e1', marginTop: 2 }}>
                    Equivalentes: {item.aftermarketRefs.join(' · ')}
                  </div>
                  <div style={{ color: '#94a3b8', fontSize: 11, marginTop: 2 }}>{item.specNote}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Torques críticos */}
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Torques Críticos</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {criticalTorques.map((t) => (
                <div
                  key={t.id}
                  style={{
                    borderRadius: 8,
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(15,23,42,0.6)',
                    padding: '8px 10px',
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>
                      {t.fastener} {t.shopOnly ? '(oficina)' : ''}
                    </strong>
                    <span style={{ color: '#86efac', fontWeight: 700 }}>{t.torque}</span>
                  </div>
                  <div style={{ color: '#94a3b8', fontSize: 11, marginTop: 2 }}>{t.sequenceOrNote}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'maintenance' && (
        <MaintenanceSchedule onFocusPart={onFocusPart} onOpenGuide={onOpenGuide} />
      )}

      {tab === 'fuses' && (
        <FuseBoxMap onLocateBox={onLocateFuseBox} onSelectPart={onFocusPart} />
      )}

      {tab === 'locate' && <QuickLocate onLocate={onLocatePoint} />}
    </section>
  )
}

import { useMemo, useState } from 'react'
import { maintenancePlan } from '../../data/reference/maintenance-plan'
import type { MaintenanceItem, SafetyGate } from '../../data/schema'
import type { PartKind } from '../../engine/components/catalog'

const MILESTONES: readonly MaintenanceItem['intervalKm'][] = [
  10000, 20000, 30000, 40000, 60000, 80000, 100000,
]

const SAFETY_LABELS: Record<SafetyGate, { text: string; bg: string; fg: string }> = {
  diy: { text: 'DIY', bg: 'rgba(22,163,74,0.22)', fg: '#86efac' },
  caution: { text: 'Cuidado', bg: 'rgba(234,179,8,0.22)', fg: '#fde047' },
  'shop-only': { text: 'Oficina', bg: 'rgba(220,38,38,0.22)', fg: '#fca5a5' },
}

export interface MaintenanceScheduleProps {
  onFocusPart?: (partKind: PartKind) => void
  onOpenGuide?: (guideId: string) => void
}

export function MaintenanceSchedule({ onFocusPart, onOpenGuide }: MaintenanceScheduleProps) {
  const [selectedKm, setSelectedKm] = useState<number>(10000)
  const [severeUse, setSevereUse] = useState(false)

  const itemsForMilestone = useMemo(() => {
    return maintenancePlan.filter((item) => {
      const effectiveInterval = severeUse ? item.severeIntervalKm : item.intervalKm
      return selectedKm % effectiveInterval === 0
    })
  }, [selectedKm, severeUse])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {MILESTONES.map((km) => (
            <button
              key={km}
              type="button"
              onClick={() => setSelectedKm(km)}
              style={{
                padding: '5px 9px',
                borderRadius: 7,
                border: '1px solid rgba(148,163,184,0.35)',
                background: selectedKm === km ? 'rgba(37,99,235,0.32)' : 'rgba(15,23,42,0.55)',
                color: '#f8fafc',
                fontSize: 12,
                fontWeight: selectedKm === km ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              {(km / 1000).toFixed(0)}k km
            </button>
          ))}
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            color: '#e2e8f0',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={severeUse}
            onChange={(e) => setSevereUse(e.target.checked)}
          />
          Uso severo (intervalos pela metade)
        </label>
      </div>

      <div style={{ fontSize: 12, color: '#94a3b8' }}>
        Revisão de <strong style={{ color: '#f8fafc' }}>{selectedKm.toLocaleString('pt-BR')} km</strong> (
        {severeUse ? 'regime severo: trânsito pesado, trajetos curtos ou poeira' : 'regime normal'}) —{' '}
        {itemsForMilestone.length} item(ns).
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {itemsForMilestone.map((item) => {
          const badge = SAFETY_LABELS[item.safetyGate]
          const primaryPart = item.partKinds[0]
          return (
            <div
              key={item.id}
              style={{
                borderRadius: 10,
                border: '1px solid rgba(148,163,184,0.25)',
                background: 'rgba(15,23,42,0.68)',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ color: '#f8fafc', fontSize: 13 }}>{item.title}</strong>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span
                    style={{
                      fontSize: 11,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: 'rgba(51,65,85,0.7)',
                      color: '#cbd5e1',
                    }}
                  >
                    {item.action === 'replace' ? 'Trocar' : item.action === 'inspect' ? 'Inspecionar' : 'Ajustar'}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: badge.bg,
                      color: badge.fg,
                      fontWeight: 600,
                    }}
                  >
                    {badge.text}
                  </span>
                </div>
              </div>

              <div style={{ fontSize: 12, color: '#cbd5e1' }}>{item.fluidOrSpec}</div>

              {(item.oemCodes?.length || item.torqueSpec) && (
                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  {item.oemCodes?.length ? `OEM: ${item.oemCodes.join(', ')}` : ''}
                  {item.oemCodes?.length && item.torqueSpec ? ' · ' : ''}
                  {item.torqueSpec ? `Torque: ${item.torqueSpec}` : ''}
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                {primaryPart && (
                  <button
                    type="button"
                    onClick={() => onFocusPart?.(primaryPart)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 7,
                      border: '1px solid rgba(56,189,248,0.45)',
                      background: 'rgba(14,165,233,0.16)',
                      color: '#e0f2fe',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    Focar no 3D
                  </button>
                )}
                {item.guideId && (
                  <button
                    type="button"
                    onClick={() => onOpenGuide?.(item.guideId!)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 7,
                      border: '1px solid rgba(34,197,94,0.45)',
                      background: 'rgba(22,163,74,0.18)',
                      color: '#dcfce7',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    Abrir guia DIY
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

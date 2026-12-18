import { AlertOctagon, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import type { SafetyGate } from '../../data/schema'

export interface SafetyGateBannerProps {
  gate: SafetyGate
  warning?: string
  severity?: 'info' | 'attention' | 'stop-now'
}

const GATE_META: Record<
  SafetyGate,
  { label: string; bg: string; border: string; fg: string; badgeBg: string }
> = {
  diy: {
    label: 'DIY seguro em casa',
    bg: 'rgba(22, 163, 74, 0.12)',
    border: 'rgba(34, 197, 94, 0.38)',
    fg: '#86efac',
    badgeBg: 'rgba(22, 163, 74, 0.24)',
  },
  caution: {
    label: 'Atenção · requer cuidado e ferramentas corretas',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.42)',
    fg: '#fcd34d',
    badgeBg: 'rgba(245, 158, 11, 0.22)',
  },
  'shop-only': {
    label: 'NÃO faça em casa — leve à oficina',
    bg: 'rgba(220, 38, 38, 0.16)',
    border: 'rgba(239, 68, 68, 0.55)',
    fg: '#fca5a5',
    badgeBg: 'rgba(220, 38, 38, 0.30)',
  },
}

export function SafetyGateBanner({ gate, warning, severity }: SafetyGateBannerProps) {
  const meta = GATE_META[gate]
  const isStopNow = severity === 'stop-now'

  return (
    <div
      className="safety-gate-banner"
      role={gate === 'shop-only' || isStopNow ? 'alert' : 'status'}
      style={{
        display: 'grid',
        gap: '8px',
        padding: '10px 12px',
        borderRadius: 'var(--radius, 10px)',
        background: meta.bg,
        border: `1px solid ${meta.border}`,
      }}
    >
      {isStopNow && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '7px 10px',
            borderRadius: '7px',
            background: 'rgba(220, 38, 38, 0.92)',
            color: '#fff',
            fontWeight: 700,
            fontSize: '0.8rem',
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
          }}
        >
          <AlertOctagon size={16} aria-hidden="true" />
          <span>PARE O MOTOR IMEDIATAMENTE</span>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          color: meta.fg,
          fontWeight: 600,
          fontSize: '0.84rem',
          lineHeight: 1.35,
        }}
      >
        {gate === 'diy' && <CheckCircle2 size={16} aria-hidden="true" />}
        {gate === 'caution' && <AlertTriangle size={16} aria-hidden="true" />}
        {gate === 'shop-only' && <ShieldAlert size={16} aria-hidden="true" />}
        <span>{meta.label}</span>
      </div>

      {warning && (
        <p
          style={{
            margin: 0,
            fontSize: '0.8rem',
            lineHeight: 1.45,
            color: gate === 'shop-only' ? '#fee2e2' : '#e5e7eb',
            padding: gate === 'shop-only' ? '7px 9px' : '0',
            borderRadius: gate === 'shop-only' ? '6px' : undefined,
            background: gate === 'shop-only' ? meta.badgeBg : 'transparent',
            fontWeight: gate === 'shop-only' ? 500 : 400,
          }}
        >
          {warning}
        </p>
      )}
    </div>
  )
}

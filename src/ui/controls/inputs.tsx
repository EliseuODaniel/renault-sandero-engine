import type { CSSProperties, ReactNode } from 'react'

export const format = (n: number, digits = 0) => n.toLocaleString('pt-BR', {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
})

export function Range({ label, value, min = 0, max, step = 1, display, onChange, compact = false }: {
  label: string
  value: number
  min?: number
  max: number
  step?: number
  display: string
  onChange: (value: number) => void
  compact?: boolean
}) {
  return <label className={compact ? 'range compact' : 'range'}>
    <span className="range-head"><span>{label}</span><output>{display}</output></span>
    <input aria-label={label} aria-valuetext={display} type="range" value={value} min={min} max={max} step={step}
      style={{ '--progress': `${(value - min) / (max - min) * 100}%` } as CSSProperties}
      onChange={event => onChange(event.currentTarget.valueAsNumber)} />
  </label>
}

export function IconButton({ label, children, onClick, pressed }: {
  label: string, children: ReactNode, onClick: () => void, pressed?: boolean
}) {
  return <button type="button" className="icon-button" title={label} aria-label={label} aria-pressed={pressed} onClick={onClick}>{children}</button>
}

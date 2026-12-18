import { BookOpen, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { findGlossaryTerm } from '../../data/learning/glossary'
import type { AudienceLevel, GlossaryEntry } from '../../data/schema'

export interface GlossaryTermProps {
  term: string
  entry?: GlossaryEntry
  audienceLevel?: AudienceLevel
  className?: string
}

export function GlossaryTerm({
  term,
  entry,
  audienceLevel = 'basic',
  className = '',
}: GlossaryTermProps) {
  const [open, setOpen] = useState(false)
  const tooltipId = useId()
  const rootRef = useRef<HTMLSpanElement>(null)
  const resolved = entry ?? findGlossaryTerm(term)

  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', handleKey)
    window.addEventListener('mousedown', handleClickOutside)
    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('mousedown', handleClickOutside)
    }
  }, [open])

  if (!resolved) {
    return <span className={className}>{term}</span>
  }

  const definition = audienceLevel === 'technical' ? resolved.technical : resolved.basic

  return (
    <span
      ref={rootRef}
      className={`glossary-term-wrap${className ? ` ${className}` : ''}`}
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
    >
      <button
        type="button"
        className="glossary-pill"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={() => setOpen(prev => !prev)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '2px 8px',
          borderRadius: '999px',
          border: '1px solid rgba(56, 189, 248, 0.35)',
          background: open ? 'rgba(56, 189, 248, 0.22)' : 'rgba(56, 189, 248, 0.1)',
          color: '#e0f2fe',
          fontSize: '0.78rem',
          fontWeight: 600,
          cursor: 'pointer',
          lineHeight: 1.3,
        }}
      >
        <BookOpen size={11} aria-hidden="true" />
        <span>{resolved.term}</span>
      </button>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="glossary-popover"
          style={{
            position: 'absolute',
            left: 0,
            top: 'calc(100% + 6px)',
            zIndex: 40,
            minWidth: '240px',
            maxWidth: '320px',
            padding: '10px 12px',
            borderRadius: '10px',
            border: '1px solid rgba(148, 163, 184, 0.3)',
            background: 'rgba(15, 23, 42, 0.96)',
            color: '#f1f5f9',
            boxShadow: '0 12px 28px rgba(0, 0, 0, 0.45)',
            textAlign: 'left',
            display: 'grid',
            gap: '6px',
          }}
        >
          <span
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <strong style={{ fontSize: '0.82rem', color: '#38bdf8' }}>{resolved.term}</strong>
            <button
              type="button"
              aria-label={`Fechar definição de ${resolved.term}`}
              onClick={() => setOpen(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '2px',
                display: 'inline-flex',
              }}
            >
              <X size={13} />
            </button>
          </span>
          <small style={{ fontSize: '0.72rem', color: '#94a3b8', lineHeight: 1.3 }}>
            {resolved.full}
          </small>
          <span style={{ fontSize: '0.78rem', lineHeight: 1.45, color: '#e2e8f0' }}>
            {definition}
          </span>
          <small style={{ fontSize: '0.68rem', color: '#64748b' }}>
            Modo {audienceLevel === 'technical' ? 'Mecânico' : 'Leigo'}
          </small>
        </span>
      )}
    </span>
  )
}

import { useMemo, useState } from 'react'
import { quickLocatePoints } from '../../data/reference/quick-locate'
import type { QuickLocatePoint } from '../../data/schema'

type CategoryFilter = 'all' | QuickLocatePoint['category']

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: 'Todos (18)',
  fluid: 'Fluidos',
  electrical: 'Elétrica',
  filter: 'Filtros',
  safety: 'Segurança',
}

export interface QuickLocateProps {
  onLocate?: (point: QuickLocatePoint) => void
}

export function QuickLocate({ onLocate }: QuickLocateProps) {
  const [category, setCategory] = useState<CategoryFilter>('all')

  const points = useMemo(() => {
    if (category === 'all') return quickLocatePoints
    return quickLocatePoints.filter((p) => p.category === category)
  }, [category])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(Object.keys(CATEGORY_LABELS) as CategoryFilter[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            style={{
              padding: '5px 10px',
              borderRadius: 8,
              border: '1px solid rgba(148,163,184,0.35)',
              background: category === cat ? 'rgba(37,99,235,0.3)' : 'rgba(15,23,42,0.55)',
              color: '#f8fafc',
              fontSize: 12,
              fontWeight: category === cat ? 700 : 500,
              cursor: 'pointer',
            }}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
        {points.map((point) => (
          <button
            key={point.id}
            type="button"
            onClick={() => onLocate?.(point)}
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid rgba(148,163,184,0.28)',
              background: 'rgba(15,23,42,0.68)',
              color: '#f8fafc',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 13 }}>{point.title}</div>
            <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.4 }}>{point.summary}</div>
            <div style={{ fontSize: 11, color: '#38bdf8', marginTop: 4 }}>
              Localizar no 3D
              {point.openHood ? ' · Abre capô' : ''}
              {point.openDoors ? ' · Abre porta' : ''}
              {point.openBoot ? ' · Abre porta-malas' : ''}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

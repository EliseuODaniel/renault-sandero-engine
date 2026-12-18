import { useEffect, useMemo, useState } from 'react'
import { fuseSlots } from '../../data/reference/fuses'
import { maintenancePlan } from '../../data/reference/maintenance-plan'
import { quickLocatePoints } from '../../data/reference/quick-locate'
import type { DiagnosticTree, DtcEntry, FuseSlot, MaintenanceItem, QuickLocatePoint } from '../../data/schema'
import { descriptions, type PartKind } from '../../engine/components/catalog'

export type GlobalSearchResult =
  | { kind: 'part'; id: string; title: string; subtitle: string; partKind: PartKind }
  | { kind: 'locate'; id: string; title: string; subtitle: string; point: QuickLocatePoint }
  | { kind: 'fuse'; id: string; title: string; subtitle: string; fuse: FuseSlot }
  | { kind: 'maintenance'; id: string; title: string; subtitle: string; item: MaintenanceItem }
  | { kind: 'diagnostic'; id: string; title: string; subtitle: string; tree: DiagnosticTree }
  | { kind: 'dtc'; id: string; title: string; subtitle: string; dtc: DtcEntry }

export interface GlobalSearchProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  diagnosticTrees?: readonly DiagnosticTree[]
  dtcEntries?: readonly DtcEntry[]
  onSelectResult?: (result: GlobalSearchResult) => void
}

const KIND_BADGE: Record<GlobalSearchResult['kind'], string> = {
  part: 'Peça 3D',
  locate: 'Onde fica?',
  fuse: 'Fusível/Relé',
  maintenance: 'Revisão',
  diagnostic: 'Diagnóstico',
  dtc: 'Código OBD',
}

export function GlobalSearch({
  open,
  onOpenChange,
  diagnosticTrees = [],
  dtcEntries = [],
  onSelectResult,
}: GlobalSearchProps) {
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        onOpenChange(!open)
      } else if (event.key === 'Escape' && open) {
        event.preventDefault()
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onOpenChange])

  const allEntries = useMemo<readonly GlobalSearchResult[]>(() => {
    const partResults: GlobalSearchResult[] = (Object.keys(descriptions) as PartKind[]).map((partKind) => {
      const [name, subtitle] = descriptions[partKind]
      return { kind: 'part', id: `part-${partKind}`, title: name, subtitle, partKind }
    })

    const locateResults: GlobalSearchResult[] = quickLocatePoints.map((point) => ({
      kind: 'locate',
      id: `loc-${point.id}`,
      title: point.title,
      subtitle: point.summary,
      point,
    }))

    const fuseResults: GlobalSearchResult[] = fuseSlots.map((fuse) => ({
      kind: 'fuse',
      id: `fuse-${fuse.id}`,
      title: `${fuse.code} (${fuse.box === 'cabin' ? 'Cabine' : 'Cofre'}${fuse.amps ? ` · ${fuse.amps} A` : ' · Relé'})`,
      subtitle: `${fuse.circuits.join(', ')} — ${fuse.symptoms.join(', ')}`,
      fuse,
    }))

    const maintenanceResults: GlobalSearchResult[] = maintenancePlan.map((item) => ({
      kind: 'maintenance',
      id: `maint-${item.id}`,
      title: `${item.title} (${(item.intervalKm / 1000).toFixed(0)}k km)`,
      subtitle: item.fluidOrSpec,
      item,
    }))

    const diagResults: GlobalSearchResult[] = diagnosticTrees.map((tree) => ({
      kind: 'diagnostic',
      id: `diag-${tree.id}`,
      title: tree.symptom,
      subtitle: [tree.aliases.join(', '), tree.dtcCodes.join(', ')].filter(Boolean).join(' · '),
      tree,
    }))

    const dtcResults: GlobalSearchResult[] = dtcEntries.map((dtc) => ({
      kind: 'dtc',
      id: `dtc-${dtc.code}`,
      title: `${dtc.code} — ${dtc.title}`,
      subtitle: dtc.meaningBasic,
      dtc,
    }))

    return [
      ...locateResults,
      ...partResults,
      ...fuseResults,
      ...maintenanceResults,
      ...diagResults,
      ...dtcResults,
    ]
  }, [diagnosticTrees, dtcEntries])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return allEntries.slice(0, 12)
    return allEntries
      .filter((entry) => `${entry.title} ${entry.subtitle}`.toLowerCase().includes(q))
      .slice(0, 24)
  }, [allEntries, query])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Busca global do Sandero 1.0 SCe"
      onClick={() => onOpenChange(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(2,6,23,0.72)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: '64px 16px 16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 620,
          borderRadius: 12,
          border: '1px solid rgba(148,163,184,0.35)',
          background: '#0f172a',
          color: '#f8fafc',
          boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '75vh',
        }}
      >
        <div style={{ padding: 12, borderBottom: '1px solid rgba(148,163,184,0.2)', display: 'flex', gap: 8 }}>
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar peça, fusível, fluido, revisão, sintoma ou código OBD (Ctrl+K)..."
            aria-label="Campo de busca global"
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(148,163,184,0.35)',
              background: 'rgba(2,6,23,0.7)',
              color: '#f8fafc',
              fontSize: 14,
            }}
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            style={{
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(148,163,184,0.3)',
              background: 'transparent',
              color: '#cbd5e1',
              cursor: 'pointer',
              fontSize: 12,
            }}
          >
            Esc
          </button>
        </div>

        <div style={{ overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {results.length === 0 ? (
            <div style={{ padding: 16, fontSize: 13, color: '#94a3b8', textAlign: 'center' }}>
              Nenhum resultado encontrado para &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectResult?.(item)
                  onOpenChange(false)
                }}
                style={{
                  textAlign: 'left',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid transparent',
                  background: 'rgba(30,41,59,0.55)',
                  color: '#f8fafc',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13 }}>{item.title}</strong>
                  <span
                    style={{
                      fontSize: 11,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: 'rgba(56,189,248,0.16)',
                      color: '#7dd3fc',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {KIND_BADGE[item.kind]}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{item.subtitle}</div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

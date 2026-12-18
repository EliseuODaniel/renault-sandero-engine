import { ChevronDown, ChevronUp } from 'lucide-react'
import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import type { InspectorTab } from './InspectorDrawer'

export type SheetSnap = 'peek' | 'half' | 'full'

export type MobilePeekSheetProps = {
  state?: SheetSnap
  onStateChange?: (next: SheetSnap) => void
  title?: string
  subtitle?: string
  tabs?: readonly InspectorTab[]
  activeTab?: string
  onSelectTab?: (id: string) => void
  children: ReactNode
}

const SNAP_ORDER: readonly SheetSnap[] = ['peek', 'half', 'full']

export function MobilePeekSheet({
  state: controlledState,
  onStateChange,
  title = 'Inspetor técnico',
  subtitle,
  tabs,
  activeTab,
  onSelectTab,
  children,
}: MobilePeekSheetProps) {
  const [internalState, setInternalState] = useState<SheetSnap>('peek')
  const snap = controlledState ?? internalState
  const dragStartY = useRef<number | null>(null)

  const setSnap = (next: SheetSnap) => {
    if (controlledState === undefined) setInternalState(next)
    onStateChange?.(next)
  }

  const cycleSnap = () => {
    const idx = SNAP_ORDER.indexOf(snap)
    setSnap(SNAP_ORDER[(idx + 1) % SNAP_ORDER.length])
  }

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    dragStartY.current = e.clientY
  }

  const handlePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (dragStartY.current === null) return
    const deltaY = e.clientY - dragStartY.current
    dragStartY.current = null
    if (Math.abs(deltaY) < 28) {
      cycleSnap()
      return
    }
    const idx = SNAP_ORDER.indexOf(snap)
    if (deltaY < -28 && idx < SNAP_ORDER.length - 1) {
      setSnap(SNAP_ORDER[idx + 1])
    } else if (deltaY > 28 && idx > 0) {
      setSnap(SNAP_ORDER[idx - 1])
    }
  }

  return (
    <section
      className={`mobile-peek-sheet is-${snap}`}
      aria-label={title}
      data-snap={snap}
    >
      <div className="mobile-sheet-header">
        <button
          type="button"
          className="mobile-sheet-handle"
          aria-label={snap === 'full' ? 'Recolher painel inferior' : 'Expandir painel inferior'}
          aria-expanded={snap !== 'peek'}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          <span className="mobile-sheet-pill" aria-hidden="true" />
          <div className="mobile-sheet-heading">
            <strong>{title}</strong>
            {subtitle && <span>{subtitle}</span>}
          </div>
          <span className="mobile-sheet-chevron" aria-hidden="true">
            {snap === 'full' ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </span>
        </button>

        {tabs && tabs.length > 0 && onSelectTab && (
          <div className="mobile-sheet-tablist" role="tablist" aria-label="Abas do painel móvel">
            {tabs.map(tab => {
              const selected = tab.id === activeTab
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  className="mobile-sheet-tab"
                  aria-selected={selected}
                  onClick={() => {
                    onSelectTab(tab.id)
                    if (snap === 'peek') setSnap('half')
                  }}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="mobile-sheet-body" hidden={snap === 'peek'}>
        {children}
      </div>
    </section>
  )
}

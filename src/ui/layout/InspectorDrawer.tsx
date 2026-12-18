import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

export type InspectorTab = {
  id: string
  label: string
  icon?: ReactNode
}

export type InspectorDrawerProps = {
  tabs: readonly InspectorTab[]
  activeTab: string
  onSelectTab: (id: string) => void
  children: ReactNode
  ariaLabel?: string
  expanded?: boolean
  onToggleExpanded?: () => void
}

export function InspectorDrawer({
  tabs,
  activeTab,
  onSelectTab,
  children,
  ariaLabel = 'Inspetor técnico',
  expanded = false,
  onToggleExpanded,
}: InspectorDrawerProps) {
  return (
    <aside
      className={`inspector-drawer${expanded ? ' is-expanded' : ''}`}
      aria-label={ariaLabel}
    >
      {onToggleExpanded && (
        <button
          type="button"
          className="inspector-expand-tab"
          data-testid="toggle-inspector-width"
          aria-expanded={expanded}
          aria-label={expanded ? 'Reduzir largura do menu lateral' : 'Expandir menu lateral'}
          title={expanded ? 'Restaurar largura padrão do menu lateral' : 'Expandir menu lateral para leitura ampla'}
          onClick={onToggleExpanded}
        >
          {expanded ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      )}
      <div className="inspector-drawer-inner">
        {tabs.length > 0 && (
          <div className="inspector-tablist" role="tablist" aria-label="Seções do inspetor">
            {tabs.map(tab => {
              const selected = tab.id === activeTab
              return (
                <button
                  key={tab.id}
                  id={`inspector-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  className="inspector-tab"
                  aria-selected={selected}
                  aria-controls={`inspector-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => onSelectTab(tab.id)}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        )}
        <div
          id={`inspector-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={tabs.length > 0 ? `inspector-tab-${activeTab}` : undefined}
          className="inspector-body"
        >
          {children}
        </div>
      </div>
    </aside>
  )
}

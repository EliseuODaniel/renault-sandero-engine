import { BookOpen, Cog, Compass, HelpCircle, RotateCcw, Search, Settings, Wrench } from 'lucide-react'
import type { ReactNode } from 'react'

export type PillarId = 'know' | 'understand' | 'fix'

export type TopNavProps = {
  pillar: PillarId
  onSelectPillar: (pillar: PillarId) => void
  onOpenSearch: () => void
  onReset: () => void
  onOpenHelp: () => void
  onOpenSettings: () => void
}

const PILLARS: readonly { id: PillarId; testId: string; label: string; shortLabel: string; icon: ReactNode }[] = [
  { id: 'know', testId: 'pillar-know', label: 'Conhecer', shortLabel: 'Conhecer', icon: <Compass size={15} /> },
  { id: 'understand', testId: 'pillar-understand', label: 'Entender', shortLabel: 'Entender', icon: <BookOpen size={15} /> },
  { id: 'fix', testId: 'pillar-fix', label: 'Diagnosticar & Consertar', shortLabel: 'Diagnosticar', icon: <Wrench size={15} /> },
]

export function TopNav({
  pillar,
  onSelectPillar,
  onOpenSearch,
  onReset,
  onOpenHelp,
  onOpenSettings,
}: TopNavProps) {
  return (
    <header className="topbar topbar-unified">
      <div className="topbar-inner">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Cog size={18} strokeWidth={2.2} />
          </div>
          <div className="brand-title">
            <h1>RENAULT <em>1.0 SCe</em></h1>
            <span className="brand-specs">B4D HS · 999 cm³ · 3 cil. 12V</span>
          </div>
        </div>

        <nav className="pillar-tabs" aria-label="Pilares de aprendizado">
          {PILLARS.map(item => {
            const active = pillar === item.id
            return (
              <button
                key={item.id}
                type="button"
                className="pillar-tab"
                data-testid={item.testId}
                aria-pressed={active}
                onClick={() => onSelectPillar(item.id)}
              >
                {item.icon}
                <span className="pillar-label-full">{item.label}</span>
                <span className="pillar-label-short">{item.shortLabel}</span>
              </button>
            )
          })}
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className="top-button top-search-btn"
            onClick={onOpenSearch}
            aria-label="Buscar peças, sintomas ou fusíveis (Ctrl+K)"
            title="Buscar (Ctrl+K)"
          >
            <Search size={15} />
            <span className="top-btn-text">Buscar</span>
            <kbd className="top-kbd">Ctrl+K</kbd>
          </button>
          <button
            type="button"
            className="top-button top-reset"
            onClick={onReset}
            aria-label="Reiniciar visualização"
            title="Reiniciar visualização"
          >
            <RotateCcw size={15} />
            <span className="top-btn-text">Reiniciar</span>
          </button>
          <button
            type="button"
            className="top-button top-help-btn"
            onClick={onOpenHelp}
            aria-label="Atalhos de teclado"
            title="Atalhos"
          >
            <HelpCircle size={15} />
            <span className="top-btn-text">Atalhos</span>
          </button>
          <button
            type="button"
            className="top-button"
            onClick={onOpenSettings}
            aria-label="Ajustes"
            title="Ajustes"
          >
            <Settings size={15} />
            <span className="top-btn-text">Ajustes</span>
          </button>
        </div>
      </div>
    </header>
  )
}

import { Crosshair, Play, ScanLine, Search, X } from 'lucide-react'
import { useState } from 'react'
import type { PartInfo } from '../../engine/components/catalog'

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
export function Parts({ parts, selected, onSelect, isolate, demonstrate, onFocus }: {
  parts: PartInfo[], selected: string, onSelect: (id: string) => void, isolate: () => void, demonstrate: (part: PartInfo) => void, onFocus?: () => void
}) {
  const [query, setQuery] = useState('')
  const part = parts.find(p => p.id === selected)
  const matches = parts.filter(p => normalize(p.name + ' ' + p.subtitle).includes(normalize(query.trim())))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))
  return <div className="parts-panel">
    <div className="part-search">
      <Search size={15} />
      <input type="search" aria-label="Pesquisar peças" placeholder="Pesquisar peças…" value={query} onChange={event => setQuery(event.currentTarget.value)} />
      {query && <button type="button" className="search-clear" aria-label="Limpar busca" onClick={() => setQuery('')}><X size={14} /></button>}
    </div>
    <div className="match-count">
      {query ? `${matches.length} de ${parts.length} ${matches.length === 1 ? 'peça' : 'peças'}` : `${parts.length} peças catalogadas`}
    </div>
    <div className="part-results" aria-label="Resultados de peças">
      {matches.map(p => <button type="button" key={p.id} aria-pressed={p.id === selected} onClick={() => onSelect(p.id)}>{p.name}</button>)}
      {!matches.length && <p>Nenhuma peça encontrada.</p>}
    </div>
    {part && <article className="part-detail">
      <span className="technical-label">{part.subtitle}</span>
      <h3>{part.name}</h3>
      <p>{part.role}</p>
      <dl><dt>Material</dt><dd>{part.material}</dd></dl>
      <div className="detail-actions">
        {onFocus && <button type="button" className="secondary" onClick={onFocus}><Crosshair size={14} /> Focar</button>}
        <button type="button" className="secondary" onClick={isolate}><ScanLine size={14} /> Isolar</button>
        <button type="button" className="secondary" onClick={() => demonstrate(part)}><Play size={14} /> Ver em funcionamento</button>
      </div>
    </article>}
  </div>
}

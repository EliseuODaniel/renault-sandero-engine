import { Search, ScanLine, Play } from 'lucide-react'
import { useState } from 'react'
import type { PartInfo } from '../../engine/components/catalog'

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const animated = new Set(['piston', 'crank', 'rod', 'intakecam', 'exhaustcam', 'intake', 'exhaust', 'spring', 'plug', 'injector', 'chain', 'sprocket', 'phaser', 'lobe', 'belt', 'pulley', 'flywheel', 'pin', 'rings'])
export function Parts({ parts, selected, onSelect, isolate, demonstrate }: {
  parts: PartInfo[], selected: string, onSelect: (id: string) => void, isolate: () => void, demonstrate: (part: PartInfo) => void
}) {
  const [query, setQuery] = useState('')
  const part = parts.find(p => p.id === selected)
  const matches = parts.filter(p => normalize(p.name + ' ' + p.english).includes(normalize(query.trim())))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))
  return <div className="parts-panel">
    <label className="part-search"><Search size={16} /><input type="search" aria-label="Pesquisar peças" placeholder="Pesquisar peças" value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
    {query && <div className="match-count">{matches.length} {matches.length === 1 ? 'peça' : 'peças'}</div>}
    <div className="part-results" aria-label="Resultados de peças">
      {matches.map(p => <button type="button" key={p.id} aria-pressed={p.id === selected} onClick={() => onSelect(p.id)}>{p.name}</button>)}
      {!matches.length && <p>Nenhuma peça encontrada.</p>}
    </div>
    {part && <article className="part-detail">
      <span className="technical-label">{part.english}</span>
      <h3>{part.name}</h3>
      <p>{part.role}</p>
      <dl><dt>Material</dt><dd>{part.material}</dd></dl>
      <div className="detail-actions">
        <button className="secondary" onClick={isolate}><ScanLine size={15} /> Isolar</button>
        {animated.has(part.kind) && <button className="secondary" onClick={() => demonstrate(part)}><Play size={15} /> Demonstrar</button>}
      </div>
    </article>}
  </div>
}

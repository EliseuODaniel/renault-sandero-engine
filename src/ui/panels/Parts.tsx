import { Crosshair, MapPin, Play, ScanLine, Search, Stethoscope, Wrench, X } from 'lucide-react'
import { useState } from 'react'
import type { AudienceLevel } from '../../data/schema'
import type { PartInfo, PartKind } from '../../engine/components/catalog'

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export interface PartsProps {
  parts: readonly PartInfo[]
  selected: string
  onSelect: (id: string) => void
  isolate: () => void
  demonstrate: (part: PartInfo) => void
  onFocus?: () => void
  audienceLevel?: AudienceLevel
  onAudienceLevelChange?: (level: AudienceLevel) => void
  searchAllParts?: readonly PartInfo[]
  onLocatePart?: (kind: PartKind) => void
  onDiagnosePart?: (kind: PartKind) => void
}

export function Parts({
  parts,
  selected,
  onSelect,
  isolate,
  demonstrate,
  onFocus,
  audienceLevel,
  onAudienceLevelChange,
  searchAllParts,
  onLocatePart,
  onDiagnosePart,
}: PartsProps) {
  const [query, setQuery] = useState('')
  const [searchWholeCar, setSearchWholeCar] = useState(false)
  const [localAudience, setLocalAudience] = useState<AudienceLevel>(audienceLevel ?? 'basic')

  const effectiveAudience: AudienceLevel = audienceLevel ?? localAudience
  const setAudience = (next: AudienceLevel) => {
    setLocalAudience(next)
    onAudienceLevelChange?.(next)
  }

  const canSearchWholeCar = Boolean(searchAllParts && searchAllParts.length > parts.length)
  const activePool = searchWholeCar && searchAllParts ? searchAllParts : parts
  const part = activePool.find(p => p.id === selected) ?? parts.find(p => p.id === selected)
  const normalizedQuery = normalize(query.trim())

  const matches = activePool
    .filter(p => {
      if (!normalizedQuery) return true
      const haystack = effectiveAudience === 'technical'
        ? `${p.name} ${p.subtitle} ${p.kind} ${p.material}`
        : `${p.name} ${p.subtitle}`
      return normalize(haystack).includes(normalizedQuery)
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))

  return <div className="parts-panel">
    <div className="part-search">
      <Search size={15} />
      <input
        type="search"
        aria-label="Pesquisar peças"
        placeholder={searchWholeCar ? 'Pesquisar em todo o Sandero…' : 'Pesquisar peças…'}
        value={query}
        onChange={event => setQuery(event.currentTarget.value)}
      />
      {query && <button type="button" className="search-clear" aria-label="Limpar busca" onClick={() => setQuery('')}><X size={14} /></button>}
    </div>

    <div className="parts-toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', justifyContent: 'space-between' }}>
      <div className="audience-toggle" role="group" aria-label="Nível de linguagem" style={{ display: 'inline-flex', gap: '4px' }}>
        <button
          type="button"
          className="secondary"
          aria-pressed={effectiveAudience === 'basic'}
          onClick={() => setAudience('basic')}
        >
          Leigo
        </button>
        <button
          type="button"
          className="secondary"
          aria-pressed={effectiveAudience === 'technical'}
          onClick={() => setAudience('technical')}
        >
          <Wrench size={12} /> Mecânico
        </button>
      </div>

      {canSearchWholeCar && (
        <label className="parts-whole-car-toggle" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={searchWholeCar}
            onChange={event => setSearchWholeCar(event.currentTarget.checked)}
          />
          <span>Buscar no carro todo</span>
        </label>
      )}
    </div>

    <div className="match-count">
      {query
        ? `${matches.length} de ${activePool.length} ${matches.length === 1 ? 'peça' : 'peças'}`
        : `${activePool.length} peças catalogadas${searchWholeCar ? ' (carro todo)' : ''}`}
    </div>
    <div className="part-results" aria-label="Resultados de peças">
      {matches.map(p => <button type="button" key={p.id} aria-pressed={p.id === selected} onClick={() => onSelect(p.id)}>{p.name}</button>)}
      {!matches.length && <p>Nenhuma peça encontrada.</p>}
    </div>
    {part && <article className="part-detail">
      <span className="technical-label">
        {effectiveAudience === 'technical' ? `${part.subtitle} · ${part.kind}` : part.subtitle}
      </span>
      <h3>{part.name}</h3>
      <p>{part.role}</p>
      <dl>
        <dt>Material</dt>
        <dd>{part.material}</dd>
        {effectiveAudience === 'technical' && <>
          <dt>Identificador técnico</dt>
          <dd><code>{part.kind}</code>{part.index !== undefined ? ` (#${part.index})` : ''}</dd>
        </>}
      </dl>
      <div className="detail-actions">
        {onFocus && <button type="button" className="secondary" onClick={onFocus}><Crosshair size={14} /> Focar</button>}
        <button type="button" className="secondary" onClick={isolate}><ScanLine size={14} /> Isolar</button>
        <button type="button" className="secondary" onClick={() => demonstrate(part)}><Play size={14} /> Ver em funcionamento</button>
        {onLocatePart && (
          <button type="button" className="secondary" onClick={() => onLocatePart(part.kind)}>
            <MapPin size={14} /> Localizar no 3D
          </button>
        )}
        {onDiagnosePart && (
          <button type="button" className="secondary" onClick={() => onDiagnosePart(part.kind)}>
            <Stethoscope size={14} /> Diagnosticar
          </button>
        )}
      </div>
    </article>}
  </div>
}

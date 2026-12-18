import { useMemo, useState } from 'react'
import { fuseColorByAmps, fuseSlots } from '../../data/reference/fuses'
import type { FuseBoxLocation, FuseSlot } from '../../data/schema'
import type { PartKind } from '../../engine/components/catalog'

export interface FuseBoxMapProps {
  onLocateBox?: (anchorPart: PartKind, box: FuseBoxLocation) => void
  onSelectPart?: (partKind: PartKind) => void
}

export function FuseBoxMap({ onLocateBox, onSelectPart }: FuseBoxMapProps) {
  const [box, setBox] = useState<FuseBoxLocation>('cabin')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string>('cabin-f17')

  const normalizedQuery = query.trim().toLowerCase()

  const filteredSlots = useMemo(() => {
    return fuseSlots.filter((slot) => {
      if (slot.box !== box) return false
      if (!normalizedQuery) return true
      const haystack = [
        slot.code,
        slot.amps ? `${slot.amps}a` : 'rele',
        ...slot.circuits,
        ...slot.symptoms,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(normalizedQuery)
    })
  }, [box, normalizedQuery])

  const selectedSlot: FuseSlot | undefined =
    filteredSlots.find((s) => s.id === selectedId) ?? filteredSlots[0]

  const boxSlots = useMemo(() => fuseSlots.filter((s) => s.box === box), [box])

  const handleBoxSwitch = (nextBox: FuseBoxLocation) => {
    setBox(nextBox)
    const first = fuseSlots.find((s) => s.box === nextBox)
    if (first) setSelectedId(first.id)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          onClick={() => handleBoxSwitch('cabin')}
          style={{
            padding: '6px 12px',
            borderRadius: 8,
            border: '1px solid rgba(148,163,184,0.35)',
            background: box === 'cabin' ? 'rgba(37,99,235,0.28)' : 'rgba(15,23,42,0.55)',
            color: '#f8fafc',
            fontWeight: box === 'cabin' ? 700 : 500,
            cursor: 'pointer',
          }}
        >
          Cabine (painel esquerdo)
        </button>
        <button
          type="button"
          onClick={() => handleBoxSwitch('engine-bay')}
          style={{
            padding: '6px 12px',
            borderRadius: 8,
            border: '1px solid rgba(148,163,184,0.35)',
            background: box === 'engine-bay' ? 'rgba(37,99,235,0.28)' : 'rgba(15,23,42,0.55)',
            color: '#f8fafc',
            fontWeight: box === 'engine-bay' ? 700 : 500,
            cursor: 'pointer',
          }}
        >
          Cofre do motor (UPC)
        </button>
      </div>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar por sintoma, circuito ou código (ex: lavador, F17, ventoinha, OBD)..."
        aria-label="Buscar fusível ou sintoma"
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: '8px 10px',
          borderRadius: 8,
          border: '1px solid rgba(148,163,184,0.35)',
          background: 'rgba(15,23,42,0.7)',
          color: '#f8fafc',
          fontSize: 13,
        }}
      />

      {/* Grid SVG 2D interativo em cores DIN reais */}
      <div
        style={{
          borderRadius: 10,
          border: '1px solid rgba(148,163,184,0.25)',
          background: 'rgba(2,6,23,0.65)',
          padding: 10,
        }}
      >
        <svg
          viewBox="0 0 360 132"
          role="img"
          aria-label={box === 'cabin' ? 'Mapa da caixa de fusíveis da cabine' : 'Mapa da caixa de fusíveis do cofre'}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          <rect x="2" y="2" width="356" height="128" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          {boxSlots.map((slot, index) => {
            const col = index % 5
            const row = Math.floor(index / 5)
            const x = 14 + col * 68
            const y = 14 + row * 56
            const isMatch = filteredSlots.some((f) => f.id === slot.id)
            const isSelected = selectedSlot?.id === slot.id
            const fill = fuseColorByAmps(slot.amps)
            const textColor = slot.amps === 20 || slot.amps === 25 ? '#0f172a' : '#ffffff'

            return (
              <g
                key={slot.id}
                onClick={() => setSelectedId(slot.id)}
                style={{ cursor: 'pointer', opacity: isMatch ? 1 : 0.25 }}
              >
                <rect
                  x={x}
                  y={y}
                  width={60}
                  height={44}
                  rx={slot.kind === 'relay' ? 4 : 7}
                  fill={fill}
                  stroke={isSelected ? '#f8fafc' : '#1e293b'}
                  strokeWidth={isSelected ? 2.5 : 1}
                />
                <text
                  x={x + 30}
                  y={y + 19}
                  textAnchor="middle"
                  fill={textColor}
                  fontSize="12"
                  fontWeight="700"
                >
                  {slot.code}
                </text>
                <text
                  x={x + 30}
                  y={y + 34}
                  textAnchor="middle"
                  fill={textColor}
                  fontSize="10"
                  fontWeight="600"
                >
                  {slot.amps ? `${slot.amps} A` : 'RELÉ'}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      {/* Cartão de detalhe */}
      {selectedSlot ? (
        <div
          style={{
            borderRadius: 10,
            border: '1px solid rgba(148,163,184,0.3)',
            background: 'rgba(15,23,42,0.72)',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  display: 'inline-block',
                  width: 12,
                  height: 12,
                  borderRadius: 3,
                  background: fuseColorByAmps(selectedSlot.amps),
                  border: '1px solid rgba(255,255,255,0.4)',
                }}
              />
              <strong style={{ color: '#f8fafc', fontSize: 15 }}>
                {selectedSlot.code} · {selectedSlot.amps ? `${selectedSlot.amps} A (DIN)` : 'Relé eletromecânico'}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => onLocateBox?.(selectedSlot.anchorPart, selectedSlot.box)}
              style={{
                padding: '5px 10px',
                borderRadius: 7,
                border: '1px solid rgba(56,189,248,0.5)',
                background: 'rgba(14,165,233,0.2)',
                color: '#e0f2fe',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Localizar caixa no 3D
            </button>
          </div>

          <div style={{ fontSize: 13, color: '#cbd5e1' }}>
            <strong>Circuitos:</strong> {selectedSlot.circuits.join(' · ')}
          </div>
          <div style={{ fontSize: 13, color: '#cbd5e1' }}>
            <strong>Sintomas típicos:</strong> {selectedSlot.symptoms.join(' · ')}
          </div>

          {selectedSlot.relatedParts.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>Peças relacionadas:</span>
              {selectedSlot.relatedParts.map((part) => (
                <button
                  key={part}
                  type="button"
                  onClick={() => onSelectPart?.(part)}
                  style={{
                    padding: '2px 8px',
                    borderRadius: 999,
                    border: '1px solid rgba(148,163,184,0.35)',
                    background: 'rgba(30,41,59,0.8)',
                    color: '#e2e8f0',
                    fontSize: 11,
                    cursor: 'pointer',
                  }}
                >
                  {part}
                </button>
              ))}
            </div>
          )}

          {selectedSlot.batchNote && (
            <div
              style={{
                fontSize: 12,
                color: '#fde68a',
                background: 'rgba(245,158,11,0.14)',
                border: '1px solid rgba(245,158,11,0.35)',
                borderRadius: 8,
                padding: '8px 10px',
              }}
            >
              <strong>Atenção (tampa):</strong> {selectedSlot.batchNote}
            </div>
          )}
        </div>
      ) : (
        <div style={{ fontSize: 13, color: '#94a3b8' }}>
          Nenhum fusível ou relé encontrado para &ldquo;{query}&rdquo; nesta caixa.
        </div>
      )}
    </div>
  )
}

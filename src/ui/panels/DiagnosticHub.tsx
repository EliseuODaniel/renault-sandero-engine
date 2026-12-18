import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Cpu,
  Crosshair,
  Ear,
  Eye,
  Hand,
  Info,
  RotateCcw,
  Search,
  Wrench,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import type {
  AudienceLevel,
  DiagnosticNode,
  DiagnosticTree,
  DtcEntry,
  RepairGuide,
} from '../../data/schema'
import type { PartKind } from '../../engine/components/catalog'
import type { CameraFocus } from '../../scene/view'
import { SafetyGateBanner } from '../components/SafetyGateBanner'
import { VirtualBenchCard } from './VirtualBenchCard'

export interface DiagnosticHubProps {
  trees: readonly DiagnosticTree[]
  dtcs: readonly DtcEntry[]
  guides: readonly RepairGuide[]
  audienceLevel: AudienceLevel
  activeTreeId: string | null
  activeNodeId: string | null
  onSelectTree: (treeId: string | null) => void
  onSelectNode: (nodeId: string) => void
  onOpenGuide: (guideId: string) => void
  onFocusParts: (parts: readonly PartKind[], cameraFocus?: CameraFocus) => void
  washerSlot?: ReactNode
}

const SEVERITY_META: Record<
  DiagnosticTree['severity'],
  { label: string; bg: string; border: string; fg: string }
> = {
  info: {
    label: 'Informativo',
    bg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.4)',
    fg: '#7dd3fc',
  },
  attention: {
    label: 'Atenção',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.42)',
    fg: '#fcd34d',
  },
  'stop-now': {
    label: 'Pare o motor',
    bg: 'rgba(239, 68, 68, 0.18)',
    border: 'rgba(239, 68, 68, 0.55)',
    fg: '#fca5a5',
  },
}

const PROBABILITY_META: Record<'high' | 'medium' | 'low', { label: string; color: string }> = {
  high: { label: 'Alta prob.', color: '#fca5a5' },
  medium: { label: 'Média prob.', color: '#fcd34d' },
  low: { label: 'Baixa prob.', color: '#93c5fd' },
}

const METHOD_META: Record<
  NonNullable<DiagnosticNode['method']>,
  { label: string; icon: typeof Eye }
> = {
  visual: { label: 'Inspeção visual', icon: Eye },
  sound: { label: 'Inspeção auditiva', icon: Ear },
  multimeter: { label: 'Teste com multímetro', icon: Activity },
  obd2: { label: 'Leitura OBD-II', icon: Cpu },
  physical: { label: 'Teste físico', icon: Hand },
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function isWasherTree(tree: DiagnosticTree): boolean {
  const id = tree.id.toLowerCase()
  return tree.system === 'washer' || id.includes('washer') || id.includes('lavador')
}

export function DiagnosticHub({
  trees,
  dtcs,
  guides,
  audienceLevel,
  activeTreeId,
  activeNodeId,
  onSelectTree,
  onSelectNode,
  onOpenGuide,
  onFocusParts,
  washerSlot,
}: DiagnosticHubProps) {
  const [query, setQuery] = useState('')
  const [nodeHistory, setNodeHistory] = useState<string[]>([])

  const activeTree = useMemo(
    () => (activeTreeId ? trees.find((t) => t.id === activeTreeId) ?? null : null),
    [trees, activeTreeId],
  )

  const currentNodeId = activeTree ? activeNodeId ?? activeTree.entryNodeId : null
  const currentNode = activeTree && currentNodeId ? activeTree.nodes[currentNodeId] ?? null : null

  const normalizedQuery = normalize(query)

  const filteredTrees = useMemo(() => {
    if (!normalizedQuery) return trees
    return trees.filter((tree) => {
      const haystack = [
        tree.symptom,
        ...tree.aliases,
        ...tree.dtcCodes,
        ...tree.hypotheses.map((h) => h.cause),
      ]
        .map(normalize)
        .join(' ')
      return haystack.includes(normalizedQuery)
    })
  }, [trees, normalizedQuery])

  const filteredDtcs = useMemo(() => {
    if (!normalizedQuery) return []
    return dtcs.filter((dtc) => {
      const haystack = [dtc.code, dtc.title, dtc.meaningBasic, dtc.meaningTechnical]
        .map(normalize)
        .join(' ')
      return haystack.includes(normalizedQuery)
    })
  }, [dtcs, normalizedQuery])

  const sortedHypotheses = useMemo(() => {
    if (!activeTree) return []
    return [...activeTree.hypotheses].sort((a, b) => a.rank - b.rank)
  }, [activeTree])

  const linkedGuide = useMemo(() => {
    if (!currentNode?.repairGuideId) return null
    return guides.find((g) => g.id === currentNode.repairGuideId) ?? null
  }, [guides, currentNode])

  function handleOpenTree(treeId: string) {
    setNodeHistory([])
    onSelectTree(treeId)
  }

  function handleBranch(nextNodeId: string) {
    if (currentNodeId) {
      setNodeHistory((prev) => [...prev, currentNodeId])
    }
    onSelectNode(nextNodeId)
  }

  function handleStepBack() {
    if (nodeHistory.length === 0) return
    const prevNodeId = nodeHistory[nodeHistory.length - 1]
    setNodeHistory((prev) => prev.slice(0, -1))
    onSelectNode(prevNodeId)
  }

  function handleRestartTree() {
    if (!activeTree) return
    setNodeHistory([])
    onSelectNode(activeTree.entryNodeId)
  }

  // Active diagnostic tree view
  if (activeTree) {
    const sev = SEVERITY_META[activeTree.severity]
    const methodInfo = currentNode?.method ? METHOD_META[currentNode.method] : null
    const MethodIcon = methodInfo?.icon ?? Info

    return (
      <section
        className="diagnostic-hub is-tree-open"
        aria-label={`Diagnóstico: ${activeTree.symptom}`}
        style={{ display: 'grid', gap: '12px' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => {
              setNodeHistory([])
              onSelectTree(null)
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 10px',
              borderRadius: '7px',
              background: 'var(--inset, #0f1318)',
              border: '1px solid var(--border, #262d38)',
              fontSize: '0.78rem',
              color: 'var(--muted, #9aa4b2)',
            }}
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Todos os sintomas</span>
          </button>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '3px 9px',
              borderRadius: '999px',
              background: sev.bg,
              border: `1px solid ${sev.border}`,
              color: sev.fg,
              fontSize: '0.73rem',
              fontWeight: 600,
            }}
          >
            {activeTree.severity === 'stop-now' ? (
              <AlertOctagon size={12} aria-hidden="true" />
            ) : activeTree.severity === 'attention' ? (
              <AlertTriangle size={12} aria-hidden="true" />
            ) : (
              <Info size={12} aria-hidden="true" />
            )}
            {sev.label}
          </span>
        </div>

        <div style={{ display: 'grid', gap: '4px' }}>
          <h3 style={{ margin: 0, fontSize: '0.98rem', lineHeight: 1.3 }}>{activeTree.symptom}</h3>
          {activeTree.dtcCodes.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              {activeTree.dtcCodes.map((code) => (
                <code
                  key={code}
                  style={{
                    fontFamily: 'var(--mono, monospace)',
                    fontSize: '0.72rem',
                    padding: '2px 6px',
                    borderRadius: '5px',
                    background: 'var(--inset, #0f1318)',
                    border: '1px solid var(--border, #262d38)',
                    color: 'var(--accent, #f2c84b)',
                  }}
                >
                  {code}
                </code>
              ))}
            </div>
          )}
        </div>

        {/* Coupled WasherControl slot when washer tree is active */}
        {isWasherTree(activeTree) && washerSlot && (
          <div className="diagnostic-washer-slot">{washerSlot}</div>
        )}

        {/* Current interactive node card */}
        {currentNode && (
          <div
            style={{
              display: 'grid',
              gap: '10px',
              padding: '12px',
              borderRadius: 'var(--radius, 10px)',
              background: 'var(--panel-elevated, #1b2029)',
              border: '1px solid var(--border-strong, #374151)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '0.72rem',
                  fontFamily: 'var(--mono, monospace)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--accent, #f2c84b)',
                }}
              >
                <MethodIcon size={13} aria-hidden="true" />
                {methodInfo
                  ? methodInfo.label
                  : currentNode.kind === 'conclusion'
                    ? 'Conclusão'
                    : 'Verificação'}
              </span>

              {currentNode.focusParts.length > 0 && (
                <button
                  type="button"
                  onClick={() => onFocusParts(currentNode.focusParts, currentNode.cameraFocus)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    background: 'var(--inset, #0f1318)',
                    border: '1px solid var(--border-strong, #374151)',
                    fontSize: '0.74rem',
                    color: 'var(--accent, #f2c84b)',
                  }}
                >
                  <Crosshair size={13} aria-hidden="true" />
                  Focar peça no 3D
                </button>
              )}
            </div>

            <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.5, color: '#f3f4f6' }}>
              {currentNode.prompt}
            </p>

            {currentNode.expectedValue && (
              <div
                style={{
                  padding: '7px 10px',
                  borderRadius: '7px',
                  background: 'var(--inset, #0f1318)',
                  border: '1px solid var(--border, #262d38)',
                  fontSize: '0.78rem',
                  fontFamily: 'var(--mono, monospace)',
                  color: '#86efac',
                }}
              >
                Valor esperado: {currentNode.expectedValue}
              </div>
            )}

            {(currentNode.method === 'multimeter' || currentNode.method === 'obd2') && (
              <VirtualBenchCard
                method={currentNode.method}
                expectedValue={currentNode.expectedValue}
              />
            )}

            <SafetyGateBanner
              gate={currentNode.safetyGate}
              warning={currentNode.safetyWarning}
              severity={activeTree.severity}
            />

            {/* Branch buttons */}
            {currentNode.branches && currentNode.branches.length > 0 && (
              <div style={{ display: 'grid', gap: '6px' }}>
                {currentNode.branches.map((branch) => (
                  <button
                    key={`${branch.label}-${branch.nextNodeId}`}
                    type="button"
                    onClick={() => handleBranch(branch.nextNodeId)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 11px',
                      borderRadius: '8px',
                      background: 'var(--inset, #0f1318)',
                      border: '1px solid var(--border-strong, #374151)',
                      textAlign: 'left',
                      fontSize: '0.82rem',
                      fontWeight: 500,
                    }}
                  >
                    <span>{branch.label}</span>
                    <ChevronRight size={15} aria-hidden="true" style={{ color: 'var(--accent, #f2c84b)' }} />
                  </button>
                ))}
              </div>
            )}

            {/* Repair guide CTA */}
            {currentNode.repairGuideId && (
              <button
                type="button"
                onClick={() => onOpenGuide(currentNode.repairGuideId!)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: 'var(--accent-soft, rgba(242, 200, 75, 0.14))',
                  border: '1px solid var(--accent, #f2c84b)',
                  color: 'var(--accent, #f2c84b)',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                <Wrench size={15} aria-hidden="true" />
                <span>
                  {linkedGuide ? `Abrir guia DIY: ${linkedGuide.title}` : 'Abrir guia de reparo passo a passo'}
                </span>
              </button>
            )}

            {/* Back / Restart controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', paddingTop: '2px' }}>
              <button
                type="button"
                disabled={nodeHistory.length === 0}
                onClick={handleStepBack}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 9px',
                  borderRadius: '6px',
                  background: 'transparent',
                  border: '1px solid var(--border, #262d38)',
                  fontSize: '0.76rem',
                  color: 'var(--muted, #9aa4b2)',
                  opacity: nodeHistory.length === 0 ? 0.45 : 1,
                  cursor: nodeHistory.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                <ArrowLeft size={13} aria-hidden="true" />
                Voltar passo
              </button>

              <button
                type="button"
                onClick={handleRestartTree}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 9px',
                  borderRadius: '6px',
                  background: 'transparent',
                  border: '1px solid var(--border, #262d38)',
                  fontSize: '0.76rem',
                  color: 'var(--muted, #9aa4b2)',
                }}
              >
                <RotateCcw size={13} aria-hidden="true" />
                Reiniciar árvore
              </button>
            </div>
          </div>
        )}

        {/* Ranked hypotheses */}
        {sortedHypotheses.length > 0 && (
          <div
            style={{
              display: 'grid',
              gap: '6px',
              padding: '10px 12px',
              borderRadius: 'var(--radius, 10px)',
              background: 'var(--inset, #0f1318)',
              border: '1px solid var(--border, #262d38)',
            }}
          >
            <strong
              style={{
                fontSize: '0.74rem',
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'var(--muted, #9aa4b2)',
              }}
            >
              Hipóteses mais comuns nas oficinas BR
            </strong>
            <div style={{ display: 'grid', gap: '5px' }}>
              {sortedHypotheses.map((h) => {
                const prob = PROBABILITY_META[h.probability]
                return (
                  <button
                    key={`${h.rank}-${h.cause}`}
                    type="button"
                    onClick={() => onFocusParts([h.partKind])}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '7px 9px',
                      borderRadius: '7px',
                      background: 'var(--panel, #151920)',
                      border: '1px solid var(--border, #262d38)',
                      textAlign: 'left',
                      fontSize: '0.8rem',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <code
                        style={{
                          fontFamily: 'var(--mono, monospace)',
                          color: 'var(--accent, #f2c84b)',
                          fontWeight: 700,
                        }}
                      >
                        #{h.rank}
                      </code>
                      <span>{h.cause}</span>
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '0.72rem',
                        color: prob.color,
                        flexShrink: 0,
                      }}
                    >
                      {prob.label}
                      <Crosshair size={12} aria-hidden="true" />
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </section>
    )
  }

  // Symptom list + search view
  return (
    <section className="diagnostic-hub" aria-label="Central de diagnóstico" style={{ display: 'grid', gap: '12px' }}>
      {/* Quick search */}
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '7px 10px',
          borderRadius: '8px',
          background: 'var(--inset, #0f1318)',
          border: '1px solid var(--border-strong, #374151)',
        }}
      >
        <Search size={15} aria-hidden="true" style={{ color: 'var(--muted, #9aa4b2)' }} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder='Buscar sintoma ou DTC (ex: P0300, falhando, água)...'
          aria-label="Buscar sintoma ou código DTC"
          style={{
            flex: 1,
            minWidth: 0,
            background: 'transparent',
            border: 'none',
            color: '#eef1f5',
            fontSize: '0.83rem',
            outline: 'none',
          }}
        />
      </label>

      {/* Matching DTCs when searching */}
      {filteredDtcs.length > 0 && (
        <div style={{ display: 'grid', gap: '6px' }}>
          <strong
            style={{
              fontSize: '0.72rem',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--muted, #9aa4b2)',
            }}
          >
            Códigos DTC encontrados ({filteredDtcs.length})
          </strong>
          {filteredDtcs.map((dtc) => (
            <button
              key={dtc.code}
              type="button"
              onClick={() => {
                if (dtc.relatedParts.length > 0) onFocusParts(dtc.relatedParts)
                handleOpenTree(dtc.diagnosticTreeId)
              }}
              style={{
                display: 'grid',
                gap: '4px',
                padding: '9px 11px',
                borderRadius: '8px',
                background: 'var(--panel-elevated, #1b2029)',
                border: '1px solid var(--border, #262d38)',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <code
                    style={{
                      fontFamily: 'var(--mono, monospace)',
                      fontWeight: 700,
                      fontSize: '0.78rem',
                      color: 'var(--accent, #f2c84b)',
                    }}
                  >
                    {dtc.code}
                  </code>
                  <strong style={{ fontSize: '0.83rem' }}>{dtc.title}</strong>
                </span>
                <ChevronRight size={14} aria-hidden="true" style={{ color: 'var(--muted, #9aa4b2)' }} />
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--muted, #9aa4b2)', lineHeight: 1.4 }}>
                {audienceLevel === 'technical' ? dtc.meaningTechnical : dtc.meaningBasic}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Symptom trees list */}
      <div style={{ display: 'grid', gap: '7px' }}>
        <strong
          style={{
            fontSize: '0.72rem',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'var(--muted, #9aa4b2)',
          }}
        >
          Sintomas frequentes ({filteredTrees.length})
        </strong>

        {filteredTrees.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted, #9aa4b2)' }}>
            Nenhum sintoma ou DTC encontrado para &ldquo;{query}&rdquo;.
          </p>
        ) : (
          filteredTrees.map((tree) => {
            const sev = SEVERITY_META[tree.severity]
            return (
              <button
                key={tree.id}
                type="button"
                onClick={() => handleOpenTree(tree.id)}
                style={{
                  display: 'grid',
                  gap: '6px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius, 10px)',
                  background: 'var(--panel-elevated, #1b2029)',
                  border: '1px solid var(--border, #262d38)',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <strong style={{ fontSize: '0.86rem', lineHeight: 1.35 }}>{tree.symptom}</strong>
                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: '999px',
                      background: sev.bg,
                      border: `1px solid ${sev.border}`,
                      color: sev.fg,
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      flexShrink: 0,
                    }}
                  >
                    {sev.label}
                  </span>
                </div>

                {tree.dtcCodes.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {tree.dtcCodes.map((code) => (
                      <code
                        key={code}
                        style={{
                          fontFamily: 'var(--mono, monospace)',
                          fontSize: '0.7rem',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          background: 'var(--inset, #0f1318)',
                          color: 'var(--muted, #9aa4b2)',
                        }}
                      >
                        {code}
                      </code>
                    ))}
                  </div>
                )}
              </button>
            )
          })
        )}
      </div>
    </section>
  )
}

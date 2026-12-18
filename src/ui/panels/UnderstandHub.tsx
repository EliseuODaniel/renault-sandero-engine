import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  GraduationCap,
  PlayCircle,
  Search,
  Sparkles,
  Target,
  Wrench,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { causalChains } from '../../data/learning/causal-chains'
import { glossaryEntries } from '../../data/learning/glossary'
import { spatialQuizzes } from '../../data/learning/spatial-quizzes'
import type { AudienceLevel, CausalChain, SpatialQuizItem } from '../../data/schema'
import type { PartKind } from '../../engine/components/catalog'
import { descriptions } from '../../engine/components/catalog'
import { vehicleSystems } from '../../engine/components/vehicle-systems'
import type { CameraFocus } from '../../scene/view'
import { GlossaryTerm } from '../components/GlossaryTerm'
import { SpatialQuizBar } from './SpatialQuizBar'

export type UnderstandSubTab = 'story' | 'chains' | 'guides' | 'quiz' | 'glossary'
export type AnimatedGuideId = 'cycle' | 'drive' | 'gearbox'

export interface UnderstandHubProps {
  audienceLevel: AudienceLevel
  onChangeAudienceLevel: (level: AudienceLevel) => void
  activeSubTab?: UnderstandSubTab
  onChangeSubTab?: (tab: UnderstandSubTab) => void
  storySlot?: ReactNode
  lastClickedPartKind?: PartKind | null
  onFocusParts?: (partKinds: readonly PartKind[], cameraFocus?: CameraFocus) => void
  onStartAnimatedGuide?: (guideId: AnimatedGuideId) => void
}

const animatedGuides: readonly {
  id: AnimatedGuideId
  title: string
  badge: string
  basic: string
  technical: string
}[] = [
  {
    id: 'cycle',
    title: 'Ciclo 4 tempos (B4D 3 cilindros)',
    badge: '720° · 1-2-3',
    basic: 'Veja em câmera lenta como ar e combustível entram, explodem e saem em cada um dos 3 cilindros.',
    technical: 'Inspeção sincronizada de admissão, compressão (12:1), combustão com avanço APMS e escape a cada 240°.',
  },
  {
    id: 'drive',
    title: 'Da partida até as rodas girando',
    badge: 'Partida → Rodas',
    basic: 'Acompanhe o caminho completo: bateria gira o motor de partida, o motor pega e leva força até as rodas dianteiras.',
    technical: 'Fluxo integrado: circuito de partida 12 V, alimentação Flex, lubrificação, arrefecimento, acoplamento CSC e semieixos.',
  },
  {
    id: 'gearbox',
    title: 'Por dentro do câmbio manual JH3',
    badge: '5 marchas + Ré',
    basic: 'Entenda como a alavanca em H escolhe as engrenagens e por que a ré precisa de uma terceira engrenagem.',
    technical: 'Engrenamento entre eixo primário, luvas sincronizadoras, eixo secundário, engrenagem intermediária da ré e redução final 4,93:1.',
  },
]

const subTabs: readonly { id: UnderstandSubTab; label: string }[] = [
  { id: 'story', label: 'Storytelling' },
  { id: 'chains', label: 'Cadeias Causa-Efeito' },
  { id: 'guides', label: 'Guias Animados' },
  { id: 'quiz', label: 'Quizzes 3D' },
  { id: 'glossary', label: 'Glossário' },
]

export function UnderstandHub({
  audienceLevel,
  onChangeAudienceLevel,
  activeSubTab,
  onChangeSubTab,
  storySlot,
  lastClickedPartKind = null,
  onFocusParts,
  onStartAnimatedGuide,
}: UnderstandHubProps) {
  const [internalTab, setInternalTab] = useState<UnderstandSubTab>('chains')
  const [selectedChainId, setSelectedChainId] = useState<string>(causalChains[0]?.id ?? '')
  const [chainStepIndex, setChainStepIndex] = useState(0)
  const [quizIndex, setQuizIndex] = useState(0)
  const [glossaryQuery, setGlossaryQuery] = useState('')

  const currentTab = activeSubTab ?? internalTab
  const setTab = (tab: UnderstandSubTab) => {
    setInternalTab(tab)
    onChangeSubTab?.(tab)
  }

  const activeChain: CausalChain | undefined =
    causalChains.find(item => item.id === selectedChainId) ?? causalChains[0]

  const activeStep = activeChain?.steps[chainStepIndex] ?? activeChain?.steps[0]

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase()
    if (!q) return glossaryEntries
    return glossaryEntries.filter(
      entry =>
        entry.term.toLowerCase().includes(q) ||
        entry.full.toLowerCase().includes(q) ||
        entry.basic.toLowerCase().includes(q) ||
        entry.technical.toLowerCase().includes(q),
    )
  }, [glossaryQuery])

  const selectChain = (chain: CausalChain) => {
    setSelectedChainId(chain.id)
    setChainStepIndex(0)
    const first = chain.steps[0]
    if (first) {
      onFocusParts?.(first.partKinds, first.cameraFocus)
    }
  }

  const goToChainStep = (nextStep: number) => {
    if (!activeChain) return
    const clamped = Math.max(0, Math.min(nextStep, activeChain.steps.length - 1))
    setChainStepIndex(clamped)
    const step = activeChain.steps[clamped]
    if (step) {
      onFocusParts?.(step.partKinds, step.cameraFocus)
    }
  }

  const handleQuizHint = (quiz: SpatialQuizItem) => {
    onFocusParts?.(quiz.answerPartKinds, quiz.cameraFocus)
  }

  return (
    <section
      className="understand-hub"
      aria-label="Pilar Entender Profundamente"
      style={{ display: 'grid', gap: '12px' }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={16} color="#38bdf8" />
          <strong style={{ fontSize: '0.95rem', color: '#f8fafc' }}>Entender Profundamente</strong>
        </div>

        <div
          role="group"
          aria-label="Nível de linguagem"
          style={{
            display: 'inline-flex',
            borderRadius: '999px',
            padding: '2px',
            background: 'rgba(15, 23, 42, 0.8)',
            border: '1px solid rgba(148, 163, 184, 0.25)',
          }}
        >
          <button
            type="button"
            aria-pressed={audienceLevel === 'basic'}
            onClick={() => onChangeAudienceLevel('basic')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 10px',
              borderRadius: '999px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.75rem',
              fontWeight: 600,
              background: audienceLevel === 'basic' ? 'rgba(56, 189, 248, 0.25)' : 'transparent',
              color: audienceLevel === 'basic' ? '#e0f2fe' : '#94a3b8',
            }}
          >
            <GraduationCap size={13} />
            Leigo
          </button>
          <button
            type="button"
            aria-pressed={audienceLevel === 'technical'}
            onClick={() => onChangeAudienceLevel('technical')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 10px',
              borderRadius: '999px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.75rem',
              fontWeight: 600,
              background: audienceLevel === 'technical' ? 'rgba(56, 189, 248, 0.25)' : 'transparent',
              color: audienceLevel === 'technical' ? '#e0f2fe' : '#94a3b8',
            }}
          >
            <Wrench size={13} />
            Mecânico
          </button>
        </div>
      </header>

      <nav
        role="tablist"
        aria-label="Ferramentas do Pilar Entender"
        style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}
      >
        {subTabs.map(tab => {
          const active = currentTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(tab.id)}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: active ? 700 : 500,
                border: active
                  ? '1px solid rgba(56, 189, 248, 0.55)'
                  : '1px solid rgba(148, 163, 184, 0.22)',
                background: active ? 'rgba(56, 189, 248, 0.18)' : 'rgba(15, 23, 42, 0.6)',
                color: active ? '#e0f2fe' : '#cbd5e1',
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          )
        })}
      </nav>

      {currentTab === 'story' && (
        <div role="tabpanel" aria-label="Storytelling">
          {storySlot ?? (
            <p style={{ margin: 0, fontSize: '0.84rem', color: '#94a3b8' }}>
              Selecione um capítulo do Storytelling para percorrer o motor B4D 1.0 SCe do macro ao micro.
            </p>
          )}
        </div>
      )}

      {currentTab === 'chains' && activeChain && activeStep && (
        <div role="tabpanel" aria-label="Cadeias Causa-Efeito" style={{ display: 'grid', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {causalChains.map(chain => {
              const selected = chain.id === activeChain.id
              return (
                <button
                  key={chain.id}
                  type="button"
                  onClick={() => selectChain(chain)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '5px 9px',
                    borderRadius: '8px',
                    fontSize: '0.74rem',
                    fontWeight: selected ? 700 : 500,
                    border: selected
                      ? '1px solid rgba(56, 189, 248, 0.5)'
                      : '1px solid rgba(148, 163, 184, 0.2)',
                    background: selected ? 'rgba(56, 189, 248, 0.16)' : 'rgba(15, 23, 42, 0.55)',
                    color: selected ? '#e0f2fe' : '#cbd5e1',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <GitBranch size={12} />
                  <span>{vehicleSystems[chain.system].label}</span>
                </button>
              )
            })}
          </div>

          <article
            style={{
              display: 'grid',
              gap: '10px',
              padding: '12px',
              borderRadius: '12px',
              border: '1px solid rgba(148, 163, 184, 0.24)',
              background: 'rgba(15, 23, 42, 0.72)',
            }}
          >
            <div>
              <strong style={{ display: 'block', fontSize: '0.9rem', color: '#f8fafc' }}>
                {activeChain.title}
              </strong>
              <small style={{ color: '#94a3b8', fontSize: '0.76rem' }}>{activeChain.subtitle}</small>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {activeChain.steps.map((step, idx) => (
                <button
                  key={step.title}
                  type="button"
                  onClick={() => goToChainStep(idx)}
                  style={{
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontSize: '0.72rem',
                    fontWeight: idx === chainStepIndex ? 700 : 500,
                    border:
                      idx === chainStepIndex
                        ? '1px solid #38bdf8'
                        : '1px solid rgba(148, 163, 184, 0.22)',
                    background:
                      idx === chainStepIndex ? 'rgba(56, 189, 248, 0.22)' : 'rgba(30, 41, 59, 0.6)',
                    color: idx === chainStepIndex ? '#e0f2fe' : '#94a3b8',
                    cursor: 'pointer',
                  }}
                >
                  Passo {idx + 1}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gap: '6px' }}>
              <strong style={{ fontSize: '0.84rem', color: '#38bdf8' }}>{activeStep.title}</strong>
              <p style={{ margin: 0, fontSize: '0.83rem', color: '#e2e8f0', lineHeight: 1.5 }}>
                {audienceLevel === 'technical' ? activeStep.technical : activeStep.basic}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Peças em destaque:</span>
              {activeStep.partKinds.map(kind => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onFocusParts?.([kind], activeStep.cameraFocus)}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '999px',
                    border: '1px solid rgba(148, 163, 184, 0.28)',
                    background: 'rgba(30, 41, 59, 0.75)',
                    color: '#e2e8f0',
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                  }}
                >
                  {descriptions[kind][0]}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <button
                type="button"
                className="secondary"
                disabled={chainStepIndex <= 0}
                onClick={() => goToChainStep(chainStepIndex - 1)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <ChevronLeft size={14} /> Anterior
              </button>
              <button
                type="button"
                className="primary"
                disabled={chainStepIndex >= activeChain.steps.length - 1}
                onClick={() => goToChainStep(chainStepIndex + 1)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                Próximo elo <ChevronRight size={14} />
              </button>
            </div>
          </article>
        </div>
      )}

      {currentTab === 'guides' && (
        <div role="tabpanel" aria-label="Guias Animados" style={{ display: 'grid', gap: '8px' }}>
          {animatedGuides.map(guide => (
            <article
              key={guide.id}
              style={{
                display: 'grid',
                gap: '6px',
                padding: '11px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.24)',
                background: 'rgba(15, 23, 42, 0.7)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <strong style={{ fontSize: '0.86rem', color: '#f8fafc' }}>{guide.title}</strong>
                <span
                  style={{
                    fontSize: '0.7rem',
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: 'rgba(56, 189, 248, 0.14)',
                    color: '#7dd3fc',
                  }}
                >
                  {guide.badge}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#cbd5e1', lineHeight: 1.45 }}>
                {audienceLevel === 'technical' ? guide.technical : guide.basic}
              </p>
              <div>
                <button
                  type="button"
                  className="primary"
                  onClick={() => onStartAnimatedGuide?.(guide.id)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <PlayCircle size={14} />
                  Iniciar guia 3D
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {currentTab === 'quiz' && (
        <div role="tabpanel" aria-label="Quizzes 3D">
          <SpatialQuizBar
            quizzes={spatialQuizzes}
            activeIndex={quizIndex}
            lastClickedPartKind={lastClickedPartKind}
            onSelectQuiz={idx => setQuizIndex(idx)}
            onFocusHint={handleQuizHint}
          />
        </div>
      )}

      {currentTab === 'glossary' && (
        <div role="tabpanel" aria-label="Glossário técnico" style={{ display: 'grid', gap: '10px' }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              background: 'rgba(15, 23, 42, 0.75)',
            }}
          >
            <Search size={14} color="#94a3b8" />
            <input
              type="search"
              value={glossaryQuery}
              onChange={event => setGlossaryQuery(event.target.value)}
              placeholder="Buscar termo (ex.: VVT, DOT 4, JH3, APMS)..."
              aria-label="Buscar termo no glossário"
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: '#f8fafc',
                fontSize: '0.82rem',
              }}
            />
          </label>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {glossaryEntries.map(entry => (
              <GlossaryTerm key={entry.term} term={entry.term} entry={entry} audienceLevel={audienceLevel} />
            ))}
          </div>

          <div style={{ display: 'grid', gap: '8px' }}>
            {filteredGlossary.map(entry => (
              <article
                key={entry.term}
                style={{
                  display: 'grid',
                  gap: '4px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  background: 'rgba(15, 23, 42, 0.65)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <BookOpen size={13} color="#38bdf8" />
                  <strong style={{ fontSize: '0.84rem', color: '#f8fafc' }}>{entry.term}</strong>
                  <small style={{ fontSize: '0.73rem', color: '#94a3b8' }}>{entry.full}</small>
                </div>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#e2e8f0', lineHeight: 1.45 }}>
                  {audienceLevel === 'technical' ? entry.technical : entry.basic}
                </p>
              </article>
            ))}
            {filteredGlossary.length === 0 && (
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8' }}>
                Nenhum termo encontrado para "{glossaryQuery}".
              </p>
            )}
          </div>
        </div>
      )}

      {currentTab === 'quiz' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#64748b' }}>
          <Target size={12} />
          <span>Dica: gire o modelo 3D ou use Raio X para encontrar peças internas.</span>
        </div>
      )}
    </section>
  )
}

import { ArrowRight, CheckCircle2, HelpCircle, Lightbulb, RotateCcw, Target } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { SpatialQuizItem } from '../../data/schema'
import { descriptions, type PartKind } from '../../engine/components/catalog'
import { vehicleSystems } from '../../engine/components/vehicle-systems'

export interface SpatialQuizBarProps {
  quizzes: readonly SpatialQuizItem[]
  activeIndex: number
  lastClickedPartKind: PartKind | null
  onSelectQuiz: (index: number) => void
  onFocusHint: (quiz: SpatialQuizItem) => void
}

type FeedbackState =
  | { status: 'idle' }
  | { status: 'correct'; clickedKind: PartKind }
  | { status: 'retry'; clickedKind: PartKind }

export function SpatialQuizBar({
  quizzes,
  activeIndex,
  lastClickedPartKind,
  onSelectQuiz,
  onFocusHint,
}: SpatialQuizBarProps) {
  const [showHint, setShowHint] = useState(false)
  const [solvedIds, setSolvedIds] = useState<readonly string[]>([])
  const [feedback, setFeedback] = useState<FeedbackState>({ status: 'idle' })
  const lastProcessedRef = useRef<{ index: number; part: PartKind | null }>({
    index: activeIndex,
    part: lastClickedPartKind,
  })

  const safeIndex = quizzes.length > 0 ? Math.max(0, Math.min(activeIndex, quizzes.length - 1)) : 0
  const quiz = quizzes[safeIndex]

  useEffect(() => {
    setShowHint(false)
    setFeedback({ status: 'idle' })
    lastProcessedRef.current = { index: safeIndex, part: lastClickedPartKind }
  }, [safeIndex])

  useEffect(() => {
    if (!quiz || !lastClickedPartKind) return
    if (
      lastProcessedRef.current.index === safeIndex &&
      lastProcessedRef.current.part === lastClickedPartKind
    ) {
      return
    }
    lastProcessedRef.current = { index: safeIndex, part: lastClickedPartKind }

    if (quiz.answerPartKinds.includes(lastClickedPartKind)) {
      setFeedback({ status: 'correct', clickedKind: lastClickedPartKind })
      setSolvedIds(prev => (prev.includes(quiz.id) ? prev : [...prev, quiz.id]))
    } else {
      setFeedback({ status: 'retry', clickedKind: lastClickedPartKind })
    }
  }, [lastClickedPartKind, quiz, safeIndex])

  if (!quiz) {
    return null
  }

  const nextIndex = (safeIndex + 1) % quizzes.length
  const systemLabel = vehicleSystems[quiz.system].label
  const clickedLabel =
    feedback.status !== 'idle' ? descriptions[feedback.clickedKind][0] : undefined

  return (
    <section
      className="spatial-quiz-bar"
      aria-label="Desafio espacial 3D"
      style={{
        display: 'grid',
        gap: '10px',
        padding: '12px',
        borderRadius: '12px',
        border: '1px solid rgba(148, 163, 184, 0.24)',
        background: 'rgba(15, 23, 42, 0.72)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.75rem',
            fontWeight: 600,
            color: '#38bdf8',
          }}
        >
          <Target size={14} />
          Desafio {safeIndex + 1} de {quizzes.length} · {systemLabel}
        </span>
        <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
          Resolvidos: <strong style={{ color: '#e2e8f0' }}>{solvedIds.length}/{quizzes.length}</strong>
        </span>
      </div>

      <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 600, color: '#f8fafc', lineHeight: 1.4 }}>
        {quiz.question}
      </p>

      <p style={{ margin: 0, fontSize: '0.76rem', color: '#94a3b8' }}>
        Clique diretamente na peça correspondente no modelo 3D para validar sua resposta.
      </p>

      {showHint && (
        <div
          role="note"
          style={{
            display: 'flex',
            gap: '8px',
            alignItems: 'flex-start',
            padding: '8px 10px',
            borderRadius: '8px',
            background: 'rgba(250, 204, 21, 0.1)',
            border: '1px solid rgba(250, 204, 21, 0.28)',
            color: '#fef08a',
            fontSize: '0.8rem',
            lineHeight: 1.4,
          }}
        >
          <Lightbulb size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{quiz.hint}</span>
        </div>
      )}

      {feedback.status === 'correct' && (
        <div
          role="status"
          style={{
            display: 'grid',
            gap: '6px',
            padding: '10px 12px',
            borderRadius: '8px',
            background: 'rgba(34, 197, 94, 0.14)',
            border: '1px solid rgba(34, 197, 94, 0.35)',
            color: '#dcfce7',
            fontSize: '0.8rem',
            lineHeight: 1.45,
          }}
        >
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#86efac' }}>
            <CheckCircle2 size={15} />
            Exato! Você encontrou: {clickedLabel}
          </strong>
          <span>{quiz.explanation}</span>
        </div>
      )}

      {feedback.status === 'retry' && (
        <div
          role="status"
          style={{
            display: 'grid',
            gap: '4px',
            padding: '9px 11px',
            borderRadius: '8px',
            background: 'rgba(56, 189, 248, 0.1)',
            border: '1px solid rgba(56, 189, 248, 0.28)',
            color: '#e0f2fe',
            fontSize: '0.8rem',
            lineHeight: 1.4,
          }}
        >
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#7dd3fc' }}>
            <HelpCircle size={14} />
            Você clicou em {clickedLabel} — quase lá!
          </strong>
          <span>
            Essa peça faz parte do conjunto, mas não é o alvo principal deste desafio. Tente outra peça no 3D ou use a dica para aproximar a câmera.
          </span>
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setShowHint(true)
            onFocusHint(quiz)
          }}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Lightbulb size={14} />
          Ver dica
        </button>

        <button
          type="button"
          className="primary"
          onClick={() => onSelectQuiz(nextIndex)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          Próximo desafio
          <ArrowRight size={14} />
        </button>

        {feedback.status !== 'idle' && (
          <button
            type="button"
            className="secondary"
            onClick={() => setFeedback({ status: 'idle' })}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <RotateCcw size={13} />
            Limpar aviso
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }} role="tablist" aria-label="Selecionar desafio 3D">
        {quizzes.map((item, idx) => {
          const solved = solvedIds.includes(item.id)
          const active = idx === safeIndex
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectQuiz(idx)}
              style={{
                padding: '3px 9px',
                borderRadius: '999px',
                fontSize: '0.74rem',
                fontWeight: active ? 700 : 500,
                border: active
                  ? '1px solid #38bdf8'
                  : solved
                    ? '1px solid rgba(34, 197, 94, 0.45)'
                    : '1px solid rgba(148, 163, 184, 0.25)',
                background: active
                  ? 'rgba(56, 189, 248, 0.22)'
                  : solved
                    ? 'rgba(34, 197, 94, 0.14)'
                    : 'rgba(30, 41, 59, 0.6)',
                color: active ? '#e0f2fe' : solved ? '#86efac' : '#cbd5e1',
                cursor: 'pointer',
              }}
            >
              #{idx + 1}{solved ? ' ✓' : ''}
            </button>
          )
        })}
      </div>
    </section>
  )
}

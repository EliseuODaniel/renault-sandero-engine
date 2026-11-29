import { BookOpen, ChevronDown, ChevronLeft, ChevronRight, Compass, List, Play } from 'lucide-react'
import { useState } from 'react'
import type { Lesson } from '../../engine/lessons'
import { specification } from '../../engine/specifications/b4d'
import {
  levelMeta,
  storyChapters,
  type StoryChapter,
  type StoryChapterId,
} from '../../engine/storytelling'
import { fuelLabels, type Fuel } from '../../engine/telemetry/performance'

export function StoryNav({
  chapter,
  fuel,
  onSelectChapter,
  onOpenGuide,
  onSwitchToFree,
}: {
  chapter: StoryChapter
  fuel: Fuel
  onSelectChapter: (id: StoryChapterId) => void
  onOpenGuide: (lesson: Lesson) => void
  onSwitchToFree: () => void
}) {
  const [showChapters, setShowChapters] = useState(false)
  const index = storyChapters.findIndex(item => item.id === chapter.id)
  const prevChapter = index > 0 ? storyChapters[index - 1] : undefined
  const nextChapter = index < storyChapters.length - 1 ? storyChapters[index + 1] : undefined
  const fuelSpec = specification[fuel]
  const scale = levelMeta[chapter.level]

  return (
    <section className="story-panel" aria-label="Jornada narrativa do motor">
      <div className="story-head">
        <div className="story-identity">
          <span className="story-kicker">
            <BookOpen size={13} /> Storytelling · Capítulo {chapter.number} de {storyChapters.length}
          </span>
          <span className="story-scale-pill" data-level={chapter.level}>
            {scale.scale} · {scale.title}
          </span>
          <span className="story-fuel-pill" data-fuel={fuel}>
            {fuelLabels[fuel]} · {fuelSpec.powerCv} cv
          </span>
        </div>
        <div className="story-utilities">
          <button
            type="button"
            className="secondary story-btn"
            aria-expanded={showChapters}
            onClick={() => setShowChapters(v => !v)}
          >
            <List size={13} /> Capítulos <ChevronDown size={13} />
          </button>
          <button type="button" className="secondary story-btn" onClick={onSwitchToFree}>
            <Compass size={13} /> Navegar livre
          </button>
        </div>
      </div>

      <div className="guide-progress" aria-hidden="true">
        <i style={{ width: `${(chapter.number / storyChapters.length) * 100}%` }} />
      </div>

      {showChapters && (
        <div className="story-chapters" role="tablist" aria-label="Capítulos da jornada">
          {storyChapters.map(item => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className="story-chapter-pill"
              aria-selected={item.id === chapter.id}
              onClick={() => {
                onSelectChapter(item.id)
                setShowChapters(false)
              }}
            >
              {item.shortTitle}
            </button>
          ))}
        </div>
      )}

      <div className="story-simple-body">
        <div className="story-copy">
          <h3 className="story-title">{chapter.title}</h3>
          <p className="story-narrative">{chapter.narrative}</p>
          <small className="story-bridge">{chapter.nextBridge}</small>
        </div>

        <div className="story-nav-actions">
          <button
            type="button"
            className="secondary story-btn"
            disabled={!prevChapter}
            onClick={() => prevChapter && onSelectChapter(prevChapter.id)}
          >
            <ChevronLeft size={14} /> Capítulo anterior
          </button>
          {chapter.deepGuide && (
            <button
              type="button"
              className="secondary story-btn"
              onClick={() => onOpenGuide(chapter.deepGuide!.lesson)}
            >
              <Play size={13} /> {chapter.deepGuide.label}
            </button>
          )}
          {nextChapter ? (
            <button
              type="button"
              className="story-primary"
              onClick={() => onSelectChapter(nextChapter.id)}
            >
              Próximo capítulo <ChevronRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              className="story-primary"
              onClick={() => onSelectChapter(storyChapters[0].id)}
            >
              Recomeçar história
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

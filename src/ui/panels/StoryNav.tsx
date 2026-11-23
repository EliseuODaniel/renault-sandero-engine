import { BookOpen, ChevronLeft, ChevronRight, Compass } from 'lucide-react'
import type { PartInfo } from '../../engine/components/catalog'
import type { GearId } from '../../engine/kinematics/transmission'
import type { Lesson } from '../../engine/lessons'
import { specification } from '../../engine/specifications/b4d'
import {
  buildContextualStoryNote,
  storyChapters,
  type StoryChapter,
  type StoryChapterId,
} from '../../engine/storytelling'
import { fuelLabels, type Fuel } from '../../engine/telemetry/performance'
import type { SceneOptions } from '../../scene/view'

export function StoryNav({
  chapter,
  options,
  fuel,
  gear,
  on,
  paused,
  activePart,
  guide,
  onSelectChapter,
}: {
  chapter: StoryChapter
  options: SceneOptions
  fuel: Fuel
  gear: GearId
  on: boolean
  paused: boolean
  activePart?: PartInfo
  guide?: { lesson: Lesson, index: number }
  onSelectChapter: (id: StoryChapterId) => void
}) {
  const index = storyChapters.findIndex(item => item.id === chapter.id)
  const prevChapter = index > 0 ? storyChapters[index - 1] : undefined
  const nextChapter = index < storyChapters.length - 1 ? storyChapters[index + 1] : undefined
  const contextualNote = buildContextualStoryNote({
    chapter,
    options,
    fuel,
    gear,
    on,
    paused,
    activePart,
    guide,
  })
  const fuelSpec = specification[fuel]

  return (
    <section className="story-panel" aria-label="Jornada narrativa do motor">
      <div className="story-head">
        <div className="story-identity">
          <span className="story-kicker">
            <BookOpen size={13} /> Storytelling · Capítulo {chapter.number} de {storyChapters.length}
          </span>
          <span className="story-fuel-pill" data-fuel={fuel}>
            {fuelLabels[fuel]} · {fuelSpec.powerCv} cv
          </span>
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
          <button
            type="button"
            className="secondary story-btn"
            onClick={() => onSelectChapter(chapter.id)}
          >
            <Compass size={13} /> Focar capítulo na cena
          </button>
          <button
            type="button"
            className="story-primary"
            disabled={!nextChapter}
            onClick={() => nextChapter && onSelectChapter(nextChapter.id)}
          >
            Próximo capítulo <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="story-chapters" role="tablist" aria-label="Capítulos da jornada">
        {storyChapters.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className="story-chapter-pill"
            aria-selected={item.id === chapter.id}
            onClick={() => onSelectChapter(item.id)}
          >
            {item.shortTitle}
          </button>
        ))}
      </div>

      <div className="story-body">
        <div className="story-copy">
          <h3 className="story-title">{chapter.title}</h3>
          <p className="story-narrative">{chapter.narrative}</p>
        </div>
        <div className="story-context">
          <p className="story-live-note">{contextualNote}</p>
          <small className="story-bridge">{chapter.nextBridge}</small>
        </div>
      </div>
    </section>
  )
}

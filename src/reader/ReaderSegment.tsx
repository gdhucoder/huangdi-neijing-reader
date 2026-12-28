import { useState, type MouseEvent } from 'react'
import type { ReaderSegment as Segment } from '../types/reader'
import { PronunciationText } from './PronunciationText'
import { Translation } from './Translation'

interface ReaderSegmentProps {
  segment: Segment
  active: boolean
  showPinyin: boolean
  activeCharacterIndex?: number
  onPlay: (segment: Segment) => void
}

export function ReaderSegment({ segment, active, showPinyin, activeCharacterIndex = -1, onPlay }: ReaderSegmentProps) {
  const { illustration } = segment
  const [translationOpen, setTranslationOpen] = useState(Boolean(illustration))
  const canPlay = segment.speakable && segment.startMs !== null
  function handleClick(event: MouseEvent<HTMLElement>) {
    if (!canPlay || (event.target as HTMLElement).closest('button, a, input, label, .translation-wrap') || window.getSelection()?.toString().trim()) return
    onPlay(segment)
  }
  const shortSegment = [...segment.text].length <= 36
  return <section id={`segment-${segment.id}`} data-segment-id={segment.id}
    className={`reader-segment${active ? ' active' : ''}${shortSegment ? ' short-segment' : ''}`}
    onClick={handleClick} aria-current={active ? 'true' : undefined}>
    {illustration && <button className="story-picture" disabled={!canPlay} onClick={() => onPlay(segment)}
      aria-label={`朗读本句，${illustration.alt}`}>
      <img src={illustration.src} alt={illustration.alt} width="492" height="328" fetchPriority="high" />
    </button>}
    <p><PronunciationText segment={segment} showPinyin={showPinyin} activeCharacterIndex={activeCharacterIndex} /></p>
    {segment.translation && <Translation text={segment.translation} expanded={translationOpen} onToggle={() => setTranslationOpen(!translationOpen)} />}
  </section>
}

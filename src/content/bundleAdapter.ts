import type { RawBook, RawBundle, RawChapter } from './bundleLoader'
import { isValidTimeline } from '../audio/timeline'
import type { ReaderBook, ReaderChapter, ReaderSegment, SourceMetadata } from '../types/reader'
import { contentBaseUrl, contentUrl } from '../utils/paths'
function adaptSources(sources: RawBook['sources']): SourceMetadata[] { return (sources ?? []).flatMap((source) => { const label = source.label ?? source.name; const value = source.value ?? source.text; return label && value ? [{ label, value }] : [] }) }
function adaptChapter(raw: RawChapter, baseUrl: string, continuousAudioPath?: string): ReaderChapter {
  const segments: ReaderSegment[] = raw.segments.map((segment, index) => {
    const pronunciationRecord = !Array.isArray(segment.pronunciation) ? segment.pronunciation : undefined
    const pronunciation = pronunciationRecord?.tokens ?? (Array.isArray(segment.pronunciation) ? segment.pronunciation : segment.pronunciation_tokens)
    const pronunciationTokens = pronunciation?.map((token) => { const record = token as { text: string; pinyin?: string | null; confirmed_pinyin?: string | null; reference_pinyin?: string | null }; return { text: record.text, pinyin: record.confirmed_pinyin ?? record.reference_pinyin ?? record.pinyin ?? '' } })
    const pronunciationTimings = pronunciationRecord?.tts_actual?.filter((timing) => timing.text.length > 0 && Number.isFinite(timing.begin_ms) && Number.isFinite(timing.end_ms) && timing.end_ms > timing.begin_ms).map((timing) => ({ text: timing.text, startMs: timing.begin_ms, endMs: timing.end_ms }))
    const illustration = segment.illustration && {
      ...segment.illustration,
      src: contentUrl(segment.illustration.src, baseUrl),
      thumbnail: contentUrl(segment.illustration.thumbnail, baseUrl),
    }
    return { illustration, id: segment.id, order: segment.order ?? index + 1, text: segment.text, speakable: segment.speakable ?? segment.speak_enabled ?? true, startMs: segment.start_ms ?? segment.startMs ?? null, endMs: segment.end_ms ?? segment.endMs ?? null, translation: segment.translation ?? undefined, pronunciationTokens, pronunciationTimings }
  })
  const audioPath = continuousAudioPath ?? raw.audio?.src
  return { legacySegmentId: raw.legacy_segment_id, id: raw.id, order: raw.order ?? 0, collection: raw.collection, title: raw.title, subtitle: raw.subtitle, audioUrl: audioPath ? contentUrl(audioPath, baseUrl) : undefined, audioDurationMs: raw.audio?.duration_ms ?? raw.audio?.durationMs, audioOffsetMs: continuousAudioPath ? (raw.audio?.offset_ms ?? raw.audio?.offsetMs ?? 0) : undefined, timelineValid: isValidTimeline(segments), segments }
}
export function adaptBundle(bundle: RawBundle): ReaderBook {
  const byId = new Map(bundle.chapters.map((chapter) => [chapter.id, chapter]))
  const ordered = bundle.book.chapters?.length ? bundle.book.chapters.map((entry) => byId.get(entry.id)).filter((chapter): chapter is RawChapter => Boolean(chapter)) : bundle.chapters
  const chapters = ordered.map((chapter) => adaptChapter(chapter, bundle.baseUrl ?? contentBaseUrl(), bundle.book.audio?.src))
    .sort((a, b) => a.order - b.order)
  const { id, title, subtitle, description, sources, chapter_unit } = bundle.book
  return {
    id, title, subtitle, description, sources: adaptSources(sources),
    chapters: chapter_unit === 'segment' ? sentenceChapters(chapters, title) : chapters,
  }
}

// Several illustrated pages share one JSON download. Only the chapter offset
// is track-relative. Each word is already timed from the start of its verse.
function sentenceChapters(groups: ReaderChapter[], bookTitle: string): ReaderChapter[] {
  const pages: ReaderChapter[] = []
  for (const group of groups) {
    if (group.audioOffsetMs === undefined || !group.timelineValid) throw new Error('分句阅读需要连续录音和有效的时间轴。')
    for (const [index, segment] of group.segments.entries()) {
      const { startMs, endMs, illustration } = segment
      if (startMs === null || endMs === null) throw new Error('分句时间缺失。')
      const order = pages.length + 1
      const duration = endMs - startMs
      pages.push({
        // Preserve links to the opening sentence of each previous section.
        id: index === 0 ? group.id : segment.id,
        legacySegmentId: index === 0 ? group.legacySegmentId : undefined,
        order,
        collection: bookTitle + ' · 第' + order + '章',
        title: illustration?.title ?? segment.text,
        subtitle: illustration ? segment.text : undefined,
        audioUrl: group.audioUrl,
        audioOffsetMs: group.audioOffsetMs + startMs,
        audioDurationMs: duration,
        timelineValid: true,
        segments: [{ ...segment, order: 1, startMs: 0, endMs: duration }],
      })
    }
  }
  return pages
}

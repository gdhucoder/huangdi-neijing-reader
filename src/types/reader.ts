export interface PronunciationToken {
  text: string
  pinyin: string
}

export interface PronunciationTiming {
  text: string
  startMs: number
  endMs: number
}

export interface ReaderSegment {
  id: string
  illustration?: { title: string; alt: string; src: string; thumbnail: string }
  order: number
  text: string
  speakable: boolean
  startMs: number | null
  endMs: number | null
  translation?: string
  pronunciationTokens?: PronunciationToken[]
  pronunciationTimings?: PronunciationTiming[]
}

export interface ReaderChapter {
  id: string
  legacySegmentId?: string
  order: number
  collection?: string
  title: string
  subtitle?: string
  audioUrl?: string
  audioDurationMs?: number
  audioOffsetMs?: number
  timelineValid: boolean
  segments: ReaderSegment[]
}

export interface SourceMetadata {
  label: string
  value: string
}

export interface ReaderBook {
  id: string
  title: string
  subtitle?: string
  description?: string
  sources: SourceMetadata[]
  chapters: ReaderChapter[]
}

export interface ReaderBookSummary {
  id: string
  path: string
  title: string
  subtitle?: string
  description?: string
}

export interface ReadingProgress {
  bookId: string
  chapterId: string
  segmentId: string
  audioPositionMs: number
  updatedAt: number
}

export interface ReaderSettings {
  paper: 'warm' | 'jade' | 'night'
  fontSize: number
  showPinyin: boolean
  autoFollow: boolean
  autoNextChapter: boolean
  playbackRate: number
}

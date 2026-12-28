import type { ReaderBook, ReadingProgress } from '../types/reader'

const progressKey = 'huangdi-neijing-reader-progress-v2'
const legacyProgressKey = 'huangdi-neijing-reader-progress'

function isProgress(value: unknown): value is ReadingProgress {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<ReadingProgress>
  return typeof item.bookId === 'string' && typeof item.chapterId === 'string' && typeof item.segmentId === 'string' && typeof item.audioPositionMs === 'number' && Number.isFinite(item.audioPositionMs)
}

function readStoredMap(): Record<string, ReadingProgress> {
  try {
    const current = JSON.parse(localStorage.getItem(progressKey) ?? 'null') as unknown
    if (current && typeof current === 'object' && !isProgress(current)) {
      return Object.fromEntries(Object.entries(current).filter(([, value]) => isProgress(value)).map(([key, value]) => [key, { ...(value as ReadingProgress), updatedAt: Number((value as ReadingProgress).updatedAt) || 0 }]))
    }
    const legacy = JSON.parse(localStorage.getItem(legacyProgressKey) ?? 'null') as unknown
    return isProgress(legacy) ? { [legacy.bookId]: { ...legacy, updatedAt: Number(legacy.updatedAt) || 0 } } : {}
  } catch {
    return {}
  }
}

export function readAllProgress(): Record<string, ReadingProgress> { return readStoredMap() }

export function readProgress(bookId?: string): ReadingProgress | null {
  const progress = readStoredMap()
  if (bookId) return progress[bookId] ?? null
  return Object.values(progress).sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null
}

// When a single recording is split into chapters, stable segment IDs still
// locate the original bookmark. Its time was relative to the whole track.
export function readBookProgress(book: ReaderBook): ReadingProgress | null {
  const progress = readProgress(book.id)
  if (!progress) return null
  const current = book.chapters.find((chapter) => chapter.id === progress.chapterId)
  if (current?.segments.some((segment) => segment.id === progress.segmentId)) return progress
  // In the previous edition offsets were relative to a group of verses.
  // Older full-text bookmarks used the same segment IDs but absolute time.
  const group = book.chapters.find(chapter => chapter.legacySegmentId === progress.segmentId)
  if (group && group.audioOffsetMs !== undefined) {
    const absolute = progress.audioPositionMs + (current === group ? group.audioOffsetMs : 0)
    const page = book.chapters.findLast(chapter => chapter.audioOffsetMs !== undefined && chapter.audioOffsetMs <= absolute)
    if (page && page.audioOffsetMs !== undefined) {
      return { ...progress, chapterId: page.id, segmentId: page.segments[0].id, audioPositionMs: absolute - page.audioOffsetMs }
    }
  }
  const moved = book.chapters.find((chapter) =>
    chapter.audioOffsetMs !== undefined && chapter.segments.some((segment) => segment.id === progress.segmentId))
  if (!moved || moved.audioOffsetMs === undefined) return null
  return { ...progress, chapterId: moved.id, audioPositionMs: Math.max(0, progress.audioPositionMs - moved.audioOffsetMs) }
}

export function saveProgress(progress: Omit<ReadingProgress, 'updatedAt'>): void {
  const next = { ...readStoredMap(), [progress.bookId]: { ...progress, updatedAt: Date.now() } }
  localStorage.setItem(progressKey, JSON.stringify(next))
}

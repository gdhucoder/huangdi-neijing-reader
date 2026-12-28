import { beforeEach, describe, expect, it } from 'vitest'
import { readAllProgress, readBookProgress, readProgress, saveProgress } from '../src/stores/readerStore'
describe('reading progress', () => {
  beforeEach(() => localStorage.clear())
  it('persists a chapter and segment for continue reading', () => { saveProgress({ bookId: 'book', chapterId: 'chapter', segmentId: 'segment', audioPositionMs: 4200 }); expect(readProgress()).toMatchObject({ bookId: 'book', chapterId: 'chapter', segmentId: 'segment', audioPositionMs: 4200 }) })
  it('ignores malformed stored values', () => { localStorage.setItem('huangdi-neijing-reader-progress', '{bad json'); expect(readProgress()).toBeNull() })
  it('keeps progress for separate books independently', () => {
    saveProgress({ bookId: 'huangdi', chapterId: 'chapter-1', segmentId: 'segment-1', audioPositionMs: 1200 })
    saveProgress({ bookId: 'xiaoyaoyou', chapterId: 'chapter-1', segmentId: 'segment-2', audioPositionMs: 3400 })
    expect(readProgress('huangdi')).toMatchObject({ bookId: 'huangdi', segmentId: 'segment-1', audioPositionMs: 1200 })
    expect(readProgress('xiaoyaoyou')).toMatchObject({ bookId: 'xiaoyaoyou', segmentId: 'segment-2', audioPositionMs: 3400 })
    expect(Object.keys(readAllProgress())).toEqual(expect.arrayContaining(['huangdi', 'xiaoyaoyou']))
  })
  it('maps a full-text bookmark to the same segment after splitting the recording', () => {
    const book = {
      id: 'qianziwen-v01', title: '千字文', sources: [],
      chapters: ['天地玄黄', '海咸河淡'].map((text, index) => ({
        id: 'chapter-' + index, order: index + 1, title: text, timelineValid: true, audioOffsetMs: index * 23558,
        segments: [{ id: 'segment-' + index, order: 1, text, startMs: 0, endMs: 23558, speakable: true }],
      })),
    }
    saveProgress({ bookId: book.id, chapterId: 'chapter-0', segmentId: 'segment-1', audioPositionMs: 24558 })
    const moved = readBookProgress(book)!
    expect(moved).toMatchObject({ chapterId: 'chapter-1', segmentId: 'segment-1', audioPositionMs: 1000 })
    saveProgress(moved)
    expect(readBookProgress(book)?.audioPositionMs).toBe(1000)
  })
  it('restores both a full recording bookmark and a section bookmark to the correct picture page', () => {
    const book = {
      id: 'qianziwen-v01', title: '千字文', sources: [],
      chapters: [0, 23558, 26250].map((audioOffsetMs, i) => ({
        audioOffsetMs, id: 'page-' + i, order: i + 1, title: '图画', timelineValid: true,
        legacySegmentId: i === 1 ? 'old-section' : undefined,
        segments: [{ id: 'sentence-' + i, order: 1, text: '原文', startMs: 0, endMs: 3000, speakable: true }],
      })),
    }
    for (const [chapterId, audioPositionMs] of [['page-0', 27000], ['page-1', 3442]] as const) {
      saveProgress({ bookId: book.id, chapterId, segmentId: 'old-section', audioPositionMs })
      const progress = readBookProgress(book)!
      expect(progress).toMatchObject({ chapterId: 'page-2', segmentId: 'sentence-2', audioPositionMs: 750 })
      saveProgress(progress)
      expect(readBookProgress(book)?.audioPositionMs).toBe(750)
    }
  })
})

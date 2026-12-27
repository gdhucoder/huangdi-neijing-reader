import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { adaptBundle } from '../src/content/bundleAdapter'
import type { RawBundle } from '../src/content/bundleLoader'
import { validPronunciation } from '../src/utils/pinyin'

describe('formal AncientMedicalTTS bundle', () => {
  it('includes the complete Thousand Character Classic with playable, annotated text', () => {
    const root = resolve(process.cwd(), 'public/books/qianziwen-v01')
    const catalog = JSON.parse(readFileSync(resolve(root, '../catalog.json'), 'utf8'))
    const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'))
    const book = JSON.parse(readFileSync(resolve(root, manifest.book), 'utf8'))
    expect(catalog.books).toContainEqual(expect.objectContaining({ id: book.id, path: 'qianziwen-v01' }))
    const chapters = book.chapters.map((entry: { content: string; audio: string }) => {
      const chapter = JSON.parse(readFileSync(resolve(root, entry.content), 'utf8'))
      expect(chapter.audio.src).toBe(entry.audio)
      expect(existsSync(resolve(root, entry.audio))).toBe(true)
      return chapter
    })
    const [chapter] = adaptBundle({ manifest, book, chapters } as RawBundle).chapters
    expect(chapter.timelineValid).toBe(true)
    expect(chapter.segments).toHaveLength(16)
    const characters = chapter.segments.flatMap((segment) => segment.text.match(/\p{Script=Han}/gu) ?? [])
    expect(characters).toHaveLength(1000)
    for (const segment of chapter.segments) {
      expect(validPronunciation(segment.pronunciationTokens, segment.text)).toBe(true)
      expect(segment.pronunciationTimings?.length).toBeGreaterThan(0)
    }
  })

  it('adapts the imported six-chapter publication without changing its files', () => {
    const root = resolve(process.cwd(), 'public/books/huangdi-neijing-selected-v01')
    const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'))
    const book = JSON.parse(readFileSync(resolve(root, 'book.json'), 'utf8'))
    const chapters = book.chapters.map((entry: { content: string }) => JSON.parse(readFileSync(resolve(root, entry.content), 'utf8')))
    const adapted = adaptBundle({ manifest, book, chapters } as RawBundle)
    expect(adapted.chapters).toHaveLength(6)
    expect(adapted.chapters.every((chapter) => chapter.timelineValid && chapter.audioUrl?.includes('/books/huangdi-neijing-selected-v01/audio/'))).toBe(true)
    expect(adapted.chapters[0].segments.length).toBeGreaterThan(0)
    expect(adapted.chapters[0].segments[0].pronunciationTokens?.[0]).toMatchObject({ text: '昔', pinyin: 'xi1' })
    expect(adapted.chapters[0].segments[0].pronunciationTimings?.[0]).toMatchObject({ text: '昔', startMs: 34 })
    expect(adapted.chapters.every((chapter) => chapter.segments.every((segment) => validPronunciation(segment.pronunciationTokens, segment.text)))).toBe(true)
  })

  it('includes the Zhuangzi inner chapters with matching order and audio paths', () => {
    const root = resolve(process.cwd(), 'public/books/xiaoyaoyou-v01')
    const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'))
    const book = JSON.parse(readFileSync(resolve(root, 'book.json'), 'utf8'))
    const chapters = book.chapters.map((entry: { content: string }) => JSON.parse(readFileSync(resolve(root, entry.content), 'utf8')))
    const adapted = adaptBundle({ manifest, book, chapters, baseUrl: '/books/xiaoyaoyou-v01/' } as RawBundle)
    expect(adapted.title).toBe('庄子内篇')
    expect(adapted.chapters.map((chapter) => chapter.title)).toEqual(['逍遥游', '齐物论', '人间世', '德充符', '大宗师', '应帝王'])
    expect(adapted.chapters.map((chapter) => chapter.order)).toEqual([1, 2, 3, 4, 5, 6])
    expect(adapted.chapters.every((chapter) => chapter.timelineValid && chapter.audioUrl?.includes('/books/xiaoyaoyou-v01/audio/'))).toBe(true)
  })

  it('includes all 81 Dao De Jing chapters with global order and audio paths', () => {
    const root = resolve(process.cwd(), 'public/books/daodejing-v01')
    const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'))
    const book = JSON.parse(readFileSync(resolve(root, 'book.json'), 'utf8'))
    const chapters = book.chapters.map((entry: { content: string }) => JSON.parse(readFileSync(resolve(root, entry.content), 'utf8')))
    const adapted = adaptBundle({ manifest, book, chapters, baseUrl: '/books/daodejing-v01/' } as RawBundle)
    expect(adapted.title).toBe('道德经')
    expect(adapted.chapters).toHaveLength(81)
    expect(adapted.chapters[0].title).toBe('第1章')
    expect(adapted.chapters.at(-1)?.title).toBe('第81章')
    expect(adapted.chapters.map((chapter) => chapter.order)).toEqual(Array.from({ length: 81 }, (_, index) => index + 1))
    expect(book.audio).toMatchObject({ mode: 'continuous', src: 'audio/daodejing-continuous.mp3' })
    expect(adapted.chapters.every((chapter) => chapter.timelineValid && chapter.audioUrl?.endsWith('/books/daodejing-v01/audio/daodejing-continuous.mp3'))).toBe(true)
    expect(adapted.chapters[0].audioOffsetMs).toBe(0)
    expect(adapted.chapters.every((chapter, index) => index === 0 || (chapter.audioOffsetMs ?? -1) > (adapted.chapters[index - 1].audioOffsetMs ?? -1))).toBe(true)
    expect(adapted.chapters.at(-1)!.audioOffsetMs! + adapted.chapters.at(-1)!.audioDurationMs!).toBeLessThanOrEqual(book.audio.duration_ms + 200)
    expect(adapted.chapters.every((chapter) => chapter.segments.every((segment) => validPronunciation(segment.pronunciationTokens, segment.text)))).toBe(true)
    expect(adapted.chapters.every((chapter) => chapter.segments.every((segment) => segment.translation?.trim()))).toBe(true)
  })
})

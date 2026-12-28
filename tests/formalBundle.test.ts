import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { adaptBundle } from '../src/content/bundleAdapter'
import type { RawBundle } from '../src/content/bundleLoader'
import { validPronunciation } from '../src/utils/pinyin'

describe('formal AncientMedicalTTS bundle', () => {
  it('divides the Thousand Character Classic into 125 illustrated sentences on a single timeline', () => {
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
    const sections = adaptBundle({ manifest, book, chapters, baseUrl: '/books/qianziwen-v01/' } as RawBundle).chapters
    expect(sections).toHaveLength(125)
    expect(new Set(sections.map(({ id }) => id)).size).toBe(125)
    expect(new Set(sections.map(({ segments }) => segments[0].translation)).size).toBe(125)
    expect(new Set(sections.map(({ segments }) => segments[0].illustration?.src)).size).toBe(125)
    expect(sections.filter(page => page.legacySegmentId).map(page => page.segments[0].text.slice(0, 4))).toEqual([
      '天地玄黄', '海咸河淡', '盖此身发', '德建名立', '资父事君', '学优登仕', '仁慈隐恻', '都邑华夏',
      '右通广内', '磻溪伊尹', '九州禹迹', '治本于农', '省躬讥诫', '耽读玩市', '嫡后嗣续', '年矢每催',
    ])
    let offset = 0
    let text = ''
    for (const [index, chapter] of sections.entries()) {
      expect(chapter.order).toBe(index + 1)
      expect(chapter.audioUrl).toBe('/books/qianziwen-v01/audio/chapter-001.mp3')
      expect(chapter.audioOffsetMs).toBe(offset)
      expect(chapter.timelineValid).toBe(true)
      expect(chapter.segments).toHaveLength(1)
      const [segment] = chapter.segments
      expect(segment.startMs).toBe(0)
      expect(segment.endMs).toBeLessThanOrEqual(chapter.audioDurationMs!)
      expect(segment.translation?.trim()).toBeTruthy()
      expect(segment.text).toMatch(/^\p{Script=Han}{4}，\p{Script=Han}{4}。$/u)
      expect(chapter.subtitle).toBe(segment.text)
      expect(chapter.title).toBe(segment.illustration?.title)
      expect(segment.illustration?.alt.trim()).toBeTruthy()
      const file = String(index + 1).padStart(3, '0') + '.webp'
      expect(segment.illustration?.src).toBe('/books/qianziwen-v01/illustrations/' + file)
      expect(segment.illustration?.thumbnail).toBe('/books/qianziwen-v01/illustrations/small/' + file)
      for (const folder of ['illustrations', 'illustrations/small']) {
        expect(readFileSync(resolve(root, folder, file)).toString('ascii', 8, 12)).toBe('WEBP')
      }
      expect(segment.pronunciationTimings?.[0].startMs).toBeGreaterThanOrEqual(0)
      expect(segment.endMs).toBe(chapter.audioDurationMs)
      expect(validPronunciation(segment.pronunciationTokens, segment.text)).toBe(true)
      expect(segment.pronunciationTimings?.map(({ text }) => text).join('')).toBe(segment.text)
      expect(segment.pronunciationTimings?.at(-1)?.endMs).toBeLessThanOrEqual(segment.endMs!)
      text += segment.text
      offset += chapter.audioDurationMs!
    }
    expect(offset).toBe(book.audio.duration_ms)
    expect(text.match(/\p{Script=Han}/gu)).toHaveLength(1000)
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

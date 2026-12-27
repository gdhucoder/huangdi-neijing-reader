import type { PronunciationToken, ReaderSegment } from '../types/reader'
import { numericPinyinToToneMarks, validPronunciation } from '../utils/pinyin'
const clauseBoundary = /[，。；！？：、]/u
const noBreakPunctuation = /[，。；！？：、”’》）】』」]/u
const fourCharacterVerse = /^(?:\p{Script=Han}{4}，\p{Script=Han}{4}。)+$/u
const sentenceEnd = /[。！？；]/u
export function PronunciationText({ segment, showPinyin, activeCharacterIndex }: { segment: ReaderSegment; showPinyin: boolean; activeCharacterIndex: number }) {
  const valid = validPronunciation(segment.pronunciationTokens, segment.text)
  if (!valid) { if (showPinyin && segment.pronunciationTokens && import.meta.env.DEV) console.warn(`无效拼音 token：${segment.id}`); return <>{segment.text}</> }
  const clauses: PronunciationToken[][] = []
  let current: PronunciationToken[] = []
  let atBoundary = false
  for (const token of segment.pronunciationTokens!) {
    // A closing quotation mark after a full stop belongs to the same clause.
    if (atBoundary && !noBreakPunctuation.test(token.text)) {
      clauses.push(current)
      current = []
      atBoundary = false
    }
    current.push(token)
    if (clauseBoundary.test(token.text)) atBoundary = true
  }
  if (current.length) clauses.push(current)
  let offset = 0
  const rendered = clauses.map((clause, clauseIndex) => {
    const start = offset
    offset += clause.length
    const clauseClass = clause.length <= 10 ? 'reader-clause compact' : 'reader-clause'
    const units: PronunciationToken[][] = []
    for (const token of clause) {
      if (noBreakPunctuation.test(token.text) && units.length) units[units.length - 1].push(token)
      else units.push([token])
    }
    let unitOffset = 0
    return <span className={clauseClass} key={`clause-${clauseIndex}`}>{units.map((unit, unitIndex) => {
      const unitStart = unitOffset
      unitOffset += unit.length
      return <span className={unit.length > 1 ? 'reader-punctuation-pair' : undefined} key={`unit-${unitIndex}`}>{unit.map((token, index) => {
        const tokenIndex = start + unitStart + index
        const className = tokenIndex === activeCharacterIndex ? 'reader-character current' : 'reader-character'
        const id = `character-${segment.id}-${tokenIndex}`
        return token.pinyin && showPinyin
          ? <ruby className={className} id={id} key={`${token.text}-${tokenIndex}`}>{token.text}<rt>{numericPinyinToToneMarks(token.pinyin)}</rt></ruby>
          : <span className={className} id={id} key={`${token.text}-${tokenIndex}`}>{token.text}</span>
      })}</span>
    })}</span>
  })
  // Keep short sentences together, allowing a break at the comma on small
  // screens. Paired verse has one sentence per line regardless of font size.
  const verse = fourCharacterVerse.test(segment.text)
  const lines = []
  let start = 0
  let length = 0
  for (const [index, clause] of clauses.entries()) {
    length += clause.length
    if (index < clauses.length - 1 && !clause.some(token => sentenceEnd.test(token.text))) continue
    const parts = rendered.slice(start, index + 1)
    if (verse || (length <= 10 && parts.length > 1)) {
      lines.push(<span className={verse ? 'verse-line' : 'short-sentence'} key={`line-${start}`}>{parts}</span>)
    } else {
      lines.push(...parts)
    }
    start = index + 1
    length = 0
  }
  return <>{lines}</>
}

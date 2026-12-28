import { useEffect, useRef } from 'react'
import { BottomSheet } from './BottomSheet'
import { Icon } from './Icon'
import type { ReaderChapter } from '../types/reader'

interface ChapterDirectoryProps {
  open: boolean
  chapters: ReaderChapter[]
  currentChapterId: string
  onClose: () => void
  onSelect: (chapterId: string) => void
}

export function ChapterDirectory({ open, chapters, currentChapterId, onClose, onSelect }: ChapterDirectoryProps) {
  const list = useRef<HTMLElement>(null)
  useEffect(() => {
    const directory = list.current
    if (!open || !directory) return
    const selected = directory.querySelector<HTMLElement>('[aria-current]')
    if (selected) directory.scrollTop = selected.offsetTop - (directory.clientHeight - selected.offsetHeight) / 2
  }, [open, currentChapterId])
  return <BottomSheet open={open} title="章节目录" onClose={onClose}>
    <nav ref={list} className="chapter-directory" aria-label="章节目录">
      <ol>{chapters.map((chapter, index) => {
        const selected = chapter.id === currentChapterId
        const picture = chapter.segments[0]?.illustration
        return <li key={chapter.id}>
          <button aria-current={selected ? 'page' : undefined} onClick={() => onSelect(chapter.id)}>
            <span className="chapter-number">{String(index + 1).padStart(2, '0')}</span>
            {picture && <img className="chapter-thumbnail" loading="lazy" src={picture.thumbnail} alt="" width="78" height="52" />}
            <span className="chapter-name"><strong>{chapter.title}</strong>{chapter.subtitle && <small>{chapter.subtitle}</small>}</span>
            <Icon name={selected ? 'check' : 'forward'} size={selected ? 20 : 15} />
          </button>
        </li>
      })}</ol>
    </nav>
  </BottomSheet>
}

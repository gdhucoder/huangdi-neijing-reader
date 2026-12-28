import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BookCover } from '../components/BookCover'
import { Icon } from '../components/Icon'
import { getReaderBook } from '../content/contentProvider'
import { readBookProgress } from '../stores/readerStore'
import type { ReaderBook, ReadingProgress } from '../types/reader'
import { formatTime } from '../utils/time'
import { ErrorScreen, LoadingScreen } from './HomePage'

export function BookPage() {
  const { bookId } = useParams()
  const [book, setBook] = useState<ReaderBook | null>(null)
  const [progress, setProgress] = useState<ReadingProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!bookId) return
    window.scrollTo(0, 0)
    getReaderBook(bookId).then((loadedBook) => { setBook(loadedBook); setProgress(readBookProgress(loadedBook)) }).catch((reason: unknown) => {
      console.error(reason)
      setError(reason instanceof Error ? reason.message : '内容包无法加载。')
    })
  }, [bookId])
  useEffect(() => {
    const update = () => { if (book) setProgress(readBookProgress(book)) }
    window.addEventListener('focus', update)
    return () => window.removeEventListener('focus', update)
  }, [book])
  if (error) return <ErrorScreen message={error} />
  if (!book) return <LoadingScreen />
  const current = book.chapters.find(chapter => chapter.id === progress?.chapterId)
  const lastText = current?.segments.find(segment => segment.id === progress?.segmentId)?.text
  const start = current ?? book.chapters[0]
  const illustrated = Boolean(book.chapters[0]?.segments[0]?.illustration)
  const chapterPath = (id: string) => `/book/${bookId}/chapter/${id}`
  return <main className="book-page page-shell">
    <nav className="book-links">
      <Link className="back-link" to="/"><Icon name="back" size={18} />返回书库</Link>
      <Link to={`/book/${bookId}/about`}>内容说明</Link>
    </nav>
    <header className="book-page-header landscape">
      <BookCover title={book.title} volume={bookId} />
      <div>
        <h1>{book.title}</h1>
        <p>{book.subtitle}</p>
        {start && <Link to={chapterPath(start.id)} state={{ restoreProgress: Boolean(current) }} className="continue-link">
          <Icon name="book" size={17} />{current ? '继续阅读' : '开始阅读'}
        </Link>}
      </div>
    </header>
    <section className="chapter-index" aria-labelledby="contents">
      <div className="section-title">
        <h2 id="contents">篇章目录</h2>
        <span className="duration-label">{illustrated ? `共 ${book.chapters.length} 章` : <><Icon name="audio" size={15} />朗读时长</>}</span>
      </div>
      <ol>
        {book.chapters.map((chapter, index) => {
          const lastRead = chapter === current
          const picture = chapter.segments[0]?.illustration
          return <li key={chapter.id}>
            <Link to={chapterPath(chapter.id)} className={lastRead ? 'last-read' : undefined}>
              <span className="chapter-number">{String(index + 1).padStart(2, '0')}</span>
              {picture && <img className="chapter-thumbnail" loading="lazy" src={picture.thumbnail} alt="" width="78" height="52" />}
              <span className="chapter-name">
                <strong>{chapter.title}</strong>
                {lastRead && <span className="resume-mark">上次阅读</span>}
                {chapter.subtitle && <small>{chapter.subtitle}</small>}
                {lastRead && lastText && !picture && <small className="last-excerpt">{lastText.slice(0, 18)}{lastText.length > 18 ? '…' : ''}</small>}
              </span>
              {!picture && chapter.audioDurationMs && <span className="duration">{formatTime(chapter.audioDurationMs)}</span>}
              <Icon name="forward" size={15} />
            </Link>
          </li>
        })}
      </ol>
    </section>
  </main>
}

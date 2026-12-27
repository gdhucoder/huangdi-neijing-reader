import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookCover, Signature } from '../components/BookCover'
import { Icon } from '../components/Icon'
import { getBookCatalog } from '../content/contentProvider'
import type { ReaderBookSummary } from '../types/reader'

const layoutKey = 'classic-reader-shelf-layout'

export function HomePage() {
  const [books, setBooks] = useState<ReaderBookSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [layout, setLayout] = useState<'grid' | 'list'>(() => {
    try { return localStorage.getItem(layoutKey) === 'list' ? 'list' : 'grid' }
    catch { return 'grid' }
  })
  function switchLayout(value: 'grid' | 'list') {
    setLayout(value)
    try { localStorage.setItem(layoutKey, value) } catch { /* Private browsing may block storage. */ }
  }
  useEffect(() => {
    getBookCatalog().then(setBooks).catch((reason: unknown) => {
      console.error(reason)
      setError(reason instanceof Error ? reason.message : '书库目录无法加载。')
    })
  }, [])
  if (error) return <ErrorScreen message={error} />
  if (!books) return <LoadingScreen />
  return <main className="home">
    <header className="home-header landscape">
      <div className="shelf-width">
        <h1><Signature /></h1>
        <p>原文<span>·</span>注音<span>·</span>朗读<span>·</span>白话</p>
      </div>
    </header>
    <section className="book-index shelf-width" aria-labelledby="book-index-title">
      <div className="section-title">
        <h2 id="book-index-title">我的书架</h2>
        <div className="layout-buttons" role="group" aria-label="书架布局">
          <button aria-label="封面视图" aria-pressed={layout === 'grid'} onClick={() => switchLayout('grid')}><Icon name="grid" size={18} /></button>
          <button aria-label="列表视图" aria-pressed={layout === 'list'} onClick={() => switchLayout('list')}><Icon name="list" size={21} /></button>
        </div>
      </div>
      <ol className={layout === 'grid' ? 'shelf-grid' : 'shelf-list'}>
        {books.map((book) => <li key={book.id}>
          <Link className="book-card" to={`/book/${book.id}`}>
            <BookCover volume={book.id} title={book.title} />
            <span className="book-card-copy">
              <strong>{book.title}</strong>
              {book.subtitle && <small>{book.subtitle}</small>}
              {layout === 'list' && book.description && <span>{book.description}</span>}
            </span>
            {layout === 'list' && <Icon name="forward" size={16} />}
          </Link>
        </li>)}
      </ol>
    </section>
    <footer className="shelf-footer"><Link to="/about">关于经典诵读</Link></footer>
  </main>
}

export function LoadingScreen() { return <main className="center-state"><Signature /><p>正在准备书库…</p></main> }
export function ErrorScreen({ message }: { message: string }) { return <main className="center-state"><Signature /><h1>暂时无法打开</h1><p>{message}</p><button onClick={() => window.location.reload()}>重新尝试</button></main> }

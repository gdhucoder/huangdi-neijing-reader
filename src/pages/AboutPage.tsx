import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Signature } from '../components/BookCover'
import { Icon } from '../components/Icon'
import { getReaderBook } from '../content/contentProvider'
import type { ReaderBook } from '../types/reader'
import { ErrorScreen, LoadingScreen } from './HomePage'

export function AboutPage() {
  const { bookId } = useParams()
  const [book, setBook] = useState<ReaderBook | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!bookId) return
    getReaderBook(bookId).then(setBook).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : '内容包无法加载。')
    })
  }, [bookId])
  if (error) return <ErrorScreen message={error} />
  if (bookId && !book) return <LoadingScreen />
  return <main className="about page-shell">
    <Link to={bookId ? `/book/${bookId}` : '/'} className="back-link">
      <Icon name="back" size={18} />{bookId ? '返回目录' : '返回书库'}
    </Link>
    <header className="landscape">
      <h1>{book ? book.title : <Signature />}</h1>
      {book && <p>{book.subtitle}</p>}
    </header>
    {book?.description && <p>{book.description}</p>}
    {book && book.sources.length > 0 && <section>
      <h2>内容说明</h2>
      <dl>{book.sources.map((source) => <div key={source.label}><dt>{source.label}</dt><dd>{source.value}</dd></div>)}</dl>
    </section>}
    <h2>阅读与听读</h2>
    <p>{book?.chapters[0]?.segments[0]?.illustration
      ? '每页一句。轻点图画或原文就能再听一遍。白话默认展开，点「白话」可以收起，点页顶的篇名可以换章。'
      : '轻点原文，从这一段开始朗读。点「白话」展开解释，点页顶的篇名可以切换章节。'}</p>
    <p>在右上角的 Aa 里可以调整字号、纸色和播放速度，也可以打开拼音、跟随朗读和自动播放下一章。</p>
    <p>阅读进度保存在当前浏览器里。再次打开这本书，点「继续阅读」即可回到上次读到的篇章。</p>
    <p className="about-note">经典诵读呈现古籍原文、注音、朗读和白话解释。内容制作、校音与音频出版由 AncientMedicalTTS 独立完成。</p>
  </main>
}

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { AudioPlayer } from '../audio/AudioPlayer'
import { findActiveCharacterIndex } from '../audio/timeline'
import { useChapterAudio } from '../audio/useChapterAudio'
import { ChapterDirectory } from '../components/ChapterDirectory'
import { Icon } from '../components/Icon'
import { ReaderSettings } from '../components/ReaderSettings'
import { getReaderBook } from '../content/contentProvider'
import { ReaderText } from '../reader/ReaderText'
import { readBookProgress, saveProgress } from '../stores/readerStore'
import { useSettingsStore } from '../stores/settingsStore'
import type { ReaderBook, ReaderChapter, ReaderSegment } from '../types/reader'
import { DEFAULT_BOOK_ID } from '../utils/paths'
import { ErrorScreen, LoadingScreen } from './HomePage'

function scrollToFollowPosition(target: HTMLElement, behavior: ScrollBehavior = 'smooth') {
  const topAnchor = Math.max(112, Math.min(window.innerHeight * 0.34, window.innerHeight - 220))
  const targetTop = target.getBoundingClientRect().top + window.scrollY
  window.scrollTo({ top: Math.max(0, targetTop - topAnchor), behavior })
}

export function ChapterPage() {
  const { bookId, chapterId } = useParams(); const routeBookId = bookId ?? DEFAULT_BOOK_ID; const navigate = useNavigate(); const location = useLocation(); const [book, setBook] = useState<ReaderBook | null>(null); const [error, setError] = useState<string | null>(null); const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null); const [settingsOpen, setSettingsOpen] = useState(false); const [directoryOpen, setDirectoryOpen] = useState(false); const [pausedFollow, setPausedFollow] = useState(false)
  const { paper, fontSize, showPinyin, autoFollow, autoNextChapter, playbackRate } = useSettingsStore()
  const lastSegment = useRef<ReaderSegment | null>(null)
  const lastPosition = useRef(0)
  const lastFollowSegmentId = useRef<string | null>(null)
  const [listeningChapter, setListeningChapter] = useState<{ selectionKey: string; chapter: ReaderChapter } | null>(null)
  const [speedOpen, setSpeedOpen] = useState(false)
  useEffect(() => { setBook(null); setError(null); getReaderBook(routeBookId).then(setBook).catch((reason: unknown) => { console.error(reason); setError(reason instanceof Error ? reason.message : '内容包无法加载。') }) }, [routeBookId])
  const selectedChapter = book?.chapters.find((candidate) => candidate.id === chapterId)
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const page = document.querySelector('.chapter-page')
    if (!meta || !page) return
    const original = meta.content
    meta.content = getComputedStyle(page).getPropertyValue('--bar').trim()
    return () => { meta.content = original }
  }, [paper, selectedChapter])
  const continuousSelection = selectedChapter?.audioOffsetMs !== undefined && selectedChapter.audioUrl ? selectedChapter : undefined
  const wholeBookPlayback = Boolean(continuousSelection && autoNextChapter)
  const chapter = continuousSelection && listeningChapter?.selectionKey === location.key ? listeningChapter.chapter : selectedChapter
  const routeState = location.state as { restoreProgress?: boolean; autoPlay?: boolean } | null
  const chapterIndex = book && chapter ? book.chapters.findIndex((candidate) => candidate.id === chapter.id) : -1
  const previousChapter = chapterIndex > 0 ? book?.chapters[chapterIndex - 1] : undefined
  const nextChapter = chapterIndex >= 0 ? book?.chapters[chapterIndex + 1] : undefined
  const nextPicture = nextChapter?.segments[0]?.illustration
  const illustrated = Boolean(chapter?.segments[0]?.illustration)
  useEffect(() => {
    if (!nextPicture) return
    const image = new Image()
    image.fetchPriority = 'low'
    image.src = nextPicture.src
  }, [nextPicture])
  const nextOffsetMs = continuousSelection && nextChapter?.audioUrl === chapter?.audioUrl ? nextChapter?.audioOffsetMs : undefined
  const persist = useCallback((segment: ReaderSegment | null, positionMs: number) => { if (!book || !chapter) return; const target = segment ?? lastSegment.current; if (!target) return; lastSegment.current = target; lastPosition.current = positionMs; saveProgress({ bookId: book.id, chapterId: chapter.id, segmentId: target.id, audioPositionMs: positionMs }) }, [book, chapter])
  const onActive = useCallback((segment: ReaderSegment | null, positionMs: number) => { if (segment) { lastSegment.current = segment; setActiveSegmentId(segment.id); persist(segment, positionMs) } }, [persist])
  const audio = useChapterAudio(chapter ?? emptyChapter, playbackRate, onActive, (position) => persist(null, position), continuousSelection ? {
    selectedChapter: continuousSelection,
    selectionKey: location.key,
    nextOffsetMs,
    autoAdvance: wholeBookPlayback,
  } : undefined)
  const activeSegment = chapter?.segments.find((segment) => segment.id === activeSegmentId)
  const activeCharacterIndex = activeSegment ? findActiveCharacterIndex(activeSegment.pronunciationTimings, audio.positionMs - (activeSegment.startMs ?? 0)) : -1
  const { audioRef, onTimeUpdate: reportPosition } = audio

  const findContinuousChapter = useCallback((position: number) => {
    if (!continuousSelection || !book) return undefined
    // Safari may report 75.3349999 after seeking to the 75,335 ms boundary.
    // Compare at the same precision as the published timeline.
    const positionMs = Math.round(position * 1000)
    return book.chapters.findLast((candidate) =>
      candidate.audioUrl === continuousSelection.audioUrl &&
      candidate.audioOffsetMs !== undefined && positionMs >= candidate.audioOffsetMs)
  }, [book, continuousSelection])

  const handleTimeUpdate = useCallback(() => {
    if (continuousSelection && chapter) {
      const element = audioRef.current
      if (!element) return
      if (wholeBookPlayback) {
        // Let the media element play independently in the background. Once
        // visible, update only the reading view from the track's actual time.
        if (document.visibilityState !== 'visible') return
        const currentChapter = findContinuousChapter(element.currentTime)
        if (currentChapter && currentChapter !== chapter) {
          setListeningChapter({ selectionKey: location.key, chapter: currentChapter })
        }
      } else if (nextOffsetMs !== undefined && Math.round(element.currentTime * 1000) >= nextOffsetMs && !element.paused) {
        element.pause()
      }
    }
    reportPosition()
  }, [audioRef, chapter, continuousSelection, findContinuousChapter, location.key, nextOffsetMs, reportPosition, wholeBookPlayback])

  const changeChapter = (direction: -1 | 1, fromChapter = chapter) => {
    const fromIndex = book?.chapters.findIndex((candidate) => candidate.id === fromChapter?.id) ?? -1
    const target = fromIndex >= 0 ? book?.chapters[fromIndex + direction] : undefined
    if (!target) return
    // Try to start the new source immediately from the button/media-session
    // event. The route effect below remains as a fallback for slower loads.
    void audio.startSourceAndPlay(target.audioUrl, target.audioOffsetMs ?? 0)
    navigate(`/book/${routeBookId}/chapter/${target.id}`, continuousSelection ? undefined : { state: { autoPlay: true } })
  }
  const handleEnded = () => {
    audio.onEnded()
    if (continuousSelection) {
      handleTimeUpdate()
      return
    }
    if (autoNextChapter && nextChapter) {
      void audio.startSourceAndPlay(nextChapter.audioUrl, nextChapter.audioOffsetMs ?? 0)
      navigate(`/book/${routeBookId}/chapter/${nextChapter.id}`, { state: { autoPlay: true } })
    }
  }
  useEffect(() => { setActiveSegmentId(null); setPausedFollow(false); lastSegment.current = null; lastPosition.current = 0; lastFollowSegmentId.current = null; window.scrollTo({ top: 0, behavior: 'auto' }) }, [chapter?.id])
  useEffect(() => {
    if (!book || !selectedChapter || !routeState?.restoreProgress) return
    const progress = readBookProgress(book)
    if (progress?.chapterId !== selectedChapter.id) return
    const segment = selectedChapter.segments.find((item) => item.id === progress.segmentId)
    if (!segment) return
    lastSegment.current = segment
    lastPosition.current = progress.audioPositionMs
    setActiveSegmentId(segment.id)
    if (audioRef.current && selectedChapter.audioOffsetMs !== undefined &&
        progress.audioPositionMs > 0 && progress.audioPositionMs < (selectedChapter.audioDurationMs ?? 0)) {
      audioRef.current.currentTime = (selectedChapter.audioOffsetMs + progress.audioPositionMs) / 1000
    }
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(`segment-${segment.id}`)
      if (target) scrollToFollowPosition(target, 'auto')
    })
    return () => cancelAnimationFrame(frame)
  }, [audioRef, book, selectedChapter, routeState?.restoreProgress])
  useEffect(() => {
    if (!chapter || continuousSelection || !routeState?.autoPlay || !audio.playable.length) return
    const element = audio.audioRef.current
    if (!element) return
    let cancelled = false
    let attempted = false
    const start = () => {
      if (cancelled || attempted) return
      attempted = true
      void audio.seekAndPlay(audio.playable[0]).then((started) => {
        if (!cancelled && started) navigate(location.pathname, { replace: true, state: null })
      })
    }
    const retryWhenVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (!element.paused) {
        navigate(location.pathname, { replace: true, state: null })
        return
      }
      attempted = false
      if (element.readyState >= 1) start()
    }
    if (element.readyState >= 1) start()
    else {
      element.addEventListener('loadedmetadata', start, { once: true })
      element.addEventListener('canplay', start, { once: true })
    }
    document.addEventListener('visibilitychange', retryWhenVisible)
    window.addEventListener('pageshow', retryWhenVisible)
    window.addEventListener('focus', retryWhenVisible)
    return () => {
      cancelled = true
      element.removeEventListener('loadedmetadata', start)
      element.removeEventListener('canplay', start)
      document.removeEventListener('visibilitychange', retryWhenVisible)
      window.removeEventListener('pageshow', retryWhenVisible)
      window.removeEventListener('focus', retryWhenVisible)
    }
  }, [chapter?.id, continuousSelection, routeState?.autoPlay, audio.playable.length, location.pathname, navigate])
  useEffect(() => {
    if (!continuousSelection) return
    const syncOnReturn = () => {
      if (document.visibilityState === 'visible') handleTimeUpdate()
    }
    document.addEventListener('visibilitychange', syncOnReturn)
    return () => document.removeEventListener('visibilitychange', syncOnReturn)
  }, [continuousSelection, handleTimeUpdate])

  const changeMediaChapter = useEffectEvent((direction: -1 | 1) => {
    const element = audioRef.current
    const playedChapter = wholeBookPlayback && element ? findContinuousChapter(element.currentTime) : undefined
    changeChapter(direction, playedChapter ?? chapter)
  })
  const mediaTitle = wholeBookPlayback ? book?.title : chapter?.title
  const mediaAlbum = wholeBookPlayback ? book?.title : chapter?.collection ?? book?.title
  const mediaChapterId = wholeBookPlayback ? undefined : chapter?.id
  const onMediaPlay = useEffectEvent(() => {
    if (audioRef.current?.paused) void audio.toggle()
  })
  const onMediaPause = useEffectEvent(() => audioRef.current?.pause())
  const mediaOffsetMs = wholeBookPlayback ? 0 : chapter?.audioOffsetMs ?? 0
  const sectionDurationMs = !wholeBookPlayback && continuousSelection ? chapter?.audioDurationMs : undefined
  useEffect(() => {
    if (!mediaTitle || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try { session.setActionHandler(action, handler) } catch { /* unsupported actions are normal on some browsers */ }
    }
    if (typeof MediaMetadata !== 'undefined') {
      try {
        session.metadata = new MediaMetadata({ title: mediaTitle, artist: '经典诵读', album: mediaAlbum })
      } catch { /* older browsers may expose mediaSession without MediaMetadata */ }
    }
    setHandler('nexttrack', () => changeMediaChapter(1))
    setHandler('previoustrack', () => changeMediaChapter(-1))
    if (wholeBookPlayback) {
      // Let the browser own play, pause, and progress for the shared audio.
      session.playbackState = 'none'
      try { session.setPositionState?.() } catch { /* native position reporting may be unavailable */ }
      return () => {
        setHandler('nexttrack', null)
        setHandler('previoustrack', null)
        if (session.metadata?.title === mediaTitle) session.metadata = null
      }
    }
    setHandler('play', () => onMediaPlay())
    setHandler('pause', () => onMediaPause())
    const start = mediaOffsetMs / 1000
    const end = sectionDurationMs === undefined ? Infinity : start + sectionDurationMs / 1000
    setHandler('seekbackward', (details) => {
      const element = audioRef.current
      if (element) element.currentTime = Math.max(start, element.currentTime - (details.seekOffset ?? 10))
    })
    setHandler('seekforward', (details) => {
      const element = audioRef.current
      if (element) element.currentTime = Math.min(end, element.duration || Infinity, element.currentTime + (details.seekOffset ?? 10))
    })
    setHandler('seekto', (details) => {
      const element = audioRef.current
      if (!element || details.seekTime === undefined) return
      const targetTime = Math.min(end, start + Math.max(0, details.seekTime))
      if (details.fastSeek && 'fastSeek' in element) element.fastSeek(targetTime)
      else element.currentTime = targetTime
    })
    return () => {
      setHandler('play', null)
      setHandler('pause', null)
      setHandler('nexttrack', null)
      setHandler('previoustrack', null)
      setHandler('seekbackward', null)
      setHandler('seekforward', null)
      setHandler('seekto', null)
      if (session.metadata?.title === mediaTitle) session.metadata = null
    }
  }, [audioRef, mediaAlbum, mediaChapterId, mediaOffsetMs, mediaTitle, sectionDurationMs, wholeBookPlayback])
  useEffect(() => {
    if (!chapter || wholeBookPlayback || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    session.playbackState = audio.isPlaying ? 'playing' : 'paused'
    const elementDuration = sectionDurationMs === undefined ? audioRef.current?.duration ?? Number.NaN : sectionDurationMs / 1000
    const duration = Number.isFinite(elementDuration) && elementDuration > 0 ? elementDuration : (chapter.audioDurationMs ?? 0) / 1000
    if (typeof session.setPositionState !== 'function' || !Number.isFinite(duration) || duration <= 0) return
    try {
      session.setPositionState({ duration, playbackRate, position: Math.min(duration, Math.max(0, audio.positionMs / 1000)) })
    } catch { /* position state is optional and can be rejected while metadata loads */ }
  }, [audioRef, chapter, sectionDurationMs, audio.isPlaying, audio.positionMs, playbackRate, wholeBookPlayback])
  useEffect(() => {
    // Auto-follow uses scrollIntoView, which also emits scroll events. Listening
    // to scroll itself therefore immediately cancelled following after the
    // first line. Wheel/touch movement represents an explicit user decision to
    // browse independently, while programmatic scrolling does not emit either.
    const pauseFollow = (event: Event) => {
      if (!(event.target instanceof Element && event.target.closest('.sheet-layer'))) setPausedFollow(true)
    }
    window.addEventListener('wheel', pauseFollow, { passive: true })
    window.addEventListener('touchmove', pauseFollow, { passive: true })
    return () => {
      window.removeEventListener('wheel', pauseFollow)
      window.removeEventListener('touchmove', pauseFollow)
    }
  }, [])
  useEffect(() => { const onHidden = () => { if (document.visibilityState === 'hidden') persist(null, lastPosition.current) }; document.addEventListener('visibilitychange', onHidden); return () => { document.removeEventListener('visibilitychange', onHidden); persist(null, lastPosition.current) } }, [persist])
  useEffect(() => {
    // Re-enabling the setting should also resume following after a manual
    // scroll paused it. Clearing the remembered segment makes the current
    // reading position recenter immediately.
    if (autoFollow) {
      setPausedFollow(false)
      lastFollowSegmentId.current = null
    }
  }, [autoFollow])
  useEffect(() => {
    if (!activeSegmentId || !autoFollow || pausedFollow) return
    const target = document.getElementById(activeCharacterIndex >= 0 ? `character-${activeSegmentId}-${activeCharacterIndex}` : `segment-${activeSegmentId}`)
    if (!target) return
    const segmentChanged = lastFollowSegmentId.current !== activeSegmentId
    lastFollowSegmentId.current = activeSegmentId
    const box = target.getBoundingClientRect()
    const topGuard = 96
    const bottomGuard = window.innerHeight - 180
    // Always bring a newly reached segment into view. Within the same segment
    // we keep the softer guard-band behaviour so the page does not constantly
    // move for every character.
    if ((segmentChanged && !illustrated) || box.top < topGuard || box.bottom > bottomGuard) scrollToFollowPosition(target)
  }, [activeSegmentId, activeCharacterIndex, autoFollow, pausedFollow, illustrated])
  if (error) return <ErrorScreen message={error} />; if (!book) return <LoadingScreen />; if (!chapter) return <ErrorScreen message="未找到这一篇。" />
  const canPlay = Boolean(chapter.audioUrl && chapter.timelineValid && audio.playable.length)
  const returnToAudio = () => { if (!activeSegmentId) return; setPausedFollow(false); const target = document.getElementById(activeCharacterIndex >= 0 ? `character-${activeSegmentId}-${activeCharacterIndex}` : `segment-${activeSegmentId}`); if (target) scrollToFollowPosition(target) }
  const selectChapter = (nextChapterId: string) => { setDirectoryOpen(false); if (nextChapterId !== chapter.id) navigate(`/book/${routeBookId}/chapter/${nextChapterId}`) }
  return (
    <main className={illustrated ? 'chapter-page picture-page' : 'chapter-page'} data-paper={paper}>
      <header className="reader-header">
        <button className="icon-button" onClick={() => navigate(`/book/${routeBookId}`)} aria-label="返回目录"><Icon name="back" size={23} /></button>
        <h1 aria-label={chapter.title}>
          <button className="chapter-title-button" onClick={() => setDirectoryOpen(true)} aria-label="打开章节目录" aria-haspopup="dialog">
            <span className="eyebrow">{chapter.collection || book.title}</span>
            <span className="chapter-title"><span>{chapter.title}</span><Icon name="down" size={15} /></span>
          </button>
        </h1>
        <button className="type-button" onClick={() => setSettingsOpen(true)} aria-label="打开阅读设置">A<span>a</span></button>
      </header>
      <div className="reader-main">
        {!chapter.timelineValid && <p className="inline-notice">此篇时间轴有误，正文仍可阅读，但无法定位朗读。</p>}
        {audio.audioError && <p className="inline-notice">{audio.audioError}</p>}
        <ReaderText chapter={chapter} activeSegmentId={activeSegmentId} activeCharacterIndex={activeCharacterIndex} showPinyin={showPinyin} fontSize={fontSize} onPlay={audio.seekAndPlay} />
        {pausedFollow && activeSegmentId && audio.isPlaying && <button className="follow-button" onClick={returnToAudio}><Icon name="wave" size={16} />回到朗读位置</button>}
      </div>
      <AudioPlayer
        audioRef={audioRef}
        audioUrl={chapter.audioUrl}
        title={chapter.title}
        isPlaying={audio.isPlaying}
        positionMs={audio.positionMs}
        durationMs={chapter.audioDurationMs}
        rate={playbackRate}
        canPlay={canPlay}
        canGoPrevious={Boolean(previousChapter)}
        canGoNext={Boolean(nextChapter)}
        onToggle={audio.toggle}
        onChapterChange={changeChapter}
        onTimeUpdate={handleTimeUpdate}
        onPlay={audio.onPlay}
        onPause={audio.onPause}
        onEnded={handleEnded}
        onError={audio.onError}
        onDirectory={() => setDirectoryOpen(true)}
        onSpeed={() => setSpeedOpen(true)}
      />
      <ChapterDirectory open={directoryOpen} chapters={book.chapters} currentChapterId={chapter.id} onClose={() => setDirectoryOpen(false)} onSelect={selectChapter} />
      <ReaderSettings open={settingsOpen || speedOpen} speedOnly={speedOpen} onClose={() => { setSettingsOpen(false); setSpeedOpen(false) }} />
    </main>
  )
}
const emptyChapter: ReaderChapter = { id: '', order: 0, title: '', timelineValid: false, segments: [] }

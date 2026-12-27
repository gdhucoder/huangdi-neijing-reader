import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getReaderBook } from '../src/content/contentProvider'
import { ChapterPage } from '../src/pages/ChapterPage'
import { useSettingsStore } from '../src/stores/settingsStore'
import type { ReaderBook } from '../src/types/reader'

vi.mock('../src/content/contentProvider', () => ({ getReaderBook: vi.fn() }))

const book: ReaderBook = {
  id: 'daodejing-v01',
  title: '道德经',
  sources: [],
  chapters: ['道可道，非常道。', '天下皆知美之为美。', '不尚贤，使民不争。'].map((text, index) => ({
    id: String(index + 1),
    order: index + 1,
    title: `第${index + 1}章`,
    audioUrl: '/books/daodejing-v01/audio/daodejing-continuous.mp3',
    audioOffsetMs: index * 10_000,
    audioDurationMs: 10_000,
    timelineValid: true,
    segments: [{ id: `s${index + 1}`, order: 1, text, speakable: true, startMs: 0, endMs: 10_000 }],
  })),
}
const originalMediaSession = Object.getOwnPropertyDescriptor(navigator, 'mediaSession')

function CurrentPath() {
  return <output aria-label="当前路由">{useLocation().pathname}</output>
}

async function renderBook(autoNextChapter: boolean, currentBook = book, start = 0) {
  useSettingsStore.setState({ autoNextChapter, autoFollow: false })
  vi.mocked(getReaderBook).mockResolvedValue(currentBook)
  const selected = currentBook.chapters[start]
  const view = render(
    <MemoryRouter initialEntries={[`/book/${currentBook.id}/chapter/${selected.id}`]}>
      <CurrentPath />
      <Routes>
        <Route path="/book/:bookId/chapter/:chapterId" element={<ChapterPage />} />
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: selected.title })
  // Wait for the initial route's pause/seek effect before spying on playback.
  await waitFor(() => expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled())
  const audio = view.container.querySelector('audio')!
  let position = audio.currentTime
  let paused = false
  vi.spyOn(audio, 'paused', 'get').mockImplementation(() => paused)
  vi.spyOn(audio, 'currentTime', 'get').mockImplementation(() => position)
  const seek = vi.spyOn(audio, 'currentTime', 'set').mockImplementation((time) => { position = time })
  const play = vi.spyOn(audio, 'play').mockImplementation(async () => { paused = false })
  const pause = vi.spyOn(audio, 'pause').mockImplementation(() => { paused = true })
  const load = vi.spyOn(audio, 'load').mockImplementation(() => {})
  pause.mockClear() // Ignore the initial chapter setup.
  fireEvent.play(audio)
  return { ...view, audio, play, pause, load, seek, advanceTo: (time: number) => { position = time } }
}

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  if (originalMediaSession) Object.defineProperty(navigator, 'mediaSession', originalMediaSession)
  else Reflect.deleteProperty(navigator, 'mediaSession')
  useSettingsStore.setState(useSettingsStore.getInitialState())
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('continuous book playback', () => {
  const classic: ReaderBook = {
    id: 'qianziwen-v01', title: '千字文', sources: [],
    chapters: ['天地玄黄', '海咸河淡', '盖此身发'].map((title, index) => ({
      ...book.chapters[index], title, audioUrl: '/books/qianziwen-v01/audio/chapter-001.mp3',
      segments: [{ ...book.chapters[index].segments[0], text: title, translation: '解释' + title }],
    })),
  }

  it('opens just the selected section and advances its text and explanation without a new source', async () => {
    const { audio, advanceTo, seek, load, pause } = await renderBook(true, classic, 1)
    expect(audio.currentTime).toBe(10)
    expect(document.querySelectorAll('.reader-segment')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: '白话' }))
    expect(screen.getByText('解释海咸河淡')).toBeInTheDocument()
    advanceTo(20.4)
    fireEvent.timeUpdate(audio)
    await screen.findByRole('heading', { name: '盖此身发' })
    expect(screen.queryByText('解释海咸河淡')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '白话' }))
    expect(screen.getByText('解释盖此身发')).toBeInTheDocument()
    expect(seek).not.toHaveBeenCalled()
    expect(load).not.toHaveBeenCalled()
    expect(pause).not.toHaveBeenCalled()
  })

  it('stops at the end of a single section between browser time updates', async () => {
    const { audio, pause, advanceTo } = await renderBook(false, classic, 1)
    vi.useFakeTimers()
    advanceTo(19.8)
    fireEvent.timeUpdate(audio)
    expect(pause).not.toHaveBeenCalled()
    advanceTo(20)
    act(() => vi.advanceTimersByTime(201))
    expect(pause).toHaveBeenCalledOnce()
  })

  it('keeps the selected section when Safari reports a fractional millisecond before its start', async () => {
    const { audio, advanceTo } = await renderBook(true, classic, 1)
    advanceTo(9.9999999)
    fireEvent.timeUpdate(audio)
    expect(screen.getByRole('heading', { name: '海咸河淡' })).toBeInTheDocument()
    advanceTo(9.999)
    fireEvent.timeUpdate(audio)
    expect(screen.getByRole('heading', { name: '天地玄黄' })).toBeInTheDocument()
  })

  it('replays the last section from its own start after the shared recording ends', async () => {
    const { audio, advanceTo, pause, seek } = await renderBook(false, classic, 2)
    advanceTo(30)
    vi.spyOn(audio, 'ended', 'get').mockReturnValue(true)
    pause()
    fireEvent.ended(audio)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '播放朗读' })) })
    expect(seek).toHaveBeenCalledExactlyOnceWith(20)
  })

  it('updates the chapter only after its boundary, leaving the playing audio untouched', async () => {
    const { container, audio, play, pause, load, seek, advanceTo } = await renderBook(true)
    advanceTo(9.99)
    fireEvent.timeUpdate(audio)
    expect(screen.getByRole('heading', { name: '第1章' })).toBeInTheDocument()

    advanceTo(11.2)
    fireEvent.timeUpdate(audio)
    await screen.findByRole('heading', { name: '第2章' })
    expect(screen.getByText(book.chapters[1].segments[0].text)).toBeInTheDocument()
    expect(screen.getByLabelText('当前路由')).toHaveTextContent('/book/daodejing-v01/chapter/1')
    expect(screen.getByRole('button', { name: '暂停朗读' })).toBeInTheDocument()
    expect(container.querySelector('audio')).toBe(audio)
    expect(audio.getAttribute('src')).toBe(book.chapters[0].audioUrl)
    expect(audio.currentTime).toBe(11.2)
    expect(play).not.toHaveBeenCalled()
    expect(pause).not.toHaveBeenCalled()
    expect(load).not.toHaveBeenCalled()
    expect(seek).not.toHaveBeenCalled()
  })

  it('leaves the reading view alone in the background and catches up on return', async () => {
    const { audio, play, pause, seek, advanceTo } = await renderBook(true)
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    fireEvent(document, new Event('visibilitychange'))
    advanceTo(11.5)
    fireEvent.timeUpdate(audio)
    advanceTo(21.5)
    fireEvent.timeUpdate(audio)
    expect(screen.getByRole('heading', { name: '第1章' })).toBeInTheDocument()
    expect(pause).not.toHaveBeenCalled()

    visibility.mockReturnValue('visible')
    fireEvent(document, new Event('visibilitychange'))

    await screen.findByRole('heading', { name: '第3章' })
    expect(audio.currentTime).toBe(21.5)
    expect(play).not.toHaveBeenCalled()
    expect(pause).not.toHaveBeenCalled()
    expect(seek).not.toHaveBeenCalled()
  })

  it('lets the next button seek once from the displayed chapter', async () => {
    const { audio, play, seek, advanceTo } = await renderBook(true)
    advanceTo(11)
    fireEvent.timeUpdate(audio)
    await screen.findByRole('heading', { name: '第2章' })

    fireEvent.click(screen.getByRole('button', { name: '下一章' }))
    await screen.findByRole('heading', { name: '第3章' })
    expect(seek).toHaveBeenCalledExactlyOnceWith(20)
    expect(play).toHaveBeenCalledOnce()
    expect(screen.getByLabelText('当前路由')).toHaveTextContent('/book/daodejing-v01/chapter/3')
  })

  it('resumes the shared track from its actual position when the visible chapter is behind', async () => {
    const { audio, pause, play, seek, advanceTo } = await renderBook(true)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    advanceTo(12.5)
    fireEvent.timeUpdate(audio)
    pause()
    fireEvent.pause(audio)

    expect(screen.getByRole('heading', { name: '第1章' })).toBeInTheDocument()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '播放朗读' })) })
    expect(audio.currentTime).toBe(12.5)
    expect(seek).not.toHaveBeenCalled()
    expect(play).toHaveBeenCalledOnce()
  })

  it('keeps the lock-screen session on the whole track and uses its actual chapter for Next', async () => {
    const actions = new Map<MediaSessionAction, MediaSessionActionHandler | null>()
    const session = {
      playbackState: 'paused',
      setPositionState: vi.fn(),
      setActionHandler: vi.fn((action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
        actions.set(action, handler)
      }),
    }
    Object.defineProperty(navigator, 'mediaSession', { value: session, configurable: true })
    const { audio, seek, advanceTo } = await renderBook(true)
    expect(session.playbackState).toBe('none')
    expect(actions.has('play')).toBe(false)
    expect(actions.has('pause')).toBe(false)
    expect(session.setPositionState).toHaveBeenCalledWith()
    session.setActionHandler.mockClear()
    session.setPositionState.mockClear()

    advanceTo(12.5)
    fireEvent.timeUpdate(audio)
    await screen.findByRole('heading', { name: '第2章' })
    advanceTo(4)
    fireEvent.timeUpdate(audio)
    await screen.findByRole('heading', { name: '第1章' })
    expect(session.setActionHandler).not.toHaveBeenCalled()
    expect(session.setPositionState).not.toHaveBeenCalled()

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    advanceTo(12.5)
    fireEvent.timeUpdate(audio)
    const nextTrack = actions.get('nexttrack')
    expect(nextTrack).toBeDefined()
    await act(async () => { nextTrack?.({ action: 'nexttrack' }) })
    await screen.findByRole('heading', { name: '第3章' })
    expect(seek).toHaveBeenCalledExactlyOnceWith(20)
  })

  it('stops after the current chapter when automatic advance is off', async () => {
    const { audio, pause, play, seek, advanceTo } = await renderBook(false)
    advanceTo(10.1)
    fireEvent.timeUpdate(audio)

    expect(screen.getByRole('heading', { name: '第1章' })).toBeInTheDocument()
    expect(pause).toHaveBeenCalledTimes(1)
    expect(play).not.toHaveBeenCalled()
    expect(seek).not.toHaveBeenCalled()

    fireEvent.pause(audio)
    fireEvent.click(screen.getByRole('button', { name: '播放朗读' }))
    expect(seek).toHaveBeenCalledOnce()
    expect(seek).toHaveBeenCalledWith(0)
    expect(play).toHaveBeenCalledOnce()
  })
})

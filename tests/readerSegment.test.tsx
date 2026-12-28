import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReaderSegment } from '../src/reader/ReaderSegment'
const segment = { id: 's1', order: 1, text: '余闻上古之人。', speakable: true, startMs: 1000, endMs: 2000, translation: '我听说上古时代的人。' }
afterEach(cleanup)
describe('reader segment interaction', () => {
  it('shows a picture and open explanation, and replays exactly once when the picture is tapped', () => {
    const illustrated = { ...segment, illustration: { title: '听故事', src: '/story.webp', thumbnail: '/mini.webp', alt: '孩子们听先生讲故事' } }
    const onPlay = vi.fn()
    render(<ReaderSegment segment={illustrated} active={false} showPinyin={false} onPlay={onPlay} />)
    expect(screen.getByText(segment.translation)).toBeVisible()
    fireEvent.click(screen.getByAltText(illustrated.illustration.alt))
    expect(onPlay).toHaveBeenCalledExactlyOnceWith(illustrated)
    fireEvent.click(screen.getByRole('button', { name: '白话' }))
    expect(screen.queryByText(segment.translation)).toBeNull()
    expect(onPlay).toHaveBeenCalledTimes(1)
  })
  it('seeks only when its readable text is tapped', () => { const onPlay = vi.fn(); render(<ReaderSegment segment={segment} active={false} showPinyin={false} onPlay={onPlay} />); fireEvent.click(screen.getByText(segment.text)); expect(onPlay).toHaveBeenCalledWith(segment) })
  it('does not seek when opening or tapping the translation', () => {
    const onPlay = vi.fn()
    render(<ReaderSegment segment={segment} active={false} showPinyin={false} onPlay={onPlay} />)
    fireEvent.click(screen.getByRole('button', { name: '白话' }))
    fireEvent.click(screen.getByText(segment.translation))
    expect(onPlay).not.toHaveBeenCalled()
  })
  it('does not seek when text is selected', () => { const onPlay = vi.fn(); const original = window.getSelection; Object.defineProperty(window, 'getSelection', { configurable: true, value: () => ({ toString: () => '余闻' }) }); render(<ReaderSegment segment={segment} active={false} showPinyin={false} onPlay={onPlay} />); fireEvent.click(screen.getByText(segment.text)); expect(onPlay).not.toHaveBeenCalled(); Object.defineProperty(window, 'getSelection', { configurable: true, value: original }) })
})

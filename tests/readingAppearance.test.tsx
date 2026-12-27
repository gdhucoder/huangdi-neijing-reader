import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReaderSettings } from '../src/components/ReaderSettings'
import { ReaderSegment } from '../src/reader/ReaderSegment'
import { useSettingsStore } from '../src/stores/settingsStore'

afterEach(() => {
  cleanup()
  useSettingsStore.setState(useSettingsStore.getInitialState())
  localStorage.clear()
})

describe('reading presentation', () => {
  it('does not leave a closing quote at the start of the next clause', () => {
    const text = '去以六月息者也。”野马也，尘埃也。'
    const pronunciationTokens = [...text].map(text => ({ text, pinyin: /[，。”]/u.test(text) ? '' : 'zi4' }))
    const segment = { id: 'quote', text, speakable: true, order: 1, startMs: 0, endMs: 3000, pronunciationTokens }
    const { container } = render(<ReaderSegment segment={segment} active={false} showPinyin={false} onPlay={vi.fn()} />)
    expect(container.querySelector('.reader-punctuation-pair')).toHaveTextContent('也。”')
    expect(container.querySelector('.reader-segment > p')).toHaveTextContent(text)
  })

  it('keeps verse pairs together while retaining the narration index', () => {
    const text = '天地玄黄，宇宙洪荒。日月盈昃，辰宿列张。'
    const pronunciationTokens = [...text].map(text => ({ text, pinyin: /[，。]/u.test(text) ? '' : 'zi4' }))
    const segment = { id: 'pair', text, speakable: true, order: 1, startMs: 0, endMs: 3000, pronunciationTokens }
    const { container } = render(<ReaderSegment segment={segment} active activeCharacterIndex={10} showPinyin={false} onPlay={vi.fn()} />)
    const lines = container.querySelectorAll('.verse-line')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toHaveTextContent('天地玄黄，宇宙洪荒。')
    expect(lines[1].querySelector('.reader-character.current')).toHaveTextContent('日')
    expect(lines[1].querySelector('.reader-character.current')).toHaveAttribute('id', 'character-pair-10')
  })

  it('remembers paper choice independently of audio and pinyin settings', () => {
    useSettingsStore.setState({ showPinyin: true, playbackRate: 1.25, autoNextChapter: true })
    render(<ReaderSettings open onClose={vi.fn()} />)
    const choice = screen.getByRole('button', { name: '夜读' })
    fireEvent.click(choice)
    expect(choice).toHaveAttribute('aria-pressed', 'true')
    const { state } = JSON.parse(localStorage.getItem('huangdi-neijing-reader-settings')!)
    expect(state).toMatchObject({ paper: 'night', showPinyin: true, playbackRate: 1.25, autoNextChapter: true })
  })

  it('offers the same speed shortcuts directly from the player', () => {
    const close = vi.fn()
    render(<ReaderSettings open speedOnly onClose={close} />)
    const sheet = screen.getByRole('dialog', { name: '播放速度' })
    expect(within(sheet).queryByText('字号')).toBeNull()
    fireEvent.click(within(sheet).getByRole('button', { name: '1.25×' }))
    expect(useSettingsStore.getState().playbackRate).toBe(1.25)
    expect(close).toHaveBeenCalledOnce()
  })
})

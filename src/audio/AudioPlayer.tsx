import type { RefObject } from 'react'
import { Icon } from '../components/Icon'
import { formatTime } from '../utils/time'

interface AudioPlayerProps {
  audioRef: RefObject<HTMLAudioElement | null>
  audioUrl?: string
  title: string
  isPlaying: boolean
  positionMs: number
  durationMs?: number
  rate: number
  canPlay: boolean
  canGoPrevious: boolean
  canGoNext: boolean
  onToggle: () => void
  onChapterChange: (direction: -1 | 1) => void
  onTimeUpdate: () => void
  onPlay: () => void
  onPause: () => void
  onEnded: () => void
  onError: () => void
  onDirectory?: () => void
  onSpeed?: () => void
}

export function AudioPlayer({
  audioRef, audioUrl, title, isPlaying, positionMs, durationMs, rate,
  canPlay, canGoPrevious, canGoNext, onToggle, onChapterChange, onTimeUpdate,
  onPlay, onPause, onEnded, onError, onDirectory, onSpeed,
}: AudioPlayerProps) {
  const progress = durationMs ? Math.min(100, positionMs / durationMs * 100) : 0
  return <footer className="audio-player" aria-label={`章节朗读播放器 · ${title}`}>
    <audio ref={audioRef} src={audioUrl} preload="metadata" onTimeUpdate={onTimeUpdate}
      onPlay={onPlay} onPause={onPause} onEnded={onEnded} onError={onError} />
    <div className="playback-time">
      <time>{formatTime(positionMs)}</time>
      <div className="progress-track" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div>
      <time>{durationMs ? formatTime(durationMs) : '–:–'}</time>
    </div>
    <div className="player-controls">
      <button className="player-tool" onClick={onDirectory} aria-haspopup="dialog"><Icon name="list" size={22} />目录</button>
      <button className="skip-button previous" onClick={() => onChapterChange(-1)} disabled={!canGoPrevious} aria-label="上一章" title="上一章">
        <Icon name="next" size={26} />
      </button>
      <button className="play-button" onClick={onToggle} disabled={!canPlay} aria-label={isPlaying ? '暂停朗读' : '播放朗读'}>
        <Icon name={isPlaying ? 'pause' : 'play'} size={26} />
      </button>
      <button className="skip-button next" onClick={() => onChapterChange(1)} disabled={!canGoNext} aria-label="下一章" title="下一章">
        <Icon name="next" size={26} />
      </button>
      <button className="player-tool" onClick={onSpeed} aria-haspopup="dialog" aria-label={`调整倍速，当前 ${rate} 倍`}>
        <span>{rate}×</span>倍速
      </button>
    </div>
  </footer>
}

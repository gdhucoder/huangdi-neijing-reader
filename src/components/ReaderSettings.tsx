import { BottomSheet } from './BottomSheet'
import { useSettingsStore } from '../stores/settingsStore'

const fontSizes = [18, 20, 22, 24, 28, 32]
const speeds = [0.75, 1, 1.25, 1.5, 2]
const papers = [['warm', '宣纸'], ['jade', '青瓷'], ['night', '夜读']] as const

export function ReaderSettings({ open, onClose, speedOnly }: { open: boolean; onClose: () => void; speedOnly?: boolean }) {
  const { paper, fontSize, showPinyin, autoFollow, autoNextChapter, playbackRate,
    setPaper, setFontSize, setShowPinyin, setAutoFollow, setAutoNextChapter, setPlaybackRate } = useSettingsStore()
  const fontIndex = Math.max(0, fontSizes.indexOf(fontSize))
  const speedChoices = <div className="choice-row speeds" role="group" aria-label="播放速度">
    {speeds.map(speed => <button key={speed} aria-pressed={playbackRate === speed}
      onClick={() => { setPlaybackRate(speed); if (speedOnly) onClose() }}>
      {speed === 1 ? '1.0' : speed}×
    </button>)}
  </div>
  return <BottomSheet open={open} title={speedOnly ? '播放速度' : '阅读设置'} onClose={onClose}>
    {speedOnly ? speedChoices : <div className="settings-list">
      <section className="setting-row">
        <h3>字号</h3>
        <div className="font-size-control">
          <button aria-label="减小字号" disabled={fontIndex === 0} onClick={() => setFontSize(fontSizes[fontIndex - 1])}>A−</button>
          <output>{fontSize}</output>
          <button aria-label="增大字号" disabled={fontIndex === fontSizes.length - 1} onClick={() => setFontSize(fontSizes[fontIndex + 1])}>A+</button>
        </div>
      </section>
      <section className="setting-row">
        <h3>纸色</h3>
        <div className="choice-row paper-options">
          {papers.map(([id, label]) => <button key={id} aria-pressed={paper === id} onClick={() => setPaper(id)}>
            <span className={id} />{label}
          </button>)}
        </div>
      </section>
      <ToggleRow label="拼音" value={showPinyin} on="显示" onChange={setShowPinyin} />
      <ToggleRow label="跟随朗读" value={autoFollow} on="开启" onChange={setAutoFollow} />
      <ToggleRow label="自动播放下一章" value={autoNextChapter} on="开启" onChange={setAutoNextChapter} />
      <section className="speed-settings"><h3>播放速度</h3>{speedChoices}</section>
    </div>}
  </BottomSheet>
}

function ToggleRow({ label, value, on, onChange }: { label: string; value: boolean; on: string; onChange: (value: boolean) => void }) {
  return <section className="setting-row">
    <h3>{label}</h3>
    <div className="choice-row" role="group" aria-label={label}>
      <button aria-pressed={!value} onClick={() => onChange(false)}>关闭</button>
      <button aria-pressed={value} onClick={() => onChange(true)}>{on}</button>
    </div>
  </section>
}

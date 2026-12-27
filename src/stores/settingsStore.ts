import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ReaderSettings } from '../types/reader'

interface SettingsState extends ReaderSettings {
  setPaper: (paper: ReaderSettings['paper']) => void
  setFontSize: (fontSize: number) => void
  setShowPinyin: (showPinyin: boolean) => void
  setAutoFollow: (autoFollow: boolean) => void
  setAutoNextChapter: (autoNextChapter: boolean) => void
  setPlaybackRate: (playbackRate: number) => void
}

export const useSettingsStore = create<SettingsState>()(persist((set) => ({
  paper: 'warm',
  fontSize: 24,
  showPinyin: false,
  autoFollow: true,
  autoNextChapter: false,
  playbackRate: 1,
  setPaper: (paper) => set({ paper }),
  setFontSize: (fontSize) => set({ fontSize }),
  setShowPinyin: (showPinyin) => set({ showPinyin }),
  setAutoFollow: (autoFollow) => set({ autoFollow }),
  setAutoNextChapter: (autoNextChapter) => set({ autoNextChapter }),
  setPlaybackRate: (playbackRate) => set({ playbackRate }),
}), { name: 'huangdi-neijing-reader-settings' }))

import { useEffect, useRef, type PropsWithChildren } from 'react'
import { Icon } from './Icon'

export function BottomSheet({ open, title, onClose, children }: PropsWithChildren<{ open: boolean; title: string; onClose: () => void }>) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    if (typeof element.showModal !== 'function') {
      element.setAttribute('open', '')
      return
    }
    element.showModal()
    return () => element.close?.()
  }, [open])
  if (!open) return null
  return <dialog ref={dialog} className="sheet-layer" aria-label={title} aria-modal="true"
    onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="bottom-sheet">
      <div className="sheet-handle" />
      <header className="sheet-header">
        <h2>{title}</h2>
        <button className="icon-button" onClick={onClose} aria-label="关闭设置"><Icon name="close" /></button>
      </header>
      {children}
    </section>
  </dialog>
}

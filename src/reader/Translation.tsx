import { useId } from 'react'
import { Icon } from '../components/Icon'

export function Translation({ text, expanded, onToggle }: { text: string; expanded: boolean; onToggle: () => void }) {
  const id = useId()
  return <div className="translation-wrap">
    <button className="translation-toggle" onClick={onToggle} aria-expanded={expanded} aria-controls={expanded ? id : undefined}>
      <Icon name="book" size={17} />白话<Icon name="down" size={14} />
    </button>
    {expanded && <p className="translation-text" id={id}>{text}</p>}
  </div>
}

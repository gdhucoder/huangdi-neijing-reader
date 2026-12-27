export function BookCover({ volume, title }: { volume?: string; title: string }) {
  return <span className="book-cover" data-volume={volume} aria-hidden="true">
    <span className="cover-label">{title}</span>
    <svg className="binding" viewBox="0 0 20 200" preserveAspectRatio="none">
      <path d="M12 0V200M12 16H20M12 72H20M12 128H20M12 184H20" />
      {[16, 72, 128, 184].map(y => <circle key={y} cx="12" cy={y} r="1.65" />)}
    </svg>
  </span>
}

export function Signature() {
  return <span className="signature">经典诵读<span className="seal" aria-hidden="true">古</span></span>
}

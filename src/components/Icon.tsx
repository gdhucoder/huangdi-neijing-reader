const paths = {
  back: 'm15 5-7 7 7 7',
  forward: 'm9 5 7 7-7 7',
  down: 'm5 9 7 7 7-7',
  close: 'M6 6l12 12M18 6 6 18',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
  book: 'M12 6C9 4 6 3.5 2 4.5v14C6 17.5 9 18 12 20c3-2 6-2.5 10-1.5v-14C18 3.5 15 4 12 6Zm0 0v14',
  audio: 'M3 15v-3a9 9 0 0 1 18 0v3m-18-1a2 2 0 0 1 2-2h2v8H5a2 2 0 0 1-2-2zm18 0a2 2 0 0 0-2-2h-2v8h2a2 2 0 0 0 2-2z',
  check: 'M4 12.5 9.5 18 20 6',
  play: 'M6 4.3q0-1.8 1.6-.9l13 7.7q1.45.9 0 1.8l-13 7.7q-1.6.9-1.6-.9Z',
  pause: 'M5 4h5v16H5zM14 4h5v16h-5z',
  next: 'M4 5.4q0-1.75 1.5-.8l10 6.55q1.3.85 0 1.7l-10 6.55q-1.5.95-1.5-.8ZM17 5q0-1 1-1h1q1 0 1 1v14q0 1-1 1h-1q-1 0-1-1Z',
  wave: 'M3 10v4m4.5-8v12M12 3v18m4.5-13v8M21 10v4',
}

export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  const solid = name === 'play' || name === 'pause' || name === 'next'
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
    fill={solid ? 'currentColor' : 'none'} stroke={solid ? 'none' : 'currentColor'}
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7">
    <path d={paths[name]} />
  </svg>
}

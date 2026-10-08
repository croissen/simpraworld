// 선 굵기·크기가 통일된 라인 아이콘 (24 그리드, stroke 2)
const PATHS = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  undo: <><path d="M4 9h11a5 5 0 0 1 0 10h-4" /><path d="M8 5L4 9l4 4" /></>,
  retry: <><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 5v6h-6" /></>,
  trash: <><path d="M4 7h16" /><path d="M10 11v6M14 11v6" /><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" /><path d="M9 7V4h6v3" /></>,
  close: <path d="M9 6l6 6-6 6" />,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  pin: <><path d="M9 4h6l-1 6 3 3H7l3-3-1-6z" /><path d="M12 13v7" /></>,
  unpin: <><path d="M9 4h6l-1 6 3 3H7l3-3-1-6z" /><path d="M12 13v7" /><path d="M4 4l16 16" /></>,
}

export default function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

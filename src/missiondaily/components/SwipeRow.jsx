import { useRef, useState } from 'react'
import Icon from './Icon'

const ACTION_W = 56
const GAP = 10 // 본문 끝(실패 태그 등)과 버튼 사이 간격
const SLOP = 8 // 이만큼 움직이기 전엔 탭/세로 스크롤로 취급

// 오른쪽 → 왼쪽으로 밀면 뒤에 숨은 액션 버튼이 드러나는 행.
// 한 번에 하나만 열리도록 열림 상태(open/onOpenChange)는 부모가 관리한다.
export default function SwipeRow({ open, onOpenChange, actions, className = '', children }) {
  const width = actions.length * ACTION_W
  const reveal = width + GAP // 열렸을 때 본문과 버튼 사이 여백 포함
  const [drag, setDrag] = useState(null) // 드래그 중 x 오프셋, 아니면 null
  const g = useRef(null)

  const onPointerDown = (e) => {
    if (e.button !== 0) return
    g.current = { x: e.clientX, y: e.clientY, base: open ? -reveal : 0, axis: null, id: e.pointerId }
  }

  const onPointerMove = (e) => {
    const s = g.current
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (!s.axis) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return
      s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (s.axis === 'y') { g.current = null; return }
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* 이미 해제된 포인터 */ }
    }
    // 끝까지 열린 뒤엔 고무줄처럼 저항
    let x = s.base + dx
    if (x > 0) x = 0
    if (x < -reveal) x = -reveal + (x + reveal) / 4
    setDrag(x)
  }

  const onPointerUp = () => {
    const s = g.current
    g.current = null
    if (!s || s.axis !== 'x' || drag === null) return
    const next = drag < -reveal / 2
    setDrag(null)
    onOpenChange(next)
    // 드래그였으면 뒤따르는 click 을 막는다
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault() }
    window.addEventListener('click', stop, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0)
  }

  const x = drag ?? (open ? -reveal : 0)

  return (
    <li className={`swipe ${className}${open || drag !== null ? ' show' : ''}`}>
      <div className="swipe-actions" style={{ width }} aria-hidden={!open}>
        {actions.map((a) => (
          <button
            key={a.key}
            className={`swipe-btn tone-${a.tone || 'plain'}`}
            tabIndex={open ? 0 : -1}
            onClick={() => { a.onClick(); onOpenChange(false) }}
          >
            <Icon name={a.icon} />
            {a.label && <span className="swipe-label">{a.label}</span>}
          </button>
        ))}
      </div>
      <div
        className={drag === null ? 'swipe-front snap' : 'swipe-front'}
        style={{ transform: `translate3d(${x}px,0,0)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          // 열린 상태에서 본문을 누르면 닫기만 한다
          if (open) { e.stopPropagation(); e.preventDefault(); onOpenChange(false) }
        }}
      >
        {children}
      </div>
    </li>
  )
}

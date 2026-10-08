import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// mydiary/src/components/Sheet.tsx 이식: 아래에서 올라오는 팝업 (열기 200ms, 닫기 160ms)
// center 를 주면 화면 가운데 뜨는 팝업
const CLOSE_MS = 160

export default function Sheet({ open, title, onClose, center = false, children }) {
  const [mounted, setMounted] = useState(open)
  const [closing, setClosing] = useState(false)

  // 렌더 중 상태 조정: 열리면 즉시 마운트, 닫히면 닫힘 애니메이션 후 언마운트
  if (open && (!mounted || closing)) { setMounted(true); setClosing(false) }
  if (!open && mounted && !closing) setClosing(true)

  useEffect(() => {
    if (!closing) return
    const t = setTimeout(() => { setMounted(false); setClosing(false) }, CLOSE_MS)
    return () => clearTimeout(t)
  }, [closing])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    // 시트 뒤 페이지 스크롤 잠금 (스크롤바 폭은 scrollbar-gutter 로 유지돼 흔들리지 않음)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!mounted) return null

  return createPortal(
    <div className={`sheet-wrap${center ? ' centered' : ''}${closing ? ' closing' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet">
        <div className="sheet-head">
          <h3 className="sheet-title">{title}</h3>
          <button className="sheet-close" onClick={onClose} aria-label="닫기">✕</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

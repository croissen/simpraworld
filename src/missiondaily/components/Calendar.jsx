import { useState } from 'react'
import { fmt, labelDate, parseDate } from '../store'

const WEEK = ['월', '화', '수', '목', '금', '토', '일']

// 월 달력: 날짜를 골라 그 날짜로 이동하거나 미션을 추가
export default function Calendar({ initial, today, scores, counts, onView, onAdd }) {
  const [sel, setSel] = useState(initial)
  const [month, setMonth] = useState(() => {
    const d = parseDate(initial)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })

  const y = month.getFullYear(), m = month.getMonth()
  const lead = (month.getDay() + 6) % 7 // 월요일 시작
  // 달마다 4~6주로 높이가 바뀌지 않게 항상 6주(42칸). 빈칸엔 앞뒤 달 날짜를 흐리게 채운다
  const cells = Array.from({ length: 42 }, (_, i) => fmt(new Date(y, m, i - lead + 1)))
  const ym = fmt(month).slice(0, 7)
  const shift = (n) => setMonth(new Date(y, m + n, 1))
  // 앞뒤 달 날짜를 누르면 그 달로 넘어가며 선택
  const pick = (d) => {
    setSel(d)
    if (d.slice(0, 7) !== ym) {
      const p = parseDate(d)
      setMonth(new Date(p.getFullYear(), p.getMonth(), 1))
    }
  }

  return (
    <div className="cal">
      <div className="cal-head">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="이전 달">‹</button>
        <strong>{y}년 {m + 1}월</strong>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="다음 달">›</button>
      </div>

      <div className="cal-grid">
        {WEEK.map((w, i) => <span key={w} className={i >= 5 ? 'cal-wd weekend' : 'cal-wd'}>{w}</span>)}
        {cells.map((d) => (
          <button
            key={d}
            className={`cal-day${d.slice(0, 7) !== ym ? ' out' : ''}${d === sel ? ' sel' : ''}${d === today ? ' today' : ''}${d > today ? ' future' : ''}`}
            onClick={() => pick(d)}
          >
            <span className="cal-num">{Number(d.slice(8))}</span>
            <span className={scores.get(d) ? 'cal-dot on' : counts.get(d) ? 'cal-dot plan' : 'cal-dot'} />
          </button>
        ))}
      </div>

      <div className="cal-foot">
        <div className="cal-sel">
          <b>{labelDate(sel)}</b>
          <span className="muted small">
            {counts.get(sel) ? `일일 미션 ${counts.get(sel)}개` : '일일 미션 없음'}
            {scores.get(sel) ? ` · 완료 ${scores.get(sel)}` : ''}
          </span>
        </div>
        <div className="cal-actions">
          <button className="secondary" onClick={() => onView(sel)}>이동</button>
          <button className="primary" onClick={() => onAdd(sel)}>+ 미션 추가</button>
        </div>
      </div>
    </div>
  )
}

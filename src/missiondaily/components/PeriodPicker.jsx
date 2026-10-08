import { PERIODS } from '../store'

// 1 · 7 · 30 · 365 · ∞ 기간 선택
export default function PeriodPicker({ value, onChange }) {
  return (
    <div className="period-picker" role="radiogroup" aria-label="기간">
      {PERIODS.map((p) => (
        <button
          key={p.key}
          type="button"
          role="radio"
          aria-checked={value === p.key}
          className={value === p.key ? 'pp on' : 'pp'}
          onClick={() => onChange(p.key)}
        >
          <b>{p.badge}</b>
          <span>{p.label}</span>
        </button>
      ))}
    </div>
  )
}

export function PeriodBadge({ period }) {
  const p = PERIODS.find((x) => x.key === period)
  return <span className={`pbadge p-${period}`} title={p.label}>{p.badge}</span>
}

import { useState } from 'react'
import PeriodPicker from './PeriodPicker'

const blank = { title: '', period: 'day', target: '', reward: '' }

// 📌 고정 미션 설정 폼. 보상은 선택: 비워두면 그냥 반복만 한다.
export default function HabitForm({ initial = blank, withTitle = true, withPeriod = true, submitLabel, onSubmit, onCancel }) {
  const [f, setF] = useState({ ...blank, ...initial, target: initial.target ?? '' })
  const target = Math.floor(Number(f.target))
  const hasReward = f.reward.trim() !== ''
  const valid = (!withTitle || f.title.trim()) && (!hasReward || target >= 1) && (f.target === '' || target >= 1)

  const submit = (e) => {
    e.preventDefault()
    if (!valid) return
    onSubmit({
      title: f.title.trim(),
      period: f.period,
      target: f.target === '' ? null : target,
      reward: f.reward.trim(),
    })
    if (!onCancel) setF(blank)
  }

  return (
    <form className="mission-form" onSubmit={submit}>
      {withTitle && (
        <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="미션 (예: 복싱가기)" />
      )}
      {withPeriod && <PeriodPicker value={f.period} onChange={(period) => setF({ ...f, period })} />}
      <div className="form-row">
        <label className="target">
          <input
            type="number" inputMode="numeric" min="1" value={f.target} placeholder="—"
            onChange={(e) => setF({ ...f, target: e.target.value })}
          />
          <span>회 달성하면</span>
        </label>
      </div>
      <input value={f.reward} onChange={(e) => setF({ ...f, reward: e.target.value })} placeholder="나에게 줄 상 (선택, 예: 영화 쿠폰)" />
      {hasReward && !(target >= 1) && <p className="form-hint">보상을 걸려면 횟수를 정해 주세요</p>}
      <div className="form-row end">
        {onCancel && <button type="button" className="secondary" onClick={onCancel}>취소</button>}
        <button className="primary" disabled={!valid}>{submitLabel}</button>
      </div>
    </form>
  )
}

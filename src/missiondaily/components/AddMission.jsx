import { useState } from 'react'
import PeriodPicker from './PeriodPicker'
import Icon from './Icon'

const PLACEHOLDER = {
  day: '오늘 할 일 (예: 청약 신청하기)',
  week: '이번 주 할 일 (예: 대청소)',
  month: '이번 달 할 일 (예: 책 2권 읽기)',
  year: '올해 할 일 (예: 10kg 감량)',
  life: '평생 할 일 (예: 오로라 보기)',
}

// + 팝업: 기간 · 제목 · 고정 여부(고정이면 횟수/보상 선택)
export default function AddMission({ onAdd }) {
  const [title, setTitle] = useState('')
  const [period, setPeriod] = useState('day')
  const [pinned, setPinned] = useState(false)
  const [target, setTarget] = useState('')
  const [reward, setReward] = useState('')

  const n = Math.floor(Number(target))
  const hasReward = reward.trim() !== ''
  const valid = title.trim() && (!pinned || ((target === '' || n >= 1) && (!hasReward || n >= 1)))

  const submit = (e) => {
    e.preventDefault()
    if (!valid) return
    onAdd({
      title: title.trim(),
      period,
      pinned,
      target: pinned && target !== '' ? n : null,
      reward: pinned ? reward.trim() : '',
    })
    // 기간·고정 설정은 유지해서 같은 종류를 연달아 넣기 쉽게
    setTitle('')
  }

  return (
    <form className="add-form" onSubmit={submit}>
      <PeriodPicker value={period} onChange={setPeriod} />
      <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={PLACEHOLDER[period]} />

      <button
        type="button"
        className={pinned ? 'pin-toggle on' : 'pin-toggle'}
        onClick={() => setPinned((v) => !v)}
        aria-pressed={pinned}
      >
        <Icon name="pin" size={18} />
        <span className="pin-toggle-text">
          <b>고정 미션</b>
          <span>{period === 'life' ? '평생 미션은 반복되지 않아요' : '매 기간 다시 나타나고, 못 하면 실패로 남아요'}</span>
        </span>
        <span className="switch" />
      </button>

      {pinned && (
        <div className="pin-fields">
          <label className="target">
            <input
              type="number" inputMode="numeric" min="1" value={target} placeholder="—"
              onChange={(e) => setTarget(e.target.value)}
            />
            <span>회 달성하면</span>
          </label>
          <input value={reward} onChange={(e) => setReward(e.target.value)} placeholder="나에게 줄 상 (선택, 예: 영화 쿠폰)" />
          {hasReward && !(n >= 1) && <p className="form-hint">보상을 걸려면 횟수를 정해 주세요</p>}
        </div>
      )}

      <button className="primary" disabled={!valid}>추가</button>
    </form>
  )
}

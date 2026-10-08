import { useCallback, useMemo, useState } from 'react'
import {
  PERIODS, addDays, dailyScores, habitProgress, isActive, isOver, isPinned, labelDate, labelPeriod,
  parseDate, periodKey, repin, today, uid, unpin,
} from '../store'
import SwipeRow from '../components/SwipeRow'
import Sheet from '../components/Sheet'
import HabitForm from '../components/HabitForm'
import AddMission from '../components/AddMission'
import Calendar from '../components/Calendar'
import Icon from '../components/Icon'
import { PeriodBadge } from '../components/PeriodPicker'

const WEEK = ['월', '화', '수', '목', '금', '토', '일']
const BACKUP_REMIND_MS = 30 * 24 * 60 * 60 * 1000

export default function Today({ data, setData, notify }) {
  const [date, setDate] = useState(today)
  const [addOpen, setAddOpen] = useState(false)
  const [openRow, setOpenRow] = useState(null)
  const [pinTarget, setPinTarget] = useState(null) // 고정하려는 일반 미션
  const [editTarget, setEditTarget] = useState(null) // 수정하려는 고정 미션
  const closeAdd = useCallback(() => setAddOpen(false), [])
  const closePin = useCallback(() => setPinTarget(null), [])
  const closeEdit = useCallback(() => setEditTarget(null), [])
  const [calOpen, setCalOpen] = useState(false)
  const closeCal = useCallback(() => setCalOpen(false), [])

  const t = today()
  const isToday = date === t
  // 체크한 날: 보고 있는 날짜 (미래면 오늘)
  const checkDate = date <= t ? date : t

  const scores = useMemo(() => dailyScores(data), [data])
  // 달력용: 날짜별 일일 미션 개수 (예정 포함)
  const dayCounts = useMemo(() => {
    const m = new Map()
    for (const i of data.items) if (i.period === 'day') m.set(i.key, (m.get(i.key) || 0) + 1)
    return m
  }, [data])
  const offset = (parseDate(date).getDay() + 6) % 7
  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i - offset))

  const sections = PERIODS.map((p) => {
    const k = periodKey(p.key, date)
    return {
      ...p,
      k,
      items: data.items.filter((i) => i.period === p.key && i.key === k),
      habits: data.habits.filter((h) => h.period === p.key && isActive(h, k)),
    }
  })
  const logOf = (h, k) => data.logs.find((l) => l.habitId === h.id && l.key === k)
  const total = sections.reduce((n, s) => n + s.items.length + s.habits.length, 0)
  const doneCount = sections.reduce(
    (n, s) => n + s.items.filter((i) => i.done).length + s.habits.filter((h) => logOf(h, s.k)).length, 0,
  )

  /* ── 추가 (+ 팝업) ── */

  const addMission = (f) => {
    const key = periodKey(f.period, date)
    if (f.pinned) {
      const h = {
        id: uid(), title: f.title, period: f.period, target: f.target, reward: f.reward,
        round: 1, history: [], pins: [{ from: key, to: null }], createdAt: Date.now(),
      }
      setData((d) => ({ ...d, habits: [...d.habits, h] }))
      notify(`📌 '${f.title}' 고정 미션 추가`)
    } else {
      const item = {
        id: uid(), title: f.title, period: f.period, key,
        done: false, doneAt: null, doneDate: null, createdAt: Date.now(),
      }
      setData((d) => ({ ...d, items: [...d.items, item] }))
      notify(`'${f.title}' 추가`)
    }
  }

  /* ── 일반 미션 ── */

  const toggleItem = (i) =>
    setData((d) => ({
      ...d,
      items: d.items.map((x) =>
        x.id !== i.id ? x
          : x.done ? { ...x, done: false, doneAt: null, doneDate: null }
          // 일일 미션은 늦게 체크해도 그날 한 것으로
          : { ...x, done: true, doneAt: Date.now(), doneDate: x.period === 'day' ? x.key : checkDate },
      ),
    }))

  // 재도전 사본을 지우면 원래 실패 미션은 다시 재도전할 수 있게 연결을 끊는다
  const dropItem = (d, id) => ({
    ...d,
    items: d.items.filter((x) => x.id !== id).map((x) => (x.retriedTo === id ? { ...x, retriedTo: undefined } : x)),
  })
  const removeItem = (i) => setData((d) => dropItem(d, i.id))

  // 재도전: 원래 미션은 실패로 남기고, 지금 기간에 새 도전을 만든다
  const retryItem = (i) => {
    const id = uid()
    setData((d) => ({
      ...d,
      items: [
        ...d.items.map((x) => (x.id === i.id ? { ...x, retriedTo: id } : x)),
        {
          id, title: i.title, period: i.period, key: periodKey(i.period, t),
          done: false, doneAt: null, doneDate: null, retryOf: i.id, createdAt: Date.now(),
        },
      ],
    }))
    notify(`↻ '${i.title}' 다시 도전!`)
  }

  // 📌 고정: 일반 미션을 반복 미션으로 바꾼다 (이 기간부터)
  const pinItem = (i, f) => {
    const h = {
      id: uid(), title: i.title, period: i.period, target: f.target, reward: f.reward,
      round: 1, history: [], pins: [{ from: i.key, to: null }], createdAt: Date.now(),
    }
    setData((d) => {
      const next = dropItem(d, i.id)
      const logs = i.done ? [...d.logs, { id: uid(), habitId: h.id, key: i.key, date: i.doneDate ?? i.key, round: 1 }] : d.logs
      return { ...next, habits: [...d.habits, h], logs }
    })
    setPinTarget(null)
    notify(`📌 '${i.title}' 고정 미션이 됐어요`)
  }

  /* ── 고정 미션 ── */

  const setHabit = (id, fn) => setData((d) => ({ ...d, habits: d.habits.map((x) => (x.id === id ? fn(x) : x)) }))

  const toggleHabit = (h, k) => {
    const log = logOf(h, k)
    if (log) {
      if (log.round !== h.round) return notify('이미 보상을 받은 회차라 수정할 수 없어요')
      setData((d) => ({ ...d, logs: d.logs.filter((l) => l.id !== log.id) }))
      return
    }
    const p = habitProgress(data, h)
    if (h.target && p >= h.target) return notify('🎁 보상을 먼저 받아주세요')
    const day = h.period === 'day' ? k : checkDate
    setData((d) => ({ ...d, logs: [...d.logs, { id: uid(), habitId: h.id, key: k, date: day, round: h.round }] }))
    if (h.target && p + 1 === h.target) notify(`🏆 ${h.title} ${h.target}/${h.target} 달성!${h.reward ? ` 보상: ${h.reward}` : ''}`)
  }

  const claim = (h) => {
    setHabit(h.id, (x) => ({
      ...x,
      round: x.round + 1,
      history: [...x.history, { round: x.round, target: x.target, reward: x.reward, date: t }],
    }))
    notify(h.reward ? `🎉 보상 획득: ${h.reward}! 다음 회차 시작` : '🎉 달성! 다음 회차 시작')
  }

  const unpinHabit = (h) => {
    const p = habitProgress(data, h)
    const stop = h.target ? `\n보상 진행도는 ${p}/${h.target}에서 멈추고, 다시 고정하면 이어서 해요.` : ''
    if (!confirm(`'${h.title}' 고정을 해제할까요?\n이번 기간까지는 남고, 다음 기간부터는 나오지 않아요.${stop}`)) return
    setHabit(h.id, (x) => unpin(x, t))
    notify('고정을 해제했어요')
  }

  const removeHabit = (h) => {
    if (!confirm(`'${h.title}' 미션과 체크 기록을 모두 삭제할까요?\n기록 탭에서도 사라져요. 되돌릴 수 없어요.`)) return
    setData((d) => ({ ...d, habits: d.habits.filter((x) => x.id !== h.id), logs: d.logs.filter((l) => l.habitId !== h.id) }))
  }

  const hasData = data.items.length + data.logs.length >= 10
  const needBackup = hasData && (!data.lastBackup || Date.now() - data.lastBackup > BACKUP_REMIND_MS)

  const renderItem = (i) => {
    const failed = !i.done && isOver(i.period, i.key, t)
    const actions = [
      { key: 'check', icon: i.done ? 'undo' : 'check', label: i.done ? '해제' : '체크', tone: 'primary', onClick: () => toggleItem(i) },
      ...(failed && !i.retriedTo ? [{ key: 'retry', icon: 'retry', label: '재도전', tone: 'warning', onClick: () => retryItem(i) }] : []),
      { key: 'pin', icon: 'pin', label: '고정', tone: 'dark', onClick: () => setPinTarget(i) },
      { key: 'delete', icon: 'trash', label: '삭제', tone: 'danger', onClick: () => removeItem(i) },
      { key: 'close', icon: 'close', label: '닫기', tone: 'plain', onClick: () => {} },
    ]
    return (
      <SwipeRow
        key={i.id}
        className={i.done ? 'item done' : failed ? 'item failed' : 'item'}
        open={openRow === i.id}
        onOpenChange={(v) => setOpenRow(v ? i.id : null)}
        actions={actions}
      >
        <button className="check" onClick={() => toggleItem(i)} aria-label="완료 전환">
          {i.done && <span className="check-mark">✓</span>}
          {failed && <span className="fail-mark">✕</span>}
        </button>
        <span className="item-title" onClick={() => toggleItem(i)}>{i.title}</span>
        {failed && <span className="tag fail">{i.retriedTo ? '재도전함' : '실패'}</span>}
        {i.retryOf && !failed && <span className="tag retry">재도전</span>}
      </SwipeRow>
    )
  }

  const renderHabit = (h, k) => {
    const done = !!logOf(h, k)
    const failed = !done && isOver(h.period, k, t)
    const pinned = isPinned(h)
    const p = habitProgress(data, h)
    const ready = h.target && p >= h.target
    const rowId = `${h.id}@${k}`
    const actions = [
      { key: 'check', icon: done ? 'undo' : 'check', label: done ? '해제' : '체크', tone: 'primary', onClick: () => toggleHabit(h, k) },
      { key: 'edit', icon: 'edit', label: '수정', tone: 'warning', onClick: () => setEditTarget(h) },
      pinned
        ? { key: 'unpin', icon: 'unpin', label: '고정 해제', tone: 'dark', onClick: () => unpinHabit(h) }
        : { key: 'repin', icon: 'pin', label: '다시 고정', tone: 'dark', onClick: () => { setHabit(h.id, (x) => repin(x, t)); notify('📌 다시 고정했어요') } },
      { key: 'delete', icon: 'trash', label: '삭제', tone: 'danger', onClick: () => removeHabit(h) },
      { key: 'close', icon: 'close', label: '닫기', tone: 'plain', onClick: () => {} },
    ]
    return (
      <SwipeRow
        key={h.id}
        className={done ? 'item done' : failed ? 'item failed' : 'item'}
        open={openRow === rowId}
        onOpenChange={(v) => setOpenRow(v ? rowId : null)}
        actions={actions}
      >
        <button className="check" onClick={() => toggleHabit(h, k)} aria-label="미션 체크">
          {done && <span className="check-mark">✓</span>}
          {failed && <span className="fail-mark">✕</span>}
        </button>
        <div className="item-main" onClick={() => toggleHabit(h, k)}>
          <div className="item-row">
            <span className="item-title plain">
              <span className={pinned ? 'pin-mark' : 'pin-mark off'}><Icon name="pin" size={14} /></span>
              {h.title}
            </span>
            {failed && <span className="tag fail">실패</span>}
            {!pinned && !failed && <span className="tag plain">고정 해제됨</span>}
            {h.target && <span className={ready ? 'count full' : 'count'}>{p}/{h.target}</span>}
          </div>
          {h.target && (
            <>
              <div className="bar thin"><div className="bar-fill" style={{ width: `${Math.min(p / h.target, 1) * 100}%` }} /></div>
              {h.reward && <span className="reward">🎁 {h.reward}</span>}
            </>
          )}
          {ready && (
            <button className="claim-mini" onClick={(e) => { e.stopPropagation(); claim(h) }}>
              🎁 {h.reward ? '보상 받기' : '달성 완료'}
            </button>
          )}
        </div>
      </SwipeRow>
    )
  }

  return (
    <section className="view view-today">
      <header className="head">
        <div>
          <div className="head-date">
            {labelDate(date)}{' '}
            {isToday ? <span className="chip">오늘</span> : <button className="chip" onClick={() => setDate(t)}>오늘로</button>}
          </div>
          <h1 className="title">{isToday ? '오늘의 미션' : `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일 미션`} ⚔️</h1>
        </div>
        <div className="nav-btns">
          <button className="icon-btn" onClick={() => setDate(addDays(date, -7))} aria-label="저번 주">‹</button>
          <button className="icon-btn cal-btn" onClick={() => setCalOpen(true)} aria-label="달력">
            <Icon name="calendar" size={18} />
          </button>
          <button className="icon-btn" onClick={() => setDate(addDays(date, 7))} aria-label="다음 주">›</button>
        </div>
      </header>

      <div className="card week">
        {week.map((d, i) => (
          <button key={d} className={d === date ? 'week-col sel' : 'week-col'} onClick={() => setDate(d)}>
            <span className="week-day">{WEEK[i]}</span>
            <span className={`dot${scores.get(d) ? ' on' : ''}${d === t ? ' today' : ''}`} />
          </button>
        ))}
      </div>

      {needBackup && (
        <div className="banner">💾 마지막 백업 후 한 달이 지났어요. 설정 탭에서 파일로 저장해 두세요.</div>
      )}

      <div className="card today-list">
        <div className="card-head">
          <h2>미션</h2>
          <span className="muted">{doneCount}/{total}</span>
        </div>
        <div className="bar"><div className="bar-fill" style={{ width: total ? `${(doneCount / total) * 100}%` : 0 }} /></div>

        {sections.map((s) => {
          if (s.key !== 'day' && s.items.length + s.habits.length === 0) return null
          return (
            <div className="period-sec" key={s.key}>
              <div className="period-head">
                <PeriodBadge period={s.key} />
                <span>{s.label}</span>
                <span className="muted small">{labelPeriod(s.key, s.k)}</span>
              </div>
              <ul className="list">
                {s.habits.map((h) => renderHabit(h, s.k))}
                {s.items.map(renderItem)}
                {s.items.length + s.habits.length === 0 && <li className="empty">+ 버튼으로 미션을 추가해 보세요</li>}
              </ul>
            </div>
          )
        })}
        {total > 0 && <p className="hint">← 왼쪽으로 밀면 체크 · 재도전 · 고정 · 삭제</p>}
      </div>

      {/* 하단 중앙 + 버튼 → 화면 가운데 추가 팝업 */}
      <button className="fab" onClick={() => setAddOpen(true)} aria-label="미션 추가">
        <Icon name="plus" size={26} />
      </button>

      <Sheet center open={addOpen} title="미션 추가" onClose={closeAdd}>
        <p className="sheet-sub">{labelDate(date)} 기준</p>
        <AddMission onAdd={addMission} />
      </Sheet>

      <Sheet center open={calOpen} title="달력" onClose={closeCal}>
        <Calendar
          key={calOpen ? date : 'closed'}
          initial={date}
          today={t}
          scores={scores}
          counts={dayCounts}
          onView={(d) => { setDate(d); setCalOpen(false) }}
          onAdd={(d) => { setDate(d); setCalOpen(false); setAddOpen(true) }}
        />
      </Sheet>

      <Sheet center open={!!pinTarget} title="📌 고정 미션으로" onClose={closePin}>
        {pinTarget && (
          <>
            <p className="sheet-lead">
              <PeriodBadge period={pinTarget.period} /> <b>{pinTarget.title}</b>
              <br />
              <span className="muted small">
                {pinTarget.period === 'life' ? '평생 미션은 반복되지 않아요.' : '매 기간마다 다시 나타나고, 못 하면 실패로 남아요.'}
              </span>
            </p>
            <HabitForm
              key={pinTarget.id}
              withTitle={false}
              withPeriod={false}
              submitLabel="고정하기"
              onSubmit={(f) => pinItem(pinTarget, f)}
            />
          </>
        )}
      </Sheet>

      <Sheet center open={!!editTarget} title="고정 미션 수정" onClose={closeEdit}>
        {editTarget && (
          <HabitForm
            key={editTarget.id}
            initial={{ title: editTarget.title, period: editTarget.period, target: editTarget.target, reward: editTarget.reward }}
            withPeriod={false}
            submitLabel="저장"
            onSubmit={(f) => {
              setHabit(editTarget.id, (x) => ({ ...x, title: f.title, target: f.target, reward: f.reward }))
              setEditTarget(null)
            }}
          />
        )}
      </Sheet>
    </section>
  )
}

import { useMemo, useState } from 'react'
import { addDays, dailyScores, fmt, habitFailures, isOver, labelDate, periodEnd, today } from '../store'

const level = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4)
const pad = (n) => String(n).padStart(2, '0')
const daysIn = (y, m) => new Date(y, m, 0).getDate() // m: 1~12

function currentStreak(scores, t) {
  // 오늘 아직 안 했어도 어제까지 이어졌으면 유지
  let d = scores.get(t) ? t : addDays(t, -1)
  let n = 0
  while (scores.get(d)) { n++; d = addDays(d, -1) }
  return n
}

export default function Records({ data }) {
  const t = today()
  const thisYear = Number(t.slice(0, 4))
  const [year, setYear] = useState(thisYear)
  const [picked, setPicked] = useState(null)

  const scores = useMemo(() => dailyScores(data), [data])

  const stats = useMemo(() => {
    const y = String(year)
    const months = Array.from({ length: 12 }, (_, i) => {
      let total = 0
      for (let d = 1; d <= daysIn(year, i + 1); d++) total += scores.get(`${y}-${pad(i + 1)}-${pad(d)}`) || 0
      return total
    })

    let activeDays = 0, longest = 0, run = 0, bestDay = null, bestScore = 0
    for (let d = fmt(new Date(year, 0, 1)); d.startsWith(y) && d <= t; d = addDays(d, 1)) {
      const s = scores.get(d) || 0
      if (s > 0) { activeDays++; run++; longest = Math.max(longest, run) } else run = 0
      if (s > bestScore) { bestScore = s; bestDay = d }
    }

    // 무기력한 달은 이미 지나간(또는 진행 중인) 달 중에서만 고른다
    const lastMonth = year < thisYear ? 12 : year === thisYear ? Number(t.slice(5, 7)) : 0
    const total = months.reduce((a, b) => a + b, 0)
    let hot = -1, cold = -1
    if (total > 0) {
      hot = months.indexOf(Math.max(...months))
      // 앱을 쓰기 시작한 달 이전의 0은 무기력이 아니라 기록이 없던 것
      const start = months.findIndex((v) => v > 0)
      const past = months.slice(start, lastMonth)
      if (past.length > 1) cold = start + past.indexOf(Math.min(...past))
      if (cold === hot) cold = -1
    }

    const itemsDone = data.items.filter((i) => i.done && i.doneDate?.startsWith(y)).length
    // 실패: 기한(기간 마지막 날)이 올해에 있는 것만
    const itemFails = data.items.filter((i) => !i.done && isOver(i.period, i.key, t) && periodEnd(i.period, i.key).startsWith(y)).length
    const habitFails = data.habits.reduce(
      (n, h) => n + habitFailures(data, h, t).filter((k) => periodEnd(h.period, k).startsWith(y)).length, 0,
    )
    const fails = itemFails + habitFails
    const perMission = data.habits
      .map((m) => ({ m, n: data.logs.filter((l) => l.habitId === m.id && l.date.startsWith(y)).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)
    const rewards = data.habits
      .flatMap((m) => m.history.map((h) => ({ ...h, title: m.title })))
      .filter((h) => h.date.startsWith(y))
      .sort((a, b) => a.date.localeCompare(b.date))

    return { months, total, hot, cold, activeDays, longest, bestDay, bestScore, itemsDone, fails, perMission, rewards }
  }, [data, scores, year, thisYear, t])

  const streak = currentStreak(scores, t)
  const maxMonth = Math.max(1, ...stats.months)

  const dayDetail = picked && {
    quests: data.items.filter((i) => i.done && i.doneDate === picked),
    missions: data.logs
      .filter((l) => l.date === picked)
      .map((l) => data.habits.find((m) => m.id === l.habitId)?.title)
      .filter(Boolean),
    // 그날 실패한 일일 미션
    fails: [
      ...data.items.filter((i) => i.period === 'day' && i.key === picked && !i.done && picked < t).map((i) => i.title),
      ...data.habits.filter((h) => h.period === 'day' && habitFailures(data, h, t).includes(picked)).map((h) => h.title),
    ],
  }

  return (
    <section className="view view-records">
      <header className="head">
        <div>
          <div className="head-date">{year === thisYear ? '올해' : `${year}년`}의 업적</div>
          <h1 className="title">{year}년의 기록 🔥</h1>
        </div>
        <div className="nav-btns">
          <button className="icon-btn" onClick={() => { setYear(year - 1); setPicked(null) }} aria-label="이전 해">‹</button>
          <button className="icon-btn" onClick={() => { setYear(year + 1); setPicked(null) }} aria-label="다음 해">›</button>
        </div>
      </header>

      {stats.total > 0 ? (
        <div className="card summary">
          <p>
            {year}년, 미션 <b>{stats.itemsDone}개</b>를 끝냈고
            {stats.perMission.length > 0 && <> {stats.perMission.slice(0, 2).map((x) => `${x.m.title} ${x.n}회`).join(', ')}를 해냈어요.</>}
            {stats.perMission.length === 0 && '요.'}
          </p>
          {stats.fails > 0 && <p>❌ 놓친 미션은 <b>{stats.fails}개</b>예요.</p>}
          {stats.hot >= 0 && <p>🔥 가장 타올랐던 달은 <b>{stats.hot + 1}월</b>({stats.months[stats.hot]})이에요.</p>}
          {stats.cold >= 0 && <p>🌫️ 가장 잠잠했던 달은 <b>{stats.cold + 1}월</b>({stats.months[stats.cold]})이에요.</p>}
        </div>
      ) : (
        <div className="card summary"><p className="muted">아직 {year}년 기록이 없어요. 미션을 끝내면 여기에 쌓여요.</p></div>
      )}

      <div className="stats">
        <div className="stat"><b>{stats.activeDays}</b><span>활동한 날</span></div>
        <div className="stat"><b>{stats.longest}</b><span>최장 연속</span></div>
        <div className="stat"><b>{streak}</b><span>현재 연속</span></div>
        <div className="stat"><b>{stats.rewards.length}</b><span>받은 보상</span></div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>화력 지도</h2>
          <div className="legend">
            <span className="muted small">적음</span>
            {[0, 1, 2, 3, 4].map((l) => <span key={l} className={`cell l${l}`} />)}
            <span className="muted small">많음</span>
          </div>
        </div>
        {/* 열 = 월, 행 = 일. 폰 폭에서도 칸을 누를 수 있는 크기를 확보 */}
        <div className="heat">
          <span />
          {stats.months.map((_, mi) => <span key={mi} className="heat-label">{mi + 1}</span>)}
          {Array.from({ length: 31 }, (_, di) => [
            <span key={`l${di}`} className="heat-day">{[0, 9, 19, 29].includes(di) ? di + 1 : ''}</span>,
            ...stats.months.map((_, mi) => {
              if (di >= daysIn(year, mi + 1)) return <span key={`${mi}-${di}`} className="cell none" />
              const d = `${year}-${pad(mi + 1)}-${pad(di + 1)}`
              const cls = `cell l${level(scores.get(d) || 0)}${d === t ? ' today' : ''}${d === picked ? ' picked' : ''}${d > t ? ' future' : ''}`
              return <button key={`${mi}-${di}`} className={cls} onClick={() => setPicked(d === picked ? null : d)} aria-label={d} />
            }),
          ])}
          <span />
          {stats.months.map((total, mi) => (
            <span key={mi} className="heat-total">
              <span className="heat-mark">{mi === stats.hot ? '🔥' : mi === stats.cold ? '🌫️' : ''}</span>
              {total || ''}
            </span>
          ))}
        </div>

        {picked && (
          <div className="day-detail">
            <strong>{labelDate(picked)}</strong>
            {dayDetail.quests.length + dayDetail.missions.length + dayDetail.fails.length === 0 ? (
              <p className="muted">이날은 기록이 없어요</p>
            ) : (
              <ul>
                {dayDetail.missions.map((t, i) => <li key={`m${i}`}>📌 {t}</li>)}
                {dayDetail.quests.map((q) => <li key={q.id}>✓ {q.title}</li>)}
                {dayDetail.fails.map((t, i) => <li key={`f${i}`} className="fail-line">✕ {t}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <h2>월별 화력</h2>
        <div className="months">
          {stats.months.map((v, i) => (
            <div key={i} className="month-col">
              <div className="month-bar-wrap">
                <div className={`month-bar${i === stats.hot ? ' hot' : ''}`} style={{ height: `${(v / maxMonth) * 100}%` }} />
              </div>
              <span className="small muted">{i + 1}</span>
            </div>
          ))}
        </div>
        {stats.bestDay && (
          <p className="muted small center">가장 불탔던 날: {labelDate(stats.bestDay)} · {stats.bestScore}개 완료</p>
        )}
      </div>

      <div className="card">
        <h2>업적</h2>
        {stats.rewards.length === 0 && stats.perMission.length === 0 && <p className="muted">아직 업적이 없어요</p>}
        {stats.rewards.length > 0 && (
          <ul className="trophies">
            {stats.rewards.map((r, i) => (
              <li key={i} className="trophy">
                <span className="trophy-icon">🏆</span>
                <div>
                  <strong>{r.reward}</strong>
                  <span className="muted small">{r.title} {r.target}회 달성 · {labelDate(r.date)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {stats.perMission.length > 0 && (
          <ul className="tally">
            {stats.perMission.map(({ m, n }) => (
              <li key={m.id}><span>{m.title}</span><b>{n}회</b></li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

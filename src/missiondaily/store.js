// 모든 데이터는 localStorage 한 키에 저장한다.
// localStorage는 동기라서 첫 렌더부터 데이터가 있어 로딩 깜빡임이 없다.
const KEY = 'questlog:v1'

// v2 구조
//  items:  고정 안 된 미션 (한 번만). { id, title, period, key, done, doneAt, doneDate, retryOf?, retriedTo?, createdAt }
//  habits: 📌 고정 미션 (기간마다 반복). { id, title, period, target|null, reward, round, history, pins: [{ from, to|null }], createdAt }
//  logs:   고정 미션 체크. { id, habitId, key, date, round }
export const emptyData = () => ({ version: 2, items: [], habits: [], logs: [], lastBackup: null })

/* ───────── 날짜 ───────── */

export function fmt(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const today = () => fmt(new Date())

export function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(s, n) {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return fmt(d)
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토']
export function labelDate(s) {
  const d = parseDate(s)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`
}

/* ───────── 기간 (달력 기준) ───────── */

export const PERIODS = [
  { key: 'day', badge: '1', label: '일일' },
  { key: 'week', badge: '7', label: '주간' },
  { key: 'month', badge: '30', label: '월간' },
  { key: 'year', badge: '365', label: '연간' },
  { key: 'life', badge: '∞', label: '평생' },
]
export const periodInfo = (p) => PERIODS.find((x) => x.key === p)

// 날짜가 속한 기간의 키. 같은 기간끼리는 문자열 비교로 순서가 맞는다.
export function periodKey(period, date) {
  if (period === 'day') return date
  if (period === 'week') return addDays(date, -((parseDate(date).getDay() + 6) % 7)) // 월요일
  if (period === 'month') return date.slice(0, 7)
  if (period === 'year') return date.slice(0, 4)
  return 'life'
}

// 기간의 마지막 날 (평생은 null = 기한 없음)
export function periodEnd(period, key) {
  if (period === 'day') return key
  if (period === 'week') return addDays(key, 6)
  if (period === 'month') {
    const [y, m] = key.split('-').map(Number)
    return fmt(new Date(y, m, 0))
  }
  if (period === 'year') return `${key}-12-31`
  return null
}

export function periodStart(period, key) {
  if (period === 'month') return `${key}-01`
  if (period === 'year') return `${key}-01-01`
  return key
}

export function shiftKey(period, key, n) {
  if (period === 'day') return addDays(key, n)
  if (period === 'week') return addDays(key, n * 7)
  if (period === 'month') {
    const [y, m] = key.split('-').map(Number)
    return fmt(new Date(y, m - 1 + n, 1)).slice(0, 7)
  }
  if (period === 'year') return String(Number(key) + n)
  return key
}

export function labelPeriod(period, key) {
  if (period === 'day') return labelDate(key)
  if (period === 'week') {
    const s = parseDate(key), e = parseDate(addDays(key, 6))
    return `${s.getMonth() + 1}/${s.getDate()} ~ ${e.getMonth() + 1}/${e.getDate()}`
  }
  if (period === 'month') return `${Number(key.slice(5))}월`
  if (period === 'year') return `${key}년`
  return '기한 없음'
}

// 기한이 지났나
export function isOver(period, key, t = today()) {
  const end = periodEnd(period, key)
  return end !== null && end < t
}

/* ───────── 고정 미션 ───────── */

export const isPinned = (h) => h.pins.length > 0 && h.pins[h.pins.length - 1].to === null

export const isActive = (h, key) => h.pins.some((p) => p.from <= key && (p.to === null || key <= p.to))

export const habitProgress = (data, h) =>
  data.logs.filter((l) => l.habitId === h.id && l.round === h.round).length

// 해제: 이번 기간까지는 남고, 다음 기간부터 안 생긴다
export function unpin(h, t = today()) {
  const k = periodKey(h.period, t)
  const pins = h.pins.map((p, i) => (i === h.pins.length - 1 && p.to === null ? { ...p, to: k } : p))
  return { ...h, pins }
}

// 다시 고정: 끊김 없이 이어지면 구간을 잇고, 아니면 새 구간
export function repin(h, t = today()) {
  const k = periodKey(h.period, t)
  const last = h.pins[h.pins.length - 1]
  if (last && last.to !== null && last.to >= shiftKey(h.period, k, -1)) {
    return { ...h, pins: h.pins.map((p, i) => (i === h.pins.length - 1 ? { ...p, to: null } : p)) }
  }
  return { ...h, pins: [...h.pins, { from: k, to: null }] }
}

// 고정 미션의 실패한 기간 목록 (활성 구간 중 기한이 지났는데 체크가 없는 기간)
export function habitFailures(data, h, t = today()) {
  if (h.period === 'life') return []
  const done = new Set(data.logs.filter((l) => l.habitId === h.id).map((l) => l.key))
  const last = shiftKey(h.period, periodKey(h.period, t), -1)
  const out = []
  for (const p of h.pins) {
    const end = p.to === null || p.to > last ? last : p.to
    for (let k = p.from; k <= end; k = shiftKey(h.period, k, 1)) if (!done.has(k)) out.push(k)
  }
  return out
}

/* ───────── 저장 ───────── */

// randomUUID는 https에서만 동작하므로 폰에서 LAN(http)으로 접속할 때를 위한 대체값
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 10)

// v1 (quests / missions / logs) → v2. 예전 백업 파일도 이걸 거친다.
function migrateV1(raw) {
  const t = today()
  const items = raw.quests.map((q) => ({
    id: q.id, title: q.title, period: 'day', key: q.date,
    done: !!q.done, doneAt: q.doneAt ?? null, doneDate: q.done ? q.date : null,
    retryOf: q.retryOf, retriedTo: q.retriedTo, createdAt: q.doneAt ?? Date.now(),
  }))
  // 예전 고정 미션은 📌 일일 미션으로. 지난날을 소급해 실패 처리하지 않도록 오늘부터 고정.
  const habits = raw.missions.map((m) => ({
    id: m.id, title: m.title, period: 'day', target: m.target ?? null, reward: m.reward ?? '',
    round: m.round ?? 1, history: m.history ?? [],
    pins: [{ from: t, to: m.archived ? t : null }], createdAt: m.createdAt ?? Date.now(),
  }))
  const logs = raw.logs.map((l) => ({ id: l.id, habitId: l.missionId, key: l.date, date: l.date, round: l.round }))
  return { version: 2, items, habits, logs, lastBackup: raw.lastBackup ?? null }
}

export function normalize(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('형식이 올바르지 않아요')
  if (Array.isArray(raw.quests) && Array.isArray(raw.missions) && Array.isArray(raw.logs)) raw = migrateV1(raw)
  for (const k of ['items', 'habits', 'logs']) {
    if (!Array.isArray(raw[k])) throw new Error(`'${k}' 항목이 없어요`)
  }
  return { ...emptyData(), ...raw, version: 2 }
}

export function load() {
  let raw
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return emptyData()
  }
  if (!raw) return emptyData()
  try {
    return normalize(JSON.parse(raw))
  } catch {
    // 깨진 데이터는 덮어쓰기 전에 따로 보관
    try { localStorage.setItem(`${KEY}:broken:${Date.now()}`, raw) } catch { /* 공간 부족 */ }
    return emptyData()
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

// 날짜별 활동량 = 완료한 미션 + 고정 미션 체크 (완료한 날 기준)
export function dailyScores(data) {
  const map = new Map()
  for (const i of data.items) if (i.done && i.doneDate) map.set(i.doneDate, (map.get(i.doneDate) || 0) + 1)
  for (const l of data.logs) map.set(l.date, (map.get(l.date) || 0) + 1)
  return map
}

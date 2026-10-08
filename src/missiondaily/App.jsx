import { useCallback, useEffect, useRef, useState } from 'react'
import { load, save } from './store'
import Today from './views/Today'
import Records from './views/Records'
import Settings from './views/Settings'

const TABS = [
  { key: 'today', label: '오늘', icon: '⚔️' },
  { key: 'records', label: '기록', icon: '🔥' },
  { key: 'settings', label: '설정', icon: '⚙️' },
]

export default function App() {
  const [data, setData] = useState(load)
  const [tab, setTab] = useState('today')
  const [toast, setToast] = useState(null)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (!save(data)) setToast({ msg: '저장 공간이 부족해요. 백업 후 정리해 주세요.', id: Date.now() })
  }, [data])

  useEffect(() => {
    // 브라우저가 데이터를 임의로 지우지 않도록 요청
    navigator.storage?.persist?.()
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const notify = useCallback((msg) => setToast({ msg, id: Date.now() }), [])
  const props = { data, setData, notify }

  return (
    <div className="app">
      <main className="main">
        {/* 탭을 언마운트하지 않고 숨겨서 전환 시 입력값·스크롤이 유지되고 깜빡이지 않게 함 */}
        <div hidden={tab !== 'today'}><Today {...props} /></div>
        <div hidden={tab !== 'records'}><Records {...props} /></div>
        <div hidden={tab !== 'settings'}><Settings {...props} /></div>
      </main>

      <nav className="tabs">
        <div className="brand">미션데일리</div>
        {TABS.map((t) => (
          <button
            key={t.key}
            className={tab === t.key ? 'tab on' : 'tab'}
            onClick={() => { setTab(t.key); window.scrollTo(0, 0) }}
          >
            <span className="tab-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {toast && <div className="toast" key={toast.id}>{toast.msg}</div>}
    </div>
  )
}

import { useCallback, useRef, useState } from 'react'
import { emptyData, habitProgress, isPinned, normalize, repin, today } from '../store'
import { PeriodBadge } from '../components/PeriodPicker'
import { THEMES, applyTheme, readTheme } from '../theme'
import { FONT_CATALOG, applyFont, readFont } from '../fonts'
import Sheet from '../components/Sheet'

const PREVIEW = '오늘의 퀘스트 완료! A good day.'

const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

export default function Settings({ data, setData, notify }) {
  const fileRef = useRef(null)
  const off = data.habits.filter((h) => !isPinned(h))

  const repinHabit = (h) => {
    setData((d) => ({ ...d, habits: d.habits.map((x) => (x.id === h.id ? repin(x, today()) : x)) }))
    notify(`📌 '${h.title}' 다시 고정했어요`)
  }
  const removeHabit = (h) => {
    if (!confirm(`'${h.title}' 미션과 체크 기록을 모두 삭제할까요?
기록 탭에서도 사라져요. 되돌릴 수 없어요.`)) return
    setData((d) => ({ ...d, habits: d.habits.filter((x) => x.id !== h.id), logs: d.logs.filter((l) => l.habitId !== h.id) }))
  }
  const [theme, setTheme] = useState(readTheme)

  const [font, setFont] = useState(readFont)
  const [sheet, setSheet] = useState(null)
  const closeSheet = useCallback(() => setSheet(null), [])
  const [loadingFont, setLoadingFont] = useState(null)

  const changeFont = async (key) => {
    if (key === font) return
    setLoadingFont(key)
    await applyFont(key)
    setFont(key)
    setLoadingFont(null)
  }

  const changeTheme = (next) => {
    applyTheme(next)
    setTheme(next)
  }

  const exportFile = async () => {
    const json = JSON.stringify({ ...data, lastBackup: Date.now() }, null, 2)
    const name = `questlog_${today()}.json`
    const file = new File([json], name, { type: 'application/json' })

    // 모바일은 공유 시트로 넘겨서 파일/드라이브/카톡 등에 바로 저장
    if (isMobile() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name })
      } catch (e) {
        if (e.name === 'AbortError') return
        return notify('공유에 실패했어요')
      }
    } else {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    }
    setData((d) => ({ ...d, lastBackup: Date.now() }))
    notify('💾 백업 파일을 저장했어요')
  }

  const importFile = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    let next
    try {
      next = normalize(JSON.parse(await f.text()))
    } catch (err) {
      return notify(`불러오기 실패: ${err.message}`)
    }
    const ok = confirm(
      `이 파일로 덮어쓸까요?\n\n파일: 미션 ${next.items.length}개 · 고정 ${next.habits.length}개 · 체크 ${next.logs.length}개\n현재: 미션 ${data.items.length}개 · 고정 ${data.habits.length}개 · 체크 ${data.logs.length}개\n\n현재 데이터는 사라져요.`,
    )
    if (!ok) return
    setData(next)
    notify('📂 데이터를 불러왔어요')
  }

  const reset = () => {
    if (!confirm('모든 기록을 지울까요? 되돌릴 수 없어요.')) return
    if (!confirm('정말요? 백업은 해두셨나요?')) return
    setData(emptyData())
    notify('초기화했어요')
  }

  const last = data.lastBackup ? new Date(data.lastBackup).toLocaleString('ko-KR') : '없음'

  return (
    <section className="view view-settings">
      <h1 className="title">설정 ⚙️</h1>

      <h2 className="section">화면</h2>
      <div className="card rows">
        <button className="row" onClick={() => setSheet('theme')}>
          <span className="row-text">
            <span className="row-label">테마 색상</span>
            <span className="row-value">{theme.dark ? '다크' : THEMES.find((x) => x.key === theme.key)?.label}</span>
          </span>
          <span className="swatch-dot sm" style={{ background: theme.dark ? '#262A33' : THEMES.find((x) => x.key === theme.key)?.swatch }} />
        </button>
        <div className="divider" />
        <button className="row" onClick={() => setSheet('font')}>
          <span className="row-text">
            <span className="row-label">폰트</span>
            <span className="row-value">{FONT_CATALOG.find((f) => f.key === font)?.name}</span>
          </span>
          <span className="chevron">›</span>
        </button>
      </div>

      <Sheet open={sheet === 'theme'} title="테마 색상" onClose={closeSheet}>
        <div className="swatches">
          {THEMES.map((th) => (
            <button
              key={th.key}
              className={!theme.dark && theme.key === th.key ? 'swatch on' : 'swatch'}
              onClick={() => changeTheme({ key: th.key, dark: false })}
            >
              <span className="swatch-dot" style={{ background: th.swatch }} />
              {th.label}
            </button>
          ))}
          <button className={theme.dark ? 'swatch on' : 'swatch'} onClick={() => changeTheme({ ...theme, dark: !theme.dark })}>
            <span className="swatch-dot" style={{ background: '#262A33' }} />
            다크
          </button>
        </div>
      </Sheet>

      <Sheet open={sheet === 'font'} title="폰트" onClose={closeSheet}>
        <ul className="fonts">
          {FONT_CATALOG.map((f) => (
            <li key={f.key}>
              <button
                className={font === f.key ? 'font-card on' : 'font-card'}
                onClick={() => changeFont(f.key)}
                disabled={loadingFont !== null}
              >
                <span className="item-row">
                  <span className="font-name">{f.name} <span className="muted small">· {f.vibe}</span></span>
                  {font === f.key && <span className="font-check">✓</span>}
                  {loadingFont === f.key && <span className="muted small">불러오는 중…</span>}
                </span>
                <span className="font-preview" style={{ fontFamily: f.family }}>{PREVIEW}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      {off.length > 0 && (
        <>
          <h2 className="section">고정 해제한 미션</h2>
          <div className="card rows">
            {off.map((h, i) => (
              <div key={h.id}>
                {i > 0 && <div className="divider" />}
                <div className="row static">
                  <PeriodBadge period={h.period} />
                  <span className="row-text">
                    <span className="row-label">{h.title}</span>
                    <span className="row-value">체크 {data.logs.filter((l) => l.habitId === h.id).length}회{h.target ? ` · 진행 ${habitProgress(data, h)}/${h.target}` : ''}</span>
                  </span>
                  <button className="mini" onClick={() => repinHabit(h)}>다시 고정</button>
                  <button className="mini danger" onClick={() => removeHabit(h)}>삭제</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="section">백업</h2>
      <p className="lead" style={{ marginTop: -12 }}>기록은 이 기기 브라우저에만 저장돼요. 기기를 옮기거나 브라우저 데이터를 지우기 전에 파일로 저장해 두세요.</p>

      <div className="card">
        <div className="card-head"><h2>내 데이터</h2></div>
        <ul className="tally">
          <li><span>미션</span><b>{data.items.length}개</b></li>
          <li><span>고정 미션</span><b>{data.habits.length}개</b></li>
          <li><span>미션 체크</span><b>{data.logs.length}회</b></li>
          <li><span>마지막 백업</span><b>{last}</b></li>
        </ul>
      </div>

      <div className="card stack">
        <button className="primary" onClick={exportFile}>💾 파일로 백업하기</button>
        <button className="secondary" onClick={() => fileRef.current?.click()}>📂 백업 파일 불러오기</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={importFile} />
      </div>

      <div className="card">
        <h2>팁</h2>
        <p className="muted small">폰에서는 브라우저 메뉴의 "홈 화면에 추가"로 설치해서 쓰세요. 설치하지 않으면 iOS가 오래 안 쓴 사이트 데이터를 지울 수 있어요.</p>
      </div>

      <button className="ghost wide danger" onClick={reset}>모든 기록 초기화</button>
    </section>
  )
}

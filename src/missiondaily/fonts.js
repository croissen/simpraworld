// mydiary/src/services/fontCatalog.ts 이식.
// 폰트 파일은 public/fonts 에 있고, 선택한 폰트만 브라우저가 내려받는다.
// 첫 페인트 전 적용은 index.html 인라인 스크립트가 담당 (FONT_FILES 와 목록을 맞출 것).
export const FONT_KEY = 'questlog:font'
export const DEFAULT_FONT = 'Pretendard'

export const FONT_CATALOG = [
  { key: 'system', name: '시스템 기본', vibe: '기기 기본 글꼴', family: 'system-ui' },
  { key: 'Pretendard', name: 'Pretendard', vibe: '모던 산세리프 · 가독성 1티어', family: 'Pretendard' },
  { key: 'GowunDodum', name: 'Gowun Dodum', vibe: '깔끔한 손글씨', family: 'GowunDodum' },
  { key: 'NanumMyeongjo', name: 'Nanum Myeongjo', vibe: '클래식 명조', family: 'NanumMyeongjo' },
  { key: 'NanumPenScript', name: 'Nanum Pen Script', vibe: '직접 쓴 편지', family: 'NanumPenScript' },
  { key: 'GowunBatang', name: 'Gowun Batang', vibe: '손글씨 + 세리프', family: 'GowunBatang' },
]

export const readFont = () => document.documentElement.dataset.font || DEFAULT_FONT

// 파일을 먼저 받아두고 바꿔야 글자가 잠깐 사라지는(font-display: block) 깜빡임이 없다
export async function applyFont(key) {
  const def = FONT_CATALOG.find((f) => f.key === key)
  if (!def) return
  if (key !== 'system') {
    try { await document.fonts.load(`16px "${def.family}"`, '가A') } catch { /* 실패해도 진행 */ }
  }
  document.documentElement.dataset.font = key
  try { localStorage.setItem(FONT_KEY, key) } catch { /* 저장 실패 무시 */ }
}

// mydiary 테마 시스템 이식: 라이트 7색 + 다크.
// 실제 색 값은 index.css 의 [data-theme] / [data-dark] 블록에 있고,
// 첫 페인트 전에 index.html 인라인 스크립트가 data 속성을 먼저 박아서 깜빡임이 없다.
export const THEME_KEY = 'questlog:theme'

export const THEMES = [
  { key: 'default', label: '기본', swatch: '#4A6FA5' },
  { key: 'pink', label: '연분홍', swatch: '#C98B95' },
  { key: 'peach', label: '연주황', swatch: '#D4A283' },
  { key: 'butter', label: '연노랑', swatch: '#C9B57E' },
  { key: 'mint', label: '연녹', swatch: '#8FAE89' },
  { key: 'sky', label: '연하늘', swatch: '#88A7BD' },
  { key: 'lilac', label: '연보라', swatch: '#A496BD' },
]

export function readTheme() {
  const root = document.documentElement
  return { key: root.dataset.theme || 'default', dark: root.dataset.dark === '1' }
}

export function applyTheme({ key, dark }) {
  const root = document.documentElement
  root.dataset.theme = key
  root.dataset.dark = dark ? '1' : '0'
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
  try { localStorage.setItem(THEME_KEY, JSON.stringify({ key, dark })) } catch { /* 저장 실패 무시 */ }
}

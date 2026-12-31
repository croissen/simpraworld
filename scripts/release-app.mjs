// 자료실(simpraworld.com/downloads)에 앱을 올린다. 같은 이름으로 덮어써서 파일이 쌓이지 않는다.
// 사용: npm run release -- cheongyak (또는 simprawallet)
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const APPS = {
  cheongyak: { name: '청약 알림', apk: '../cheongyak/apk/cheongyak.apk', icon: 'cheongyak.svg' },
  simprawallet: { name: 'SimpraWallet', apk: '../simprawallet/simprawallet.apk', icon: 'simprawallet.svg' },
}
const id = process.argv[2], app = APPS[id]
if (!app) { console.error('앱 이름: ' + Object.keys(APPS).join(', ')); process.exit(1) }
const src = path.resolve(root, app.apk), dir = path.join(root, 'public/downloads'), file = id + '.apk'
if (!existsSync(src)) { console.error('APK가 없습니다: ' + src); process.exit(1) }
const size = statSync(src).size
if (size > 25 * 1024 * 1024) { console.error('25MB가 넘어 올릴 수 없습니다'); process.exit(1) }
copyFileSync(src, path.join(dir, file))
const list = path.join(dir, 'apps.json'), all = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : []
const d = new Date(), two = (n) => String(n).padStart(2, '0')
const row = { id, name: app.name, file, icon: app.icon, v: createHash('sha256').update(readFileSync(src)).digest('hex').slice(0, 10), date: `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`, size: (size / 1048576).toFixed(1) + 'MB' }
const i = all.findIndex((a) => a.id === id)
if (i < 0) all.push(row); else all[i] = row
writeFileSync(list, JSON.stringify(all, null, 1) + '\n')
// 작업 중인 다른 파일은 건드리지 않고 자료실만 올린다
const git = (...a) => execFileSync('git', a, { cwd: root, stdio: 'inherit' })
git('add', 'public/downloads', 'public/_headers', 'scripts/release-app.mjs', 'package.json')
git('commit', '-m', `자료실: ${app.name} 올림\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`, '--', 'public/downloads', 'public/_headers', 'scripts/release-app.mjs', 'package.json')
git('push')
console.log('올림: https://simpraworld.com/downloads/')

// SimpraWorld 캔버스 앱 → 안드로이드 APK 한 방 빌드.
// 사용: npm run apk
// 단계: 앱 웹번들 빌드(dist-app) → Capacitor 동기화 → Gradle assembleDebug → APK 경로 출력.
import { execSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const run = (cmd, cwd = root) => execSync(cmd, { stdio: 'inherit', shell: true, cwd })
const isWin = process.platform === 'win32'

console.log('\n▶ 1/3  앱 웹번들 빌드(dist-app) + Capacitor 동기화…')
run('node scripts/build-app.mjs')
run('npx cap sync android')

console.log('\n▶ 2/3  Gradle assembleDebug…')
const androidDir = resolve(root, 'android')
const gradlew = resolve(androidDir, isWin ? 'gradlew.bat' : 'gradlew') // 절대경로(현재폴더 탐색 비활성 환경 대비)
run(`"${gradlew}" assembleDebug`, androidDir)

console.log('\n▶ 3/3  결과')
const outDir = resolve(root, 'android/app/build/outputs/apk/debug')
const apk = readdirSync(outDir).find((f) => f.endsWith('.apk'))
console.log(apk ? `\n✅ APK 완성 → ${resolve(outDir, apk)}` : `\n⚠ APK를 못 찾음 — ${outDir} 확인`)

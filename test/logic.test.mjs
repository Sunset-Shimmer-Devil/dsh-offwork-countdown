import { readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const start = src.indexOf('const DAY_ORDER = [1,')
const end = src.indexOf('// ------------------------------------------------------------------\n    // 图标')
if (start < 0 || end < 0) throw new Error('could not locate logic block')
const block = src.slice(start, end).replace(/^    /gm, '')
const tmp = new URL('./logic.tmp.mjs', import.meta.url)
writeFileSync(tmp, block + '\nexport { computeState, buildView, formatDuration, nextWorkdayStart }\n')
const { computeState, buildView } = await import(pathToFileURL(tmp.pathname).href)
unlinkSync(tmp)

const cfg = { start: '09:00', end: '18:00', workdays: [1, 2, 3, 4, 5], showSeconds: true }
const at = (s) => new Date(s).getTime()
let pass = 0
function check(label, actual, expected) {
  if (actual !== expected) throw new Error(`${label}: expected ${expected}, got ${actual}`)
  pass += 1
}

// 周一 10:00，上班中
let st = computeState(at('2026-11-02T10:00:00'), cfg)
let v = buildView(st, cfg, at('2026-11-02T10:00:00'))
check('mon kind', st.kind, 'working')
check('mon timer', v.timer, '08:00:00')
check('mon pct', v.percent, 11)
check('mon label', v.label, '距离下班')

// 周一 08:00，未上班
st = computeState(at('2026-11-02T08:00:00'), cfg)
v = buildView(st, cfg, at('2026-11-02T08:00:00'))
check('before kind', st.kind, 'before')
check('before timer', v.timer, '01:00:00')
check('before label', v.label, '距离上班')

// 周一 19:00，已下班
st = computeState(at('2026-11-02T19:00:00'), cfg)
v = buildView(st, cfg, at('2026-11-02T19:00:00'))
check('done kind', st.kind, 'done')
check('done timer', v.timer, '01:00:00')
check('done label', v.label, '已下班')
check('done pct', v.percent, 100)

// 周六 12:00，休息日 -> 周一 09:00
st = computeState(at('2026-11-07T12:00:00'), cfg)
v = buildView(st, cfg, at('2026-11-07T12:00:00'))
check('off kind', st.kind, 'off')
check('off timer', v.timer, '1天 21:00:00')
check('off label', v.label, '距下次上班')
check('off next', v.nextLabel, '周一 09:00')

// 周日 23:00，明天周一 09:00 -> 10 小时
st = computeState(at('2026-11-08T23:00:00'), cfg)
v = buildView(st, cfg, at('2026-11-08T23:00:00'))
check('sun timer', v.timer, '10:00:00')

// 跨夜班 22:00-06:00，周二 02:00 仍在周一班次
const night = { start: '22:00', end: '06:00', workdays: [1, 2, 3, 4, 5], showSeconds: false }
st = computeState(at('2026-11-03T02:00:00'), night)
v = buildView(st, night, at('2026-11-03T02:00:00'))
check('night kind', st.kind, 'working')
check('night timer', v.timer, '04:00')
check('night start', st.start.getDay(), 1)

// 仅周日上班：周一 10:00 属于休息日，下次周日 09:00
const sundayOnly = { start: '09:00', end: '18:00', workdays: [0], showSeconds: true }
st = computeState(at('2026-11-02T10:00:00'), sundayOnly)
v = buildView(st, sundayOnly, at('2026-11-02T10:00:00'))
check('sunday kind', st.kind, 'off')
check('sunday next', v.nextLabel, '周日 09:00')

console.log(`logic ok: ${pass} assertions`)

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import vm from 'node:vm'

const reactDir = process.env.DSH_REACT_DIR
const req = createRequire(reactDir ? join(reactDir, 'index.js') : '/tmp/react-test/index.js')
const React = req('react')
const { renderToString } = req('react-dom/server')

const store = new Map()
globalThis.window = {
  __ModuleLoader__: { load(entry) { globalThis.__entry = entry } },
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  },
  addEventListener() {},
  removeEventListener() {},
  setTimeout,
  clearTimeout,
}
globalThis.document = {
  hidden: false,
  getElementById: () => null,
  createElement: () => ({ id: '', textContent: '' }),
  head: { appendChild() {} },
  addEventListener() {},
  removeEventListener() {},
}

const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8').replace(
  'return { name, inject, apply }',
  'return { name, inject, apply, __test: { OffWorkBar, CountdownPanel, computeState, buildView } }',
)
vm.runInThisContext(src, { filename: 'client.js' })
const entry = globalThis.__entry
if (!entry || entry.id !== 'dsh-offwork-countdown') throw new Error('module did not register')
const mod = entry.factory((id) => {
  if (id === 'react') return React
  throw new Error(`unexpected require: ${id}`)
})
if (typeof mod.apply !== 'function' || !Array.isArray(mod.inject)) throw new Error('bad exports')

let registered = null
mod.apply({
  slots: {
    inject(name, fn) { if (name !== 'shell.bottom') throw new Error(`bad slot ${name}`); fn() },
    register(options, component) { registered = { options, component }; return () => {} },
  },
})
if (!registered || registered.options.name !== 'shell.bottom') throw new Error('not registered')

const barHtml = renderToString(React.createElement(registered.component))
for (const needle of ['dsh-ow-bar', 'dsh-ow-timer', '距离下班', '09:00 → 18:00']) {
  if (!barHtml.includes(needle)) throw new Error(`bar missing ${needle}`)
}

const cfg = { start: '09:00', end: '18:00', workdays: [1, 2, 3, 4, 5], showSeconds: true }
const working = mod.__test.buildView(mod.__test.computeState(new Date('2026-11-02T10:00:00').getTime(), cfg), cfg, new Date('2026-11-02T10:00:00').getTime())
const off = mod.__test.buildView(mod.__test.computeState(new Date('2026-11-07T12:00:00').getTime(), cfg), cfg, new Date('2026-11-07T12:00:00').getTime())

const panelHtml = renderToString(React.createElement(mod.__test.CountdownPanel, {
  view: working, cfg, setCfg() {}, onClose() {},
}))
for (const needle of ['班次设置', '上班时间', '下班时间', '工作日', '显示秒', '今天已工作']) {
  if (!panelHtml.includes(needle)) throw new Error(`panel missing ${needle}`)
}

const offPanel = renderToString(React.createElement(mod.__test.CountdownPanel, {
  view: off, cfg, setCfg() {}, onClose() {},
}))
if (!offPanel.includes('下次上班') || !offPanel.includes('周一 09:00')) throw new Error('off panel wrong')

console.log(`render ok: bar ${barHtml.length} chars, panel ${panelHtml.length} chars`)

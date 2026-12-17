/**
 * 下班倒计时 · 浏览器端。
 *
 * 这个包不参与 Host 业务，只做一件事：在 DSH 窗口最底部的 `shell.bottom`
 * 席位常驻一条离下班倒计时。点开后有完整面板：今日进度、班次时间轴、
 * 自定义上下班时间与工作日、下班庆祝。
 *
 * 它是手写的 CJS 客户端 bundle：执行时只向 DSH 的模块加载器注册 factory，
 * 组件主体与样式在物化时才运行。只依赖平台共享表里的 react。
 */
window.__ModuleLoader__.load({
  id: 'dsh-offwork-countdown',
  factory: (require) => {
    'use strict'

    const React = require('react')
    const h = React.createElement

    const name = 'dsh-offwork-countdown'
    const inject = ['slots']

    const STORAGE_KEY = 'dsh-offwork-countdown.settings.v1'
    const DEFAULT_CONFIG = Object.freeze({
      start: '09:00',
      end: '18:00',
      workdays: [1, 2, 3, 4, 5],
      showSeconds: true,
    })

    const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]
    const DAY_SHORT = { 0: '日', 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六' }
    const DAY_LONG = {
      0: '周日',
      1: '周一',
      2: '周二',
      3: '周三',
      4: '周四',
      5: '周五',
      6: '周六',
    }

    const ACCENT = {
      working: 'var(--dsw-alias-brand-primary, #4f6ef7)',
      before: 'var(--dsw-alias-label-tertiary, #8f959e)',
      done: '#f0932b',
      off: 'var(--dsw-alias-state-success-primary, #16a34a)',
    }

    const QUOTES = {
      working: [
        '再撑一会儿，奶茶已经在路上了',
        '把最后这点活干完，就自由了',
        '时间在替你数着，别急',
        '今天的你，也很努力',
        '下班不是逃跑，是去生活',
        '电脑一合，世界归我',
      ],
      before: ['早到也是赚到，先喝口水', '慢慢开机，今天还长', '给自己泡杯茶，再开始'],
      done: ['下班啦，今天辛苦了', '电脑一合，世界归我', '去吃点好的，你值得', '今晚的时间只属于你'],
      off: ['休息日不谈工作，去晒晒太阳', '今天不赶时间', '把电量留给喜欢的事'],
    }

    const CSS = `
.dsh-ow-root{position:relative;width:100%;font-family:var(--dsw-font-family,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif);}
.dsh-ow-bar{--dsh-ow-progress:0%;position:relative;box-sizing:border-box;display:flex;align-items:center;gap:9px;width:100%;height:34px;padding:0 13px;margin:0;border:0;border-top:.5px solid var(--dsw-alias-border-l1,#e6e8eb);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);font:inherit;text-align:left;cursor:pointer;overflow:hidden;-webkit-appearance:none;appearance:none;transition:background-color .15s ease;}
.dsh-ow-bar:hover{background:var(--dsw-alias-bg-layer-2,#f6f7f9);}
.dsh-ow-bar:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4f6ef7);outline-offset:-2px;}
.dsh-ow-bar::before{content:"";position:absolute;left:0;top:0;height:2px;width:var(--dsh-ow-progress);background:linear-gradient(90deg,var(--dsh-ow-accent),#ff9f43);opacity:.95;transition:width .6s linear;pointer-events:none;}
.dsh-ow-bar::after{content:"";position:absolute;left:0;right:0;bottom:0;height:1px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--dsh-ow-accent) 18%,transparent),transparent);pointer-events:none;opacity:.7;}
.dsh-ow-icon{flex:none;display:grid;place-items:center;width:19px;height:19px;border-radius:50%;color:var(--dsh-ow-accent);background:color-mix(in srgb,var(--dsh-ow-accent) 11%,transparent);}
.dsh-ow-label{flex:none;font-size:12px;color:var(--dsw-alias-label-secondary,#646a73);white-space:nowrap;}
.dsh-ow-timer{flex:none;min-width:72px;font-family:"SF Mono","JetBrains Mono",ui-monospace,Menlo,monospace;font-size:13px;font-weight:600;line-height:1;letter-spacing:.2px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary,#1f2329);white-space:nowrap;}
.dsh-ow-pct{flex:none;font-size:10.5px;color:var(--dsw-alias-label-tertiary,#8f959e);font-variant-numeric:tabular-nums;}
.dsh-ow-quote{flex:1;min-width:0;padding:0 4px;text-align:right;font-size:11px;line-height:1.4;color:var(--dsw-alias-label-tertiary,#8f959e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.dsh-ow-sep{flex:none;width:1px;height:11px;background:var(--dsw-alias-border-l1,#e6e8eb);}
.dsh-ow-schedule{flex:none;font-size:11px;line-height:1;color:var(--dsw-alias-label-tertiary,#8f959e);font-variant-numeric:tabular-nums;white-space:nowrap;}
.dsh-ow-gear{flex:none;display:grid;place-items:center;color:var(--dsw-alias-label-tertiary,#8f959e);transition:transform .4s ease,color .15s ease;}
.dsh-ow-bar:hover .dsh-ow-gear{color:var(--dsw-alias-label-secondary,#646a73);transform:rotate(35deg);}
.dsh-ow-confetti-layer{position:absolute;inset:0;overflow:visible;pointer-events:none;}
.dsh-ow-confetti-layer i{position:absolute;bottom:9px;left:calc(6% + var(--i) * 9.2%);width:5px;height:5px;border-radius:1px;background:#f0932b;opacity:0;animation:dsh-ow-confetti 1.9s cubic-bezier(.2,.7,.3,1) forwards;animation-delay:calc(var(--i) * 55ms);}
.dsh-ow-confetti-layer i:nth-child(3n){background:#4f6ef7;}
.dsh-ow-confetti-layer i:nth-child(3n+2){background:#16a34a;}
.dsh-ow-pop{position:fixed;right:14px;bottom:43px;z-index:9999;box-sizing:border-box;width:356px;max-width:calc(100vw - 24px);max-height:calc(100vh - 56px);overflow-y:auto;padding:15px 16px 13px;border:1px solid var(--dsw-alias-border-l1,#e6e8eb);border-radius:16px;background:var(--dsw-alias-bg-overlay,#fff);color:var(--dsw-alias-label-primary,#1f2329);box-shadow:0 24px 64px rgba(15,23,42,.18),0 2px 10px rgba(15,23,42,.06);animation:dsh-ow-pop-in .16s ease-out;}
.dsh-ow-pop-head{display:flex;align-items:center;gap:8px;}
.dsh-ow-pop-title{font-size:13px;font-weight:600;line-height:20px;letter-spacing:.1px;}
.dsh-ow-badge{flex:none;padding:1px 7px;border-radius:999px;font-size:10px;line-height:16px;font-weight:500;color:var(--dsh-ow-accent);background:color-mix(in srgb,var(--dsh-ow-accent) 12%,transparent);}
.dsh-ow-close{margin-left:auto;display:grid;place-items:center;width:24px;height:24px;padding:0;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-tertiary,#8f959e);font:inherit;font-size:16px;line-height:1;cursor:pointer;}
.dsh-ow-close:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));color:var(--dsw-alias-label-primary,#1f2329);}
.dsh-ow-big{margin-top:11px;font-family:"SF Mono","JetBrains Mono",ui-monospace,Menlo,monospace;font-size:37px;font-weight:600;line-height:1.12;letter-spacing:.4px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary,#1f2329);}
.dsh-ow-big-sub{margin-top:3px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#646a73);}
.dsh-ow-track-wrap{margin:14px 0 0;}
.dsh-ow-track{position:relative;height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#f1f2f4);overflow:visible;}
.dsh-ow-fill{position:absolute;left:0;top:0;bottom:0;border-radius:999px;background:linear-gradient(90deg,var(--dsh-ow-accent),#ff9f43);transition:width .6s linear;}
.dsh-ow-dot{position:absolute;top:50%;width:11px;height:11px;margin-left:-5.5px;border-radius:50%;background:var(--dsw-alias-bg-overlay,#fff);border:2px solid var(--dsh-ow-accent);box-shadow:0 1px 4px rgba(15,23,42,.18);transform:translateY(-50%);transition:left .6s linear;}
.dsh-ow-track-labels{display:flex;justify-content:space-between;margin-top:6px;font-size:10.5px;color:var(--dsw-alias-label-tertiary,#8f959e);font-variant-numeric:tabular-nums;}
.dsh-ow-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;margin-top:13px;border-radius:10px;overflow:hidden;background:var(--dsw-alias-border-l1,#e6e8eb);}
.dsh-ow-stat{display:flex;flex-direction:column;gap:3px;padding:8px 9px;background:var(--dsw-alias-bg-layer-2,#f6f7f9);}
.dsh-ow-stat-label{font-size:10px;line-height:14px;color:var(--dsw-alias-label-tertiary,#8f959e);}
.dsh-ow-stat-value{font-size:11.5px;line-height:16px;font-weight:600;color:var(--dsw-alias-label-primary,#1f2329);font-variant-numeric:tabular-nums;white-space:nowrap;}
.dsh-ow-quote-box{display:flex;gap:7px;align-items:flex-start;margin-top:12px;padding:8px 10px;border-radius:9px;background:color-mix(in srgb,var(--dsh-ow-accent) 6%,transparent);border-left:2px solid color-mix(in srgb,var(--dsh-ow-accent) 55%,transparent);font-size:11.5px;line-height:17px;color:var(--dsw-alias-label-secondary,#646a73);}
.dsh-ow-quote-mark{flex:none;color:var(--dsh-ow-accent);font-size:13px;line-height:17px;opacity:.85;}
.dsh-ow-settings{margin-top:13px;padding-top:12px;border-top:1px solid var(--dsw-alias-border-l1,#e6e8eb);}
.dsh-ow-settings-title{font-size:10.5px;font-weight:500;letter-spacing:.4px;color:var(--dsw-alias-label-tertiary,#8f959e);text-transform:uppercase;}
.dsh-ow-fields{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:8px;}
.dsh-ow-field{display:flex;flex-direction:column;gap:4px;min-width:0;}
.dsh-ow-field-label{font-size:10.5px;line-height:14px;color:var(--dsw-alias-label-tertiary,#8f959e);}
.dsh-ow-time{box-sizing:border-box;width:100%;height:30px;padding:0 8px;border:1px solid var(--dsw-alias-border-l2,#dcdfe3);border-radius:7px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);font-family:inherit;font-size:12px;font-variant-numeric:tabular-nums;outline:none;}
.dsh-ow-time:focus{border-color:var(--dsw-alias-brand-primary,#4f6ef7);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary,#4f6ef7) 18%,transparent);}
.dsh-ow-days{display:flex;align-items:center;gap:8px;margin-top:10px;}
.dsh-ow-days-label{flex:none;font-size:10.5px;color:var(--dsw-alias-label-tertiary,#8f959e);}
.dsh-ow-chips{display:flex;gap:5px;}
.dsh-ow-chip{display:grid;place-items:center;width:26px;height:26px;padding:0;border:1px solid var(--dsw-alias-border-l2,#dcdfe3);border-radius:50%;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#646a73);font:inherit;font-size:11px;line-height:1;cursor:pointer;transition:all .12s ease;}
.dsh-ow-chip:hover{border-color:var(--dsw-alias-brand-primary,#4f6ef7);color:var(--dsw-alias-brand-primary,#4f6ef7);}
.dsh-ow-chip[data-on="true"]{border-color:var(--dsh-ow-accent,var(--dsw-alias-brand-primary,#4f6ef7));background:var(--dsh-ow-accent,var(--dsw-alias-brand-primary,#4f6ef7));color:#fff;font-weight:600;}
.dsh-ow-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4f6ef7);outline-offset:1px;}
.dsh-ow-toggle-row{display:flex;align-items:center;justify-content:space-between;margin-top:11px;}
.dsh-ow-toggle-label{font-size:11.5px;color:var(--dsw-alias-label-secondary,#646a73);}
.dsh-ow-switch{position:relative;flex:none;width:36px;height:20px;padding:0;border:0;border-radius:999px;background:var(--dsw-alias-border-l2,#d6d9de);cursor:pointer;transition:background-color .15s ease;}
.dsh-ow-switch[data-on="true"]{background:var(--dsh-ow-accent,var(--dsw-alias-brand-primary,#4f6ef7));}
.dsh-ow-switch span{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.2);transition:transform .15s ease;}
.dsh-ow-switch[data-on="true"] span{transform:translateX(16px);}
.dsh-ow-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4f6ef7);outline-offset:2px;}
.dsh-ow-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:11px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1,#e6e8eb);}
.dsh-ow-reset{padding:0;border:0;background:transparent;color:var(--dsw-alias-label-tertiary,#8f959e);font:inherit;font-size:10.5px;line-height:16px;cursor:pointer;text-decoration:underline;text-underline-offset:2px;}
.dsh-ow-reset:hover{color:var(--dsw-alias-label-primary,#1f2329);}
.dsh-ow-note{font-size:10px;line-height:14px;color:var(--dsw-alias-label-tertiary,#8f959e);}
.dsh-ow-pop::-webkit-scrollbar{width:8px;}
.dsh-ow-pop::-webkit-scrollbar-thumb{border-radius:999px;background:var(--dsw-alias-scrollbar-bg-l2,rgba(0,0,0,.16));}
.dsh-ow-celebrate .dsh-ow-timer{animation:dsh-ow-pop .7s ease-out;}
.dsh-ow-pop:focus{outline:none;}
.dsh-ow-offrow{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding:9px 11px;border-radius:9px;background:var(--dsw-alias-bg-layer-2,#f6f7f9);font-size:11.5px;line-height:17px;color:var(--dsw-alias-label-secondary,#646a73);}
.dsh-ow-offrow strong{font-weight:600;color:var(--dsw-alias-label-primary,#1f2329);}
@keyframes dsh-ow-pop-in{from{opacity:0;transform:translateY(6px) scale(.985);}to{opacity:1;transform:none;}}
@keyframes dsh-ow-pop{0%{transform:scale(1);}35%{transform:scale(1.13);}100%{transform:scale(1);}}
@keyframes dsh-ow-confetti{0%{opacity:0;transform:translateY(0) rotate(0);}18%{opacity:1;}100%{opacity:0;transform:translateY(-46px) rotate(220deg);}}
@media (max-width:720px){.dsh-ow-quote{display:none;}.dsh-ow-schedule{display:none;}}
@media (max-height:640px){.dsh-ow-pop{bottom:38px;max-height:calc(100vh - 46px);}}
@media (prefers-reduced-motion:reduce){.dsh-ow-bar::before,.dsh-ow-fill,.dsh-ow-dot{transition:none;}.dsh-ow-pop,.dsh-ow-confetti-layer i,.dsh-ow-celebrate .dsh-ow-timer{animation:none;}.dsh-ow-confetti-layer i{display:none;}}
`

    let styleInstalled = false

    function ensureStyle() {
      if (styleInstalled) return
      if (typeof document === 'undefined') return
      if (document.getElementById('dsh-offwork-countdown-style')) {
        styleInstalled = true
        return
      }
      const el = document.createElement('style')
      el.id = 'dsh-offwork-countdown-style'
      el.textContent = CSS
      document.head.appendChild(el)
      styleInstalled = true
    }

    // ------------------------------------------------------------------
    // 设置
    // ------------------------------------------------------------------

    function isHM(value) {
      return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    }

    function normalizeConfig(raw) {
      const cfg = {
        start: DEFAULT_CONFIG.start,
        end: DEFAULT_CONFIG.end,
        workdays: DEFAULT_CONFIG.workdays.slice(),
        showSeconds: DEFAULT_CONFIG.showSeconds,
      }
      if (!raw || typeof raw !== 'object') return cfg
      if (isHM(raw.start)) cfg.start = raw.start
      if (isHM(raw.end)) cfg.end = raw.end
      if (Array.isArray(raw.workdays)) {
        const days = Array.from(
          new Set(raw.workdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)),
        ).sort((a, b) => a - b)
        if (days.length > 0) cfg.workdays = days
      }
      if (typeof raw.showSeconds === 'boolean') cfg.showSeconds = raw.showSeconds
      return cfg
    }

    function readConfig() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (!raw) return normalizeConfig(null)
        return normalizeConfig(JSON.parse(raw))
      } catch {
        return normalizeConfig(null)
      }
    }

    function writeConfig(cfg) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg))
      } catch {
        /* 隐私模式或存储被禁用时静默降级为本次会话内的设置 */
      }
    }

    // ------------------------------------------------------------------
    // 时间计算（全部使用本机时区）
    // ------------------------------------------------------------------

    function hmParts(hm) {
      const parts = hm.split(':')
      return [Number(parts[0]), Number(parts[1])]
    }

    function atTime(date, hm) {
      const [hour, minute] = hmParts(hm)
      const next = new Date(date)
      next.setHours(hour, minute, 0, 0)
      return next
    }

    function addDays(date, days) {
      const next = new Date(date)
      next.setDate(next.getDate() + days)
      return next
    }

    function shiftEnd(start, endHM) {
      let end = atTime(start, endHM)
      if (end.getTime() <= start.getTime()) end = addDays(end, 1)
      return end
    }

    function isWorkday(date, workdays) {
      return workdays.indexOf(date.getDay()) !== -1
    }

    function nextWorkdayStart(now, cfg) {
      for (let i = 0; i < 8; i += 1) {
        const day = addDays(now, i)
        if (!isWorkday(day, cfg.workdays)) continue
        const start = atTime(day, cfg.start)
        if (start.getTime() > now.getTime()) return start
      }
      return addDays(atTime(now, cfg.start), 1)
    }

    function computeState(nowMs, cfg) {
      const now = new Date(nowMs)
      // 先看昨天与今天的班次：昨天的跨夜班可能仍然覆盖当前时刻。
      for (const offset of [-1, 0]) {
        const day = addDays(now, offset)
        if (!isWorkday(day, cfg.workdays)) continue
        const start = atTime(day, cfg.start)
        const end = shiftEnd(start, cfg.end)
        if (now.getTime() >= start.getTime() && now.getTime() < end.getTime()) {
          return { kind: 'working', start, end }
        }
      }
      const todayIsWorkday = isWorkday(now, cfg.workdays)
      const todayStart = atTime(now, cfg.start)
      const todayEnd = shiftEnd(todayStart, cfg.end)
      if (todayIsWorkday && now.getTime() < todayStart.getTime()) {
        return { kind: 'before', start: todayStart, end: todayEnd }
      }
      if (todayIsWorkday && now.getTime() >= todayEnd.getTime()) {
        return { kind: 'done', start: todayStart, end: todayEnd, since: todayEnd }
      }
      return { kind: 'off', next: nextWorkdayStart(now, cfg) }
    }

    function clamp01(value) {
      if (!Number.isFinite(value)) return 0
      return Math.min(1, Math.max(0, value))
    }

    function formatDuration(ms, showSeconds) {
      const total = Math.max(0, Math.floor(ms / 1000))
      const days = Math.floor(total / 86400)
      const hours = Math.floor((total % 86400) / 3600)
      const minutes = Math.floor((total % 3600) / 60)
      const seconds = total % 60
      const core = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}${
        showSeconds ? `:${String(seconds).padStart(2, '0')}` : ''
      }`
      return days > 0 ? `${days}天 ${core}` : core
    }

    function formatSpan(ms) {
      const totalMinutes = Math.max(0, Math.round(ms / 60000))
      const days = Math.floor(totalMinutes / 1440)
      const hours = Math.floor((totalMinutes % 1440) / 60)
      const minutes = totalMinutes % 60
      if (days > 0) return `${days} 天 ${hours} 小时`
      if (hours > 0) return minutes > 0 ? `${hours} 小时 ${minutes} 分` : `${hours} 小时`
      return `${minutes} 分钟`
    }

    function formatClock(date) {
      return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
    }

    function dayWord(date) {
      return DAY_LONG[date.getDay()]
    }

    function daySeed(nowMs) {
      const d = new Date(nowMs)
      return d.getFullYear() * 1000 + (d.getMonth() + 1) * 40 + d.getDate()
    }

    function quoteFor(kind, nowMs, remainingMs) {
      if (kind === 'working') {
        const minutes = remainingMs / 60000
        if (minutes <= 1) return '最后一分钟，准备关机'
        if (minutes <= 10) return '最后 10 分钟，收个尾吧'
        if (minutes <= 30) return '再撑半小时，胜利在望'
      }
      const list = QUOTES[kind] || QUOTES.working
      return list[daySeed(nowMs) % list.length]
    }

    function buildView(state, cfg, nowMs) {
      const showSeconds = cfg.showSeconds
      if (state.kind === 'working') {
        const total = state.end.getTime() - state.start.getTime()
        const elapsed = nowMs - state.start.getTime()
        const remain = state.end.getTime() - nowMs
        const progress = clamp01(elapsed / total)
        return {
          kind: 'working',
          label: '距离下班',
          timer: formatDuration(remain, showSeconds),
          status: '工作中',
          accent: ACCENT.working,
          progress,
          percent: Math.round(progress * 100),
          start: state.start,
          end: state.end,
          headline: `距离 ${formatClock(state.end)} 下班`,
          sub: `今天已工作 ${formatSpan(elapsed)} · 还剩 ${formatSpan(remain)}`,
          stats: [
            ['已工作', formatSpan(elapsed)],
            ['剩余', formatSpan(remain)],
            ['今日进度', `${Math.round(progress * 100)}%`],
          ],
          quote: quoteFor('working', nowMs, remain),
        }
      }
      if (state.kind === 'before') {
        const until = state.start.getTime() - nowMs
        const total = state.end.getTime() - state.start.getTime()
        return {
          kind: 'before',
          label: '距离上班',
          timer: formatDuration(until, showSeconds),
          status: '待上班',
          accent: ACCENT.before,
          progress: 0,
          percent: 0,
          start: state.start,
          end: state.end,
          headline: `今天 ${formatClock(state.start)} 上班`,
          sub: `距离上班 ${formatSpan(until)} · 今天 ${formatSpan(total)}`,
          stats: [
            ['距离上班', formatSpan(until)],
            ['今天工时', formatSpan(total)],
            ['状态', '待开始'],
          ],
          quote: quoteFor('before', nowMs, until),
        }
      }
      if (state.kind === 'done') {
        const since = nowMs - state.end.getTime()
        const worked = state.end.getTime() - state.start.getTime()
        return {
          kind: 'done',
          label: '已下班',
          timer: formatDuration(since, showSeconds),
          status: '下班啦',
          accent: ACCENT.done,
          progress: 1,
          percent: 100,
          start: state.start,
          end: state.end,
          headline: '今天辛苦了，明天见',
          sub: `已下班 ${formatSpan(since)} · 今日工时 ${formatSpan(worked)}`,
          stats: [
            ['今日工时', formatSpan(worked)],
            ['已下班', formatSpan(since)],
            ['状态', '自由时间'],
          ],
          quote: quoteFor('done', nowMs, since),
        }
      }
      const until = state.next.getTime() - nowMs
      return {
        kind: 'off',
        label: '距下次上班',
        timer: formatDuration(until, showSeconds),
        status: '休息中',
        accent: ACCENT.off,
        progress: 0,
        percent: 0,
        start: null,
        end: null,
        headline: `下次上班 ${dayWord(state.next)} ${formatClock(state.next)}`,
        nextLabel: `${dayWord(state.next)} ${formatClock(state.next)}`,
        sub: `休息还剩 ${formatSpan(until)}`,
        stats: [
          ['下次上班', `${dayWord(state.next)} ${formatClock(state.next)}`],
          ['休息剩余', formatSpan(until)],
          ['状态', '休息中'],
        ],
        quote: quoteFor('off', nowMs, until),
      }
    }

    // ------------------------------------------------------------------
    // 图标
    // ------------------------------------------------------------------

    function SunsetIcon({ size = 14 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
        },
        h('path', { d: 'M12 3v2.2' }),
        h('path', { d: 'M5.6 5.6l1.6 1.6' }),
        h('path', { d: 'M18.4 5.6L16.8 7.2' }),
        h('path', { d: 'M3 13h2' }),
        h('path', { d: 'M19 13h2' }),
        h('path', { d: 'M8.2 17a3.8 3.8 0 0 1 7.6 0' }),
        h('path', { d: 'M3 17h18' }),
        h('path', { d: 'M5.5 21h13' }),
      )
    }

    function GearIcon({ size = 13 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
        },
        h('circle', { cx: 12, cy: 12, r: 3 }),
        h('path', {
          d: 'M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 8.96 4.6 1.7 1.7 0 0 0 10 3.05V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z',
        }),
      )
    }

    // ------------------------------------------------------------------
    // 组件
    // ------------------------------------------------------------------

    function useNow() {
      const [now, setNow] = React.useState(() => Date.now())
      React.useEffect(() => {
        let timer = 0
        const tick = () => setNow(Date.now())
        const schedule = () => {
          window.clearTimeout(timer)
          const delay = 1000 - (Date.now() % 1000) + 12
          timer = window.setTimeout(() => {
            tick()
            schedule()
          }, delay)
        }
        schedule()
        const onVisibility = () => {
          if (!document.hidden) tick()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          window.clearTimeout(timer)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [])
      return now
    }

    function WorkdayChips({ cfg, onChange }) {
      return h(
        'div',
        { className: 'dsh-ow-chips', role: 'group', 'aria-label': '工作日' },
        DAY_ORDER.map((day) =>
          h(
            'button',
            {
              key: day,
              type: 'button',
              className: 'dsh-ow-chip',
              'data-on': cfg.workdays.indexOf(day) !== -1 ? 'true' : 'false',
              'aria-pressed': cfg.workdays.indexOf(day) !== -1,
              title: DAY_LONG[day],
              onClick: () => onChange(day),
            },
            DAY_SHORT[day],
          ),
        ),
      )
    }

    function CountdownPanel({ view, cfg, setCfg, onClose }) {
      const popRef = React.useRef(null)

      React.useEffect(() => {
        const el = popRef.current
        if (el && typeof el.focus === 'function') el.focus({ preventScroll: true })
      }, [])

      const toggleDay = (day) => {
        setCfg((prev) => {
          const active = prev.workdays.indexOf(day) !== -1
          if (active && prev.workdays.length === 1) return prev
          const workdays = active
            ? prev.workdays.filter((d) => d !== day)
            : prev.workdays.concat(day).sort((a, b) => a - b)
          return { ...prev, workdays }
        })
      }

      const setTime = (key, value) => {
        if (!isHM(value)) return
        setCfg((prev) => ({ ...prev, [key]: value }))
      }

      const reset = () => setCfg(normalizeConfig(null))

      const trackLabels =
        view.kind === 'off'
          ? null
          : h(
              'div',
              { className: 'dsh-ow-track-labels' },
              h('span', null, formatClock(view.start)),
              h('span', null, formatClock(view.end)),
            )

      return h(
        'div',
        {
          ref: popRef,
          className: 'dsh-ow-pop',
          role: 'dialog',
          'aria-label': '下班倒计时详情与设置',
          tabIndex: -1,
          style: { '--dsh-ow-accent': view.accent },
        },
        h(
          'div',
          { className: 'dsh-ow-pop-head' },
          h('span', { className: 'dsh-ow-pop-title' }, '下班倒计时'),
          h('span', { className: 'dsh-ow-badge' }, view.status),
          h(
            'button',
            {
              type: 'button',
              className: 'dsh-ow-close',
              onClick: onClose,
              'aria-label': '关闭',
              title: '关闭（Esc）',
            },
            '×',
          ),
        ),
        h('div', { className: 'dsh-ow-big' }, view.timer),
        h('div', { className: 'dsh-ow-big-sub' }, view.sub),

        view.kind === 'off'
          ? h(
              'div',
              { className: 'dsh-ow-offrow' },
              h('span', null, '下次上班'),
              h('strong', null, view.nextLabel),
            )
          : h(
              'div',
              { className: 'dsh-ow-track-wrap' },
              h(
                'div',
                { className: 'dsh-ow-track' },
                h('div', {
                  className: 'dsh-ow-fill',
                  style: { width: `${Math.round(view.progress * 100)}%` },
                }),
                h('div', {
                  className: 'dsh-ow-dot',
                  style: { left: `${Math.round(view.progress * 100)}%` },
                }),
              ),
              trackLabels,
            ),

        h(
          'div',
          { className: 'dsh-ow-stats' },
          view.stats.map(([label, value]) =>
            h(
              'div',
              { className: 'dsh-ow-stat', key: label },
              h('span', { className: 'dsh-ow-stat-label' }, label),
              h('span', { className: 'dsh-ow-stat-value' }, value),
            ),
          ),
        ),

        h(
          'div',
          { className: 'dsh-ow-quote-box' },
          h('span', { className: 'dsh-ow-quote-mark', 'aria-hidden': 'true' }, '“'),
          h('span', null, view.quote),
        ),

        h(
          'div',
          { className: 'dsh-ow-settings' },
          h('div', { className: 'dsh-ow-settings-title' }, '班次设置'),
          h(
            'div',
            { className: 'dsh-ow-fields' },
            h(
              'label',
              { className: 'dsh-ow-field' },
              h('span', { className: 'dsh-ow-field-label' }, '上班时间'),
              h('input', {
                type: 'time',
                className: 'dsh-ow-time',
                value: cfg.start,
                step: 60,
                onChange: (event) => setTime('start', event.target.value),
              }),
            ),
            h(
              'label',
              { className: 'dsh-ow-field' },
              h('span', { className: 'dsh-ow-field-label' }, '下班时间'),
              h('input', {
                type: 'time',
                className: 'dsh-ow-time',
                value: cfg.end,
                step: 60,
                onChange: (event) => setTime('end', event.target.value),
              }),
            ),
          ),
          h(
            'div',
            { className: 'dsh-ow-days' },
            h('span', { className: 'dsh-ow-days-label' }, '工作日'),
            h(WorkdayChips, { cfg, onChange: toggleDay }),
          ),
          h(
            'div',
            { className: 'dsh-ow-toggle-row' },
            h('span', { className: 'dsh-ow-toggle-label' }, '显示秒'),
            h(
              'button',
              {
                type: 'button',
                className: 'dsh-ow-switch',
                role: 'switch',
                'aria-checked': cfg.showSeconds,
                'data-on': cfg.showSeconds ? 'true' : 'false',
                'aria-label': '显示秒',
                onClick: () => setCfg((prev) => ({ ...prev, showSeconds: !prev.showSeconds })),
              },
              h('span', null),
            ),
          ),
          h(
            'div',
            { className: 'dsh-ow-foot' },
            h(
              'button',
              { type: 'button', className: 'dsh-ow-reset', onClick: reset },
              '恢复默认（09:00 – 18:00）',
            ),
            h('span', { className: 'dsh-ow-note' }, '设置只保存在本机'),
          ),
        ),
      )
    }

    function OffWorkBar() {
      const now = useNow()
      const [cfg, setCfg] = React.useState(readConfig)
      const [open, setOpen] = React.useState(false)
      const [party, setParty] = React.useState(false)
      const rootRef = React.useRef(null)
      const barRef = React.useRef(null)
      const partyTimer = React.useRef(0)

      React.useEffect(() => {
        writeConfig(cfg)
      }, [cfg])

      React.useEffect(() => {
        const onStorage = (event) => {
          if (event.key === STORAGE_KEY) setCfg(readConfig())
        }
        window.addEventListener('storage', onStorage)
        return () => window.removeEventListener('storage', onStorage)
      }, [])

      const state = React.useMemo(() => computeState(now, cfg), [now, cfg])
      const view = React.useMemo(() => buildView(state, cfg, now), [state, cfg, now])

      const previousKind = React.useRef(null)
      React.useEffect(() => {
        const previous = previousKind.current
        previousKind.current = view.kind
        if (previous && previous !== 'done' && view.kind === 'done') {
          setParty(true)
          window.clearTimeout(partyTimer.current)
          partyTimer.current = window.setTimeout(() => setParty(false), 7200)
        }
      }, [view.kind])

      React.useEffect(() => () => window.clearTimeout(partyTimer.current), [])

      React.useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            setOpen(false)
            if (barRef.current) barRef.current.focus()
          }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [open])

      const progressPercent = `${Math.round(view.progress * 100)}%`

      return h(
        'div',
        {
          ref: rootRef,
          className: party ? 'dsh-ow-root dsh-ow-celebrate' : 'dsh-ow-root',
          style: {
            '--dsh-ow-accent': view.accent,
            '--dsh-ow-progress': progressPercent,
          },
        },
        h(
          'button',
          {
            ref: barRef,
            type: 'button',
            className: 'dsh-ow-bar',
            onClick: () => setOpen((value) => !value),
            'aria-expanded': open,
            'aria-haspopup': 'dialog',
            'aria-label': `${view.label}，${view.headline}。点击查看详情与设置`,
            title: view.kind === 'off' ? view.headline : `${view.headline} · ${view.sub}`,
          },
          h('span', { className: 'dsh-ow-icon' }, h(SunsetIcon, { size: 13 })),
          h('span', { className: 'dsh-ow-label' }, view.label),
          h('span', { className: 'dsh-ow-timer' }, view.timer),
          view.kind === 'working' || view.kind === 'done'
            ? h('span', { className: 'dsh-ow-pct' }, `${view.percent}%`)
            : null,
          h('span', { className: 'dsh-ow-quote' }, view.quote),
          h('span', { className: 'dsh-ow-sep', 'aria-hidden': 'true' }),
          h(
            'span',
            { className: 'dsh-ow-schedule' },
            view.kind === 'off'
              ? `${dayWord(state.next)} ${formatClock(state.next)}`
              : `${formatClock(view.start)} → ${formatClock(view.end)}`,
          ),
          h('span', { className: 'dsh-ow-gear', 'aria-hidden': 'true' }, h(GearIcon, { size: 13 })),
        ),
        party
          ? h(
              'span',
              { className: 'dsh-ow-confetti-layer', 'aria-hidden': 'true' },
              Array.from({ length: 10 }, (_, index) =>
                h('i', { key: index, style: { '--i': index } }),
              ),
            )
          : null,
        open
          ? h(CountdownPanel, {
              view,
              cfg,
              setCfg,
              onClose: () => {
                setOpen(false)
                if (barRef.current) barRef.current.focus()
              },
            })
          : null,
      )
    }

    // ------------------------------------------------------------------
    // 插件入口
    // ------------------------------------------------------------------

    function apply(ctx) {
      ensureStyle()
      ctx.slots.inject('shell.bottom', () =>
        ctx.slots.register({ name: 'shell.bottom' }, OffWorkBar),
      )
    }

    return { name, inject, apply }
  },
})

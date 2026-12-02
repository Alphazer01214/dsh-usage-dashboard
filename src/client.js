// ---- usage-dashboard client: replaces the shipped footer action with the
// host-ledger-backed dashboard ----
//
// This file is the canonical browser-half module. It is NOT loaded directly:
// `node scripts/build.mjs` wraps it into lib/client.js, a
// window.__ModuleLoader__.load({ id, factory }) bundle whose factory provides
// `React` (require('react'), the platform seed word) before this body runs.
// Keep every render call as React.createElement(...); the wrapper owns the
// React binding.
//
// The browser half is a trusted composition row, so it reaches the host
// ledger over the same-origin webServer routes below (report / export /
// import) instead of the dynamic-runner's host.call channel.
//
// Every user-visible string comes from the `usage-dashboard` locale namespace
// registered in apply(); the `t` seat arrives from the slot registration's
// `locale` declaration. No literal UI copy lives in the components.

const CSS = `
.ud-trigger { display: flex; align-items: center; gap: 6px; width: 100%; padding: 6px 8px; border: none; background: transparent; color: var(--dsw-alias-label-primary, #1a1a1a); border-radius: 6px; cursor: pointer; font-size: 13px; box-sizing: border-box; }
.ud-trigger:hover { background: var(--dsw-alias-bg-layer-1, rgba(0,0,0,0.06)); }
.ud-rail { justify-content: center; width: 40px; padding: 6px 0; margin: 0 auto; }
.ud-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.45); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.ud-panel { width: 680px; max-width: 92vw; max-height: 86vh; overflow: auto; background: var(--dsw-alias-bg-overlay, #fff); color: var(--dsw-alias-label-primary, #1a1a1a); border: 1px solid var(--dsw-alias-border-l2, #ddd); border-radius: 10px; padding: 14px 18px 18px; font-size: 13px; }
.ud-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.ud-title { font-size: 16px; font-weight: 600; margin: 0; }
.ud-close { border: none; background: transparent; color: var(--dsw-alias-label-secondary, #666); font-size: 18px; cursor: pointer; padding: 2px 8px; border-radius: 6px; }
.ud-close:hover { background: var(--dsw-alias-bg-layer-1, rgba(0,0,0,0.06)); }
.ud-section-title { font-size: 13px; font-weight: 600; margin: 14px 0 6px; }
.ud-hint { font-size: 12px; color: var(--dsw-alias-label-secondary, #666); margin: 2px 0 8px; }
.ud-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 8px; }
.ud-card { background: var(--dsw-alias-bg-layer-1, #f5f5f5); border: 1px solid var(--dsw-alias-border-l1, #e5e5e5); border-radius: 8px; padding: 8px 10px; }
.ud-card-label { font-size: 11px; color: var(--dsw-alias-label-secondary, #666); }
.ud-card-value { font-size: 15px; font-weight: 600; margin-top: 2px; }
.ud-table-wrap { overflow-x: auto; }
.ud-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ud-table th { text-align: right; font-weight: 500; color: var(--dsw-alias-label-secondary, #666); padding: 4px 8px; border-bottom: 1px solid var(--dsw-alias-border-l2, #ddd); white-space: nowrap; }
.ud-table td { text-align: right; padding: 4px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1, #eee); }
.ud-table th:first-child, .ud-table td:first-child { text-align: left; }
.ud-badge { display: inline-block; font-size: 10px; color: var(--dsw-alias-state-success-primary, #2e7d32); border: 1px solid currentColor; border-radius: 4px; padding: 0 4px; margin-left: 4px; vertical-align: middle; }
.ud-btn { border: 1px solid var(--dsw-alias-border-l2, #ccc); background: var(--dsw-alias-bg-layer-1, #f5f5f5); color: var(--dsw-alias-label-primary, #1a1a1a); border-radius: 6px; padding: 4px 10px; font-size: 12px; cursor: pointer; margin-right: 8px; }
.ud-btn:hover { border-color: var(--dsw-alias-brand-primary, #4d6bfe); color: var(--dsw-alias-brand-primary, #4d6bfe); }
.ud-btn-active { border-color: var(--dsw-alias-brand-primary, #4d6bfe); color: var(--dsw-alias-brand-primary, #4d6bfe); }
.ud-legend { display: flex; gap: 12px; align-items: center; font-size: 11px; color: var(--dsw-alias-label-secondary, #666); margin: 2px 0 6px; }
.ud-legend-item { display: inline-flex; align-items: center; }
.ud-legend-dot { width: 8px; height: 8px; border-radius: 2px; display: inline-block; margin-right: 4px; }
.ud-textarea { width: 100%; min-height: 110px; box-sizing: border-box; font-family: ui-monospace, Consolas, monospace; font-size: 11px; background: var(--dsw-alias-bg-layer-1, #f5f5f5); color: var(--dsw-alias-label-primary, #1a1a1a); border: 1px solid var(--dsw-alias-border-l1, #e5e5e5); border-radius: 6px; padding: 6px; margin: 6px 0; }
.ud-scale-row { display: flex; gap: 6px; margin-bottom: 4px; }
.ud-error { color: var(--dsw-alias-state-error-primary, #c62828); font-size: 12px; margin: 8px 0; }
.ud-ok { color: var(--dsw-alias-state-success-primary, #2e7d32); font-size: 12px; margin: 8px 0; }
.ud-empty { color: var(--dsw-alias-label-secondary, #666); font-size: 12px; margin: 10px 0; }
`

// Same-origin JSON fetch against the host's webServer routes; rejects with
// the host's { error } message on failure.
function apiFetch(url, options) {
  return fetch(url, options).then((response) => {
    if (!response.ok) {
      return response.json().then(
        (body) => { throw new Error(body && typeof body.error === 'string' ? body.error : 'HTTP ' + response.status) },
        () => { throw new Error('HTTP ' + response.status) },
      )
    }
    return response.json()
  })
}

function formatTokens(value) {
  if (value < 1000) return String(Math.round(value))
  if (value < 1000000) return String(Math.round(value / 1000 * 10) / 10) + 'K'
  return String(Math.round(value / 1000000 * 10) / 10) + 'M'
}

function formatDuration(ms) {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000)
  if (totalSeconds < 60) return totalSeconds + 's'
  const minutes = Math.floor(totalSeconds / 60)
  if (minutes < 60) return minutes + 'm' + String(totalSeconds % 60).padStart(2, '0') + 's'
  return Math.floor(minutes / 60) + 'h' + String(minutes % 60).padStart(2, '0') + 'm'
}

function timeLabel(ms) {
  const date = new Date(ms)
  return (date.getMonth() + 1) + '/' + date.getDate()
}

function inputTokensOf(point) {
  return point.uncachedInputTokens + point.cacheReadTokens + point.cacheWriteTokens
}

function totalTokensOf(point) {
  return inputTokensOf(point) + point.outputTokens
}

function Icon() {
  return React.createElement('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
    React.createElement('path', { d: 'M2 12h3V7H2v5Zm4.5 0h3V3h-3v9ZM11 12h3V5h-3v7Z', fill: 'currentColor' }))
}

// Per-day trend chart: stacked input/output bars with rounded corners, a
// cumulative line with a soft area fill, dashed gridlines, sparse date ticks,
// a legend, and selectable time windows (7 days / 30 days / all).
//
// The two series get their own scales: bars share the daily axis on the left,
// while the running total grows monotonically across the whole window and
// reads its own right-hand axis. One shared scale would clamp the line flat
// the moment the running total overtook the busiest single day — which it
// always does — and the line would carry no information.
function TrendChart(props) {
  const days = props.days
  const now = props.now
  const t = props.t
  const [scale, setScale] = React.useState('all')
  if (days.length === 0) return null
  const windowStart = scale === 'all' ? undefined : now - (scale === 'week' ? 7 : 30) * 86400000
  const visible = windowStart === undefined ? days : days.filter(point => point.date >= windowStart)
  const maxTotal = Math.max(0, ...visible.map(totalTokensOf))
  const cumulativeTotal = visible.reduce((sum, point) => sum + totalTokensOf(point), 0)
  const maxCumulative = Math.max(cumulativeTotal, 1)
  const scaleButtons = React.createElement('div', { className: 'ud-scale-row', role: 'group' },
    ['week', 'month', 'all'].map(key => React.createElement('button', {
      key, type: 'button',
      className: 'ud-btn' + (scale === key ? ' ud-btn-active' : ''),
      'aria-pressed': scale === key,
      onClick: () => { setScale(key) },
    }, key === 'week' ? t('trend.week') : key === 'month' ? t('trend.month') : t('trend.all'))))
  const legend = React.createElement('div', { className: 'ud-legend' },
    React.createElement('span', { className: 'ud-legend-item' },
      React.createElement('span', { className: 'ud-legend-dot', style: { background: 'var(--dsw-alias-brand-primary, #4d6bfe)', opacity: 0.45 } }), t('legend.input')),
    React.createElement('span', { className: 'ud-legend-item' },
      React.createElement('span', { className: 'ud-legend-dot', style: { background: 'var(--dsw-alias-brand-primary, #4d6bfe)' } }), t('legend.output')),
    React.createElement('span', { className: 'ud-legend-item' },
      React.createElement('span', { className: 'ud-legend-dot', style: { background: 'var(--dsw-alias-state-warn-primary, #f9a825)' } }), t('legend.cumulative')))
  if (visible.length === 0 || maxTotal === 0) {
    return React.createElement('div', null, scaleButtons, React.createElement('p', { className: 'ud-empty' }, t('trend.empty')))
  }
  const W = 620
  const H = 190
  const LEFT = 46
  const RIGHT = 46
  const TOP = 14
  const BOTTOM = 30
  const plotW = W - LEFT - RIGHT
  const plotH = H - TOP - BOTTOM
  const yOf = value => TOP + (1 - value / maxTotal) * plotH
  const yOfCumulative = value => TOP + (1 - value / maxCumulative) * plotH
  const ticks = [0, 0.25, 0.5, 0.75, 1]
    .map(fraction => Math.round(maxTotal * fraction))
    .filter((value, index, array) => array.indexOf(value) === index)
  const cumulativeTicks = [0, 0.5, 1]
    .map(fraction => Math.round(maxCumulative * fraction))
    .filter((value, index, array) => array.indexOf(value) === index)
  const domainStart = windowStart === undefined ? visible[0].date : windowStart
  const domainEnd = windowStart === undefined ? visible[visible.length - 1].date : now
  const span = Math.max(domainEnd - domainStart, 86400000)
  const barW = Math.max(2, Math.min(20, Math.floor(plotW / visible.length * 0.6)))
  const xOf = point => LEFT + (point.date - domainStart) / span * plotW - barW / 2
  const xCenterOf = point => xOf(point) + barW / 2
  let cumulative = 0
  const linePoints = []
  for (const point of visible) {
    cumulative += totalTokensOf(point)
    linePoints.push([xCenterOf(point), yOfCumulative(cumulative)])
  }
  const firstX = linePoints[0][0]
  const lastX = linePoints[linePoints.length - 1][0]
  const areaPoints = [[firstX, TOP + plotH], ...linePoints, [lastX, TOP + plotH]]
    .map(point => point[0] + ',' + point[1]).join(' ')
  const labelEvery = Math.max(1, Math.ceil(visible.length / 6))
  const xLabels = visible.filter((point, index) => index % labelEvery === 0 || index === visible.length - 1)
  let running = 0
  const barGroups = visible.map((point) => {
    running += totalTokensOf(point)
    const input = inputTokensOf(point)
    const inputH = Math.max(1, Math.round(input / maxTotal * plotH))
    const outputH = Math.max(0, Math.round(point.outputTokens / maxTotal * plotH))
    const x = xOf(point)
    const totalH = inputH + outputH
    return React.createElement('g', { key: point.day },
      React.createElement('title', null, point.day + ' | ' + t('trend.tooltip', {
        input: formatTokens(input),
        output: formatTokens(point.outputTokens),
        cumulative: formatTokens(running),
      })),
      React.createElement('rect', { x, y: TOP + plotH - inputH, width: barW, height: inputH, rx: 1.5, fill: 'var(--dsw-alias-brand-primary, #4d6bfe)', opacity: 0.45 }),
      outputH > 0 ? React.createElement('rect', { x, y: TOP + plotH - totalH, width: barW, height: outputH, rx: 1.5, fill: 'var(--dsw-alias-brand-primary, #4d6bfe)' }) : null)
  })
  return React.createElement('div', null,
    scaleButtons,
    legend,
    React.createElement('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', style: { display: 'block', maxWidth: '100%' } },
      ticks.map(value => React.createElement('g', { key: 'l-' + value },
        React.createElement('line', {
          x1: LEFT, x2: LEFT + plotW, y1: yOf(value), y2: yOf(value),
          stroke: 'var(--dsw-alias-border-l1, #eee)', strokeDasharray: value === 0 ? '' : '3 3',
        }),
        React.createElement('text', { x: LEFT - 6, y: yOf(value) + 3, fill: 'var(--dsw-alias-label-secondary, #666)', fontSize: 9, textAnchor: 'end' }, formatTokens(value)))),
      cumulativeTicks.map(value => React.createElement('text', {
        key: 'r-' + value,
        x: LEFT + plotW + 6,
        y: yOfCumulative(value) + 3,
        fill: 'var(--dsw-alias-state-warn-primary, #f9a825)',
        fontSize: 9,
        textAnchor: 'start',
      }, formatTokens(value))),
      React.createElement('line', { x1: LEFT, x2: LEFT + plotW, y1: yOf(0), y2: yOf(0), stroke: 'var(--dsw-alias-border-l2, #ddd)' }),
      React.createElement('polygon', { points: areaPoints, fill: 'var(--dsw-alias-state-warn-primary, #f9a825)', opacity: 0.10 }),
      React.createElement('polyline', { points: linePoints.map(point => point.join(',')).join(' '), fill: 'none', stroke: 'var(--dsw-alias-state-warn-primary, #f9a825)', strokeWidth: 1.5 }),
      React.createElement('circle', { cx: lastX, cy: yOfCumulative(cumulativeTotal), r: 2.5, fill: 'var(--dsw-alias-state-warn-primary, #f9a825)' }),
      barGroups,
      xLabels.map((point, index) => React.createElement('text', {
        key: 'x-' + point.day,
        x: xCenterOf(point),
        y: H - 8,
        fill: 'var(--dsw-alias-label-secondary, #666)',
        fontSize: 9,
        textAnchor: index === 0 ? 'start' : index === xLabels.length - 1 ? 'end' : 'middle',
      }, timeLabel(point.date)))))
}

function DashboardAction(props) {
  const wide = props.wide
  const useSessions = props.useSessions
  const load = props.load
  const exportBackup = props.exportBackup
  const importBackup = props.importBackup
  const t = props.t

  const [open, setOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState(null)
  const [report, setReport] = React.useState(null)
  const [backup, setBackup] = React.useState(null)
  const [importText, setImportText] = React.useState('')
  const [importResult, setImportResult] = React.useState(null)
  const [importError, setImportError] = React.useState(null)

  const byId = useSessions ? useSessions(state => state.byId) : {}

  const refresh = () => {
    setLoading(true)
    setError(null)
    load().then(
      (value) => { setReport(value); setLoading(false) },
      (failure) => { setError(String(failure && failure.message ? failure.message : failure)); setLoading(false) },
    )
  }
  const openDialog = () => { setOpen(true); refresh() }
  const closeDialog = () => { setOpen(false) }
  const doExport = () => {
    setBackup(null)
    exportBackup().then(
      (value) => { setBackup(JSON.stringify(value && value.document ? value.document : value, null, 2)) },
      (failure) => { setError(String(failure && failure.message ? failure.message : failure)) },
    )
  }
  const doImport = () => {
    setImportResult(null)
    setImportError(null)
    let document
    try {
      document = JSON.parse(importText)
    } catch (failure) {
      setImportError(t('backup.parseFailed', { error: String(failure && failure.message ? failure.message : failure) }))
      return
    }
    importBackup(document).then(
      (value) => { setImportResult(value); refresh() },
      (failure) => { setImportError(String(failure && failure.message ? failure.message : failure)) },
    )
  }

  const trigger = React.createElement('button', {
    type: 'button',
    className: wide ? 'ud-trigger' : 'ud-trigger ud-rail',
    title: t('action.title'),
    onClick: openDialog,
  },
    React.createElement(Icon),
    wide ? React.createElement('span', null, t('action.label')) : null)

  if (!open) return trigger

  let body = null
  if (loading && report === null) {
    body = React.createElement('p', { className: 'ud-hint' }, t('status.loading'))
  } else if (error !== null && report === null) {
    body = React.createElement('div', null,
      React.createElement('p', { className: 'ud-error' }, t('error.load', { error })),
      React.createElement('button', { type: 'button', className: 'ud-btn', onClick: refresh }, t('action.retry')))
  } else if (report !== null) {
    const totals = report.totals
    const billedInput = totals.uncachedInputTokens + totals.cacheReadTokens + totals.cacheWriteTokens
    const cacheHit = billedInput === 0 ? null : Math.round(totals.cacheReadTokens / billedInput * 100)
    const cards = [
      { key: 'total', label: t('card.total'), value: formatTokens(billedInput + totals.outputTokens) },
      { key: 'input', label: t('card.input'), value: formatTokens(billedInput) },
      { key: 'output', label: t('card.output'), value: formatTokens(totals.outputTokens) },
    ]
    if (cacheHit !== null) cards.push({ key: 'hit', label: t('card.cacheHit'), value: cacheHit + '%' })
    if (totals.cacheReadTokens > 0) cards.push({ key: 'read', label: t('card.cacheRead'), value: formatTokens(totals.cacheReadTokens) })
    if (totals.cacheWriteTokens > 0) cards.push({ key: 'write', label: t('card.cacheWrite'), value: formatTokens(totals.cacheWriteTokens) })
    if (totals.sessions > 0) cards.push({ key: 'sessions', label: t('card.sessions'), value: String(totals.sessions) })
    if (totals.turns > 0) cards.push({ key: 'turns', label: t('card.turns'), value: String(totals.turns) })
    if (totals.steps > 0) cards.push({ key: 'steps', label: t('card.steps'), value: String(totals.steps) })
    if (totals.llmMs > 0) cards.push({ key: 'llm', label: t('card.llmTime'), value: formatDuration(totals.llmMs) })
    if (totals.toolMs > 0) cards.push({ key: 'tool', label: t('card.toolTime'), value: formatDuration(totals.toolMs) })
    if (totals.decodeMs > 0) cards.push({ key: 'throughput', label: t('card.throughput'), value: formatTokens(Math.round(totals.decodeTokens / (totals.decodeMs / 1000))) + '/s' })

    const sessionTitle = (row) => {
      const summary = byId[row.sessionId]
      if (summary !== undefined && summary.displayTitle) return summary.displayTitle
      return String(row.sessionId).slice(0, 8)
    }

    body = React.createElement('div', null,
      React.createElement('p', { className: 'ud-hint' }, t('hint.coverage', { count: totals.sessions })),
      React.createElement('div', { className: 'ud-cards' },
        cards.map(card => React.createElement('div', { key: card.key, className: 'ud-card' },
          React.createElement('div', { className: 'ud-card-label' }, card.label),
          React.createElement('div', { className: 'ud-card-value' }, card.value)))),
      report.days.length > 0
        ? React.createElement('div', null,
          React.createElement('h3', { className: 'ud-section-title' }, t('section.trend')),
          React.createElement(TrendChart, { days: report.days, now: Date.now(), t }))
        : null,
      report.models.length > 0
        ? React.createElement('div', null,
          React.createElement('h3', { className: 'ud-section-title' }, t('section.models')),
          React.createElement('div', { className: 'ud-table-wrap' },
            React.createElement('table', { className: 'ud-table' },
              React.createElement('thead', null,
                React.createElement('tr', null,
                  React.createElement('th', null, t('table.model')),
                  React.createElement('th', null, t('table.sessions')),
                  React.createElement('th', null, t('table.input')),
                  React.createElement('th', null, t('table.output')),
                  React.createElement('th', null, t('table.total')))),
              React.createElement('tbody', null,
                report.models.map(row => React.createElement('tr', { key: row.model },
                  React.createElement('td', null, row.model === '' ? t('model.unknown') : row.model),
                  React.createElement('td', null, String(row.sessions)),
                  React.createElement('td', null, formatTokens(inputTokensOf(row))),
                  React.createElement('td', null, formatTokens(row.outputTokens)),
                  React.createElement('td', null, formatTokens(totalTokensOf(row)))))))))
        : null,
      report.sessions.length > 0
        ? React.createElement('div', null,
          React.createElement('h3', { className: 'ud-section-title' }, t('section.sessions')),
          React.createElement('div', { className: 'ud-table-wrap' },
            React.createElement('table', { className: 'ud-table' },
              React.createElement('thead', null,
                React.createElement('tr', null,
                  React.createElement('th', null, t('table.session')),
                  React.createElement('th', null, t('table.model')),
                  React.createElement('th', null, t('table.turnsSteps')),
                  React.createElement('th', null, t('table.input')),
                  React.createElement('th', null, t('table.output')),
                  React.createElement('th', null, t('table.total')))),
              React.createElement('tbody', null,
                report.sessions.map(row => React.createElement('tr', { key: row.sessionId },
                  React.createElement('td', null,
                    sessionTitle(row),
                    row.origin === 'subagent' ? React.createElement('span', { className: 'ud-badge' }, t('badge.subagent')) : null),
                  React.createElement('td', null, row.model || t('model.none')),
                  React.createElement('td', null, row.turns + ' / ' + row.steps),
                  React.createElement('td', null, formatTokens(inputTokensOf(row))),
                  React.createElement('td', null, formatTokens(row.outputTokens)),
                  React.createElement('td', null, formatTokens(totalTokensOf(row)))))))))
        : null,
      React.createElement('h3', { className: 'ud-section-title' }, t('section.backup')),
      React.createElement('p', { className: 'ud-hint' }, t('backup.hint')),
      React.createElement('button', { type: 'button', className: 'ud-btn', onClick: doExport }, t('backup.export')),
      React.createElement('button', { type: 'button', className: 'ud-btn', onClick: refresh }, t('action.refresh')),
      backup !== null
        ? React.createElement('div', null,
          React.createElement('p', { className: 'ud-hint' }, t('backup.copyHint')),
          React.createElement('textarea', { className: 'ud-textarea', readOnly: true, value: backup }))
        : null,
      React.createElement('p', { className: 'ud-hint', style: { marginTop: 10 } }, t('backup.importHint')),
      React.createElement('textarea', {
        className: 'ud-textarea',
        value: importText,
        placeholder: t('backup.placeholder'),
        onChange: event => { setImportText(event.target.value) },
      }),
      React.createElement('div', null,
        React.createElement('button', { type: 'button', className: 'ud-btn', onClick: doImport }, t('backup.import'))),
      importResult !== null
        ? React.createElement('p', { className: 'ud-ok' }, t('backup.imported', { imported: importResult.imported, skipped: importResult.skipped }))
        : null,
      importError !== null ? React.createElement('p', { className: 'ud-error' }, t('backup.importFailed', { error: importError })) : null)
  } else {
    body = React.createElement('p', { className: 'ud-empty' }, t('empty.noData'))
  }

  return React.createElement('div', null,
    trigger,
    React.createElement('div', { className: 'ud-backdrop', onClick: closeDialog },
      React.createElement('div', {
        className: 'ud-panel',
        onClick: event => { event.stopPropagation() },
      },
        React.createElement('div', { className: 'ud-head' },
          React.createElement('h2', { className: 'ud-title' }, t('dialog.title')),
          React.createElement('button', { type: 'button', className: 'ud-close', onClick: closeDialog, title: t('dialog.close') }, '\u00d7')),
        error !== null ? React.createElement('p', { className: 'ud-error' }, t('error.action', { error })) : null,
        body)))
}

const LOCALE_NS = 'usage-dashboard'

const zh = {
  'action.label': '用量',
  'action.title': '用量仪表盘',
  'action.retry': '重试',
  'action.refresh': '刷新',
  'dialog.title': '用量仪表盘',
  'dialog.close': '关闭',
  'status.loading': '加载中…',
  'error.load': '加载失败：{error}',
  'error.action': '操作失败：{error}',
  'card.total': '总 Token',
  'card.input': '输入',
  'card.output': '输出',
  'card.cacheHit': '缓存命中率',
  'card.cacheRead': '缓存读',
  'card.cacheWrite': '缓存写',
  'card.sessions': '会话数',
  'card.turns': '轮次',
  'card.steps': '步数',
  'card.llmTime': 'LLM 耗时',
  'card.toolTime': '工具耗时',
  'card.throughput': '解码吞吐',
  'hint.coverage': '统计覆盖 {count} 个会话（含子代理），与是否展开无关；删除会话不会使数字减少。',
  'section.trend': '用量趋势（按天）',
  'section.models': '模型用量（含子代理所用模型）',
  'section.sessions': '会话明细',
  'section.backup': '备份与迁移',
  'trend.week': '近 7 天',
  'trend.month': '近 30 天',
  'trend.all': '全部',
  'trend.empty': '该时间范围内暂无用量',
  'trend.tooltip': '输入 {input} · 输出 {output} · 累计 {cumulative}',
  'legend.input': '输入',
  'legend.output': '输出',
  'legend.cumulative': '累计（右轴）',
  'table.model': '模型',
  'table.sessions': '会话数',
  'table.session': '会话',
  'table.turnsSteps': '轮次 / 步数',
  'table.input': '输入',
  'table.output': '输出',
  'table.total': '总 Token',
  'model.unknown': '（无模型记录）',
  'model.none': '—',
  'badge.subagent': '子代理',
  'backup.hint': '导出为 JSON 备份文件，可在新的 DeepSeek Harness 部署中导入；重复导入同一备份不会重复计数。',
  'backup.export': '导出备份',
  'backup.copyHint': '复制以下全部内容并保存为 .json 文件：',
  'backup.importHint': '导入备份：粘贴备份 JSON 后点击导入。仅同一 fold 版本的备份可合并，旧版本导出的记录会被跳过。',
  'backup.placeholder': '粘贴备份 JSON…',
  'backup.import': '导入备份',
  'backup.imported': '导入完成：新增或更新 {imported} 条记录，跳过 {skipped} 条。',
  'backup.importFailed': '导入失败：{error}',
  'backup.parseFailed': 'JSON 解析失败：{error}',
  'empty.noData': '暂无用量数据。',
}

const en = {
  'action.label': 'Usage',
  'action.title': 'Usage dashboard',
  'action.retry': 'Retry',
  'action.refresh': 'Refresh',
  'dialog.title': 'Usage dashboard',
  'dialog.close': 'Close',
  'status.loading': 'Loading\u2026',
  'error.load': 'Load failed: {error}',
  'error.action': 'Request failed: {error}',
  'card.total': 'Total tokens',
  'card.input': 'Input',
  'card.output': 'Output',
  'card.cacheHit': 'Cache hit rate',
  'card.cacheRead': 'Cache read',
  'card.cacheWrite': 'Cache write',
  'card.sessions': 'Sessions',
  'card.turns': 'Turns',
  'card.steps': 'Steps',
  'card.llmTime': 'LLM time',
  'card.toolTime': 'Tool time',
  'card.throughput': 'Decode throughput',
  'hint.coverage': 'Covers {count} sessions, subagents included, whether or not they were opened; deleting a conversation never lowers these totals.',
  'section.trend': 'Usage trend (per day)',
  'section.models': 'Model usage (includes subagent models)',
  'section.sessions': 'Sessions',
  'section.backup': 'Backup and migration',
  'trend.week': 'Last 7 days',
  'trend.month': 'Last 30 days',
  'trend.all': 'All',
  'trend.empty': 'No usage in this window',
  'trend.tooltip': 'input {input} \u00b7 output {output} \u00b7 cumulative {cumulative}',
  'legend.input': 'Input',
  'legend.output': 'Output',
  'legend.cumulative': 'Cumulative (right axis)',
  'table.model': 'Model',
  'table.sessions': 'Sessions',
  'table.session': 'Session',
  'table.turnsSteps': 'Turns / steps',
  'table.input': 'Input',
  'table.output': 'Output',
  'table.total': 'Total tokens',
  'model.unknown': '(no model recorded)',
  'model.none': '\u2014',
  'badge.subagent': 'subagent',
  'backup.hint': 'Export the ledger as one JSON backup and import it into another DeepSeek Harness deployment; importing the same backup twice never double counts.',
  'backup.export': 'Export backup',
  'backup.copyHint': 'Copy all of the following into a .json file:',
  'backup.importHint': 'Import: paste a backup JSON below, then import. Only backups from the same fold version merge; records from an older export are skipped.',
  'backup.placeholder': 'Paste a backup JSON\u2026',
  'backup.import': 'Import backup',
  'backup.imported': 'Imported: {imported} records written or updated, {skipped} skipped.',
  'backup.importFailed': 'Import failed: {error}',
  'backup.parseFailed': 'Invalid JSON: {error}',
  'empty.noData': 'No usage recorded yet.',
}

export const name = 'usage-dashboard-client'
export const inject = ['slots', 'locale']

export function apply(ctx) {
  const slots = ctx.get('slots')
  if (slots === undefined) {
    console.error('[usage-dashboard] slots service is absent; the sidebar action is disabled')
    return
  }
  const locale = ctx.get('locale')
  if (locale !== undefined) {
    ctx.effect(() => locale.register(LOCALE_NS, { zh, en }), 'usage-dashboard: dictionaries')
  }
  ctx.effect(() => {
    const tag = document.createElement('style')
    tag.dataset.plugin = 'dsh-usage-dashboard'
    tag.dataset.pluginCss = 'dsh-usage-dashboard'
    tag.textContent = CSS
    document.head.appendChild(tag)
    return () => { if (tag.isConnected) tag.remove() }
  }, 'usage-dashboard: styles')
  slots.inject('sidebar.footer.action', () => slots.register({
    name: 'sidebar.footer.action',
    id: 'usage-dashboard',
    order: 0,
    locale: LOCALE_NS,
    inject: () => ({
      load: () => apiFetch('/usage-dashboard/report'),
      exportBackup: () => apiFetch('/usage-dashboard/export'),
      importBackup: (document) => apiFetch('/usage-dashboard/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ document }),
      }),
    }),
  }, DashboardAction))
}

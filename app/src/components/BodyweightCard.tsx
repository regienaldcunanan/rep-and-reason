import { useCallback, useEffect, useState } from 'react'
import type { WeightLog } from '../db/db'
import { getProfile } from '../db/profile'
import { dayKey } from '../lib/dates'
import { LB, toDisplay, type Unit } from '../lib/units'
import { allWeights, logWeight, removeWeight, trendSeries, weeklyRate } from '../lib/weight'

type Range = 30 | 90 | 0
const RANGES: [Range, string][] = [[30, '30 days'], [90, '90 days'], [0, 'All']]
const MIN_KG = 20, MAX_KG = 400
const r1 = (x: number) => Math.round(x * 10) / 10
const short = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })

export default function BodyweightCard({ unit }: { unit: Unit }) {
  const [entries, setEntries] = useState<WeightLog[]>([])
  const [input, setInput] = useState('')
  const [range, setRange] = useState<Range>(30)
  const [error, setError] = useState('')
  const today = dayKey()

  const refresh = useCallback(async () => {
    const [e, p] = await Promise.all([allWeights(), getProfile()])
    setEntries(e)
    // Prefill with your latest reading, or your profile weight before the first weigh-in.
    const last = e.length ? e[e.length - 1].kg : p.weightKg ?? 80
    setInput(String(r1(toDisplay(last, unit))))
  }, [unit])
  useEffect(() => { refresh() }, [refresh])

  const show = (kg: number) => r1(toDisplay(kg, unit))
  const loggedToday = entries.find(e => e.date === today)

  async function log() {
    const v = Number(input)
    const kg = unit === 'lb' ? v * LB : v
    if (!Number.isFinite(v) || kg < MIN_KG || kg > MAX_KG) return setError(`Enter a weight between ${show(MIN_KG)} and ${show(MAX_KG)} ${unit}.`)
    setError(''); await logWeight(kg); refresh()
  }
  const nudge = (d: number) => setInput(String(r1(Math.max(0, (Number(input) || 0) + d))))

  const series = trendSeries(entries)
  const latest = series[series.length - 1]
  const rate = weeklyRate(entries)
  const cutoff = range ? Date.now() - range * 864e5 : 0
  const pts = series.filter(p => new Date(`${p.date}T12:00:00`).getTime() >= cutoff)

  // Chart: x is real time, so gaps between weigh-ins show as gaps.
  const t = (d: string) => new Date(`${d}T12:00:00`).getTime()
  const vals = pts.flatMap(p => [toDisplay(p.kg, unit), toDisplay(p.avg, unit)])
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1
  const t0 = pts.length ? t(pts[0].date) : 0, tSpan = pts.length > 1 ? t(pts[pts.length - 1].date) - t0 : 1
  const x = (d: string) => 14 + (pts.length > 1 ? ((t(d) - t0) / tSpan) * 272 : 136)
  const y = (v: number) => 12 + (1 - (v - lo) / span) * 60

  return (
    <div className="card">
      <div className="row"><b>Bodyweight</b>
        {latest && <small>Trend {show(latest.avg)} {unit}</small>}</div>

      {latest ? (
        <>
          <small style={{ display: 'block', marginTop: 4 }}>
            {rate === null ? 'A few more weigh-ins over a week or more will show your weekly trend.'
              : `${Math.abs(toDisplay(rate, unit)) < 0.05 ? 'Steady' : `${rate > 0 ? '+' : '−'}${r1(Math.abs(toDisplay(rate, unit)))} ${unit} per week`}, based on the last 3 weeks.`}
          </small>
          <div className="chips" style={{ margin: '10px 0 0' }}>
            {RANGES.map(([k, l]) => <button key={k} className={k === range ? 'on' : ''} onClick={() => setRange(k)}>{l}</button>)}
          </div>
          {pts.length > 0 ? (
            <>
              <svg viewBox="0 0 300 96" style={{ width: '100%', marginTop: 8 }} role="img" aria-label="Bodyweight chart">
                {pts.map(p => <circle key={`d${p.date}`} cx={x(p.date)} cy={y(toDisplay(p.kg, unit))} r="2.5" fill="var(--mute)" opacity=".7" />)}
                {pts.length > 1 && <polyline points={pts.map(p => `${x(p.date)},${y(toDisplay(p.avg, unit))}`).join(' ')} fill="none" stroke="var(--acc)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
                <circle cx={x(pts[pts.length - 1].date)} cy={y(toDisplay(pts[pts.length - 1].avg, unit))} r="4" fill="var(--acc)" />
                <text x="14" y="92" fontSize="9" fill="var(--mute)">{short(pts[0].date)}</text>
                <text x="286" y="92" fontSize="9" fill="var(--mute)" textAnchor="end">{short(pts[pts.length - 1].date)}</text>
              </svg>
              <div className="row"><small>Low {r1(lo)} {unit}</small><small>High {r1(hi)} {unit}</small></div>
              <small style={{ display: 'block', marginTop: 4 }}>Dots are weigh-ins. The line is the 7-day average.</small>
            </>
          ) : <small style={{ display: 'block', marginTop: 8 }}>No weigh-ins in this range.</small>}
        </>
      ) : <small style={{ display: 'block', marginTop: 4 }}>No weigh-ins yet. Log one below and the trend builds from there. Weigh at the same time each day for the cleanest line.</small>}

      <div className="row" style={{ marginTop: 14, gap: 8 }}>
        <div className="step" style={{ flex: 1 }}>
          <button aria-label="Less weight" onClick={() => nudge(-0.1)}>−</button>
          <input type="number" inputMode="decimal" step="0.1" aria-label={`Weight in ${unit}`} value={input}
            onChange={e => { setInput(e.target.value); setError('') }}
            style={{ width: 80, textAlign: 'center', background: 'transparent', color: 'var(--ink)', border: 0, font: 'inherit', fontWeight: 500 }} />
          <small>{unit}</small>
          <button aria-label="More weight" onClick={() => nudge(0.1)}>+</button>
        </div>
        <button className="btn" onClick={log}>{loggedToday ? 'Update today' : 'Log weight'}</button>
      </div>
      {error && <small role="alert" style={{ display: 'block', marginTop: 8, color: 'var(--clayk)' }}>{error}</small>}
      {loggedToday && !error && <small style={{ display: 'block', marginTop: 8 }}>Logged today: {show(loggedToday.kg)} {unit}</small>}

      {entries.length > 0 && (
        <div style={{ marginTop: 10 }}>
          {[...entries].reverse().slice(0, 5).map(e => (
            <div className="li row" key={e.id}>
              <span>{short(e.date)}</span><span>{show(e.kg)} {unit}</span>
              <button className="ghost" aria-label={`Remove weigh-in from ${short(e.date)}`} onClick={async () => { await removeWeight(e.id!); refresh() }}>Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import type { Profile } from '../db/db'
import { getProfile, saveProfile } from '../db/profile'
import { GOAL_RANGE, applyCheckin, daysUntilDue, evaluate, type Evaluation } from '../lib/checkin'
import { toDisplay } from '../lib/units'
import { allWeights, trendSeries } from '../lib/weight'

const n0 = (n: number) => n.toLocaleString('en-US')
const pctText = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(2)}%`
const rangeText = (r: [number, number]) => `${pctText(r[0])} to ${pctText(r[1])}`

/** Qualitative wording for people who hide calorie numbers. */
const size = (d: number) => `${Math.abs(d) >= 200 ? 'moderate' : 'small'} ${d > 0 ? 'increase' : 'decrease'}`

/**
 * Weekly check-in: compares the weight trend with the goal and offers a small calorie change.
 * 'home' shows only when a change is due; 'profile' always shows the current status.
 */
export default function CheckinPanel({ mode, onChanged }: { mode: 'home' | 'profile'; onChanged?: () => void }) {
  const [state, setState] = useState<{ p: Profile; ev: Evaluation; wait: number; unitLine: string } | null>(null)

  const load = async () => {
    const [p, entries] = await Promise.all([getProfile(), allWeights()])
    const ev = evaluate(p, entries)
    const series = trendSeries(entries)
    const last = series[series.length - 1]
    const kgPerWeek = ev.status === 'no-data' || !last ? 0 : (ev.pct / 100) * last.avg
    const shown = Math.round(toDisplay(Math.abs(kgPerWeek), p.units) * 10) / 10
    setState({ p, ev, wait: daysUntilDue(p), unitLine: `${kgPerWeek < 0 ? '−' : '+'}${shown} ${p.units} per week` })
  }
  useEffect(() => { load() }, [])
  if (!state) return null
  const { p, ev, wait, unitLine } = state

  const choose = async (applied: boolean) => {
    if (ev.status !== 'adjust') return
    await saveProfile(applyCheckin(p, ev, applied))
    await load(); onChanged?.()
  }

  if (mode === 'home') {
    if (ev.status !== 'adjust' || wait > 0) return null
    const hide = p.hideCalories
    return (
      <div className="card" style={{ marginTop: 10 }}>
        <b>Weekly check-in</b>
        <p style={{ margin: '3px 0 4px' }}>
          {hide
            ? `Your weight trend is outside the usual range for "${p.goal}". A ${size(ev.delta)} in daily calories would help.`
            : `A ${ev.delta > 0 ? '+' : '−'}${Math.abs(ev.delta)} kcal change would help: ${n0(ev.from)} → ${n0(ev.to)} a day.`}
        </p>
        <small>
          Why: your trend is {unitLine} ({pctText(ev.pct)} of bodyweight), and {p.goal.toLowerCase()} usually sits at {rangeText(ev.range)}.
          It moves half the gap, since the trend lags behind any change.
        </small>
        <div className="row" style={{ marginTop: 10, gap: 8 }}>
          <button className="btn" style={{ flex: 1, padding: 10 }} onClick={() => choose(true)}>Apply</button>
          <button className="ghost" style={{ padding: 10 }} onClick={() => choose(false)}>Keep current</button>
        </div>
      </div>
    )
  }

  let line: string
  if (ev.status === 'no-data') line = ev.why
  else if (ev.status === 'on-track') line = `On track: ${unitLine} (${pctText(ev.pct)}), inside ${rangeText(GOAL_RANGE[p.goal])} for ${p.goal.toLowerCase()}.`
  else if (ev.status === 'limit') line = `Slightly outside the range (${pctText(ev.pct)}), but no useful change is available: the calories are already near the minimum, or the gap is too small.`
  else line = wait > 0 ? `A change is suggested, but your next check-in is in ${wait} day${wait === 1 ? '' : 's'}.` : 'A change is suggested. See the card on Home.'

  return (
    <div className="card">
      <p style={{ margin: 0 }}>{line}</p>
      {(p.checkins ?? []).length > 0 && (
        <div style={{ marginTop: 10 }}>
          <small>Recent check-ins</small>
          {(p.checkins ?? []).slice(0, 4).map(c => (
            <div key={c.date} className="li row">
              <span>{new Date(c.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
              <small>{c.applied ? (p.hideCalories ? `Applied: ${size(c.delta)}` : `Applied ${c.delta > 0 ? '+' : '−'}${Math.abs(c.delta)} kcal`) : 'Kept current'}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

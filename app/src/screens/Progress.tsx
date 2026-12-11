import History from '../components/History'
import MeasurementsCard from '../components/MeasurementsCard'
import { setDeloadThisWeek, weekKeyOf } from '../lib/deload'
import { useEffect, useState, type ReactNode } from 'react'
import BodyweightCard from '../components/BodyweightCard'
import { db } from '../db/db'
import { resolveActive } from '../lib/activeProgram'
import { loadStats, type Lift, type Stats } from '../lib/stats'
import { fmtWeight, getUnit, toDisplay } from '../lib/units'

type Metric = 'e1rm' | 'top' | 'volume'
const METRICS: [Metric, string][] = [['e1rm', 'Est. 1RM'], ['top', 'Top weight'], ['volume', 'Volume']]
const LO = 10, HI = 20, MAX = 24 // weekly hard-set target range and bar scale
const short = (iso: string) => new Date(iso).toLocaleDateString('en', { month: 'short', day: 'numeric' })

function Chart({ lift, metric, unit }: { lift: Lift; metric: Metric; unit: 'lb' | 'kg' }) {
  const pts = lift.sessions.slice(-12)
  const vals = pts.map(s => toDisplay(s[metric], unit))
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const span = hi - lo || 1
  const x = (i: number) => 14 + (pts.length === 1 ? 136 : (i / (pts.length - 1)) * 272)
  const y = (v: number) => 14 + (1 - (v - lo) / span) * 62
  const line = vals.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const area = `${x(0)},84 ${line} ${x(vals.length - 1)},84`
  const fmt = (v: number) => (metric === 'volume' ? Math.round(v).toLocaleString() : String(Math.round(v * 2) / 2))
  return (
    <>
      <svg viewBox="0 0 300 100" style={{ width: '100%', marginTop: 8 }} role="img" aria-label={`${lift.exercise.name} ${metric} chart`}>
        <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--acc)" stopOpacity=".28" /><stop offset="1" stopColor="var(--acc)" stopOpacity="0" /></linearGradient></defs>
        {pts.length > 1 && <polygon points={area} fill="url(#fill)" />}
        <polyline points={line} fill="none" stroke="var(--acc)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {vals.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === vals.length - 1 ? 4 : 2.5} fill="var(--acc)" />)}
        <text x="14" y="98" fontSize="9" fill="var(--mute)">{short(pts[0].date)}</text>
        <text x="286" y="98" fontSize="9" fill="var(--mute)" textAnchor="end">{short(pts[pts.length - 1].date)}</text>
      </svg>
      <div className="row"><small>Low {fmt(lo)}</small><small>Latest {fmt(vals[vals.length - 1])} · High {fmt(hi)}</small></div>
    </>
  )
}

export default function Progress({ seg }: { seg: ReactNode }) {
  const [unit] = useState(getUnit)
  const [stats, setStats] = useState<Stats | null>(null)
  const [planned, setPlanned] = useState<string[]>([])
  const [pick, setPick] = useState<number | null>(null)
  const [metric, setMetric] = useState<Metric>('e1rm')
  const [deload, setDeload] = useState(false)
  const reload = () => loadStats().then(setStats)

  useEffect(() => {
    loadStats().then(setStats)
    db.profile.get(1).then(pr => setDeload(!!pr?.deloadWeeks?.includes(weekKeyOf(new Date()))))
    Promise.all([db.programs.toArray(), db.exercises.toArray()]).then(([ps, exs]) => {
      const prog = resolveActive(ps), by = new Map(exs.map(e => [e.id!, e.muscle]))
      setPlanned([...new Set((prog?.days ?? []).flatMap(d => d.exercises.map(x => x.exerciseId !== undefined ? by.get(x.exerciseId) : x.muscle)).filter((m): m is string => !!m))])
    })
  }, [])

  if (!stats) return <><h1>Progress</h1>{seg}</>
  if (!stats.lifts.length) return (
    <><h1>Progress</h1>{seg}
      <BodyweightCard unit={unit} />
      <MeasurementsCard unit={unit} />
      <div className="card"><b>Nothing to chart yet</b><p className="mute" style={{ marginTop: 4 }}>Finish a workout and your PRs, charts and weekly sets show up here.</p></div></>
  )

  const lift = stats.lifts.find(l => l.exercise.id === pick) ?? stats.lifts[0]
  const plateaus = stats.lifts.filter(l => l.plateau).slice(0, 3)
  const muscles = [...new Set([...planned, ...stats.weekly.keys()])]
    .map(m => [m, stats.weekly.get(m) ?? 0] as const).sort((a, b) => a[1] - b[1])
  const under = muscles.filter(([, n]) => n < LO).length
  const w = (kg: number) => `${fmtWeight(kg, unit)} ${unit}`

  return (
    <>
      <h1>Progress</h1>
      {seg}

      {plateaus.map(l => (
        <div className="card" key={l.exercise.id} style={{ background: 'var(--clayl)', borderColor: 'var(--clay)' }}>
          <b>{l.exercise.name} has stalled</b>
          <p style={{ margin: '3px 0 4px' }}>Options: a deload week, a different rep range (for example 6–8 or 12–15), or a variation swap.</p>
          <small>Why: estimated 1RM hasn't beaten {fmtWeight(l.sessions[l.sessions.length - 4].e1rm, unit)} {unit} in the last 3 sessions.</small>
        </div>
      ))}

      <div className="card">
        <div className="row">
          <div className="col"><span>Deload week</span><small>{deload ? 'This week is a deload. Plateau checks and progress cues skip it.' : 'Mark a planned light week so it isn\'t read as a stall.'}</small></div>
          <button className={`sw ${deload ? 'on' : ''}`} aria-label="Deload week" onClick={async () => { await setDeloadThisWeek(!deload); setDeload(!deload); reload() }} />
        </div>
      </div>

      <div className="card">
        <div className="row"><b>{lift.exercise.name}</b><small>{lift.sessions.length} session{lift.sessions.length === 1 ? '' : 's'}</small></div>
        <div className="chips" style={{ margin: '10px 0 0' }}>
          {METRICS.map(([k, l]) => <button key={k} className={k === metric ? 'on' : ''} onClick={() => setMetric(k)}>{l}</button>)}
        </div>
        <Chart lift={lift} metric={metric} unit={unit} />
        {lift.sessions.length < 2 && <small style={{ display: 'block', marginTop: 6 }}>One session so far. The trend appears after the next one.</small>}
      </div>
      <div className="chips">
        {stats.lifts.map(l => <button key={l.exercise.id} className={l.exercise.id === lift.exercise.id ? 'on' : ''} onClick={() => setPick(l.exercise.id!)}>{l.exercise.name}</button>)}
      </div>

      <h2>Personal records</h2>
      <div className="card">
        {stats.lifts.map(l => (
          <div className="li row" key={l.exercise.id}>
            <div className="col">
              <span>{l.exercise.name}</span>
              <small>Heaviest {w(l.heaviest.w)} × {l.heaviest.r}</small>
              <small>Most reps {l.mostReps.r} at {w(l.mostReps.w)}</small>
            </div>
            <b>{fmtWeight(l.bestE1rm, unit)} <small>{unit} e1RM</small></b>
          </div>
        ))}
      </div>

      <h2>Hard sets this week</h2>
      <div className="card">
        <small>The shaded band is the {LO}–{HI} set target range. Drop sets aren't counted.</small>
        {muscles.map(([m, n]) => (
          <div className="m" key={m}>
            <div className="row"><span>{m}</span><small>{n} sets{n < LO ? ', a bit under' : n > HI ? ', above range' : ''}</small></div>
            <div className="bar">
              <u style={{ left: `${(LO / MAX) * 100}%`, width: `${((HI - LO) / MAX) * 100}%` }} />
              <i style={{ width: `${(n / MAX) * 100}%`, ...(n < LO || n > HI ? { background: 'var(--clay)' } : {}) }} />
            </div>
          </div>
        ))}
        {under > 0 && <small style={{ display: 'block', marginTop: 12 }}>Week still in progress, so low counts early in the week are normal.</small>}
      </div>

      <History unit={unit} onChanged={reload} />

      <h2>Body</h2>
      <BodyweightCard unit={unit} />
      <MeasurementsCard unit={unit} />
    </>
  )
}

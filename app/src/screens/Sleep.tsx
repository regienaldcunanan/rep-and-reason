import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { SleepLog } from '../db/db'
import DayNav from '../components/DayNav'
import { dayKey, dayLabel, shiftDay } from '../lib/dates'
import { bedtimeSpread, daysBack, hm, lastWeek, saveSleep, sleepFor, sleepHours } from '../lib/sleep'

const DEFAULTS = { bed: '23:00', wake: '07:00' }

function Dots({ label, hint, value, onChange }: { label: string; hint?: string; value?: number; onChange: (v: number) => void }) {
  return (
    <div style={{ marginTop: 16 }}>
      <small>{label}{hint ? ` (${hint})` : ''}</small>
      <div className="dots" style={{ marginTop: 6 }}>
        {[1, 2, 3, 4, 5].map(i => (
          <button key={i} className={value && i <= value ? 'on' : ''} aria-label={`${label} ${i}`} onClick={() => onChange(i)}>{i}</button>
        ))}
      </div>
    </div>
  )
}

export default function Sleep({ seg }: { seg: ReactNode }) {
  const today = dayKey()
  const [day, setDay] = useState(today) // the morning being logged
  const [log, setLog] = useState<SleepLog | null>(null) // saved entry for last night
  const [draft, setDraft] = useState<SleepLog>({ date: today, ...DEFAULTS })
  const [week, setWeek] = useState<SleepLog[]>([])
  const [ready, setReady] = useState(false)

  const refresh = useCallback(async () => {
    const [mine, w] = await Promise.all([sleepFor(day), lastWeek(day)])
    const recent = [...w].sort((a, b) => b.date.localeCompare(a.date))[0]
    setLog(mine ?? null)
    // Not logged yet: start from your most recent times, since bedtimes tend to repeat.
    setDraft(mine ?? { date: day, bed: recent?.bed ?? DEFAULTS.bed, wake: recent?.wake ?? DEFAULTS.wake })
    setWeek(w); setReady(true)
  }, [day])
  useEffect(() => { refresh() }, [refresh])

  /** Edit the draft; once last night is logged, every change saves straight away. */
  const edit = async (patch: Partial<SleepLog>) => {
    const next = { ...draft, ...patch }
    setDraft(next)
    if (log) { const saved = await saveSleep({ ...log, ...next, id: log.id }); setLog(saved); setWeek(await lastWeek(day)) }
  }
  const logIt = async () => { await saveSleep({ ...draft }); refresh() }

  if (!ready) return <><h1>Sleep</h1>{seg}</>

  const hours = sleepHours(draft.bed, draft.wake)
  const byDate = new Map(week.map(w => [w.date, w]))
  const days = [...Array(7)].map((_, i) => { const key = shiftDay(day, i - 6); return { d: new Date(key + 'T12:00:00'), key, log: byDate.get(key) } })
  const logged = days.filter(x => x.log)
  const avg = logged.length ? logged.reduce((a, x) => a + sleepHours(x.log!.bed, x.log!.wake), 0) / logged.length : 0
  const spread = bedtimeSpread(logged.map(x => x.log!))
  const consistency = spread === null ? null : spread <= 30 ? 'Very consistent' : spread <= 60 ? 'Fairly consistent' : 'Irregular'

  return (
    <>
      <h1>Sleep</h1>
      {seg}
      <DayNav day={day} onChange={setDay} />
      <div className="card">
        <div className="row">
          <label className="col"><small>Bedtime</small><input type="time" value={draft.bed} onChange={e => e.target.value && edit({ bed: e.target.value })} /></label>
          <label className="col"><small>Wake time</small><input type="time" value={draft.wake} onChange={e => e.target.value && edit({ wake: e.target.value })} /></label>
          <div className="col" style={{ textAlign: 'right' }}><small>Total</small><b>{hm(hours)}</b></div>
        </div>
        {!log && (
          <div className="row" style={{ marginTop: 14 }}>
            <small>{day === today ? "Last night isn't logged yet." : `${dayLabel(day)} isn't logged yet.`}</small>
            <button className="btn" onClick={logIt}>Log sleep</button>
          </div>
        )}
        <Dots label="How did it feel?" value={draft.quality} onChange={v => edit({ quality: v })} />
        <Dots label="Soreness" hint="1 none, 5 very sore" value={draft.soreness} onChange={v => edit({ soreness: v })} />
        <Dots label="Energy" hint="1 drained, 5 great" value={draft.energy} onChange={v => edit({ energy: v })} />
        {!log && <small style={{ display: 'block', marginTop: 10 }}>Ratings are saved when you log sleep.</small>}
      </div>

      <div className="card">
        <div className="row"><b>7 days to {dayLabel(day).toLowerCase()}</b><small>{logged.length ? `Average ${hm(avg)}` : 'No entries yet'}</small></div>
        <div className="cols">
          {days.map((x, i) => (
            <div key={x.key}>
              <i style={{ height: x.log ? `${(sleepHours(x.log.bed, x.log.wake) / 9) * 100}%` : 4, ...(i === 6 ? { background: 'var(--acc)' } : {}), ...(x.log ? {} : { opacity: 0.25 }) }} />
              {x.d.toLocaleDateString('en', { weekday: 'narrow' })}
            </div>
          ))}
        </div>
        <small style={{ display: 'block', marginTop: 10 }}>
          {consistency ? `${consistency}: bedtime varies by about ${Math.round(spread!)} min.` : 'Log 3 nights to see how consistent your bedtime is.'}
        </small>
      </div>
    </>
  )
}

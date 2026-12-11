import { useCallback, useEffect, useState, type ReactNode } from 'react'
import DayNav from '../components/DayNav'
import Ring from '../components/Ring'
import { getProfile, saveProfile } from '../db/profile'
import { dayKey } from '../lib/dates'
import { DEFAULT_PRESETS, addWater, undoWater, waterFor, waterWeek } from '../lib/water'

const L = (ml: number, d = 2) => `${(ml / 1000).toFixed(d)} L`
const label = (ml: number) => (ml >= 1000 ? `${ml / 1000} L` : `${ml} ml`)

export default function Water({ seg }: { seg: ReactNode }) {
  const [day, setDay] = useState(dayKey())
  const [total, setTotal] = useState(0)
  const [count, setCount] = useState(0)
  const [goal, setGoal] = useState(2500)
  const [presets, setPresets] = useState(DEFAULT_PRESETS)
  const [week, setWeek] = useState<{ day: string; ml: number }[]>([])
  const [editing, setEditing] = useState(false)
  const [custom, setCustom] = useState('')

  const refresh = useCallback(async () => {
    const [w, p, wk] = await Promise.all([waterFor(day), getProfile(), waterWeek(day)])
    setTotal(w.total); setCount(w.count); setGoal(p.waterGoalMl); setPresets(p.waterPresets?.length ? p.waterPresets : DEFAULT_PRESETS); setWeek(wk)
  }, [day])
  useEffect(() => {
    refresh()
    const onShow = () => { if (!document.hidden) refresh() } // picks up a new day if the app was left open
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [refresh])

  const log = async (ml: number) => { if (ml > 0 && ml <= 5000) { await addWater(ml, day); refresh() } }
  const savePresets = async (next: number[]) => { setPresets(next); await saveProfile({ ...(await getProfile()), waterPresets: next }) }
  const reached = total >= goal
  const hit = week.filter(w => w.ml >= goal).length

  return (
    <>
      <h1>Water</h1>
      {seg}
      <DayNav day={day} onChange={setDay} />
      <div className="card" style={{ textAlign: 'center', padding: '22px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Ring p={total / goal} color="var(--blue)">
            <b>{L(total)}</b><small>of {L(goal, 1)}</small>
          </Ring>
        </div>
        <small style={{ display: 'block', marginTop: 12 }}>{reached ? 'Goal reached' : `${L(goal - total)} to go`}</small>
        <div className="g2" style={{ marginTop: 16, gridTemplateColumns: `repeat(${Math.min(presets.length, 2)}, 1fr)` }}>
          {presets.map(ml => <button key={ml} className="btn" onClick={() => log(ml)}>{ml === 250 ? 'Cup' : ml === 500 ? 'Bottle' : 'Add'}, {label(ml)}</button>)}
        </div>
        <div className="row" style={{ marginTop: 12, gap: 8 }}>
          <input className="txt" style={{ flex: 1, minWidth: 0 }} type="number" inputMode="numeric" aria-label="Custom amount in ml" placeholder="Other amount (ml)" value={custom} onChange={e => setCustom(e.target.value)} />
          <button className="ghost" disabled={!Number(custom)} onClick={() => { log(Number(custom)); setCustom('') }}>Add</button>
        </div>
        <div className="row" style={{ marginTop: 10, justifyContent: 'center' }}>
          <button className="ghost" disabled={!count} onClick={async () => { await undoWater(day); refresh() }}>Undo last</button>
          <button className="ghost" onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit sizes'}</button>
        </div>
        {editing && (
          <div style={{ marginTop: 10, textAlign: 'left' }}>
            {presets.map((ml, i) => (
              <div className="li row" key={i}>
                <span>Button {i + 1}</span>
                <div className="step">
                  <button aria-label={`Smaller button ${i + 1}`} onClick={() => savePresets(presets.map((x, k) => (k === i ? Math.max(50, x - 50) : x)))}>−</button>
                  <span style={{ minWidth: 64 }}>{label(ml)}</span>
                  <button aria-label={`Larger button ${i + 1}`} onClick={() => savePresets(presets.map((x, k) => (k === i ? Math.min(2000, x + 50) : x)))}>+</button>
                </div>
                {presets.length > 1 && <button className="ghost" aria-label={`Remove button ${i + 1}`} onClick={() => savePresets(presets.filter((_, k) => k !== i))}>✕</button>}
              </div>
            ))}
            {presets.length < 3 && <button className="ghost" style={{ marginTop: 8 }} onClick={() => savePresets([...presets, 330])}>Add a size</button>}
          </div>
        )}
      </div>

      <div className="card">
        <div className="row"><b>Past 7 days</b><small>Goal reached on {hit} of 7</small></div>
        <div className="cols">
          {week.map((w, i) => (
            <div key={w.day}>
              <i style={{ height: w.ml ? `${Math.min(100, (w.ml / (goal * 1.25)) * 100)}%` : 4, background: w.ml >= goal ? undefined : 'var(--blue)', ...(i === 6 ? { outline: '1px solid var(--acc)' } : {}), ...(w.ml ? {} : { opacity: 0.25 }) }} />
              {new Date(`${w.day}T12:00:00`).toLocaleDateString('en', { weekday: 'narrow' })}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

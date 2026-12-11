import { useEffect, useState } from 'react'
import { db, type Exercise, type SetLog, type WorkoutLog } from '../db/db'
import { counts } from '../lib/progress'
import { fmtWeight, stepKg, type Unit } from '../lib/units'
import { effortLabel } from '../lib/workoutPrefs'

const LABEL: Record<SetLog['type'], string> = { work: 'Work', warmup: 'Warm-up', drop: 'Drop', failure: 'Failure' }
/** Change reps by d. A one-side set moves both sides, keeping reps as the weaker side. */
const reps = (s: SetLog, d: number): Partial<SetLog> => s.repsL !== undefined && s.repsR !== undefined
  ? { repsL: Math.max(0, s.repsL + d), repsR: Math.max(0, s.repsR + d), reps: Math.max(0, Math.min(s.repsL, s.repsR) + d) }
  : { reps: Math.max(0, s.reps + d) }
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

/** Past workouts. Fix a mistyped weight or rep count, remove a set, or delete a whole session. */
export default function History({ unit, onChanged }: { unit: Unit; onChanged: () => void }) {
  const [rows, setRows] = useState<{ w: WorkoutLog; sets: SetLog[] }[]>([])
  const [names, setNames] = useState(new Map<number, Exercise>())
  const [open, setOpen] = useState<number | null>(null)
  const [confirm, setConfirm] = useState<number | null>(null)
  const [limit, setLimit] = useState(8)
  const step = stepKg(unit)

  const load = async () => {
    const [ws, sets, exs] = await Promise.all([db.workouts.toArray(), db.sets.toArray(), db.exercises.toArray()])
    const by = new Map<number, SetLog[]>()
    for (const s of sets) by.set(s.workoutId, [...(by.get(s.workoutId) ?? []), s])
    setRows(ws.sort((a, b) => b.date.localeCompare(a.date) || b.id! - a.id!).map(w => ({ w, sets: (by.get(w.id!) ?? []).sort((a, b) => a.id! - b.id!) })))
    setNames(new Map(exs.map(e => [e.id!, e])))
  }
  useEffect(() => { load() }, [])
  const changed = async () => { await load(); onChanged() }

  const patch = async (s: SetLog, p: Partial<SetLog>) => { await db.sets.update(s.id!, p); await changed() }
  const removeSet = async (s: SetLog) => { await db.sets.delete(s.id!); await changed() }
  const removeWorkout = async (id: number) => {
    await db.transaction('rw', db.sets, db.workouts, async () => { await db.sets.where('workoutId').equals(id).delete(); await db.workouts.delete(id) })
    setOpen(null); setConfirm(null); await changed()
  }

  if (!rows.length) return null
  return (
    <>
      <h2>Workout history</h2>
      <div className="card">
        {rows.slice(0, limit).map(({ w, sets }) => {
          const isOpen = open === w.id
          const vol = sets.filter(s => counts(s.type)).reduce((a, s) => a + s.weightKg * s.reps, 0)
          const groups = [...new Set(sets.map(s => s.exerciseId))]
          return (
            <div className="li" key={w.id}>
              <button className="row pick" style={{ width: '100%' }} aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : w.id!); setConfirm(null) }}>
                <div className="col" style={{ textAlign: 'left' }}><span>{w.dayName ?? 'Workout'}</span><small>{dayLabel(w.date)}</small></div>
                <small>{sets.length} sets · {fmtWeight(vol, unit)} {unit}</small>
              </button>
              {isOpen && (
                <div style={{ marginTop: 8 }}>
                  {groups.map(id => (
                    <div key={id} style={{ marginBottom: 10 }}>
                      <b>{names.get(id)?.name ?? 'Removed exercise'}</b>
                      {(() => { const n = sets.find(s => s.exerciseId === id && s.note)?.note; return n && <small className="note"><b>Note</b> {n}</small> })()}
                      {sets.filter(s => s.exerciseId === id).map(s => (
                        <div className="row" key={s.id} style={{ margin: '6px 0' }}>
                          <small style={{ minWidth: 54 }}>{LABEL[s.type]}{s.repsL !== undefined ? ` · L${s.repsL} R${s.repsR}` : ''}{effortLabel(s) ? ` · ${effortLabel(s)}` : ''}</small>
                          <div className="step">
                            <button aria-label="Less weight" onClick={() => patch(s, { weightKg: Math.max(0, s.weightKg - step) })}>−</button>
                            <span>{fmtWeight(s.weightKg, unit)} {unit}</span>
                            <button aria-label="More weight" onClick={() => patch(s, { weightKg: s.weightKg + step })}>+</button>
                          </div>
                          <div className="step">
                            <button aria-label="Fewer reps" onClick={() => patch(s, reps(s, -1))}>−</button>
                            <span>{s.reps}</span>
                            <button aria-label="More reps" onClick={() => patch(s, reps(s, 1))}>+</button>
                          </div>
                          <button className="ghost" aria-label="Remove set" onClick={() => removeSet(s)}>✕</button>
                        </div>
                      ))}
                    </div>
                  ))}
                  {confirm === w.id
                    ? <button className="ghost" onClick={() => removeWorkout(w.id!)}>Confirm delete workout</button>
                    : <button className="ghost" onClick={() => setConfirm(w.id!)}>Delete workout</button>}
                </div>
              )}
            </div>
          )
        })}
        {rows.length > limit && <button className="ghost" style={{ marginTop: 8 }} onClick={() => setLimit(limit + 8)}>Show more</button>}
      </div>
    </>
  )
}

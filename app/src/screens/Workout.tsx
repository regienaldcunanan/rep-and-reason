import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { db, type Exercise, type Program, type SetLog, type SetType, type Slot } from '../db/db'
import { defaultSlot } from '../lib/templates'
import { isDeload, weekKeyOf } from '../lib/deload'
import ExerciseForm from '../components/ExerciseForm'
import { addExercise } from '../lib/exercises'
import { counts, cueFor, e1rm } from '../lib/progress'
import { DAY_KEY, resolveActive } from '../lib/activeProgram'
import { fmtWeight, getUnit, stepKg, stepLabel } from '../lib/units'

interface DSet { w: number; r: number; t: SetType; d: boolean; rir?: number }
interface DEx {
  exerciseId: number; name: string; muscle: string
  repLo: number; repHi: number; restSec: number
  last: { w: number; r: number[] } | null
  prev: number[] // e1RM of earlier sessions, oldest first
  sets: DSet[]
}
interface Draft { programId: number; dayName: string; dayIdx: number; ex: DEx[] }

const TYPES: SetType[] = ['work', 'warmup', 'drop', 'failure']
const TYPE_LABEL: Record<SetType, string> = { work: 'Work', warmup: 'Warm-up', drop: 'Drop', failure: 'Failure' }
const DRAFT_KEY = 'fitness.draft'
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Earlier sessions of one exercise, oldest first, each with its date so deload weeks can be told apart. */
async function sessionsFor(exerciseId: number): Promise<{ date: string; sets: SetLog[] }[]> {
  const rows = await db.sets.where('exerciseId').equals(exerciseId).sortBy('id')
  const by = new Map<number, SetLog[]>()
  for (const r of rows) by.set(r.workoutId, [...(by.get(r.workoutId) ?? []), r])
  const dates = new Map((await db.workouts.bulkGet([...by.keys()])).map(x => [x!.id!, x!.date]))
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([id, sets]) => ({ date: dates.get(id) ?? '', sets }))
}

async function buildEx(ex: Exercise, t: Omit<Slot, 'exerciseId'>, deloads?: string[]): Promise<DEx> {
  const sess = await sessionsFor(ex.id!)
  // deload sessions are lighter on purpose, so they don't count toward plateau detection or the last-time numbers
  const real = sess.filter(s => !isDeload(s.date, deloads))
  const prev = real.map(s => Math.max(0, ...s.sets.filter(x => counts(x.type)).map(x => e1rm(x.weightKg, x.reps))))
  const base = real.length ? real : sess
  const lastWork = base.length ? base[base.length - 1].sets.filter(x => x.type === 'work') : []
  const last = lastWork.length ? { w: lastWork[0].weightKg, r: lastWork.map(x => x.reps) } : null
  return {
    exerciseId: ex.id!, name: ex.name, muscle: ex.muscle,
    repLo: t.repLo, repHi: t.repHi, restSec: t.restSec, last, prev,
    sets: [
      // optional warm-up: half of last working weight, rounded to the plate step
      ...(t.warmup && last ? [{ w: Math.round((last.w * 0.5) / stepKg(getUnit())) * stepKg(getUnit()), r: 8, t: 'warmup' as SetType, d: false }] : []),
      ...Array.from({ length: t.sets }, (_, k) => ({
        w: last?.w ?? 0, r: last ? (last.r[k] ?? last.r[last.r.length - 1]) : t.repLo, t: 'work' as SetType, d: false,
      })),
    ],
  }
}

export default function Workout({ seg }: { seg: ReactNode }) {
  const [unit] = useState(getUnit)
  const [program, setProgram] = useState<Program | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [library, setLibrary] = useState<Exercise[]>([])
  const [dayIdx, setDayIdx] = useState(() => Number(localStorage.getItem(DAY_KEY) ?? 0))
  const [draft, setDraft] = useState<Draft | null>(() => {
    try { return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') } catch { return null }
  })
  const [rest, setRest] = useState(0)
  const [picker, setPicker] = useState<{ mode: 'add' | 'swap'; i: number; muscle: string } | null>(null)
  const [msg, setMsg] = useState('')
  const [creating, setCreating] = useState(false)
  const [deloads, setDeloads] = useState<string[]>([])
  const [rirFor, setRirFor] = useState<[number, number] | null>(null)
  const step = stepKg(unit)

  useEffect(() => {
    db.programs.toArray().then(ps => { setProgram(resolveActive(ps)); setLoaded(true) })
    db.exercises.toArray().then(setLibrary)
    db.profile.get(1).then(p => setDeloads(p?.deloadWeeks ?? []))
  }, [])
  useEffect(() => {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    else localStorage.removeItem(DRAFT_KEY)
  }, [draft])
  useEffect(() => {
    if (rest <= 0) return
    const id = setTimeout(() => { setRest(rest - 1); if (rest === 1) navigator.vibrate?.(200) }, 1000)
    return () => clearTimeout(id)
  }, [rest])
  useEffect(() => {
    if (!msg) return
    const id = setTimeout(() => setMsg(''), 2200)
    return () => clearTimeout(id)
  }, [msg])

  const toast = <div id="toast" className={msg ? 'show' : ''}>{msg}</div>

  if (!program) return <><h1>Workout</h1>{seg}<p className="mute" style={{ marginTop: 10 }}>{loaded ? 'No active program. Pick or create one in Programs.' : 'Loading your program…'}</p></>

  const dayCount = program.days.length
  const safeIdx = dayIdx % dayCount

  async function start(idx: number) {
    const day = program!.days[idx]
    const byId = new Map(library.map(e => [e.id!, e]))
    const ex = await Promise.all(day.exercises.map(t => buildEx(byId.get(t.exerciseId)!, t, deloads)))
    setDraft({ programId: program!.id!, dayName: day.name, dayIdx: idx, ex })
  }

  const patch = (i: number, fn: (e: DEx) => DEx) =>
    setDraft(d => d && { ...d, ex: d.ex.map((e, k) => (k === i ? fn(e) : e)) })
  const patchSet = (i: number, j: number, fn: (s: DSet) => DSet) =>
    patch(i, e => ({ ...e, sets: e.sets.map((s, k) => (k === j ? fn(s) : s)) }))

  async function pick(ex: Exercise) {
    if (!picker) return
    const built = await buildEx(ex, picker.mode === 'swap' && draft
      ? { sets: draft.ex[picker.i].sets.length, repLo: draft.ex[picker.i].repLo, repHi: draft.ex[picker.i].repHi, restSec: draft.ex[picker.i].restSec }
      : defaultSlot(ex), deloads)
    setDraft(d => d && {
      ...d, ex: picker.mode === 'swap' ? d.ex.map((e, k) => (k === picker.i ? built : e)) : [...d.ex, built],
    })
    setPicker(null)
  }

  async function finish() {
    if (!draft) return
    const rows = draft.ex.flatMap(e => e.sets.filter(s => s.d).map(s => ({ exerciseId: e.exerciseId, weightKg: s.w, reps: s.r, type: s.t, ...(s.rir !== undefined ? { rir: s.rir } : {}) })))
    if (rows.length) {
      const workoutId = await db.workouts.add({ date: new Date().toISOString(), programId: draft.programId, dayName: draft.dayName })
      await db.sets.bulkAdd(rows.map(r => ({ ...r, workoutId })))
      const next = (draft.dayIdx + 1) % dayCount
      localStorage.setItem(DAY_KEY, String(next)); setDayIdx(next)
      setMsg(`Saved ${rows.length} sets`)
    } else setMsg('Nothing logged, workout discarded')
    setRest(0); setDraft(null)
  }

  /* ---------- Start screen ---------- */
  if (!draft) {
    const day = program.days[safeIdx]
    const names = new Map(library.map(e => [e.id!, e.name]))
    return (
      <>
        <h1>Workout</h1>
        {seg}
        <div className="card">
          <div className="row">
            <div className="col"><b>{day.name} day</b><small>Next in {program.name}</small></div>
            <button className="btn" onClick={() => start(safeIdx)}>Start</button>
          </div>
          <div style={{ marginTop: 10 }}>
            {day.exercises.map(t => (
              <div key={t.exerciseId} className="li row">
                <span>{names.get(t.exerciseId)}</span><small>{t.sets} × {t.repLo}–{t.repHi}</small>
              </div>
            ))}
          </div>
        </div>
        {deloads.includes(weekKeyOf(new Date())) && <small style={{ display: 'block', margin: '10px 0' }}>This week is marked as a deload. Progress cues are paused.</small>}
        <h2>Train a different day</h2>
        <div className="chips">
          {program.days.map((d, i) => <button key={d.name} className={i === safeIdx ? 'on' : ''} onClick={() => setDayIdx(i)}>{d.name}</button>)}
        </div>
        {toast}
      </>
    )
  }

  /* ---------- Live logger ---------- */
  const doneSets = draft.ex.reduce((a, e) => a + e.sets.filter(s => s.d).length, 0)
  const total = draft.ex.reduce((a, e) => a + e.sets.length, 0)
  const list = picker ? library.filter(e => e.muscle === picker.muscle) : []
  const muscles = [...new Set(library.map(e => e.muscle))]

  return (
    <>
      <h1>{draft.dayName} day</h1>
      {seg}
      <small>{doneSets} of {total} sets logged</small>
      <div className="bar" style={{ margin: '8px 0 14px' }}><i style={{ width: `${total ? (doneSets / total) * 100 : 0}%` }} /></div>

      {draft.ex.map((e, i) => {
        const cue = deloads.includes(weekKeyOf(new Date())) ? null : cueFor(e.sets, e.repLo, e.repHi, e.prev, stepLabel(unit))
        return (
          <div className="card" key={`${e.exerciseId}-${i}`}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div className="col">
                <b>{e.name}</b>
                <small>Goal {e.repLo}–{e.repHi} reps</small>
                <small>{e.last ? `Last time: ${fmtWeight(e.last.w, unit)} ${unit} × ${e.last.r.join(', ')}` : 'First time: no history yet'}</small>
              </div>
              {e.last && (
                <button className="ghost" onClick={() => patch(i, x => ({
                  ...x, sets: x.sets.map((s, k) => ({ ...s, w: x.last!.w, r: x.last!.r[k] ?? x.last!.r[x.last!.r.length - 1] })),
                }))}>Same as last</button>
              )}
            </div>
            {e.sets.map((s, j) => (
              <Fragment key={j}>
              <div className={`set ${s.d ? 'done' : ''}`}>
                <button className="chip" onClick={() => patchSet(i, j, x => ({ ...x, t: TYPES[(TYPES.indexOf(x.t) + 1) % TYPES.length] }))}>{TYPE_LABEL[s.t]}</button>
                <div className="step">
                  <button aria-label="Less weight" onClick={() => patchSet(i, j, x => ({ ...x, w: Math.max(0, x.w - step) }))}>−</button>
                  <span>{fmtWeight(s.w, unit)} {unit}</span>
                  <button aria-label="More weight" onClick={() => patchSet(i, j, x => ({ ...x, w: x.w + step }))}>+</button>
                </div>
                <div className="step">
                  <button aria-label="Fewer reps" onClick={() => patchSet(i, j, x => ({ ...x, r: Math.max(0, x.r - 1) }))}>−</button>
                  <span>{s.r}</span>
                  <button aria-label="More reps" onClick={() => patchSet(i, j, x => ({ ...x, r: x.r + 1 }))}>+</button>
                </div>
                <button className="ck" aria-label="Mark set done" onClick={() => {
                  patchSet(i, j, x => ({ ...x, d: !x.d }))
                  if (!s.d) { setRest(e.restSec); setRirFor(s.t === 'warmup' ? null : [i, j]) } else setRirFor(null)
                }}>✓</button>
              </div>
              {s.d && rirFor && rirFor[0] === i && rirFor[1] === j && (
                <div className="row" style={{ margin: '-2px 0 8px', justifyContent: 'flex-start', gap: 6 }}>
                  <small>Reps left?</small>
                  {[0, 1, 2, 3, 4].map(n => (
                    <button key={n} className={`rir ${s.rir === n ? 'on' : ''}`} aria-label={`${n} reps in reserve`}
                      onClick={() => patchSet(i, j, x => ({ ...x, rir: x.rir === n ? undefined : n }))}>{n === 4 ? '4+' : n}</button>
                  ))}
                </div>
              )}
              </Fragment>
            ))}
            <div className="row" style={{ marginTop: 10, justifyContent: 'flex-start' }}>
              <button className="ghost" onClick={() => patch(i, x => ({ ...x, sets: [...x.sets, { ...x.sets[x.sets.length - 1], d: false }] }))}>Add set</button>
              {e.sets.length > 1 && <button className="ghost" onClick={() => patch(i, x => ({ ...x, sets: x.sets.slice(0, -1) }))}>Remove set</button>}
              <button className="ghost" onClick={() => setPicker({ mode: 'swap', i, muscle: e.muscle })}>Swap</button>
            </div>
            {cue && (
              <div style={{ marginTop: 12 }}>
                <span className={`cue ${cue.kind}`}>{cue.label}</span>
                <small style={{ display: 'block', marginTop: 6 }}>{cue.text}</small>
              </div>
            )}
          </div>
        )
      })}

      {picker && (
        <div className="card">
          <div className="row"><b>{picker.mode === 'swap' ? 'Swap exercise' : 'Add exercise'}</b><button className="ghost" onClick={() => setPicker(null)}>Close</button></div>
          <div className="chips" style={{ marginTop: 10 }}>
            {muscles.map(m => <button key={m} className={m === picker.muscle ? 'on' : ''} onClick={() => setPicker({ ...picker, muscle: m })}>{m}</button>)}
          </div>
          {list.map(x => <button key={x.id} className="li row pick" onClick={() => pick(x)}><span>{x.name}</span><small>{x.equipment}</small></button>)}
          <button className="ghost" style={{ marginTop: 10 }} onClick={() => setCreating(true)}>New exercise</button>
        </div>
      )}

      {picker && creating && (
        <ExerciseForm defaultMuscle={picker.muscle} existing={library} onCancel={() => setCreating(false)}
          onSave={async x => { const ex = await addExercise(x); setLibrary(l => [...l, ex]); setCreating(false); await pick(ex) }} />
      )}
      <button className="ghost" style={{ width: '100%', padding: 12 }} onClick={() => setPicker({ mode: 'add', i: -1, muscle: 'Chest' })}>Add an exercise</button>
      <div className="g2" style={{ marginTop: 10 }}>
        <button className="ghost" style={{ padding: 12 }} onClick={() => { setRest(0); setDraft(null); setMsg('Workout discarded') }}>Discard</button>
        <button className="btn" onClick={finish}>Finish workout</button>
      </div>

      {rest > 0 && <div className="rest"><span>Rest <b>{mmss(rest)}</b></span><button onClick={() => setRest(0)}>Skip</button></div>}
      {toast}
    </>
  )
}

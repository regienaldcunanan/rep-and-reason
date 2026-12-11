import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { db, type Exercise, type Program, type SetLog, type SetType, type Slot } from '../db/db'
import { defaultSlot } from '../lib/templates'
import { isDeload, weekKeyOf } from '../lib/deload'
import ExerciseForm from '../components/ExerciseForm'
import MuscleSelect from '../components/MuscleSelect'
import { addExercise, isUnilateral } from '../lib/exercises'
import { counts, cueFor, e1rm } from '../lib/progress'
import { DAY_KEY, resolveActive } from '../lib/activeProgram'
import { fmtWeight, getUnit, stepKg, stepLabel } from '../lib/units'
import { RIR_OPTIONS, RPE_OPTIONS, getEffort, getRestTimer } from '../lib/workoutPrefs'
import { dayKey } from '../lib/dates'

/** rl and rr are left and right reps on a one-side-at-a-time exercise; r is then the weaker side. */
interface DSet { w: number; r: number; t: SetType; d: boolean; rir?: number; rpe?: number; rl?: number; rr?: number }
type Sides = { l: number; r: number } | null
interface DEx {
  exerciseId: number; name: string; muscle: string
  repLo: number; repHi: number; restSec: number
  last: { w: number; r: number[]; sides?: Sides[] } | null
  uni?: boolean // one side at a time
  pnote?: string    // the program's note for this exercise (set in Programs)
  lastNote?: string // what you noted last session
  note?: string     // this session's note; saved with the first logged set
  prev: number[] // e1RM of earlier sessions, oldest first
  sets: DSet[]
}
/** date (YYYY-MM-DD) is set when logging a past workout afterwards: no rest timer, sets start checked. */
interface Draft { programId: number; dayName: string; dayIdx: number; ex: DEx[]; date?: string }

const TYPES: SetType[] = ['work', 'drop', 'failure'] // 'warmup' only appears on sets saved before warm-ups were removed
const TYPE_LABEL: Record<SetType, string> = { work: 'Work', warmup: 'Warm-up', drop: 'Drop', failure: 'Failure' }
const DRAFT_KEY = 'fitness.draft'
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const sides = (s: DSet, l: number, r: number): DSet => ({ ...s, rl: l, rr: r, r: Math.min(l, r) })
/** Fill a set from last time's set k, per side when last time had sides. */
const fromLast = (s: DSet, last: NonNullable<DEx['last']>, k: number, uni?: boolean): DSet => {
  const i = Math.min(k, last.r.length - 1), r = last.r[i], sd = last.sides?.[i]
  return uni ? sides({ ...s, w: last.w }, sd?.l ?? r, sd?.r ?? r) : { ...s, w: last.w, r }
}
const longDay = (ymd: string) => new Date(ymd + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

/** Earlier sessions of one exercise, oldest first, each with its date so deload weeks can be told apart. */
async function sessionsFor(exerciseId: number): Promise<{ date: string; sets: SetLog[] }[]> {
  const rows = await db.sets.where('exerciseId').equals(exerciseId).sortBy('id')
  const by = new Map<number, SetLog[]>()
  for (const r of rows) by.set(r.workoutId, [...(by.get(r.workoutId) ?? []), r])
  const dates = new Map((await db.workouts.bulkGet([...by.keys()])).map(x => [x!.id!, x!.date]))
  return [...by.entries()].map(([id, sets]) => ({ id, date: dates.get(id) ?? '', sets }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).map(({ date, sets }) => ({ date, sets }))
}

async function buildEx(ex: Exercise, t: Omit<Slot, 'exerciseId'>, deloads?: string[]): Promise<DEx> {
  const sess = await sessionsFor(ex.id!)
  // deload sessions are lighter on purpose, so they don't count toward plateau detection or the last-time numbers
  const real = sess.filter(s => !isDeload(s.date, deloads))
  const prev = real.map(s => Math.max(0, ...s.sets.filter(x => counts(x.type)).map(x => e1rm(x.weightKg, x.reps))))
  const base = real.length ? real : sess
  const lastWork = base.length ? base[base.length - 1].sets.filter(x => x.type === 'work') : []
  const last = lastWork.length ? {
    w: lastWork[0].weightKg, r: lastWork.map(x => x.reps),
    sides: lastWork.map(x => (x.repsL !== undefined && x.repsR !== undefined ? { l: x.repsL, r: x.repsR } : null)),
  } : null
  const uni = isUnilateral(ex)
  const lastNote = sess.length ? sess[sess.length - 1].sets.find(x => x.note)?.note : undefined
  const blank = (t: SetType, r: number): DSet => (uni ? sides({ w: 0, r, t, d: false }, r, r) : { w: 0, r, t, d: false })
  return {
    exerciseId: ex.id!, name: ex.name, muscle: ex.muscle, uni,
    ...(t.note ? { pnote: t.note } : {}), ...(lastNote ? { lastNote } : {}),
    repLo: t.repLo, repHi: t.repHi, restSec: t.restSec, last, prev,
    sets: [
      ...Array.from({ length: t.sets }, (_, k) => (last ? fromLast(blank('work', 0), last, k, uni) : blank('work', t.repLo))),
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
  const [picker, setPicker] = useState<{ muscle: string } | null>(null) // the Add an exercise panel
  const [msg, setMsg] = useState('')
  const [creating, setCreating] = useState(false)
  const [deloads, setDeloads] = useState<string[]>([])
  const [rirFor, setRirFor] = useState<[number, number] | null>(null)
  const [effort] = useState(getEffort)
  const [restOn] = useState(getRestTimer)
  const [pastDate, setPastDate] = useState(() => dayKey(new Date()))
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

  async function start(idx: number, date?: string) {
    const day = program!.days[idx]
    const byId = new Map(library.map(e => [e.id!, e]))
    // muscles without a chosen movement are skipped
    const picked = day.exercises.filter(t => t.exerciseId !== undefined && byId.has(t.exerciseId))
    let ex = await Promise.all(picked.map(t => buildEx(byId.get(t.exerciseId!)!, t, deloads)))
    if (date) ex = ex.map(e => ({ ...e, sets: e.sets.map(x => ({ ...x, d: true })) })) // logging afterwards: everything listed was done
    setDraft({ programId: program!.id!, dayName: day.name, dayIdx: idx, ex, ...(date ? { date } : {}) })
  }

  const patch = (i: number, fn: (e: DEx) => DEx) =>
    setDraft(d => d && { ...d, ex: d.ex.map((e, k) => (k === i ? fn(e) : e)) })
  const patchSet = (i: number, j: number, fn: (s: DSet) => DSet) =>
    patch(i, e => ({ ...e, sets: e.sets.map((s, k) => (k === j ? fn(s) : s)) }))

  /** Switch an exercise between both sides together and one side at a time, and remember it for next time. */
  function toggleUni(i: number) {
    const e = draft!.ex[i], uni = !e.uni
    patch(i, x => ({ ...x, uni, sets: x.sets.map(s => (uni ? sides(s, s.r, s.r) : { ...s, rl: undefined, rr: undefined })) }))
    db.exercises.update(e.exerciseId, { unilateral: uni })
    setLibrary(l => l.map(x => (x.id === e.exerciseId ? { ...x, unilateral: uni } : x)))
  }

  async function pick(ex: Exercise) {
    if (!picker) return
    let built = await buildEx(ex, defaultSlot(ex), deloads)
    if (draft?.date) built = { ...built, sets: built.sets.map(x => ({ ...x, d: true })) }
    setDraft(d => d && { ...d, ex: [...d.ex, built] })
    setPicker(null)
  }

  async function finish() {
    if (!draft) return
    const rows = draft.ex.flatMap(e => e.sets.filter(s => s.d).map((s, k) => ({
      exerciseId: e.exerciseId, weightKg: s.w, reps: s.r, type: s.t,
      ...(k === 0 && e.note?.trim() ? { note: e.note.trim() } : {}),
      ...(e.uni && s.rl !== undefined && s.rr !== undefined ? { repsL: s.rl, repsR: s.rr } : {}),
      ...(s.rir !== undefined ? { rir: s.rir } : {}), ...(s.rpe !== undefined ? { rpe: s.rpe } : {}),
    })))
    if (rows.length) {
      // a past workout is dated midday of the chosen day, so it never slips to a neighbouring day across time zones
      const date = draft.date ? new Date(draft.date + 'T12:00').toISOString() : new Date().toISOString()
      const workoutId = await db.workouts.add({ date, programId: draft.programId, dayName: draft.dayName })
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
            {day.exercises.map((t, k) => t.exerciseId !== undefined && names.has(t.exerciseId) ? (
              <div key={k} className="li row">
                <span>{names.get(t.exerciseId)}</span><small>{t.sets} × {t.repLo}–{t.repHi}</small>
              </div>
            ) : (
              <div key={k} className="li row">
                <span className="mute">{t.muscle ?? 'Muscle'}</span><small>No movement chosen, skipped</small>
              </div>
            ))}
          </div>
        </div>
        <h2>Trained without your phone?</h2>
        <div className="card">
          <div className="row">
            <div className="col"><span>Log it afterwards</span><small>Sets start from last time and checked. Adjust and save.</small></div>
            <input type="date" aria-label="Workout date" value={pastDate} max={dayKey(new Date())} onChange={e => e.target.value && setPastDate(e.target.value)} />
          </div>
          <button className="ghost" style={{ marginTop: 12 }} onClick={() => start(safeIdx, pastDate)}>Log {day.name} day{pastDate === dayKey(new Date()) ? ' for today' : `, ${longDay(pastDate)}`}</button>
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
      {draft.date && <span className="cue hold" style={{ marginBottom: 10 }}>Logging afterwards for {longDay(draft.date)}</span>}
      <small style={{ display: 'block' }}>{doneSets} of {total} sets logged</small>
      <div className="bar" style={{ margin: '8px 0 14px' }}><i style={{ width: `${total ? (doneSets / total) * 100 : 0}%` }} /></div>

      {draft.ex.map((e, i) => {
        const cue = deloads.includes(weekKeyOf(new Date())) ? null : cueFor(e.sets, e.repLo, e.repHi, e.prev, stepLabel(unit))
        return (
          <div className="card" key={`${e.exerciseId}-${i}`}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div className="col">
                <b>{e.name}</b>
                <small>Goal {e.repLo}–{e.repHi} reps</small>
                <small>{!e.last ? 'First time: no history yet'
                  : `Last time: ${fmtWeight(e.last.w, unit)} ${unit} × ${e.uni && e.last.sides?.some(Boolean)
                    ? e.last.r.map((r, k) => { const sd = e.last!.sides?.[k]; return sd ? `${sd.l}/${sd.r}` : r }).join(', ') + ' (L/R)'
                    : e.last.r.join(', ')}`}</small>
                {e.pnote && <small className="note"><b>Program note</b> {e.pnote}</small>}
                {e.lastNote && <small className="note"><b>Last note</b> {e.lastNote}</small>}
              </div>
              <button className={`rir ${e.uni ? 'on' : ''}`} aria-pressed={!!e.uni} title="One side at a time: log left and right reps"
                onClick={() => toggleUni(i)}>L / R</button>
            </div>
            {e.sets.map((s, j) => (
              <Fragment key={j}>
              <div className={`set ${s.d ? 'done' : ''}`}>
                <label className="typesel">
                  <select aria-label="Set type" value={s.t} onChange={ev => patchSet(i, j, x => ({ ...x, t: ev.target.value as SetType }))}>
                    {(TYPES.includes(s.t) ? TYPES : [s.t, ...TYPES]).map(t => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                  </select>
                </label>
                <div className="step">
                  <button aria-label="Less weight" onClick={() => patchSet(i, j, x => ({ ...x, w: Math.max(0, x.w - step) }))}>−</button>
                  <span>{fmtWeight(s.w, unit)} <small>{unit}</small></span>
                  <button aria-label="More weight" onClick={() => patchSet(i, j, x => ({ ...x, w: x.w + step }))}>+</button>
                </div>
                {e.uni ? (
                  <div className="lr">
                    {(['l', 'r'] as const).map(side => {
                      const v = (side === 'l' ? s.rl : s.rr) ?? s.r, name = side === 'l' ? 'left' : 'right'
                      const set = (n: number) => patchSet(i, j, x => sides(x, side === 'l' ? n : x.rl ?? x.r, side === 'r' ? n : x.rr ?? x.r))
                      return (
                        <div className="step" key={side}>
                          <button aria-label={`Fewer reps ${name}`} onClick={() => set(Math.max(0, v - 1))}>−</button>
                          <span><small>{side.toUpperCase()}</small> {v}</span>
                          <button aria-label={`More reps ${name}`} onClick={() => set(v + 1)}>+</button>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="step">
                    <button aria-label="Fewer reps" onClick={() => patchSet(i, j, x => ({ ...x, r: Math.max(0, x.r - 1) }))}>−</button>
                    <span>{s.r}</span>
                    <button aria-label="More reps" onClick={() => patchSet(i, j, x => ({ ...x, r: x.r + 1 }))}>+</button>
                  </div>
                )}
                <button className="ck" aria-label="Mark set done" onClick={() => {
                  patchSet(i, j, x => ({ ...x, d: !x.d }))
                  if (!s.d) { if (restOn && !draft.date) setRest(e.restSec); setRirFor(s.t === 'warmup' || effort === 'off' ? null : [i, j]) } else setRirFor(null)
                }}>✓</button>
              </div>
              {s.d && effort !== 'off' && s.t !== 'warmup' && ((rirFor && rirFor[0] === i && rirFor[1] === j) || draft.date) && (
                <div className="effort" style={{ gridTemplateColumns: `repeat(${effort === 'rir' ? RIR_OPTIONS.length : RPE_OPTIONS.length}, 1fr)` }}>
                  {effort === 'rir' ? <>
                    <small>Reps left in set {j + 1}?</small>
                    {RIR_OPTIONS.map(n => (
                      <button key={n} className={s.rir === n ? 'on' : ''} aria-label={`${n} reps in reserve`}
                        onClick={() => patchSet(i, j, x => ({ ...x, rir: x.rir === n ? undefined : n, rpe: undefined }))}>{n === 4 ? '4+' : n}</button>
                    ))}
                  </> : <>
                    <small>RPE for set {j + 1}</small>
                    {RPE_OPTIONS.map(n => (
                      <button key={n} className={s.rpe === n ? 'on' : ''} aria-label={`RPE ${n}`}
                        onClick={() => patchSet(i, j, x => ({ ...x, rpe: x.rpe === n ? undefined : n, rir: undefined }))}>{n}</button>
                    ))}
                  </>}
                </div>
              )}
              </Fragment>
            ))}
            <div className="row" style={{ marginTop: 12, justifyContent: 'flex-start' }}>
              <div className="step">
                <button aria-label="Remove last set" disabled={e.sets.length <= 1} onClick={() => patch(i, x => ({ ...x, sets: x.sets.slice(0, -1) }))}>−</button>
                <span style={{ minWidth: 56, fontSize: 14 }}>{e.sets.length} {e.sets.length === 1 ? 'set' : 'sets'}</span>
                <button aria-label="Add a set" onClick={() => patch(i, x => ({ ...x, sets: [...x.sets, { ...x.sets[x.sets.length - 1], d: !!draft.date, rir: undefined, rpe: undefined }] }))}>+</button>
              </div>
              {e.note === undefined && <button className="ghost" style={{ marginLeft: 'auto' }} onClick={() => patch(i, x => ({ ...x, note: '' }))}>Add note</button>}
            </div>
            {e.note !== undefined && (
              <textarea className="txt" rows={2} style={{ marginTop: 10 }} aria-label={`Note for ${e.name}`} placeholder="How it felt, setup, what to change next time…"
                autoFocus={e.note === ''} value={e.note}
                onChange={ev => patch(i, x => ({ ...x, note: ev.target.value }))}
                onBlur={ev => { if (!ev.target.value.trim()) patch(i, x => ({ ...x, note: undefined })) }} />
            )}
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
          <div className="row"><b>Add exercise</b><button className="ghost" onClick={() => setPicker(null)}>Close</button></div>
          <div style={{ margin: '10px 0 4px' }}><MuscleSelect value={picker.muscle} onChange={m => setPicker({ ...picker, muscle: m })} options={muscles} /></div>
          {list.map(x => <button key={x.id} className="li row pick" onClick={() => pick(x)}><span>{x.name}</span><small>{x.equipment}</small></button>)}
          <button className="ghost" style={{ marginTop: 10 }} onClick={() => setCreating(true)}>New exercise</button>
        </div>
      )}

      {picker && creating && (
        <ExerciseForm defaultMuscle={picker.muscle} existing={library} onCancel={() => setCreating(false)}
          onSave={async x => { const ex = await addExercise(x); setLibrary(l => [...l, ex]); setCreating(false); await pick(ex) }} />
      )}
      <button className="ghost" style={{ width: '100%', padding: 12 }} onClick={() => setPicker({ muscle: 'Chest' })}>Add an exercise</button>
      <div className="g2" style={{ marginTop: 10 }}>
        <button className="ghost" style={{ padding: 12 }} onClick={() => { setRest(0); setDraft(null); setMsg('Workout discarded') }}>Discard</button>
        <button className="btn" onClick={finish}>{draft.date ? 'Save workout' : 'Finish workout'}</button>
      </div>

      {rest > 0 && restOn && <div className="rest"><span>Rest <b>{mmss(rest)}</b></span><button onClick={() => setRest(0)}>Skip</button></div>}
      {toast}
    </>
  )
}

import { useEffect, useState, type ReactNode } from 'react'
import { db, type Exercise, type Program } from '../db/db'
import { resolveActive, setActiveProgram } from '../lib/activeProgram'
import ExerciseLibrary from './ExerciseLibrary'
import Sortable from '../components/Sortable'
import { Icons } from '../Icons'
import { MUSCLES, groupMuscles } from '../lib/exercises'
import { TEMPLATES, buildFromTemplate, defaultSlot } from '../lib/templates'

const move = <T,>(a: T[], i: number, d: number): T[] => {
  const j = i + d
  if (j < 0 || j >= a.length) return a
  const c = [...a];[c[i], c[j]] = [c[j], c[i]]
  return c
}

function Step({ label, value, onChange, text }: { label: string; value: number; onChange: (d: number) => void; text?: string }) {
  return (
    <div className="li row">
      <span>{label}</span>
      <div className="step">
        <button aria-label={`Less ${label}`} onClick={() => onChange(-1)}>−</button>
        <span style={{ minWidth: 64 }}>{text ?? value}</span>
        <button aria-label={`More ${label}`} onClick={() => onChange(1)}>+</button>
      </div>
    </div>
  )
}

export default function Programs({ seg }: { seg: ReactNode }) {
  const [programs, setPrograms] = useState<Program[]>([])
  const [lib, setLib] = useState<Exercise[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const [editId, setEditId] = useState<number | null>(null)
  const [tpl, setTpl] = useState(0)
  const [tplDay, setTplDay] = useState(0)
  const [dayI, setDayI] = useState(0)
  const [open, setOpen] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [confirmDel, setConfirmDel] = useState<number | null>(null)
  const [view, setView] = useState<'list' | 'library' | 'new'>('list')

  const refresh = async () => {
    const ps = await db.programs.toArray()
    setPrograms(ps); setActiveId(resolveActive(ps)?.id ?? null)
  }
  useEffect(() => { refresh(); db.exercises.toArray().then(setLib) }, [])

  const byId = new Map(lib.map(e => [e.id!, e]))
  const muscles = [...new Set(lib.map(e => e.muscle))]

  async function create(p: Program, andEdit = true) {
    const id = await db.programs.add(p)
    if (!resolveActive(await db.programs.toArray())) setActiveProgram(id)
    await refresh()
    if (andEdit) { setEditId(id); setDayI(0); setOpen(null); setAdding(false) }
  }
  async function save(p: Program) { await db.programs.put(p); setPrograms(ps => ps.map(x => (x.id === p.id ? p : x))) }
  async function makeActive(id: number) { setActiveProgram(id); setActiveId(id) }
  async function archive(p: Program) {
    await db.programs.put({ ...p, archived: true }); await refresh()
  }

  /* ================= Editor ================= */
  const prog = programs.find(p => p.id === editId)
  if (prog) {
    const day = prog.days[Math.min(dayI, prog.days.length - 1)]
    const di = prog.days.indexOf(day)
    const patchDay = (fn: (d: typeof day) => typeof day) => save({ ...prog, days: prog.days.map((d, k) => (k === di ? fn(d) : d)) })
    const patchEx = (i: number, patch: Partial<(typeof day.exercises)[number]>) =>
      patchDay(d => ({ ...d, exercises: d.exercises.map((x, k) => (k === i ? { ...x, ...patch } : x)) }))

    return (
      <>
        <div className="row" style={{ justifyContent: 'flex-start' }}><button className="ghost" onClick={() => { setEditId(null); refresh() }}>‹ Programs</button>
          {activeId === prog.id ? <span className="pill">Active</span> : <button className="ghost" onClick={() => makeActive(prog.id!)}>Make active</button>}</div>
        <h1 style={{ marginTop: 12 }}>Edit program</h1>
        <input className="txt" aria-label="Program name" style={{ margin: '10px 0' }} value={prog.name} onChange={e => save({ ...prog, name: e.target.value })} />

        <div className="chips">
          {prog.days.map((d, k) => <button key={k} className={k === di ? 'on' : ''} onClick={() => { setDayI(k); setOpen(null) }}>{d.name || `Day ${k + 1}`}</button>)}
          <button aria-label="Add day" onClick={async () => { await save({ ...prog, days: [...prog.days, { name: `Day ${prog.days.length + 1}`, exercises: [] }] }); setDayI(prog.days.length); setOpen(null) }}>＋ Day</button>
        </div>

        <div className="card">
          <div className="col"><small>Day name</small>
            <input className="txt" aria-label="Day name" value={day.name} onChange={e => patchDay(d => ({ ...d, name: e.target.value }))} /></div>
          <div className="row" style={{ marginTop: 10, justifyContent: 'flex-start' }}>
            <button className="ghost" disabled={di === 0} onClick={() => { save({ ...prog, days: move(prog.days, di, -1) }); setDayI(di - 1) }}>Move earlier</button>
            <button className="ghost" disabled={di === prog.days.length - 1} onClick={() => { save({ ...prog, days: move(prog.days, di, 1) }); setDayI(di + 1) }}>Move later</button>
            {prog.days.length > 1 && <button className="ghost" onClick={() => { save({ ...prog, days: prog.days.filter((_, k) => k !== di) }); setDayI(0) }}>Delete day</button>}
          </div>
        </div>

        <div className="card">
          {day.exercises.length === 0 && <small>No exercises yet. Add a muscle group below.</small>}
          <Sortable
            label={i => { const sl = day.exercises[i]; return `Reorder ${(sl.exerciseId !== undefined && byId.get(sl.exerciseId)?.name) || sl.muscle || 'exercise'}` }}
            onMove={(from, to) => {
              patchDay(d => { const ex = [...d.exercises]; const [m] = ex.splice(from, 1); ex.splice(to, 0, m); return { ...d, exercises: ex } })
              // keep the open row open as it moves, and shift the others
              setOpen(o => o === null ? null : o === from ? to : from < o && o <= to ? o - 1 : to <= o && o < from ? o + 1 : o)
            }}
            items={day.exercises.map((slot, i) => {
            const ex = slot.exerciseId !== undefined ? byId.get(slot.exerciseId) : undefined
            const muscle = ex?.muscle ?? slot.muscle ?? 'Exercise'
            const alts = lib.filter(e => e.muscle === muscle)
            const isOpen = open === i
            // choosing the first movement for an empty slot also takes that movement's own default sets, reps and rest
            const choose = (a: Exercise) => patchEx(i, ex ? { exerciseId: a.id! } : defaultSlot(a))
            return { key: i, node: (
              <>
                <button className="row sort-tap" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                  <div className="col" style={{ minWidth: 0 }}><small>{muscle}</small>
                    {ex ? <span>{ex.name}</span> : <span className="mute">No movement chosen</span>}
                    <small>{slot.sets} sets, {slot.repLo}–{slot.repHi} reps, {slot.restSec} s rest</small>
                    {slot.note && !isOpen && <small className="note" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><b>Note</b> {slot.note}</small>}
                  </div>
                  <span className={`disc ${isOpen ? 'open' : ''}`}>{Icons.chev}</span>
                </button>
                {isOpen && (
                  <div style={{ marginTop: 8 }}>
                    <small>Movement</small>
                    <div className="chips" style={{ marginTop: 6 }}>
                      {alts.map(a => <button key={a.id} className={a.id === ex?.id ? 'on' : ''} onClick={() => choose(a)}>{a.name}</button>)}
                      {alts.length === 0 && <small>No {muscle.toLowerCase()} movements in the library yet. Add one in the Exercise library.</small>}
                    </div>
                    <Step label="Sets" value={slot.sets} onChange={d => patchEx(i, { sets: Math.min(10, Math.max(1, slot.sets + d)) })} />
                    <Step label="Min reps" value={slot.repLo} onChange={d => { const lo = Math.max(1, slot.repLo + d); patchEx(i, { repLo: lo, repHi: Math.max(lo, slot.repHi) }) }} />
                    <Step label="Max reps" value={slot.repHi} onChange={d => patchEx(i, { repHi: Math.max(slot.repLo, slot.repHi + d) })} />
                    <Step label="Rest" value={slot.restSec} text={`${slot.restSec} s`} onChange={d => patchEx(i, { restSec: Math.min(600, Math.max(15, slot.restSec + d * 15)) })} />
                    <div className="li">
                      <small>Note</small>
                      <textarea className="txt" rows={2} style={{ marginTop: 6 }} aria-label="Exercise note" placeholder="Seat height, grip, tempo…"
                        value={slot.note ?? ''} onChange={e => patchEx(i, { note: e.target.value || undefined })} />
                      <small style={{ display: 'block', marginTop: 4 }}>Shown on this exercise every time you train it.</small>
                    </div>
                    <div className="row" style={{ marginTop: 10, justifyContent: 'flex-start' }}>
                      <button className="ghost" onClick={() => { patchDay(d => ({ ...d, exercises: d.exercises.filter((_, k) => k !== i) })); setOpen(null) }}>Remove</button>
                    </div>
                  </div>
                )}
              </>
            ) }
          })} />
        </div>

        {adding ? (
          <div className="card">
            <div className="row"><b>Add a muscle group</b><button className="ghost" onClick={() => setAdding(false)}>Close</button></div>
            <small style={{ display: 'block', marginTop: 4 }}>It's added empty. Choose the movement next.</small>
            {groupMuscles([...MUSCLES.filter(m => m !== 'Other'), ...muscles.filter(m => !MUSCLES.includes(m))]).map(([g, ms]) => (
              <div key={g}>
                <div className="grp">{g}</div>
                <div className="chips" style={{ marginBottom: 4 }}>
                  {ms.map(m => <button key={m} onClick={() => {
                    patchDay(d => ({ ...d, exercises: [...d.exercises, { muscle: m, sets: 3, repLo: 8, repHi: 12, restSec: 90 }] }))
                    setOpen(day.exercises.length); setAdding(false)
                  }}>{m}</button>)}
                </div>
              </div>
            ))}
          </div>
        ) : <button className="ghost" style={{ width: '100%', padding: 12 }} onClick={() => setAdding(true)}>Add a muscle group</button>}
      </>
    )
  }

  /* ================= Library ================= */
  if (view === 'library') return <ExerciseLibrary onBack={() => { db.exercises.toArray().then(setLib); setView('list') }} />

  /* ================= New program: templates or blank ================= */
  if (view === 'new') {
    const t = TEMPLATES[tpl]
    const preview = buildFromTemplate(t, lib)
    const pday = preview.days[Math.min(tplDay, preview.days.length - 1)]
    const make = async (p: Program) => { setView('list'); await create(p) }
    return (
      <>
        <div className="row" style={{ justifyContent: 'flex-start' }}><button className="ghost" onClick={() => setView('list')}>‹ Programs</button></div>
        <h1 style={{ marginTop: 12 }}>New program</h1>
        <small>Start from a template and adjust any movement, or build your own.</small>

        <h2>Templates</h2>
        {TEMPLATES.map((x, i) => (
          <button key={x.name} className={`card pick ${i === tpl ? 'on' : ''}`} onClick={() => { setTpl(i); setTplDay(0) }}>
            <div className="row"><b>{x.name}</b><small>{Object.keys(x.days).length} days</small></div>
            <small>{Object.keys(x.days).join(', ')}</small>
          </button>
        ))}
        <h2>{t.name}</h2>
        <div className="chips">{preview.days.map((d, k) => <button key={d.name} className={k === tplDay ? 'on' : ''} onClick={() => setTplDay(k)}>{d.name}</button>)}</div>
        <div className="card">
          {pday.exercises.map(s => { const e = s.exerciseId !== undefined ? byId.get(s.exerciseId) : undefined; return e && (
            <div className="li row" key={s.exerciseId}>
              <div className="col"><small>{e.muscle}</small><span>{e.name}</span><small>{s.sets} sets, {s.repLo}–{s.repHi} reps, {s.restSec} s rest</small></div>
            </div>) })}
        </div>
        <div className="g2">
          <button className="ghost" style={{ padding: 12 }} onClick={() => make({ name: 'New program', archived: false, days: [{ name: 'Day 1', exercises: [] }] })}>Start from scratch</button>
          <button className="btn" onClick={() => make(buildFromTemplate(t, lib))}>Use {t.name}</button>
        </div>
      </>
    )
  }

  /* ================= List ================= */
  const live = programs.filter(p => !p.archived)
  const archived = programs.filter(p => p.archived)

  return (
    <>
      <h1>Programs</h1>
      {seg}

      <button className="card pick" onClick={() => setView('library')}>
        <div className="row"><div className="col"><b>Exercise library</b><small>{lib.length} exercises, search, filter and add your own</small></div><small>›</small></div>
      </button>
      {live.length > 0 && <h2 style={{ marginTop: 0 }}>Your programs</h2>}
      {live.map(p => (
        <div className="card" key={p.id}>
          <div className="row">
            <div className="col"><b>{p.name}</b><small>{p.days.length} days: {p.days.map(d => d.name).join(', ')}</small></div>
            {activeId === p.id && <span className="pill">Active</span>}
          </div>
          <div className="row" style={{ marginTop: 10, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <button className="ghost" onClick={() => { setEditId(p.id!); setDayI(0); setOpen(null) }}>Edit</button>
            {activeId !== p.id && <button className="ghost" onClick={() => makeActive(p.id!)}>Make active</button>}
            <button className="ghost" onClick={() => create({ ...p, id: undefined, name: `${p.name} (copy)` }, false)}>Duplicate</button>
            <button className="ghost" onClick={() => archive(p)}>Archive</button>
          </div>
        </div>
      ))}

      {live.length === 0 && <div className="card"><b>No programs yet</b><p className="mute" style={{ marginTop: 4 }}>Create one from a template or from scratch.</p></div>}
      <button className="btn" style={{ width: '100%', marginTop: 4 }} onClick={() => { setTpl(0); setTplDay(0); setView('new') }}>New program</button>

      {archived.length > 0 && (
        <>
          <h2><button onClick={() => setShowArchived(!showArchived)}>Archived ({archived.length}) {showArchived ? '▴' : '▾'}</button></h2>
          {showArchived && (
            <div className="card">
              {archived.map(p => (
                <div className="li row" key={p.id}>
                  <div className="col" style={{ minWidth: 0 }}><span>{p.name}</span>
                    {confirmDel === p.id && <small>Deletes the program for good. Logged workouts stay in your history.</small>}</div>
                  <div className="row" style={{ gap: 6, flex: 'none' }}>
                    {confirmDel === p.id ? <>
                      <button className="ghost" onClick={() => setConfirmDel(null)}>Cancel</button>
                      <button className="ghost" style={{ color: 'var(--clayk)' }} onClick={async () => { await db.programs.delete(p.id!); setConfirmDel(null); refresh() }}>Delete</button>
                    </> : <>
                      <button className="ghost" onClick={async () => { await db.programs.put({ ...p, archived: false }); refresh() }}>Restore</button>
                      <button className="ghost" onClick={() => setConfirmDel(p.id!)}>Delete</button>
                    </>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}

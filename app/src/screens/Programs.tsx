import { useEffect, useState, type ReactNode } from 'react'
import { db, type Exercise, type Program } from '../db/db'
import { ACTIVE_KEY, resolveActive, setActiveProgram } from '../lib/activeProgram'
import ExerciseLibrary from './ExerciseLibrary'
import { TEMPLATES, buildFromTemplate, defaultFor, defaultSlot } from '../lib/templates'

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
  const [view, setView] = useState<'list' | 'library'>('list')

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
        <div className="row"><button className="ghost" onClick={() => { setEditId(null); refresh() }}>‹ Programs</button>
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
          {day.exercises.map((slot, i) => {
            const ex = byId.get(slot.exerciseId)
            if (!ex) return null
            const alts = lib.filter(e => e.muscle === ex.muscle)
            const isOpen = open === i
            return (
              <div className="li" key={i}>
                <div className="row">
                  <div className="col"><small>{ex.muscle}</small><span>{ex.name}</span>
                    <small>{slot.sets} sets, {slot.repLo}–{slot.repHi} reps, {slot.restSec} s rest</small></div>
                  <div className="row" style={{ gap: 6 }}>
                    <button className="ghost" onClick={() => { const n = alts[(alts.indexOf(ex) + 1) % alts.length]; patchEx(i, { exerciseId: n.id! }) }}>Swap</button>
                    <button className="ghost" onClick={() => setOpen(isOpen ? null : i)}>{isOpen ? 'Done' : 'Edit'}</button>
                  </div>
                </div>
                {isOpen && (
                  <div style={{ marginTop: 8 }}>
                    <small>Pick the movement</small>
                    <div className="chips" style={{ marginTop: 6 }}>
                      {alts.map(a => <button key={a.id} className={a.id === ex.id ? 'on' : ''} onClick={() => patchEx(i, { exerciseId: a.id! })}>{a.name}</button>)}
                    </div>
                    <Step label="Sets" value={slot.sets} onChange={d => patchEx(i, { sets: Math.min(10, Math.max(1, slot.sets + d)) })} />
                    <Step label="Min reps" value={slot.repLo} onChange={d => { const lo = Math.max(1, slot.repLo + d); patchEx(i, { repLo: lo, repHi: Math.max(lo, slot.repHi) }) }} />
                    <Step label="Max reps" value={slot.repHi} onChange={d => patchEx(i, { repHi: Math.max(slot.repLo, slot.repHi + d) })} />
                    <div className="li row"><div className="col"><span>Warm-up set</span><small>Adds one at half of last weight</small></div>
                      <button className={`sw ${slot.warmup ? 'on' : ''}`} aria-label="Warm-up set" onClick={() => patchEx(i, { warmup: !slot.warmup })} /></div>
                    <Step label="Rest" value={slot.restSec} text={`${slot.restSec} s`} onChange={d => patchEx(i, { restSec: Math.min(600, Math.max(15, slot.restSec + d * 15)) })} />
                    <div className="row" style={{ marginTop: 10, justifyContent: 'flex-start' }}>
                      <button className="ghost" disabled={i === 0} onClick={() => { patchDay(d => ({ ...d, exercises: move(d.exercises, i, -1) })); setOpen(i - 1) }}>Move up</button>
                      <button className="ghost" disabled={i === day.exercises.length - 1} onClick={() => { patchDay(d => ({ ...d, exercises: move(d.exercises, i, 1) })); setOpen(i + 1) }}>Move down</button>
                      <button className="ghost" onClick={() => { patchDay(d => ({ ...d, exercises: d.exercises.filter((_, k) => k !== i) })); setOpen(null) }}>Remove</button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {adding ? (
          <div className="card">
            <div className="row"><b>Add a muscle group</b><button className="ghost" onClick={() => setAdding(false)}>Close</button></div>
            <small style={{ display: 'block', marginTop: 4 }}>It's added with its default movement, which you can swap afterwards.</small>
            <div className="chips" style={{ marginTop: 10 }}>
              {muscles.map(m => <button key={m} onClick={() => { const e = defaultFor(m, lib); if (e) patchDay(d => ({ ...d, exercises: [...d.exercises, defaultSlot(e)] })); setAdding(false) }}>{m}</button>)}
            </div>
          </div>
        ) : <button className="ghost" style={{ width: '100%', padding: 12 }} onClick={() => setAdding(true)}>Add a muscle group</button>}
      </>
    )
  }

  /* ================= Library ================= */
  if (view === 'library') return <ExerciseLibrary onBack={() => { db.exercises.toArray().then(setLib); setView('list') }} />

  /* ================= List ================= */
  const live = programs.filter(p => !p.archived)
  const archived = programs.filter(p => p.archived)
  const t = TEMPLATES[tpl]
  const preview = buildFromTemplate(t, lib)
  const pday = preview.days[Math.min(tplDay, preview.days.length - 1)]

  return (
    <>
      <h1>Programs</h1>
      <small>Pick a template, then adjust any movement.</small>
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
        {pday.exercises.map(s => { const e = byId.get(s.exerciseId); return e && (
          <div className="li row" key={s.exerciseId}>
            <div className="col"><small>{e.muscle}</small><span>{e.name}</span><small>{s.sets} sets, {s.repLo}–{s.repHi} reps, {s.restSec} s rest</small></div>
          </div>) })}
      </div>
      <div className="g2">
        <button className="ghost" style={{ padding: 12 }} onClick={() => create(buildFromTemplate(t, lib))}>Copy and edit</button>
        <button className="ghost" style={{ padding: 12 }} onClick={() => create({ name: 'New program', archived: false, days: [{ name: 'Day 1', exercises: [] }] })}>Start from scratch</button>
      </div>

      {archived.length > 0 && (
        <>
          <h2><button onClick={() => setShowArchived(!showArchived)}>Archived ({archived.length}) {showArchived ? '▴' : '▾'}</button></h2>
          {showArchived && archived.map(p => (
            <div className="card row" key={p.id}>
              <span>{p.name}</span>
              <button className="ghost" onClick={async () => { await db.programs.put({ ...p, archived: false }); refresh() }}>Restore</button>
            </div>
          ))}
        </>
      )}
    </>
  )
}

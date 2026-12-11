import { useEffect, useState } from 'react'
import ExerciseForm from '../components/ExerciseForm'
import { db, type Exercise } from '../db/db'
import { EQUIPMENT, addExercise, inUse, saveExercise } from '../lib/exercises'

type Kind = 'All' | 'Compound' | 'Isolation'

export default function ExerciseLibrary({ onBack }: { onBack: () => void }) {
  const [all, setAll] = useState<Exercise[]>([])
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState('All')
  const [equip, setEquip] = useState('All')
  const [kind, setKind] = useState<Kind>('All')
  const [form, setForm] = useState<Exercise | 'new' | null>(null)
  const [confirm, setConfirm] = useState<number | null>(null)
  const [note, setNote] = useState('')

  const refresh = () => db.exercises.toArray().then(a => setAll(a.sort((x, y) => x.name.localeCompare(y.name))))
  useEffect(() => { refresh() }, [])

  const muscles = [...new Set(all.map(e => e.muscle))]
  const equipment = EQUIPMENT.filter(e => all.some(x => x.equipment === e))
  const list = all.filter(e =>
    (muscle === 'All' || e.muscle === muscle) && (equip === 'All' || e.equipment === equip) &&
    (kind === 'All' || (kind === 'Compound') === e.compound) && e.name.toLowerCase().includes(q.trim().toLowerCase()))

  async function remove(e: Exercise) {
    if (await inUse(e.id!)) { setNote(`${e.name} is used in a program or your history, so it can't be deleted.`); setConfirm(null); return }
    await db.exercises.delete(e.id!); setConfirm(null); setNote(''); refresh()
  }
  const chip = (label: string, on: boolean, set: () => void) => <button key={label} className={on ? 'on' : ''} onClick={set}>{label}</button>

  return (
    <>
      <div className="row"><button className="ghost" onClick={onBack}>‹ Programs</button>
        <button className="btn" onClick={() => { setForm('new'); setNote('') }}>New exercise</button></div>
      <h1 style={{ marginTop: 12 }}>Exercise library</h1>
      <small>{all.length} exercises, {all.filter(e => e.custom).length} custom</small>

      {form && (
        <div style={{ marginTop: 12 }}>
          <ExerciseForm initial={form === 'new' ? undefined : form} defaultMuscle={muscle === 'All' ? undefined : muscle} existing={all}
            onCancel={() => setForm(null)}
            onSave={async x => { if (form === 'new') await addExercise(x); else await saveExercise({ ...form, ...x }); setForm(null); refresh() }} />
        </div>
      )}

      <input className="txt" style={{ margin: '12px 0 10px' }} aria-label="Search exercises" placeholder="Search exercises" value={q} onChange={e => setQ(e.target.value)} />
      <div className="chips">{['All', ...muscles].map(m => chip(m, m === muscle, () => setMuscle(m)))}</div>
      <div className="chips">{['All', ...equipment].map(m => chip(m, m === equip, () => setEquip(m)))}</div>
      <div className="chips">{(['All', 'Compound', 'Isolation'] as Kind[]).map(k => chip(k, k === kind, () => setKind(k)))}</div>

      {note && <small role="status" style={{ display: 'block', marginBottom: 10, color: 'var(--clayk)' }}>{note}</small>}
      <div className="card">
        {list.length === 0 && <small>No exercises match. Try fewer filters, or create it with New exercise.</small>}
        {list.map(e => (
          <div className="li" key={e.id}>
            <div className="row">
              <div className="col"><span>{e.name}</span><small>{e.muscle} · {e.equipment} · {e.compound ? 'Compound' : 'Isolation'}</small></div>
              {e.custom && <span className="pill">Custom</span>}
            </div>
            <div className="row" style={{ marginTop: 6, justifyContent: 'flex-start' }}>
                <button className="ghost" onClick={() => { setForm(e); setNote('') }}>Edit</button>
                {!e.custom ? null : confirm === e.id
                  ? <button className="ghost" onClick={() => remove(e)}>Confirm delete</button>
                  : <button className="ghost" onClick={() => setConfirm(e.id!)}>Delete</button>}
              </div>
          </div>
        ))}
      </div>
    </>
  )
}

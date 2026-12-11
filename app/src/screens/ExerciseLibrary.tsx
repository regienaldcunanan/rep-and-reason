import { useEffect, useState } from 'react'
import ExerciseForm from '../components/ExerciseForm'
import MuscleSelect from '../components/MuscleSelect'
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

  return (
    <>
      <div className="row" style={{ justifyContent: 'flex-start' }}><button className="ghost" onClick={onBack}>‹ Programs</button></div>
      <div className="row" style={{ marginTop: 12, alignItems: 'center' }}>
        <h1 style={{ paddingRight: 0 }}>Exercise library</h1>
        <button className="btn" style={{ flex: 'none', padding: '9px 16px' }} onClick={() => { setForm('new'); setNote('') }}>New exercise</button>
      </div>
      <small>{all.length} exercises, {all.filter(e => e.custom).length} custom</small>

      {form && (
        <div style={{ marginTop: 12 }}>
          <ExerciseForm initial={form === 'new' ? undefined : form} defaultMuscle={muscle === 'All' ? undefined : muscle} existing={all}
            onCancel={() => setForm(null)}
            onSave={async x => { if (form === 'new') await addExercise(x); else await saveExercise({ ...form, ...x }); setForm(null); refresh() }} />
        </div>
      )}

      <input className="txt" style={{ margin: '12px 0 10px' }} aria-label="Search exercises" placeholder="Search exercises" value={q} onChange={e => setQ(e.target.value)} />
      <div className="filters">
        <MuscleSelect value={muscle} onChange={setMuscle} options={muscles} allLabel="All muscles" label="Filter by muscle" />
        <label className="sel">
          <select aria-label="Filter by equipment" value={equip} onChange={e => setEquip(e.target.value)}>
            <option value="All">All equipment</option>
            {equipment.map(q => <option key={q} value={q}>{q}</option>)}
          </select>
        </label>
        <label className="sel">
          <select aria-label="Filter by type" value={kind} onChange={e => setKind(e.target.value as Kind)}>
            <option value="All">All types</option><option value="Compound">Compound</option><option value="Isolation">Isolation</option>
          </select>
        </label>
      </div>
      {(muscle !== 'All' || equip !== 'All' || kind !== 'All') && (
        <div className="row" style={{ margin: '-4px 0 10px' }}>
          <small>{list.length} {list.length === 1 ? 'match' : 'matches'}</small>
          <button className="ghost" onClick={() => { setMuscle('All'); setEquip('All'); setKind('All') }}>Clear filters</button>
        </div>
      )}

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

import { useState } from 'react'
import type { Exercise } from '../db/db'
import MuscleSelect from './MuscleSelect'
import { EQUIPMENT, MUSCLES, groupMuscles, isUnilateral, looksUnilateral, nameTaken, type ExerciseInput } from '../lib/exercises'
import { secondaryOf } from '../lib/muscles'

type Defaults = NonNullable<Exercise['defaults']>
const FALLBACK = (compound: boolean): Defaults => (compound ? { sets: 3, repLo: 8, repHi: 12, restSec: 120 } : { sets: 3, repLo: 10, repHi: 15, restSec: 60 })

function Num({ label, value, text, onChange }: { label: string; value: number; text?: string; onChange: (d: number) => void }) {
  return (
    <div className="li row"><span>{label}</span>
      <div className="step"><button aria-label={`Less ${label}`} onClick={() => onChange(-1)}>−</button>
        <span style={{ minWidth: 56 }}>{text ?? value}</span>
        <button aria-label={`More ${label}`} onClick={() => onChange(1)}>+</button></div></div>
  )
}

/** Create or edit an exercise. `existing` is the full library, used to block duplicate names. */
export default function ExerciseForm({ initial, defaultMuscle, existing, onSave, onCancel }: {
  initial?: Exercise; defaultMuscle?: string; existing: Exercise[]
  onSave: (x: ExerciseInput) => void; onCancel: () => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [muscle, setMuscle] = useState(initial?.muscle ?? defaultMuscle ?? 'Chest')
  const [equipment, setEquipment] = useState(initial?.equipment ?? 'Dumbbell')
  const [compound, setCompound] = useState(initial?.compound ?? false)
  const [secondary, setSecondary] = useState<string[]>(initial ? secondaryOf(initial) : [])
  const [defaults, setDefaults] = useState<Defaults | undefined>(initial?.defaults)
  const [error, setError] = useState('')
  const [uni, setUni] = useState(initial ? isUnilateral(initial) : false)
  const [uniTouched, setUniTouched] = useState(!!initial)

  const submit = () => {
    if (!name.trim()) return setError('Give the exercise a name.')
    if (nameTaken(name, existing, initial?.id)) return setError('An exercise with that name already exists.')
    onSave({ name, muscle, equipment, compound, secondary: secondary.filter(m => m !== muscle), defaults, unilateral: uni })
  }
  const d = defaults ?? FALLBACK(compound)
  const set = (p: Partial<Defaults>) => setDefaults({ ...d, ...p })

  return (
    <div className="card">
      <b>{initial ? 'Edit exercise' : 'New exercise'}</b>
      <input className="txt" style={{ margin: '10px 0' }} aria-label="Exercise name" placeholder="Name" value={name}
        onChange={e => { setName(e.target.value); setError(''); if (!uniTouched) setUni(looksUnilateral(e.target.value)) }} />
      <small>Main muscle</small>
      <div style={{ margin: '6px 0 12px' }}><MuscleSelect value={muscle} onChange={setMuscle} options={MUSCLES.includes(muscle) ? MUSCLES : [...MUSCLES, muscle]} label="Main muscle" /></div>
      <small>Also works (counts as half a set)</small>
      {groupMuscles(MUSCLES.filter(m => m !== muscle)).map(([g, ms]) => (
        <div key={g}>
          <div className="grp">{g}</div>
          <div className="chips" style={{ marginBottom: 4 }}>
            {ms.map(m => (
              <button key={m} aria-pressed={secondary.includes(m)} className={secondary.includes(m) ? 'on' : ''}
                onClick={() => setSecondary(s => (s.includes(m) ? s.filter(x => x !== m) : [...s, m]))}>{m}</button>
            ))}
          </div>
        </div>
      ))}
      <div style={{ height: 8 }} />
      <small>Equipment</small>
      <div className="chips" style={{ marginTop: 6 }}>
        {EQUIPMENT.map(q => <button key={q} className={q === equipment ? 'on' : ''} onClick={() => setEquipment(q)}>{q}</button>)}
      </div>
      <small>Type</small>
      <div className="seg" style={{ margin: '6px 0 0' }}>
        <button className={compound ? 'on' : ''} onClick={() => setCompound(true)}>Compound</button>
        <button className={!compound ? 'on' : ''} onClick={() => setCompound(false)}>Isolation</button>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <div className="col"><span>One side at a time</span><small>Log left and right reps for each set</small></div>
        <button className={`sw ${uni ? 'on' : ''}`} aria-label="One side at a time" onClick={() => { setUni(!uni); setUniTouched(true) }} />
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <div className="col"><span>Own defaults</span><small>{defaults ? 'Used when you add it to a program' : 'Using the standard ones for its type'}</small></div>
        <button className={`sw ${defaults ? 'on' : ''}`} aria-label="Set own defaults" onClick={() => setDefaults(defaults ? undefined : FALLBACK(compound))} />
      </div>
      {defaults && (
        <>
          <Num label="Sets" value={d.sets} onChange={x => set({ sets: Math.min(10, Math.max(1, d.sets + x)) })} />
          <Num label="Min reps" value={d.repLo} onChange={x => { const lo = Math.max(1, d.repLo + x); set({ repLo: lo, repHi: Math.max(lo, d.repHi) }) }} />
          <Num label="Max reps" value={d.repHi} onChange={x => set({ repHi: Math.max(d.repLo, d.repHi + x) })} />
          <Num label="Rest" value={d.restSec} text={`${d.restSec} s`} onChange={x => set({ restSec: Math.min(600, Math.max(15, d.restSec + x * 15)) })} />
        </>
      )}
      {error && <small role="alert" style={{ display: 'block', marginTop: 10, color: 'var(--clayk)' }}>{error}</small>}
      <div className="g2" style={{ marginTop: 12 }}>
        <button className="ghost" style={{ padding: 10 }} onClick={onCancel}>Cancel</button>
        <button className="btn" onClick={submit}>{initial ? 'Save' : 'Create'}</button>
      </div>
    </div>
  )
}

import { MUSCLES, groupMuscles } from '../lib/exercises'

/** A compact dropdown of muscles, grouped by body region. Pass allLabel to offer an "all" choice (value 'All'). */
export default function MuscleSelect({ value, onChange, options = MUSCLES, allLabel, label = 'Muscle' }: {
  value: string; onChange: (m: string) => void; options?: string[]; allLabel?: string; label?: string
}) {
  return (
    <label className="sel">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
        {allLabel && <option value="All">{allLabel}</option>}
        {groupMuscles(options).map(([g, ms]) => (
          <optgroup key={g} label={g}>{ms.map(m => <option key={m} value={m}>{m}</option>)}</optgroup>
        ))}
      </select>
    </label>
  )
}

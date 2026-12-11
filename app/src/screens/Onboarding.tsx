import { useEffect, useState } from 'react'
import { db, type Goal, type Profile } from '../db/db'
import { DEFAULT_PROFILE, saveProfile } from '../db/profile'
import { setActiveProgram } from '../lib/activeProgram'
import { LB } from '../lib/units'
import { TEMPLATES, buildFromTemplate } from '../lib/templates'

export const ONBOARDED_KEY = 'fitness.onboarded'
const GOALS: Goal[] = ['Build muscle', 'Lose fat', 'Maintain', 'Strength']
const ACTIVITY: Profile['activity'][] = ['Sedentary', 'Light', 'Moderate', 'Very active']
const EXPERIENCE: Profile['experience'][] = ['Beginner', 'Intermediate', 'Advanced']

function Chips<T extends string>({ items, value, onChange }: { items: T[]; value: T; onChange: (v: T) => void }) {
  return <div className="chips" style={{ margin: '6px 0 14px' }}>{items.map(i => <button key={i} className={i === value ? 'on' : ''} onClick={() => onChange(i)}>{i}</button>)}</div>
}

/** First run only: a short setup so targets and the program fit you from day one. Everything can be changed later in Profile. */
export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0)
  const [p, setP] = useState<Profile>({ ...DEFAULT_PROFILE, weightKg: undefined, heightCm: undefined, age: undefined })
  const [h, setH] = useState(''), [w, setW] = useState(''), [age, setAge] = useState('')
  const [tpl, setTpl] = useState(0)
  useEffect(() => { document.title = 'Welcome' }, [])
  const lb = p.units === 'lb'
  const set = (patch: Partial<Profile>) => setP(x => ({ ...x, ...patch }))

  async function finish(skip: boolean) {
    const out: Profile = skip ? { ...DEFAULT_PROFILE, onboarded: true } : {
      ...p, onboarded: true,
      age: Number(age) || undefined,
      heightCm: h ? Number(h) * (lb ? 2.54 : 1) : undefined,
      weightKg: w ? Number(w) * (lb ? LB : 1) : undefined,
    }
    await saveProfile(out)
    if (!skip) {
      const lib = await db.exercises.toArray()
      const t = TEMPLATES[tpl]
      const existing = (await db.programs.toArray()).find(x => x.name === t.name && !x.archived)
      const id = existing?.id ?? (await db.programs.add(buildFromTemplate(t, lib)))
      setActiveProgram(id)
    }
    localStorage.setItem(ONBOARDED_KEY, '1')
    onDone()
  }

  const field = (label: string, value: string, set: (v: string) => void, unit: string) => (
    <label className="li row"><span>{label}</span>
      <span className="row" style={{ gap: 6 }}><input type="number" inputMode="decimal" aria-label={label} value={value} onChange={e => set(e.target.value)} /><small style={{ width: 22 }}>{unit}</small></span></label>
  )

  return (
    <div id="app">
      <div className="dots" style={{ justifyContent: 'center', marginBottom: 12 }}>{[0, 1, 2, 3].map(i => <button key={i} tabIndex={-1} aria-hidden className={i <= step ? 'on' : ''} style={{ width: 10, height: 10, padding: 0, minWidth: 0 }} />)}</div>
      <h1>{['Welcome', 'Your training', 'Your goal', 'Pick a split'][step]}</h1>
      <p className="mute" style={{ margin: '4px 0 14px' }}>
        {['A few questions so your targets fit you. You can change all of it later in Profile.', 'This sets your calorie estimate.', 'This sets calories and your weekly streak.', 'Choose a starting point. You can edit any of it in Programs.'][step]}
      </p>

      <div className="card">
        {step === 0 && <>
          <small>Units</small>
          <Chips items={['lb', 'kg']} value={p.units} onChange={v => set({ units: v })} />
          {field('Age', age, setAge, 'yrs')}
          {field('Height', h, setH, lb ? 'in' : 'cm')}
          {field('Weight', w, setW, p.units)}
          <small style={{ display: 'block', marginTop: 12 }}>Sex (used for the calorie formula)</small>
          <Chips items={['male', 'female'] as Profile['sex'][]} value={p.sex} onChange={v => set({ sex: v })} />
        </>}
        {step === 1 && <>
          <small>Experience</small><Chips items={EXPERIENCE} value={p.experience} onChange={v => set({ experience: v })} />
          <small>Daily activity outside the gym</small><Chips items={ACTIVITY} value={p.activity} onChange={v => set({ activity: v })} />
        </>}
        {step === 2 && <>
          <small>Goal</small><Chips items={GOALS} value={p.goal} onChange={v => set({ goal: v })} />
          <div className="li row"><div className="col"><span>Sessions per week</span><small>Your streak counts weeks that hit this</small></div>
            <div className="step"><button aria-label="Fewer sessions per week" onClick={() => set({ weeklyTarget: Math.max(1, p.weeklyTarget - 1) })}>−</button>
              <span>{p.weeklyTarget}</span><button aria-label="More sessions per week" onClick={() => set({ weeklyTarget: Math.min(7, p.weeklyTarget + 1) })}>+</button></div></div>
        </>}
        {step === 3 && <>
          <Chips items={TEMPLATES.map(t => t.name)} value={TEMPLATES[tpl].name} onChange={v => setTpl(TEMPLATES.findIndex(t => t.name === v))} />
          {Object.entries(TEMPLATES[tpl].days).map(([d, m]) => <div className="li row" key={d}><span>{d}</span><small>{m.join(', ')}</small></div>)}
        </>}
      </div>

      <div className="g2" style={{ marginTop: 12 }}>
        <button className="ghost" style={{ padding: 12 }} disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        {step < 3 ? <button className="btn" onClick={() => setStep(step + 1)}>Next</button> : <button className="btn" onClick={() => finish(false)}>Finish</button>}
      </div>
      {step === 0 && <button className="ghost" style={{ width: '100%', marginTop: 10 }} onClick={() => finish(true)}>Skip for now</button>}
    </div>
  )
}

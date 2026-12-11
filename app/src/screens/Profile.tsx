import { useEffect, useState } from 'react'
import CheckinPanel from '../components/CheckinPanel'
import DataPanel from '../components/DataPanel'
import type { Goal, Profile as P } from '../db/db'
import { CALORIE_FLOOR, estimateCalories, getProfile, macroTargets, saveProfile } from '../db/profile'
import { LB, toDisplay } from '../lib/units'
import { applyTheme, getTheme } from '../lib/theme'
import { Icons } from '../Icons'
import { getEffort, getRestTimer, setEffort, setRestTimer, type Effort } from '../lib/workoutPrefs'

type Section = 'body' | 'goal' | 'checkin' | 'prefs' | 'data'

const GOALS: Goal[] = ['Build muscle', 'Lose fat', 'Maintain', 'Strength']
const EXPERIENCE: P['experience'][] = ['Beginner', 'Intermediate', 'Advanced']
const ACTIVITY: P['activity'][] = ['Sedentary', 'Light', 'Moderate', 'Very active']
const n0 = (x: number) => Math.round(x).toLocaleString()
const r1 = (x: number) => Math.round(x * 10) / 10

function Chips<T extends string>({ items, value, onChange }: { items: T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="chips" style={{ margin: 0 }}>
      {items.map(i => <button key={i} style={{ textTransform: 'capitalize' }} className={i === value ? 'on' : ''} onClick={() => onChange(i)}>{i}</button>)}
    </div>
  )
}

function Num({ label, value, onChange, unit }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void; unit: string }) {
  return (
    <label className="li row">
      <span>{label}</span>
      <span className="row" style={{ gap: 6 }}>
        <input type="number" inputMode="decimal" aria-label={label} value={value ?? ''}
          onChange={e => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
        <small style={{ width: 22 }}>{unit}</small>
      </span>
    </label>
  )
}

export default function Profile({ onClose, onChanged }: { onClose: () => void; onChanged: () => void }) {
  const [p, setP] = useState<P | null>(null)
  const [theme, setTheme] = useState(getTheme())
  const [section, setSection] = useState<Section | null>(null)
  const [restOn, setRestOn] = useState(getRestTimer)
  const [effort, setEffortS] = useState(getEffort)
  useEffect(() => { getProfile().then(setP) }, [])
  useEffect(() => { document.getElementById('profile-sheet')?.scrollTo(0, 0) }, [section])
  const back = (to: () => void, label: string) => <button className="backbtn" aria-label={label} onClick={to}>{Icons.back}</button>
  if (!p) return <>{back(onClose, 'Close profile')}<h1>Profile</h1></>

  /** Apply a change, recompute the estimate if the target is automatic, and save. */
  const update = (patch: Partial<P>) => {
    let next = { ...p, ...patch }
    if (patch.goal && patch.goal !== p.goal) next = { ...next, calorieAdjust: 0, lastCheckin: undefined } // new goal, fresh start
    if (next.autoCalories) next = { ...next, calorieTarget: estimateCalories(next) }
    setP(next); saveProfile(next); onChanged()
  }
  const lb = p.units === 'lb'
  const m = macroTargets(p)
  const estimate = estimateCalories(p)
  const heightShown = p.heightCm === undefined ? undefined : r1(lb ? p.heightCm / 2.54 : p.heightCm)
  const weightShown = p.weightKg === undefined ? undefined : r1(toDisplay(p.weightKg, p.units))

  const menu: [Section, string, string, keyof typeof Icons, string][] = [
    ['body', 'Body stats', [weightShown !== undefined && `${weightShown} ${p.units}`, p.age !== undefined && `${p.age} yrs`, p.activity].filter(Boolean).join(' · '), 'body', 't-sage'],
    ['goal', 'Goal and targets', [p.goal, p.hideCalories ? null : `${n0(p.calorieTarget)} kcal`, `${p.weeklyTarget} sessions a week`].filter(Boolean).join(' · '), 'target', 't-clay'],
    ['checkin', 'Weekly check-in', 'Tune calories from your weight trend', 'check', 't-blue'],
    ['prefs', 'Preferences', [p.units, `${theme} theme`, restOn ? null : 'rest timer off', effort === 'off' ? null : effort.toUpperCase(), p.hideCalories ? 'calories hidden' : null].filter(Boolean).join(' · '), 'prefs', 't-sand'],
    ['data', 'Your data', 'Backup, restore and import', 'data', 't-sand'],
  ]

  if (!section) return (
    <>
      {back(onClose, 'Close profile')}
      <h1>Profile</h1>
      <h2>Settings</h2>
      <div className="card menu">
        {menu.map(([k, title, sub, icon, tint]) => (
          <button key={k} onClick={() => setSection(k)}>
            <span className={`tile ${tint}`}>{Icons[icon]}</span>
            <span className="col"><span>{title}</span><small>{sub}</small></span>
            <span className="chev">{Icons.chev}</span>
          </button>
        ))}
      </div>
    </>
  )

  const title = menu.find(m => m[0] === section)![1]
  return (
    <>
      {back(() => setSection(null), 'Back to Profile')}
      <h1>{title}</h1>
      <div style={{ height: 18 }} />

      {section === 'body' && <div className="card">
        <Num label="Age" unit="yrs" value={p.age} onChange={v => update({ age: v })} />
        <Num label="Height" unit={lb ? 'in' : 'cm'} value={heightShown} onChange={v => update({ heightCm: v === undefined ? undefined : lb ? v * 2.54 : v })} />
        <Num label="Weight" unit={p.units} value={weightShown} onChange={v => update({ weightKg: v === undefined ? undefined : lb ? v * LB : v })} />
        <div className="li"><span>Sex</span><small style={{ display: 'block', marginBottom: 6 }}>Used only for the calorie estimate</small>
          <Chips items={['male', 'female'] as P['sex'][]} value={p.sex} onChange={v => update({ sex: v })} /></div>
        <div className="li"><span>Activity level</span><div style={{ height: 6 }} />
          <Chips items={ACTIVITY} value={p.activity} onChange={v => update({ activity: v })} /></div>
        <div className="li"><span>Experience</span><div style={{ height: 6 }} />
          <Chips items={EXPERIENCE} value={p.experience} onChange={v => update({ experience: v })} /></div>
      </div>}

      {section === 'goal' && <div className="card">
        <Chips items={GOALS} value={p.goal} onChange={v => update({ goal: v })} />
        <div className="li row" style={{ marginTop: 12 }}>
          <div className="col"><span>Daily calories</span><small>{p.autoCalories ? (p.calorieAdjust ? 'Estimated from your stats, ' + (p.calorieAdjust > 0 ? '+' : '−') + Math.abs(p.calorieAdjust) + ' kcal from check-ins' : 'Estimated from your stats') : 'Set by you'}</small></div>
          <div className="step">
            <button aria-label="Fewer calories" onClick={() => update({ autoCalories: false, calorieTarget: Math.max(CALORIE_FLOOR, p.calorieTarget - 50) })}>−</button>
            <span style={{ minWidth: 56 }}>{n0(p.calorieTarget)}</span>
            <button aria-label="More calories" onClick={() => update({ autoCalories: false, calorieTarget: p.calorieTarget + 50 })}>+</button>
          </div>
        </div>
        {p.autoCalories && !!p.calorieAdjust && (
          <div className="row" style={{ marginTop: 8 }}>
            <small>Check-ins have moved this by {p.calorieAdjust > 0 ? '+' : '−'}{Math.abs(p.calorieAdjust)} kcal</small>
            <button className="ghost" onClick={() => update({ calorieAdjust: 0 })}>Reset check-in changes</button>
          </div>
        )}
        {!p.autoCalories && (
          <div className="row" style={{ marginTop: 8 }}>
            <small>Estimate for your stats: {n0(estimate)}</small>
            <button className="ghost" onClick={() => update({ autoCalories: true })}>Use estimate</button>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 12 }}>
          {([['Protein', m.protein], ['Carbs', m.carbs], ['Fat', m.fat]] as const).map(([l, v]) => (
            <div key={l} className="col"><small>{l}</small><b>{v} g</b></div>
          ))}
        </div>
        <div className="li row" style={{ marginTop: 12 }}>
          <div className="col"><span>Sessions per week</span><small>Your weekly streak counts weeks that hit this</small></div>
          <div className="step">
            <button aria-label="Fewer sessions per week" onClick={() => update({ weeklyTarget: Math.max(1, p.weeklyTarget - 1) })}>−</button>
            <span style={{ minWidth: 56 }}>{p.weeklyTarget}</span>
            <button aria-label="More sessions per week" onClick={() => update({ weeklyTarget: Math.min(7, p.weeklyTarget + 1) })}>+</button>
          </div>
        </div>
        <div className="li row" style={{ marginTop: 12 }}>
          <div className="col"><span>Daily water</span><small>Goal for the Water screen</small></div>
          <div className="step">
            <button aria-label="Less water" onClick={() => update({ waterGoalMl: Math.max(500, p.waterGoalMl - 250) })}>−</button>
            <span style={{ minWidth: 56 }}>{(p.waterGoalMl / 1000).toFixed(2)} L</span>
            <button aria-label="More water" onClick={() => update({ waterGoalMl: Math.min(6000, p.waterGoalMl + 250) })}>+</button>
          </div>
        </div>
        <small style={{ display: 'block', marginTop: 10 }}>
          Targets are estimates and never go below {n0(CALORIE_FLOOR)} kcal. If you have a medical condition or are pregnant, check with a doctor first.
        </small>
      </div>}

      {section === 'checkin' && <CheckinPanel mode="profile" onChanged={onChanged} />}

      {section === 'prefs' && <div className="card">
        <div className="li"><span>Units</span>
          <div className="seg" style={{ margin: '6px 0 0' }}>
            {(['lb', 'kg'] as const).map(u => <button key={u} className={p.units === u ? 'on' : ''} onClick={() => update({ units: u })}>{u}</button>)}
          </div>
        </div>
        <div className="li"><span>Theme</span>
          <div className="seg" style={{ margin: '6px 0 0' }}>
            {(['light', 'auto', 'dark'] as const).map(t => <button key={t} className={theme === t ? 'on' : ''} onClick={() => { applyTheme(t); setTheme(t); onChanged() }}>{t}</button>)}
          </div>
        </div>
        <div className="row li">
          <div className="col"><span>Rest timer</span><small>Counts down after each checked set</small></div>
          <button className={`sw ${restOn ? 'on' : ''}`} aria-label="Rest timer" onClick={() => { setRestTimer(!restOn); setRestOn(!restOn); onChanged() }} />
        </div>
        <div className="li"><span>Effort per set</span>
          <small style={{ display: 'block' }}>Asked after each working set. RPE 10 is the same as 0 reps left.</small>
          <div className="seg" style={{ margin: '6px 0 0' }}>
            {([['rir', 'RIR'], ['rpe', 'RPE'], ['off', 'Off']] as [Effort, string][]).map(([k, l]) => <button key={k} className={effort === k ? 'on' : ''} onClick={() => { setEffort(k); setEffortS(k); onChanged() }}>{l}</button>)}
          </div>
        </div>
        <div className="row li">
          <div className="col"><span>Hide calorie numbers</span><small>Show progress without the numbers</small></div>
          <button className={`sw ${p.hideCalories ? 'on' : ''}`} aria-label="Hide calorie numbers" onClick={() => update({ hideCalories: !p.hideCalories })} />
        </div>
      </div>}

      {section === 'data' && <DataPanel />}
    </>
  )
}

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import DayNav from '../components/DayNav'
import RecipeBuilder from '../components/RecipeBuilder'
import Ring from '../components/Ring'
import { db, type Food, type MealEntry, type Profile } from '../db/db'
import { getProfile, macroTargets } from '../db/profile'
import { dayKey, dayLabel, shiftDay } from '../lib/dates'
import { searchOnline } from '../lib/foodsearch'
import { firstVisible, nutritionInsights, dismissToday } from '../lib/insights'
import { MEALS, MICROS, totals } from '../lib/nutrition'

const n0 = (x: number) => Math.round(x).toLocaleString()
const r1 = (x: number) => Math.round(x * 10) / 10
type Meal = MealEntry['meal']
interface Form { kind: 'quick' | 'new'; name: string; kcal: string; p: string; c: string; f: string }
const EMPTY: Omit<Form, 'kind'> = { name: '', kcal: '', p: '', c: '', f: '' }

const bar = (pct: number, extra?: React.CSSProperties) => <div className="bar"><i style={{ width: `${Math.min(100, pct)}%`, ...extra }} /></div>
const macro = (label: string, v: number, t: number) => (
  <div className="m"><div className="row"><span>{label}</span><small>{Math.round(v)} / {t} g</small></div>{bar((v / t) * 100)}</div>
)

export default function Nutrition({ seg }: { seg: ReactNode }) {
  const realToday = dayKey()
  const [today, setDay] = useState(realToday) // the day being viewed or edited
  const completeKey = `fitness.complete.${today}`
  const [profile, setProfile] = useState<Profile | null>(null)
  const [entries, setEntries] = useState<MealEntry[]>([])
  const [foods, setFoods] = useState<Food[]>([])
  const [yCount, setYCount] = useState(0)
  const [week, setWeek] = useState<{ day: string; kcal: number; p: number; n: number }[]>([])
  const [complete, setComplete] = useState(false)
  const [recipe, setRecipe] = useState(false)
  const [online, setOnline] = useState<{ state: 'idle' | 'busy' | 'error'; hits: Food[]; msg?: string }>({ state: 'idle', hits: [] })
  const [, bump] = useState(0) // re-render after a dismissal
  const [addTo, setAddTo] = useState<Meal | null>(null)
  const [query, setQuery] = useState('')
  const [form, setForm] = useState<Form | null>(null)

  const refresh = useCallback(async () => {
    const [p, e, f, y, wk] = await Promise.all([
      getProfile(), db.meals.where('date').equals(today).sortBy('id'), db.foods.orderBy('name').toArray(),
      db.meals.where('date').equals(shiftDay(today, -1)).count(),
      db.meals.where('date').between(shiftDay(today, -6), today, true, true).toArray(),
    ])
    setProfile(p); setEntries(e); setFoods(f); setYCount(y)
    setComplete(localStorage.getItem(completeKey) === '1')
    setWeek([...Array(7)].map((_, i) => {
      const d = shiftDay(today, i - 6), rows = wk.filter(r => r.date === d), t = totals(rows)
      return { day: d, kcal: t.kcal, p: t.p, n: rows.length }
    }))
  }, [today, completeKey])
  useEffect(() => { refresh() }, [refresh])

  if (!profile) return <><h1>Nutrition</h1>{seg}</>

  const t = totals(entries)
  const target = macroTargets(profile)
  const hide = profile.hideCalories
  const left = profile.calorieTarget - t.kcal

  const logFood = async (meal: Meal, f: Food) => {
    await db.meals.add({ date: today, meal, foodId: f.id, name: f.name, serving: f.serving, servings: 1,
      kcal: f.kcal, p: f.p, c: f.c, f: f.f, fiber: f.fiber, sugar: f.sugar, micros: f.micros })
    setAddTo(null); setQuery(''); refresh()
  }
  const setServings = async (e: MealEntry, d: number) => {
    const servings = Math.max(0.5, e.servings + d)
    await db.meals.update(e.id!, { servings }); refresh()
  }
  const toggleComplete = () => { const v = !complete; setComplete(v); localStorage.setItem(completeKey, v ? '1' : '0') }

  async function submitForm() {
    if (!form || !addTo) return
    const p = Number(form.p) || 0, c = Number(form.c) || 0, f = Number(form.f) || 0
    const kcal = Number(form.kcal) || Math.round(p * 4 + c * 4 + f * 9)
    if (kcal <= 0) return
    if (form.kind === 'new') {
      if (!form.name.trim()) return
      const food: Food = { name: form.name.trim(), serving: '1 serving', kcal, p, c, f, custom: true }
      const id = await db.foods.add(food)
      await logFood(addTo, { ...food, id })
    } else {
      await db.meals.add({ date: today, meal: addTo, name: form.name.trim() || 'Quick add', servings: 1, kcal, p, c, f })
      setAddTo(null); refresh()
    }
    setForm(null)
  }

  async function copyYesterday() {
    const rows = await db.meals.where('date').equals(shiftDay(today, -1)).toArray()
    await db.meals.bulkAdd(rows.map(({ id: _id, ...r }) => ({ ...r, date: today })))
    refresh()
  }

  const insight = today !== realToday ? null : firstVisible(nutritionInsights(t, target.protein, complete, entries.length > 0, entries.some(e => !e.micros)))

  const q = query.trim().toLowerCase()
  const recentIds = [...new Set([...entries].reverse().map(e => e.foodId).filter((x): x is number => x != null))]
  const favorites = foods.filter(f => f.favorite)
  const results = q ? foods.filter(f => f.name.toLowerCase().includes(q)).slice(0, 12) : []
  const FoodRow = ({ f, meal }: { f: Food; meal: Meal }) => (
    <div className="li row">
      <button className="pick" style={{ flex: 1 }} onClick={() => logFood(meal, f)}>
        <div className="col"><span>{f.name}</span><small>{f.serving}{hide ? '' : ` · ${f.kcal} kcal`} · {f.p} g protein</small></div>
      </button>
      <button className="ghost" aria-label={f.favorite ? `Unfavorite ${f.name}` : `Favorite ${f.name}`}
        onClick={async () => { await db.foods.update(f.id!, { favorite: !f.favorite }); refresh() }}>{f.favorite ? '★' : '☆'}</button>
      {f.custom && <button className="ghost" aria-label={`Delete ${f.name}`} onClick={async () => { await db.foods.delete(f.id!); refresh() }}>✕</button>}
    </div>
  )

  const numField = (k: 'kcal' | 'p' | 'c' | 'f', label: string) => (
    <label className="col" style={{ flex: 1 }}><small>{label}</small>
      <input className="txt" type="number" inputMode="decimal" aria-label={label} value={form![k]} onChange={e => setForm({ ...form!, [k]: e.target.value })} /></label>
  )

  return (
    <>
      <h1>Nutrition</h1>
      {seg}
      <DayNav day={today} onChange={d => { setDay(d); setAddTo(null); setForm(null); setRecipe(false) }} />

      <div className="card">
        <div className="row" style={{ gap: 16 }}>
          <Ring p={t.kcal / profile.calorieTarget}>
            {hide ? <b style={{ fontSize: 17 }}>{left > 0 ? 'On track' : 'Target met'}</b> : left > 0 ? <><b>{n0(left)}</b><small>kcal left</small></> : <b style={{ fontSize: 17 }}>Target met</b>}
          </Ring>
          <div style={{ flex: 1 }}>{macro('Protein', t.p, target.protein)}{macro('Carbs', t.c, target.carbs)}{macro('Fat', t.f, target.fat)}</div>
        </div>
        <small style={{ display: 'block', marginTop: 10 }}>Fiber {Math.round(t.fiber)} g · Sugar {Math.round(t.sugar)} g</small>
      </div>

      <div className="card row">
        <div className="col"><b>Day complete</b><small>Insights wait until you mark it</small></div>
        <button className={`sw ${complete ? 'on' : ''}`} aria-label="Day complete" onClick={toggleComplete} />
      </div>
      {insight && (
        <div className="card" style={{ background: 'var(--clayl)', borderColor: 'var(--clay)' }}>
          <b>{insight.title}</b><p style={{ margin: '3px 0 4px' }}>{insight.text}</p>
          <div className="row"><small>{insight.why}</small>
            <button className="ghost" onClick={() => { dismissToday(insight.id); bump(n => n + 1) }}>Dismiss</button></div>
        </div>
      )}
      {yCount > 0 && <button className="ghost" style={{ width: '100%', padding: 12, marginBottom: 10 }} onClick={copyYesterday}>Copy {dayLabel(shiftDay(today, -1)).toLowerCase()} ({yCount} {yCount === 1 ? 'item' : 'items'})</button>}

      {MEALS.map(([k, label]) => {
        const rows = entries.filter(e => e.meal === k)
        const open = addTo === k
        return (
          <div className="card" key={k}>
            <div className="row"><b>{label}</b>
              <div className="row">{!hide && <small>{n0(rows.reduce((a, e) => a + e.kcal * e.servings, 0))} kcal</small>}
                <button className="ghost" onClick={() => { setAddTo(open ? null : k); setForm(null); setQuery('') }}>{open ? 'Close' : 'Add'}</button></div></div>
            {rows.map(e => (
              <div className="li" key={e.id}>
                <div className="row"><span>{e.name}</span><button className="ghost" aria-label={`Remove ${e.name}`} onClick={async () => { await db.meals.delete(e.id!); refresh() }}>Remove</button></div>
                <div className="row" style={{ marginTop: 4 }}>
                  <small>{hide ? '' : `${n0(e.kcal * e.servings)} kcal, `}{r1(e.p * e.servings)} g protein</small>
                  <div className="step" style={{ minWidth: 112 }}>
                    <button aria-label={`Fewer servings of ${e.name}`} onClick={() => setServings(e, -0.5)}>−</button>
                    <span>{e.servings}×</span>
                    <button aria-label={`More servings of ${e.name}`} onClick={() => setServings(e, 0.5)}>+</button>
                  </div>
                </div>
              </div>
            ))}
            {open && (
              <div style={{ marginTop: 10 }}>
                {recipe ? (
                  <RecipeBuilder foods={foods} onCancel={() => setRecipe(false)} onSave={async food => { const id = await db.foods.add(food); setRecipe(false); await logFood(k, { ...food, id }) }} />
                ) : form ? (
                  <>
                    <b>{form.kind === 'new' ? 'New food (saved to My foods)' : 'Quick add'}</b>
                    <input className="txt" style={{ margin: '8px 0' }} aria-label="Name" placeholder={form.kind === 'new' ? 'Name' : 'Name (optional)'} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                    <div className="row" style={{ alignItems: 'flex-end' }}>{numField('kcal', 'Calories')}{numField('p', 'Protein g')}{numField('c', 'Carbs g')}{numField('f', 'Fat g')}</div>
                    <small style={{ display: 'block', marginTop: 6 }}>Leave calories empty to work them out from the macros.</small>
                    <div className="g2" style={{ marginTop: 10 }}>
                      <button className="ghost" style={{ padding: 10 }} onClick={() => setForm(null)}>Cancel</button>
                      <button className="btn" onClick={submitForm}>{form.kind === 'new' ? 'Save and add' : 'Add'}</button>
                    </div>
                  </>
                ) : (
                  <>
                    <input className="txt" aria-label="Search foods" placeholder="Search foods" value={query} onChange={e => setQuery(e.target.value)} />
                    {q ? (<>
                      {results.map(f => <FoodRow key={f.id} f={f} meal={k} />)}
                      {!results.length && <small style={{ display: 'block', marginTop: 8 }}>No match in your foods.</small>}
                      {q.length >= 3 && (
                        <div style={{ marginTop: 8 }}>
                          <button className="ghost" disabled={online.state === 'busy'} onClick={async () => {
                            setOnline({ state: 'busy', hits: [] })
                            try { const hits = await searchOnline(q); setOnline({ state: 'idle', hits, msg: hits.length ? undefined : 'Nothing found online either.' }) }
                            catch (err) { setOnline({ state: 'error', hits: [], msg: err instanceof Error ? err.message : 'Search failed.' }) }
                          }}>{online.state === 'busy' ? 'Searching…' : 'Search online'}</button>
                          <small style={{ display: 'block', marginTop: 4 }}>Looks in Open Food Facts. Only your search words are sent.</small>
                          {online.msg && <small role="status" style={{ display: 'block', marginTop: 4, color: 'var(--clayk)' }}>{online.msg}</small>}
                          {online.hits.map((h, hi) => (
                            <button key={hi} className="li row pick" style={{ width: '100%' }} onClick={async () => { const id = await db.foods.add(h); setOnline({ state: 'idle', hits: [] }); await logFood(k, { ...h, id }) }}>
                              <div className="col" style={{ textAlign: 'left' }}><span>{h.name}</span><small>per 100 g{hide ? '' : ` · ${h.kcal} kcal`} · {h.p} g protein</small></div>
                            </button>
                          ))}
                        </div>
                      )}
                    </>) : (
                      <>
                        {favorites.length > 0 && <><small style={{ display: 'block', margin: '10px 0 6px' }}>Favorites</small>{favorites.map(f => <FoodRow key={f.id} f={f} meal={k} />)}</>}
                        {recentIds.length > 0 && <><small style={{ display: 'block', margin: '10px 0 6px' }}>Recents</small>
                          <div className="chips">{recentIds.slice(0, 8).map(id => { const f = foods.find(x => x.id === id); return f && <button key={id} onClick={() => logFood(k, f)}>{f.name}</button> })}</div></>}
                        {!favorites.length && !recentIds.length && <small style={{ display: 'block', marginTop: 8 }}>Search above, or add something by hand.</small>}
                      </>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 10 }}>
                      <button className="ghost" style={{ padding: 10 }} onClick={() => setForm({ kind: 'quick', ...EMPTY })}>Quick add</button>
                      <button className="ghost" style={{ padding: 10 }} onClick={() => setForm({ kind: 'new', ...EMPTY })}>New food</button>
                      <button className="ghost" style={{ padding: 10 }} onClick={() => setRecipe(true)}>Recipe</button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}

      <h2>Past 7 days</h2>
      <div className="card">
        {(() => {
          const logged = week.filter(w => w.n > 0)
          const avgK = logged.length ? logged.reduce((a, w) => a + w.kcal, 0) / logged.length : 0
          const avgP = logged.length ? logged.reduce((a, w) => a + w.p, 0) / logged.length : 0
          const scale = hide ? target.protein : profile.calorieTarget
          return (<>
            <div className="row"><b>{hide ? 'Protein' : 'Calories'}</b><small>{logged.length ? `Average ${hide ? '' : n0(avgK) + ' kcal and '}${Math.round(avgP)} g protein over ${logged.length} logged day${logged.length === 1 ? '' : 's'}` : 'Nothing logged yet'}</small></div>
            <div className="cols">
              {week.map((w, i) => { const v = hide ? w.p : w.kcal; return (
                <div key={w.day}><i style={{ height: v ? `${Math.min(100, (v / (scale * 1.25)) * 100)}%` : 4, ...(i === 6 ? { background: 'var(--acc)' } : {}), ...(v ? {} : { opacity: 0.25 }) }} />
                  {new Date(w.day + 'T12:00:00').toLocaleDateString('en', { weekday: 'narrow' })}</div>) })}
            </div>
          </>)
        })()}
      </div>

      <h2>Micronutrients</h2>
      <div className="card">
        {MICROS.map(([k, label]) => {
          const v = t.micros[k] ?? 0
          return (
            <div className="m" style={{ marginTop: 0, marginBottom: 11 }} key={k}>
              <div className="row"><span>{label}</span><small>{Math.round(v)}% of daily target</small></div>
              {bar(v, complete && v < 60 ? { background: 'var(--clay)' } : undefined)}
            </div>
          )
        })}
        <small>Bars turn clay below 60% once the day is marked complete. Custom foods and quick adds have no micronutrient data, so these can read low.</small>
      </div>
    </>
  )
}

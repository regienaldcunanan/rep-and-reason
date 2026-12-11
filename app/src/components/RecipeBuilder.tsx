import { useState } from 'react'
import type { Food } from '../db/db'

interface Item { food: Food; n: number }
const r1 = (x: number) => Math.round(x * 10) / 10

/** Combine ingredients into one food with per-serving values. Saved to My foods like any other. */
export default function RecipeBuilder({ foods, onSave, onCancel }: { foods: Food[]; onSave: (f: Food) => void; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [servings, setServings] = useState('4')
  const [items, setItems] = useState<Item[]>([])
  const [q, setQ] = useState('')
  const [error, setError] = useState('')

  const per = Math.max(1, Number(servings) || 1)
  const sum = (pick: (f: Food) => number) => items.reduce((a, i) => a + pick(i.food) * i.n, 0) / per
  const micros: Record<string, number> = {}
  for (const i of items) for (const [k, v] of Object.entries(i.food.micros ?? {})) micros[k] = (micros[k] ?? 0) + (v * i.n) / per
  const hits = q.trim() ? foods.filter(f => f.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : []

  const save = () => {
    if (!name.trim()) return setError('Give the recipe a name.')
    if (!items.length) return setError('Add at least one ingredient.')
    onSave({
      name: name.trim(), serving: '1 serving', custom: true,
      kcal: Math.round(sum(f => f.kcal)), p: r1(sum(f => f.p)), c: r1(sum(f => f.c)), f: r1(sum(f => f.f)),
      fiber: r1(sum(f => f.fiber ?? 0)), sugar: r1(sum(f => f.sugar ?? 0)),
      micros: Object.fromEntries(Object.entries(micros).map(([k, v]) => [k, Math.round(v)])),
      recipe: { items: items.map(i => ({ name: i.food.name, servings: i.n })), servings: per },
    })
  }

  return (
    <div>
      <b>New recipe (saved to My foods)</b>
      <input className="txt" style={{ margin: '8px 0' }} aria-label="Recipe name" placeholder="Name" value={name} onChange={e => { setName(e.target.value); setError('') }} />
      <label className="row"><span>Makes (servings)</span>
        <input className="txt" style={{ width: 80 }} type="number" inputMode="numeric" aria-label="Recipe servings" value={servings} onChange={e => setServings(e.target.value)} /></label>
      <input className="txt" style={{ margin: '10px 0 4px' }} aria-label="Search ingredients" placeholder="Add an ingredient" value={q} onChange={e => setQ(e.target.value)} />
      {hits.map(f => (
        <button key={f.id} className="li row pick" style={{ width: '100%' }} onClick={() => { setItems(x => (x.some(i => i.food.id === f.id) ? x : [...x, { food: f, n: 1 }])); setQ(''); setError('') }}>
          <span>{f.name}</span><small>{f.serving}</small>
        </button>
      ))}
      {items.map((i, k) => (
        <div className="li row" key={i.food.id ?? k}>
          <div className="col"><span>{i.food.name}</span><small>{i.food.serving}</small></div>
          <div className="step" style={{ minWidth: 112 }}>
            <button aria-label={`Less ${i.food.name}`} onClick={() => setItems(x => x.map((y, m) => (m === k ? { ...y, n: Math.max(0.5, y.n - 0.5) } : y)))}>−</button>
            <span>{i.n}×</span>
            <button aria-label={`More ${i.food.name}`} onClick={() => setItems(x => x.map((y, m) => (m === k ? { ...y, n: y.n + 0.5 } : y)))}>+</button>
          </div>
          <button className="ghost" aria-label={`Remove ${i.food.name}`} onClick={() => setItems(x => x.filter((_, m) => m !== k))}>✕</button>
        </div>
      ))}
      {items.length > 0 && <small style={{ display: 'block', marginTop: 8 }}>Per serving: {Math.round(sum(f => f.kcal))} kcal · {r1(sum(f => f.p))} g protein · {r1(sum(f => f.c))} g carbs · {r1(sum(f => f.f))} g fat</small>}
      {error && <small role="alert" style={{ display: 'block', marginTop: 8, color: 'var(--clayk)' }}>{error}</small>}
      <div className="g2" style={{ marginTop: 10 }}>
        <button className="ghost" style={{ padding: 10 }} onClick={onCancel}>Cancel</button>
        <button className="btn" onClick={save}>Save and add</button>
      </div>
    </div>
  )
}

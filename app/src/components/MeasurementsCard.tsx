import { useCallback, useEffect, useState } from 'react'
import type { Measurement } from '../db/db'
import { MEASURES, allMeasurements, saveMeasurements } from '../lib/measure'
import type { Unit } from '../lib/units'

const IN = 2.54
const r1 = (x: number) => Math.round(x * 10) / 10

/** Tape measurements. Entered in inches or cm to match your unit; stored in cm. */
export default function MeasurementsCard({ unit }: { unit: Unit }) {
  const [rows, setRows] = useState<Measurement[]>([])
  const [vals, setVals] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  const u = unit === 'lb' ? 'in' : 'cm'
  const show = (cm: number) => r1(unit === 'lb' ? cm / IN : cm)

  const load = useCallback(async () => setRows(await allMeasurements()), [])
  useEffect(() => { load() }, [load])

  const series = (k: (typeof MEASURES)[number][0]) => rows.flatMap(r => (typeof r[k] === 'number' ? [{ date: r.date, v: r[k] as number }] : []))

  async function log() {
    const cm = Object.fromEntries(MEASURES.map(([k]) => [k, vals[k] ? Number(vals[k]) * (unit === 'lb' ? IN : 1) : undefined]))
    const ok = await saveMeasurements(cm)
    setMsg(ok ? 'Saved.' : 'Enter at least one measurement.')
    if (ok) { setVals({}); load() }
  }

  return (
    <div className="card">
      <div className="row"><b>Measurements</b><small>{u}</small></div>
      {MEASURES.map(([k, label]) => {
        const s = series(k), last = s[s.length - 1], prev = s[s.length - 2]
        const d = last && prev ? last.v - prev.v : null
        return (
          <label className="li row" key={k}>
            <div className="col"><span>{label}</span>
              <small>{last ? `${show(last.v)} ${u}${d !== null && Math.abs(d) >= 0.05 ? `, ${d > 0 ? '+' : '−'}${Math.abs(show(d))} since ${new Date(prev.date + 'T12:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' })}` : ''}` : 'Not logged'}</small></div>
            <input type="number" inputMode="decimal" aria-label={`${label} (${u})`} placeholder={last ? String(show(last.v)) : ''} value={vals[k] ?? ''}
              onChange={e => { setVals({ ...vals, [k]: e.target.value }); setMsg('') }} />
          </label>
        )
      })}
      <div className="row" style={{ marginTop: 10 }}>
        <small role="status">{msg || 'Fill in only what you measured.'}</small>
        <button className="btn" onClick={log}>Log</button>
      </div>
    </div>
  )
}

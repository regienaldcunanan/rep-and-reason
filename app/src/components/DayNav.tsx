import { dayKey, dayLabel, shiftDay } from '../lib/dates'

/** Step back through earlier days to view or fix a log. Can't go past today. */
export default function DayNav({ day, onChange }: { day: string; onChange: (d: string) => void }) {
  const today = dayKey()
  return (
    <div className="row" style={{ margin: '4px 0 12px' }}>
      <button className="ghost" aria-label="Previous day" onClick={() => onChange(shiftDay(day, -1))}>‹</button>
      <div className="col" style={{ alignItems: 'center' }}>
        <b>{dayLabel(day)}</b>
        {day !== today && <button className="ghost" style={{ padding: '2px 8px' }} onClick={() => onChange(today)}>Back to today</button>}
      </div>
      <button className="ghost" aria-label="Next day" disabled={day >= today} onClick={() => onChange(shiftDay(day, 1))}>›</button>
    </div>
  )
}

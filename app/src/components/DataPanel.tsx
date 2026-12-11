import { useRef, useState } from 'react'
import { LAST_BACKUP_KEY, exportBackup, exportCsv, parseBackup, restoreBackup, summarize, type Backup, type CsvKind } from '../lib/backup'
import { importStrong, mergeBackup } from '../lib/importers'
import { getUnit, type Unit } from '../lib/units'

const when = (iso: string) => new Date(iso).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' })

/** Backup, restore and CSV export. All of it runs in the browser; nothing is uploaded. */
export default function DataPanel() {
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Backup | null>(null)
  const [msg, setMsg] = useState('')
  const [last, setLast] = useState(localStorage.getItem(LAST_BACKUP_KEY))
  const strong = useRef<HTMLInputElement>(null)
  const [sUnit, setSUnit] = useState<Unit>(getUnit)

  async function pick(f: File | undefined) {
    if (!f) return
    setMsg(''); setPending(null)
    const r = parseBackup(await f.text())
    if ('error' in r) setMsg(r.error); else setPending(r.backup)
    if (file.current) file.current.value = '' // allow choosing the same file again
  }
  async function doRestore() {
    if (!pending) return
    try { await restoreBackup(pending); location.reload() }
    catch { setMsg("Restore failed, so nothing was changed. The file may be damaged."); setPending(null) }
  }
  async function doMerge() {
    if (!pending) return
    try {
      const r = await mergeBackup(pending)
      setPending(null); setMsg(`Merged: ${r.workouts} workouts, ${r.sets} sets, ${r.meals} meals, ${r.programs} programs and ${r.other} other entries added. Duplicates were skipped.`)
    } catch { setMsg('Merge failed, so nothing was changed.'); setPending(null) }
  }
  async function doStrong(f: File | undefined) {
    if (!f) return
    const r = await importStrong(await f.text(), sUnit)
    setPending(null)
    setMsg('error' in r ? r.error : `Imported ${r.workouts} workouts and ${r.sets} sets (${r.newExercises} new exercises)${r.skipped ? `, ${r.skipped} rows skipped` : ''}.`)
    if (strong.current) strong.current.value = ''
  }
  const s = pending && summarize(pending)

  return (
    <div className="card">
      <div className="li">
        <span>Backup</span>
        <small style={{ display: 'block', margin: '2px 0 8px' }}>
          Your data lives only on this device. {last ? `Last backup: ${when(last)}.` : 'You have not made a backup yet.'}
        </small>
        <div className="g2">
          <button className="btn" onClick={async () => { await exportBackup(); setLast(localStorage.getItem(LAST_BACKUP_KEY)); setMsg('Backup downloaded.') }}>Export backup</button>
          <button className="ghost" style={{ padding: 10 }} onClick={() => file.current?.click()}>Restore backup</button>
        </div>
        <input ref={file} type="file" accept=".json,application/json" aria-label="Choose backup file" hidden onChange={e => pick(e.target.files?.[0])} />
      </div>

      {pending && s && (
        <div className="li" style={{ background: 'var(--clayl)', borderRadius: 10, padding: 12, borderTop: 0, marginTop: 8 }}>
          <b>Add this backup, or replace what's here?</b>
          <p style={{ margin: '4px 0' }}>Backup from {when(s.exported)}: {s.workouts} workouts, {s.sets} sets, {s.meals} meals, {s.programs} programs.</p>
          <small>Merge keeps your data and adds anything new from the backup. Replace overwrites everything here.</small>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 10 }}>
            <button className="ghost" style={{ padding: 10 }} onClick={() => setPending(null)}>Cancel</button>
            <button className="btn" onClick={doMerge}>Merge</button>
            <button className="ghost" style={{ padding: 10 }} onClick={doRestore}>Replace</button>
          </div>
        </div>
      )}
      {msg && <small role="status" style={{ display: 'block', marginTop: 8, color: 'var(--clayk)' }}>{msg}</small>}

      <div className="li">
        <span>Spreadsheet export (CSV)</span>
        <div className="chips" style={{ marginTop: 8, marginBottom: 0 }}>
          {(['workouts', 'nutrition', 'water', 'sleep', 'weight', 'measurements'] as CsvKind[]).map(k => (
            <button key={k} onClick={() => exportCsv(k)} style={{ textTransform: 'capitalize' }}>{k}</button>
          ))}
        </div>
      </div>
      <div className="li">
        <span>Import from Strong</span>
        <small style={{ display: 'block', margin: '2px 0 8px' }}>Choose the CSV you exported from the Strong app. Your history is added, and anything already here is skipped.</small>
        <div className="row" style={{ justifyContent: 'flex-start' }}>
          <div className="seg" style={{ margin: 0, width: 120 }}>{(['lb', 'kg'] as Unit[]).map(u => <button key={u} className={sUnit === u ? 'on' : ''} onClick={() => setSUnit(u)}>{u}</button>)}</div>
          <button className="ghost" style={{ padding: 10 }} onClick={() => strong.current?.click()}>Choose file</button>
        </div>
        <input ref={strong} type="file" accept=".csv,text/csv" aria-label="Choose Strong CSV" hidden onChange={e => doStrong(e.target.files?.[0])} />
      </div>
    </div>
  )
}

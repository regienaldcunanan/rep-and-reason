import { useEffect, useState } from 'react'
import { db } from './db/db'
import Onboarding, { ONBOARDED_KEY } from './screens/Onboarding'
import { Icons } from './Icons'
import Workout from './screens/Workout'
import Profile from './screens/Profile'
import Programs from './screens/Programs'
import Progress from './screens/Progress'
import Water from './screens/Water'
import Nutrition from './screens/Nutrition'
import Sleep from './screens/Sleep'
import Home from './screens/Home'

type Tab = 'home' | 'gym' | 'out'
const TABS: [Tab, string][] = [['home', 'Home'], ['gym', 'Training'], ['out', 'Health']]

function Seg<T extends string>({ items, value, onChange }: { items: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {items.map(([k, l]) => (
        <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  )
}

function Gym({ initial }: { initial?: string }) {
  const [v, setV] = useState<'workout' | 'programs' | 'progress'>((initial as 'workout') ?? 'workout')
  const seg = <Seg items={[['workout', 'Workout'], ['programs', 'Programs'], ['progress', 'Progress']]} value={v} onChange={setV} />
  return v === 'workout' ? <Workout seg={seg} /> : v === 'programs' ? <Programs seg={seg} /> : <Progress seg={seg} />
}

function Out({ initial }: { initial?: string }) {
  const [v, setV] = useState<'food' | 'water' | 'sleep'>((initial as 'food') ?? 'food')
  const seg = <Seg items={[['food', 'Nutrition'], ['water', 'Water'], ['sleep', 'Sleep']]} value={v} onChange={setV} />
  return v === 'food' ? <Nutrition seg={seg} /> : v === 'water' ? <Water seg={seg} /> : <Sleep seg={seg} />
}

export default function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [sub, setSub] = useState<string>()
  const [first, setFirst] = useState<boolean | null>(null) // null while checking whether this is a brand-new install
  const [open, setOpen] = useState(false)      // profile panel slid in
  const [opens, setOpens] = useState(0)        // remounts Profile on each open, so it starts at its menu with fresh data
  const [dirty, setDirty] = useState(false)    // a setting changed while the panel was open
  const [rev, setRev] = useState(0)            // remounts the current screen after such a change
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : '' }, [open])
  useEffect(() => {
    (async () => {
      const seen = localStorage.getItem(ONBOARDED_KEY) === '1' || !!(await db.profile.get(1)) || (await db.workouts.count()) > 0 || (await db.meals.count()) > 0
      setFirst(!seen)
    })()
  }, [])
  if (first === null) return null
  if (first) return <Onboarding onDone={() => setFirst(false)} />
  /** Switch tab, optionally landing on a specific sub-screen (used by the Home tiles). */
  const go = (t: Tab, s?: string) => { setTab(t); setSub(s); scrollTo(0, 0) }
  const openProfile = () => { setOpens(n => n + 1); setDirty(false); setOpen(true) }
  const closeProfile = () => { setOpen(false); if (dirty) setRev(n => n + 1) }
  return (
    <div className={open ? 'pushed' : ''}>
      <div id="app" aria-hidden={open}>
        <button className="avatar" aria-label="Profile and settings" onClick={openProfile}>{Icons.me}</button>
        <div key={rev}>
          {tab === 'home' && <Home go={go} />}
          {tab === 'gym' && <Gym initial={sub} />}
          {tab === 'out' && <Out initial={sub} />}
        </div>
      </div>
      <aside id="profile-sheet" className="sheet" aria-hidden={!open} inert={!open}>
        <div className="sheet-in">
          {opens > 0 && <Profile key={opens} onClose={closeProfile} onChanged={() => setDirty(true)} />}
        </div>
      </aside>
      <nav aria-hidden={open}>
        <div>
          {TABS.map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>
              {Icons[k]}{l}<i />
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}

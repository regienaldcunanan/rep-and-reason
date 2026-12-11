import { useEffect, useState } from 'react'
import CheckinPanel from '../components/CheckinPanel'
import Ring from '../components/Ring'
import { db, type Profile, type SleepLog } from '../db/db'
import { backupReminder, exportBackup, snoozeBackupReminder } from '../lib/backup'
import { getProfile, macroTargets } from '../db/profile'
import { DAY_KEY, resolveActive } from '../lib/activeProgram'
import { dayKey } from '../lib/dates'
import { dismissToday, firstVisible, nutritionInsights, recoveryInsight, stalledInsight, trainingDayCalories, undertrainedInsight, type Insight } from '../lib/insights'
import { totals } from '../lib/nutrition'
import { hm, lastWeek, sleepFor, sleepHours } from '../lib/sleep'
import { REVIEW_KEY, lastWeekKey, loadReview, reviewWindow, streak, type Review } from '../lib/review'
import { loadStats, weekStart } from '../lib/stats'
import { weekKeyOf } from '../lib/deload'
import { waterToday } from '../lib/water'

type Go = (tab: 'home' | 'gym' | 'out', sub?: string) => void
interface Snapshot {
  profile: Profile
  t: ReturnType<typeof totals>
  water: number
  sleep: SleepLog | null
  plan: { name: string; exercises: number; sets: number; minutes: number } | null
  draft: { name: string; done: number; total: number; exercises: number } | null
  today: { name: string; sets: number } | null
  weekDots: boolean[]
  insights: (Insight | null)[]
  backup: string | null
  target: number
  streak: number
  review: Review | null
}

const n0 = (x: number) => Math.round(x).toLocaleString()
const bar = (pct: number, bg?: string) => <div className="bar"><i style={{ width: `${Math.min(100, pct)}%`, ...(bg ? { background: bg } : {}) }} /></div>
const macro = (label: string, v: number, t: number) => (
  <div className="m"><div className="row"><span>{label}</span><small>{Math.round(v)} / {t} g</small></div>{bar((v / t) * 100)}</div>
)

async function load(): Promise<Snapshot> {
  const today = dayKey()
  const keys7 = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return dayKey(d) })
  const [profile, meals, water, sleep, week, programs, lib, workouts, stats] = await Promise.all([
    getProfile(), db.meals.where('date').anyOf(keys7).toArray(), waterToday(), sleepFor(today), lastWeek(),
    db.programs.toArray(), db.exercises.toArray(), db.workouts.toArray(), loadStats(),
  ])
  const t = totals(meals.filter(m => m.date === today))

  // Today's plan: the next day in the active program, or the draft that's already in progress.
  const prog = resolveActive(programs)
  const day = prog ? prog.days[Number(localStorage.getItem(DAY_KEY) ?? 0) % prog.days.length] : null
  const comp = new Map(lib.map(e => [e.id!, e.compound]))
  const muscleOf = new Map(lib.map(e => [e.id!, e.muscle]))
  const plan = day && {
    name: day.name, exercises: day.exercises.filter(x => x.exerciseId !== undefined).length,
    sets: day.exercises.reduce((a, x) => a + x.sets, 0),
    minutes: Math.max(5, Math.round(day.exercises.reduce((a, x) => a + x.sets * (x.restSec + 45), 0) / 300) * 5),
  }
  const compounds = day ? day.exercises.filter(x => x.exerciseId !== undefined && comp.get(x.exerciseId)).length : 0
  let draft: Snapshot['draft'] = null
  try {
    const d = JSON.parse(localStorage.getItem('fitness.draft') ?? 'null')
    if (d) {
      const sets = d.ex.flatMap((e: { sets: { d: boolean }[] }) => e.sets)
      draft = { name: d.dayName, done: sets.filter((s: { d: boolean }) => s.d).length, total: sets.length, exercises: d.ex.length }
    }
  } catch { /* ignore a corrupt draft */ }

  // Sessions: this week for the dots, and whether you've already trained today.
  const start = weekStart()
  const mine = workouts.filter(w => new Date(w.date) >= start)
  const weekDots = [...Array(7)].map((_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return mine.some(w => dayKey(new Date(w.date)) === dayKey(d)) })
  const trainedWorkouts = workouts.filter(w => dayKey(new Date(w.date)) === today)
  const todaySets = trainedWorkouts.length ? await db.sets.where('workoutId').anyOf(trainedWorkouts.map(w => w.id!)).count() : 0
  const trainedToday = trainedWorkouts.length > 0

  // Cross-tab inputs, each needing a minimum amount of data before it can say anything.
  const complete = (k: string) => localStorage.getItem(`fitness.complete.${k}`) === '1'
  const doneDays = keys7.filter(complete)
  const kcalByDay = doneDays.map(k => totals(meals.filter(m => m.date === k)).kcal)
  const calPct = doneDays.length >= 3 ? kcalByDay.reduce((a, b) => a + b, 0) / kcalByDay.length / profile.calorieTarget : null
  const sleepAvg = week.length >= 3 ? week.reduce((a, s) => a + sleepHours(s.bed, s.wake), 0) / week.length : null
  const target = macroTargets(profile)
  const insights = [
    recoveryInsight(sleep ? sleepHours(sleep.bed, sleep.wake) : null, day && { name: day.name, compounds: compounds, sets: plan!.sets }, trainedToday),
    stalledInsight(stats.lifts.find(l => l.plateau)?.exercise.name, calPct, sleepAvg),
    undertrainedInsight(stats.weekly, [...new Set((prog?.days ?? []).flatMap(d => d.exercises.map(x => x.exerciseId !== undefined ? muscleOf.get(x.exerciseId) : x.muscle)).filter((m): m is string => !!m))], new Date(), !!profile.deloadWeeks?.includes(weekKeyOf(new Date()))),
    trainingDayCalories(trainedToday, complete(today), t.kcal, profile.calorieTarget),
    ...nutritionInsights(t, target.protein, complete(today), t.kcal > 0, meals.some(m => m.date === today && !m.micros)),
  ]
  const backup = await backupReminder()
  const now = new Date()
  const review = reviewWindow(now) && localStorage.getItem(REVIEW_KEY) !== lastWeekKey(now)
    ? await loadReview(now, profile.waterGoalMl) : null
  return { target: profile.weeklyTarget, streak: streak(workouts.map(w => w.date), profile.weeklyTarget, now), review, backup, profile, t, water: water.total, sleep: sleep ?? null, plan, draft,
    today: trainedToday ? { name: trainedWorkouts[trainedWorkouts.length - 1].dayName ?? 'Workout', sets: todaySets } : null, weekDots, insights }
}

export default function Home({ go }: { go: Go }) {
  const [s, setS] = useState<Snapshot | null>(null)
  const [saved, setSaved] = useState(false)
  const [, bump] = useState(0)
  useEffect(() => { load().then(setS) }, [])

  const head = (
    <div>
      <div><h1>Today</h1><small>{new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}</small></div>
    </div>
  )
  if (!s) return head

  const { profile, t, plan, draft } = s
  const target = macroTargets(profile)
  const left = profile.calorieTarget - t.kcal
  const hide = profile.hideCalories
  const waterGoal = profile.waterGoalMl
  const insight = firstVisible(s.insights)
  const sessions = s.weekDots.filter(Boolean).length

  const workoutCard = draft ? (
    <div className="card">
      <div className="row"><div className="col"><b>{draft.name} day</b><small>{draft.exercises} exercises, in progress</small></div>
        <button className="btn" onClick={() => go('gym', 'workout')}>Continue</button></div>
      <div className="m">{bar(draft.total ? (draft.done / draft.total) * 100 : 0)}<small style={{ display: 'block', marginTop: 6 }}>{draft.done} of {draft.total} sets logged</small></div>
    </div>
  ) : plan ? (
    <div className="card">
      <div className="row"><div className="col"><b>{s.today ? 'Workout logged today' : `${plan.name} day`}</b>
        <small>{s.today ? `${s.today.name}, ${s.today.sets} sets. Next up: ${plan.name}` : `${plan.exercises} exercises, about ${plan.minutes} min`}</small></div>
        <button className="btn" onClick={() => go('gym', 'workout')}>{s.today ? 'Another' : 'Start'}</button></div>
      {!s.today && <div className="m">{bar(0)}<small style={{ display: 'block', marginTop: 6 }}>0 of {plan.sets} sets logged</small></div>}
    </div>
  ) : (
    <div className="card"><div className="row"><div className="col"><b>No active program</b><small>Pick a template to get started</small></div>
      <button className="btn" onClick={() => go('gym', 'programs')}>Choose</button></div></div>
  )

  return (
    <>
      {head}
      <div style={{ height: 14 }} />
      {workoutCard}

      <button className="card pick" onClick={() => go('out', 'food')}>
        <div className="row" style={{ gap: 16 }}>
          <Ring p={t.kcal / profile.calorieTarget}>
            {hide ? <b style={{ fontSize: 17 }}>{left > 0 ? 'On track' : 'Target met'}</b> : left > 0 ? <><b>{n0(left)}</b><small>kcal left</small></> : <b style={{ fontSize: 17 }}>Target met</b>}
          </Ring>
          <div style={{ flex: 1 }}>{macro('Protein', t.p, target.protein)}{macro('Carbs', t.c, target.carbs)}{macro('Fat', t.f, target.fat)}</div>
        </div>
      </button>

      <div className="g2">
        <button className="card pick" onClick={() => go('out', 'water')}>
          <small>Water</small>
          <div style={{ fontSize: 20, fontWeight: 600, margin: '2px 0 8px' }}>{(s.water / 1000).toFixed(2)} L</div>
          {bar((s.water / waterGoal) * 100, 'var(--blue)')}
        </button>
        <button className="card pick" onClick={() => go('out', 'sleep')}>
          <small>Last night</small>
          <div style={{ fontSize: 20, fontWeight: 600, margin: '2px 0 8px' }}>{s.sleep ? hm(sleepHours(s.sleep.bed, s.sleep.wake)) : 'Not logged'}</div>
          <small>{s.sleep ? (s.sleep.quality ? `Quality ${s.sleep.quality} of 5` : 'Quality not rated') : 'Tap to log'}</small>
        </button>
      </div>

      {insight && (
        <div className="card" style={{ background: 'var(--clayl)', borderColor: 'var(--clay)', marginTop: 10 }}>
          <b>{insight.title}</b><p style={{ margin: '3px 0 4px' }}>{insight.text}</p>
          <div className="row"><small>{insight.why}</small>
            <button className="ghost" onClick={() => { dismissToday(insight.id); bump(n => n + 1) }}>Dismiss</button></div>
        </div>
      )}

      <CheckinPanel mode="home" onChanged={() => load().then(setS)} />

      {(s.backup || saved) && (
        <div className="card" style={{ marginTop: 10 }}>
          {saved ? (
            <><b>Backup downloaded</b><p style={{ margin: '3px 0 0' }}>Keep the file somewhere safe, such as cloud storage.</p></>
          ) : (
            <>
              <b>Back up your data</b>
              <p style={{ margin: '3px 0 4px' }}>It lives only on this device. A backup protects it if the browser is cleared or the phone is lost.</p>
              <small>{s.backup}</small>
              <div className="g2" style={{ marginTop: 10 }}>
                <button className="ghost" style={{ padding: 10 }} onClick={() => { snoozeBackupReminder(); setS({ ...s, backup: null }) }}>Later</button>
                <button className="btn" onClick={async () => { await exportBackup(); setSaved(true) }}>Back up now</button>
              </div>
            </>
          )}
        </div>
      )}

      {s.review && (
        <div className="card">
          <div className="row"><div className="col"><b>Last week</b><small>{s.review.label}</small></div>
            <button className="ghost" onClick={() => { localStorage.setItem(REVIEW_KEY, s.review!.weekKey); setS({ ...s, review: null }) }}>Dismiss</button></div>
          {[
            ['Training', `${s.review.sessions} of ${s.target} sessions, ${s.review.hardSets} hard sets${s.review.prs ? `, ${s.review.prs} ${s.review.prs === 1 ? 'PR' : 'PRs'}` : ''}`],
            s.review.nutrition && ['Nutrition', profile.hideCalories
              ? `Protein averaged ${n0(s.review.nutrition.protein)} g over ${s.review.nutrition.days} ${s.review.nutrition.days === 1 ? 'day' : 'days'}`
              : `${n0(s.review.nutrition.kcal)} kcal (${Math.round((s.review.nutrition.kcal / profile.calorieTarget) * 100)}% of target) and ${n0(s.review.nutrition.protein)} g protein, over ${s.review.nutrition.days} ${s.review.nutrition.days === 1 ? 'day' : 'days'}`],
            s.review.sleep && ['Sleep', `${hm(s.review.sleep.avg)} on average, ${s.review.sleep.nights} ${s.review.sleep.nights === 1 ? 'night' : 'nights'} logged`],
            s.review.water && ['Water', `Goal reached on ${s.review.water.hit} of ${s.review.water.days} ${s.review.water.days === 1 ? 'day' : 'days'} logged`],
          ].filter((r): r is string[] => !!r).map(([k, v]) => (
            <div className="li" key={k}><small>{k}</small><div>{v}</div></div>
          ))}
        </div>
      )}

      <button className="card pick" style={{ marginTop: insight ? 0 : 10 }} onClick={() => go('gym', 'progress')}>
        <div className="row"><div className="row" style={{ gap: 8 }}><b>This week</b>{s.streak > 0 && <span className="pill">{s.streak}-week streak</span>}</div><small>{sessions} of {s.target} sessions</small></div>
        <div className="dots" style={{ marginTop: 10 }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i} className={`dot ${s.weekDots[i] ? 'on' : ''}`}>{x}</span>)}
        </div>
      </button>
    </>
  )
}

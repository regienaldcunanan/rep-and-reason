import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'

const HOLD_MS = 350   // press-and-hold on the row before it lifts
const SLOP_PX = 8     // moving further than this before the hold ends means the user is scrolling
const INTERACTIVE = 'button, input, textarea, select, a, label'

/** Stop the page scrolling while an item is being dragged (touch browsers scroll otherwise). */
const block = (e: TouchEvent) => e.preventDefault()

/**
 * A vertical list you reorder by dragging. Drag at once from the grip on the left, or press and hold anywhere
 * else on a row. Other rows slide aside while you drag; onMove(from, to) runs once, on release.
 */
export default function Sortable({ items, onMove, label }: {
  items: { key: string | number; node: ReactNode }[]
  onMove: (from: number, to: number) => void
  label: (i: number) => string // accessible name of the grip, e.g. "Reorder Lat pulldown"
}) {
  const els = useRef<(HTMLDivElement | null)[]>([])
  const st = useRef<{ y0: number; rects: DOMRect[]; from: number; to: number } | null>(null)
  const hold = useRef<{ x: number; y: number; i: number; id: number; t: number } | null>(null)
  const justDragged = useRef(false)
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null)

  useEffect(() => () => { document.removeEventListener('touchmove', block); if (hold.current) clearTimeout(hold.current.t) }, [])

  function begin(i: number, y: number, el: HTMLElement, pointerId: number) {
    st.current = { y0: y, rects: els.current.slice(0, items.length).map(e => e!.getBoundingClientRect()), from: i, to: i }
    setDrag({ from: i, to: i, dy: 0 })
    try { el.setPointerCapture(pointerId) } catch { /* pointer already released */ }
    document.addEventListener('touchmove', block, { passive: false })
    navigator.vibrate?.(10)
  }
  function moveTo(y: number) {
    const s = st.current!
    const dy = y - s.y0
    const r = s.rects[s.from]
    const center = r.top + r.height / 2 + dy
    let to = s.from
    s.rects.forEach((q, j) => {
      const mid = q.top + q.height / 2
      if (j < s.from && center < mid) to = Math.min(to, j)
      if (j > s.from && center > mid) to = Math.max(to, j)
    })
    s.to = to
    setDrag({ from: s.from, to, dy })
  }
  function finish() {
    document.removeEventListener('touchmove', block)
    const s = st.current
    st.current = null; setDrag(null)
    if (s) { justDragged.current = true; setTimeout(() => { justDragged.current = false }, 50); if (s.to !== s.from) onMove(s.from, s.to) }
  }
  function cancelHold() { if (hold.current) { clearTimeout(hold.current.t); hold.current = null } }

  const down = (i: number) => (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || st.current) return
    const el = e.currentTarget, y = e.clientY, id = e.pointerId
    if ((e.target as HTMLElement).closest('.grip')) { e.preventDefault(); begin(i, y, el, id); return }
    if ((e.target as HTMLElement).closest(INTERACTIVE) && !(e.target as HTMLElement).closest('.sort-tap')) return
    cancelHold()
    hold.current = { x: e.clientX, y, i, id, t: window.setTimeout(() => { const h = hold.current; hold.current = null; if (h) begin(h.i, h.y, el, h.id) }, HOLD_MS) }
  }
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    if (st.current) { moveTo(e.clientY); return }
    const h = hold.current
    if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > SLOP_PX) cancelHold()
    else if (h) h.y = e.clientY
  }
  const up = () => { cancelHold(); if (st.current) finish() }

  // how far the other rows slide to make room: the dragged row's height plus the space below it
  const s = st.current
  const shift = s ? s.rects[s.from].height + Math.max(0, (s.rects[s.from + 1]?.top ?? s.rects[s.from].bottom) - s.rects[s.from].bottom) : 0

  return (
    <div className="sortable">
      {items.map(({ key, node }, i) => {
        let ty = 0
        if (drag) {
          if (i === drag.from) ty = drag.dy
          else if (drag.from < drag.to && i > drag.from && i <= drag.to) ty = -shift
          else if (drag.to < drag.from && i >= drag.to && i < drag.from) ty = shift
        }
        return (
          <div key={key} ref={el => { els.current[i] = el }} className={`sort-item ${drag?.from === i ? 'lift' : ''}`}
            style={ty ? { transform: `translateY(${ty}px)` } : undefined}
            onPointerDown={down(i)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            onClickCapture={e => { if (justDragged.current) { e.stopPropagation(); e.preventDefault() } }}
            onContextMenu={e => { if (hold.current || st.current) e.preventDefault() }}>
            <button type="button" className="grip" aria-label={`${label(i)}. Drag, or use the up and down arrow keys.`}
              onKeyDown={e => {
                const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1
                if (to < 0 || to >= items.length) return
                e.preventDefault(); onMove(i, to)
                setTimeout(() => els.current[to]?.querySelector<HTMLButtonElement>('.grip')?.focus())
              }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.4" /><circle cx="15" cy="6" r="1.4" /><circle cx="9" cy="12" r="1.4" /><circle cx="15" cy="12" r="1.4" /><circle cx="9" cy="18" r="1.4" /><circle cx="15" cy="18" r="1.4" /></svg>
            </button>
            <div className="sort-body">{node}</div>
          </div>
        )
      })}
    </div>
  )
}

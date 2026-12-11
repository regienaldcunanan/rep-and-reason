import type { ReactNode } from 'react'

/** Progress ring from the prototype. `p` is 0..1 (values above 1 are capped). */
export default function Ring({ p, color = 'var(--acc)', children }: { p: number; color?: string; children?: ReactNode }) {
  return (
    <div className="ringw">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" stroke="var(--sand)" strokeWidth="8" />
        <circle cx="50" cy="50" r="42" fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={`${Math.max(0, Math.min(1, p)) * 264} 264`} transform="rotate(-90 50 50)" />
      </svg>
      <div>{children}</div>
    </div>
  )
}

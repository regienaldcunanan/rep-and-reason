const Svg = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
)
export const Icons = {
  flame: <Svg><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.2 1 2 2 2-.5-3 .5-5.5 1-8z" /></Svg>,
  home: <Svg><path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-6h4v6" /></Svg>,
  gym: <Svg><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" /><path d="M3.5 12h0M20.5 12h0" /></Svg>,
  out: <Svg><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /><path d="M7 12h2.5l1.5-3 2 6 1.5-3H17" /></Svg>,
  body: <Svg><path d="M4 18h16" /><path d="M7 18V9M12 18V5M17 18v-6" /></Svg>,
  target: <Svg><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r=".5" /></Svg>,
  check: <Svg><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4" /></Svg>,
  prefs: <Svg><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></Svg>,
  data: <Svg><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></Svg>,
  chev: <Svg><path d="M9 5l7 7-7 7" /></Svg>,
  back: <Svg><path d="M15 5l-7 7 7 7" /></Svg>,
  me: <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></Svg>,
}

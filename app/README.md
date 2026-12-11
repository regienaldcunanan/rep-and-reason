# Fitness Tracker

Local-first PWA for experienced lifters. React + TypeScript + Vite, Dexie (IndexedDB), no accounts, works offline.
All data stays in the browser; use Profile > Your data to back up or move it.

```
npm install
npm run dev       # development
npm run build     # production build into dist/
npm run preview   # serve the build (PWA features need this, not dev)
```

Design and purpose: see `../design/DESIGN_REFERENCE.md` and `../MASTER_REFERENCE.md`.
To install on a phone, host `dist/` over HTTPS and use "Add to Home Screen".

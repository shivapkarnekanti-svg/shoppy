// Dev-only counters for the Spark budget (reads, writes) and for render checks (14.6).
// They run in `npm run dev` and in the e2e build (VITE_DEV_COUNTERS=true), and compile away in
// the production build. Read the totals from `window.__shoppy`.

interface Counters {
  reads: number
  writes: number
  renders: Record<string, number>
}

declare global {
  interface Window {
    __shoppy?: Counters
  }
}

const ENABLED = import.meta.env.DEV || import.meta.env.VITE_DEV_COUNTERS === 'true'

function counters(): Counters | undefined {
  if (!ENABLED || typeof window === 'undefined') return undefined
  return (window.__shoppy ??= { reads: 0, writes: 0, renders: {} })
}

/** Documents that arrived from the server (a rough match for what Firestore bills as reads). */
export function countReads(n: number): void {
  const c = counters()
  if (c) c.reads += n
}

export function countWrites(n: number): void {
  const c = counters()
  if (c) c.writes += n
}

/** Call from a component body: counts how often it renders, per name. */
export function countRender(name: string): void {
  const c = counters()
  if (c) c.renders[name] = (c.renders[name] ?? 0) + 1
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '../lib/api'

/** Loads data on mount. `reload` keeps the current data on screen while refreshing. */
export function useAsync<T>(load: () => Promise<T>, refreshMs?: number) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string>()
  const loader = useRef(load)
  loader.current = load
  const seq = useRef(0)

  const reload = useCallback(async () => {
    const id = ++seq.current
    try {
      const next = await loader.current()
      if (id === seq.current) {
        setData(next)
        setError(undefined)
      }
    } catch (e) {
      if (id === seq.current) setError(errorMessage(e))
    }
  }, [])

  useEffect(() => {
    void reload()
    if (!refreshMs) return
    const t = setInterval(() => document.visibilityState === 'visible' && void reload(), refreshMs)
    return () => clearInterval(t)
  }, [reload, refreshMs])

  return { data, error, loading: data === undefined && !error, reload, setData }
}

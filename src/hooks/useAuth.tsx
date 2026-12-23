import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, supabase } from '../lib/api'

type Auth = { status: 'loading' | 'guest' | 'forbidden' | 'admin' | 'error'; email?: string }
const Context = createContext<Auth>({ status: 'loading' })
export const useAuth = () => useContext(Context)

/** UI gate only: every admin function re-checks the caller inside the database. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>()
  const [auth, setAuth] = useState<Auth>({ status: 'loading' })

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null)
      if (session) setAuth((a) => ({ ...a, email: session.user.email }))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (userId === undefined) return
    if (userId === null) return setAuth({ status: 'guest' })
    let active = true
    setAuth((a) => ({ ...a, status: 'loading' }))
    api.isAdmin().then(
      (ok) => active && setAuth((a) => ({ ...a, status: ok ? 'admin' : 'forbidden' })),
      () => active && setAuth((a) => ({ ...a, status: 'error' })),
    )
    return () => {
      active = false
    }
  }, [userId])

  return <Context value={auth}>{children}</Context>
}

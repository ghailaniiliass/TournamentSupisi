import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Button, Notice } from '../../components/ui'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/api'

export default function Login() {
  const { status } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (status !== 'guest' && status !== 'loading') return <Navigate to="/admin" replace />

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const email = String(form.get('email')).trim()
    const password = String(form.get('password'))
    if (!email || !password) return setError('Saisissez votre e-mail et votre mot de passe.')
    setBusy(true)
    setError('')
    const { error: err } = await supabase.auth.signInWithPassword({ email, password })
    if (err) {
      setError(
        err.status === 429 ? 'Trop de tentatives. Réessayez dans quelques minutes.'
        : err.code === 'invalid_credentials' ? 'E-mail ou mot de passe incorrect.'
        : err.code === 'email_not_confirmed' ? 'Cette adresse e-mail n’est pas encore confirmée.'
        : 'Connexion impossible pour le moment. Réessayez.',
      )
      setBusy(false)
    }
  }

  return (
    <div className="shell grid min-h-[calc(100dvh-4.5rem)] place-items-center py-14">
      <div className="w-full max-w-md">
        <h1 className="text-5xl">Espace administrateur</h1>
        <form onSubmit={submit} noValidate className="glass mt-7 grid gap-5 p-6 sm:p-8">
          <div>
            <label htmlFor="email" className="mb-2 block font-semibold">E-mail</label>
            <input id="email" name="email" type="email" autoComplete="username" className="field" />
          </div>
          <div>
            <label htmlFor="password" className="mb-2 block font-semibold">Mot de passe</label>
            <input id="password" name="password" type="password" autoComplete="current-password" className="field" />
          </div>
          {error && <Notice>{error}</Notice>}
          <Button type="submit" look="lime" busy={busy}>Se connecter</Button>
        </form>
      </div>
    </div>
  )
}

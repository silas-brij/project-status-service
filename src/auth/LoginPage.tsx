import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Button } from '@ui-sdk/react/button'
import { Input } from '@ui-sdk/react/input'
import { PasswordInput, PasswordInputControl, PasswordInputToggle } from '@ui-sdk/react/password-input'
import { ErrorBox } from '../components/Feedback'
import { Field } from '../components/Field'
import { Logo } from '../components/Layout'
import { Loading, Skeleton } from '../components/Skeleton'
import { errorMessage } from '../lib/format'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthProvider'

type Mode = 'signin' | 'signup'

export function LoginPage() {
  const { session, loading } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const from = (location.state as { from?: string } | null)?.from ?? '/'

  if (loading) return <LoginSkeleton />
  if (session) return <Navigate to={from} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) {
          setNotice('Almost there — check your inbox to confirm your email, then sign in.')
          setMode('signin')
        }
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function switchMode(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  return (
    <div className="full-page-center">
      <form className="card auth-card" onSubmit={submit}>
        <div className="brand brand-lg">
          <Logo />
          Project Status
        </div>
        <h1>{mode === 'signin' ? 'Sign in' : 'Create your account'}</h1>
        <p className="muted">Projects, daily stand-ups, sprints and payment timelines in one place.</p>

        {error && <ErrorBox>{error}</ErrorBox>}
        {notice && <div className="alert alert-success">{notice}</div>}

        <Field label="Email">
          <Input type="email" autoComplete="email" required value={email} onValueChange={setEmail} />
        </Field>
        <Field label="Password" hint={mode === 'signup' ? 'At least 6 characters.' : undefined}>
          <PasswordInput
            className="password-input"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            required
            value={password}
            onValueChange={setPassword}
          >
            {/* `pattern` rather than `minLength`: browsers check minLength only while a person types. */}
            <PasswordInputControl pattern=".{6,}" title="At least 6 characters." />
            <PasswordInputToggle className="icon-btn password-toggle" aria-label="Show password">
              {(state) => (state.visible ? <EyeOffIcon /> : <EyeIcon />)}
            </PasswordInputToggle>
          </PasswordInput>
        </Field>

        <Button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </Button>

        <p className="muted small center">
          {mode === 'signin' ? (
            <>
              No account yet?{' '}
              <Button className="link-btn" onClick={() => switchMode('signup')}>
                Create one
              </Button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <Button className="link-btn" onClick={() => switchMode('signin')}>
                Sign in
              </Button>
            </>
          )}
        </p>
      </form>
    </div>
  )
}

const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const EyeOffIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.2 3.2M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M2 2l20 20" />
  </svg>
)

function LoginSkeleton() {
  return (
    <div className="full-page-center">
      <Loading className="card auth-card">
        <div className="brand brand-lg">
          <Logo />
          Project Status
        </div>
        <h1>
          <Skeleton w="40%" />
        </h1>
        <div>
          <div>
            <Skeleton w="95%" />
          </div>
          <div>
            <Skeleton w="55%" />
          </div>
        </div>
        {[44, 70].map((w) => (
          <div key={w} className="field">
            <span className="field-label">
              <Skeleton w={w} />
            </span>
            <Skeleton h={38} />
          </div>
        ))}
        <Skeleton h={36} />
        <p className="small center">
          <Skeleton w="50%" />
        </p>
      </Loading>
    </div>
  )
}

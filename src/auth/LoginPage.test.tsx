import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from './AuthProvider'
import { LoginPage } from './LoginPage'

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
}))
vi.mock('../lib/supabase', () => ({ supabase: { auth }, isSupabaseConfigured: true }))

const agent = createAgent()

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue({ data: { session: null } })
  auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe() {} } } })
  auth.signInWithPassword.mockResolvedValue({ error: null })
})

const open = async () => {
  render(
    <MemoryRouter>
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    </MemoryRouter>,
  )
  return screen.findByRole('heading', { name: 'Sign in' })
}

test('an agent can sign in, and the password stays secret', async () => {
  await open()
  const entries = agent.snapshot().filter((entry) => !entry.offPage)
  const labels = entries.map((entry) => entry.label)
  for (const label of ['Email', 'Password', 'Sign in', 'Create one']) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const result = await agent.act({
    steps: [
      { ref: 'Email', action: 'setValue', args: ['ana@example.com'] },
      { ref: 'Password', action: 'setValue', args: ['hunter22'] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(agent.snapshot().find((entry) => entry.label === 'Password')?.value).not.toBe('hunter22')

  const submit = await agent.act({ steps: [{ ref: 'Sign in', action: 'press' }] })
  expect(submit.ok, submit.error?.message).toBe(true)
  await waitFor(() => expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'hunter22' }))
})

test('a password shorter than 6 characters does not submit', async () => {
  await open()
  const user = userEvent.setup()
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'ana@example.com')
  await user.type(screen.getByLabelText('Password'), '12345')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(auth.signInWithPassword).not.toHaveBeenCalled()
})

test('the password can be shown and hidden', async () => {
  await open()
  const user = userEvent.setup()
  const password = screen.getByLabelText('Password') as HTMLInputElement
  const toggle = screen.getByRole('button', { name: 'Show password' })
  expect(password.type).toBe('password')
  expect(toggle.getAttribute('aria-pressed')).toBe('false')
  await user.click(toggle)
  expect(password.type).toBe('text')
  expect(toggle.getAttribute('aria-pressed')).toBe('true')
})

test('switching to sign-up changes the form', async () => {
  await open()
  await userEvent.setup().click(screen.getByRole('button', { name: 'Create one' }))
  expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeTruthy()
  expect(screen.getByText('At least 6 characters.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Create account' })).toBeTruthy()
})

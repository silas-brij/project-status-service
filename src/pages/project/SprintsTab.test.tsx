import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { beforeEach, expect, test, vi } from 'vitest'
import { sprint } from '../../test/fixtures'
import { renderTab } from '../../test/renderTab'
import { SprintsTab } from './SprintsTab'

const api = vi.hoisted(() => ({
  listSprints: vi.fn(),
  createSprint: vi.fn(),
  updateSprint: vi.fn(),
  deleteSprint: vi.fn(),
}))
vi.mock('../../lib/api', () => api)

const agent = createAgent({ allow: () => true })

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('notes-editor-mode', 'markdown')
  api.listSprints.mockResolvedValue([sprint])
  api.updateSprint.mockResolvedValue(sprint)
  api.createSprint.mockResolvedValue(sprint)
})

const open = async () => {
  renderTab('sprints', <SprintsTab />)
  return screen.findByRole('heading', { name: 'Sprint 1' })
}

test('a sprint shows its progress and opens its notes', async () => {
  await open()
  const progress = screen.getByRole('progressbar', { name: 'Sprint 1 progress' })
  expect(progress.getAttribute('aria-valuetext')).toBeTruthy()

  const user = userEvent.setup()
  const notes = screen.getByRole('button', { name: 'Sprint 1 notes' })
  expect(notes.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByText('Tickets')).toBeNull()
  await user.click(notes)
  expect(notes.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText('Tickets')).toBeTruthy()
})

test('an agent finds the row actions by sprint name and edits a sprint', async () => {
  await open()
  const labels = agent
    .snapshot()
    .filter((entry) => !entry.offPage)
    .map((entry) => entry.label)
  for (const label of ['+ New sprint', 'Stand-ups during Sprint 1', 'Edit Sprint 1', 'Delete Sprint 1', 'Sprint 1 notes']) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const open1 = await agent.act({ steps: [{ ref: 'Edit Sprint 1', action: 'press' }] })
  expect(open1.ok, open1.error?.message).toBe(true)
  const dialog = await screen.findByRole('dialog', { name: 'Edit sprint' })
  const result = await agent.act({
    steps: [
      { ref: 'Name', action: 'setValue', args: ['Sprint 1b'] },
      { ref: 'Status', action: 'setValue', args: ['Completed'] },
      { ref: 'Sprint goal', action: 'setValue', args: ['Ship billing'] },
      { ref: 'Save changes', action: 'press' },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(api.updateSprint).toHaveBeenCalled())
  expect(api.updateSprint.mock.calls[0][1]).toMatchObject({ name: 'Sprint 1b', status: 'completed', goal: 'Ship billing' })
  await waitFor(() => expect(dialog.isConnected).toBe(false))
})

test('the week buttons set the end date from the start date', async () => {
  await open()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Edit Sprint 1' }))
  const dialog = await screen.findByRole('dialog', { name: 'Edit sprint' })
  await user.click(within(dialog).getByRole('button', { name: '2 wk' }))
  await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(api.updateSprint).toHaveBeenCalled())
  const { start_date, end_date } = api.updateSprint.mock.calls[0][1]
  const days = (Date.parse(end_date) - Date.parse(start_date)) / 86_400_000
  expect(days).toBe(13)
})

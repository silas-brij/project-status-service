import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { beforeEach, expect, test, vi } from 'vitest'
import { TICKETS_ENABLED } from '../../lib/tickets'
import { sprint, standup, TODAY } from '../../test/fixtures'
import { location, renderTab } from '../../test/renderTab'
import { StandupsTab } from './StandupsTab'

const EARLIER = '2026-01-07'

const api = vi.hoisted(() => ({
  listStandupDates: vi.fn(),
  listSprints: vi.fn(),
  getStandup: vi.fn(),
  getTicketCount: vi.fn(),
  saveTicketCount: vi.fn(),
  deleteTicketCount: vi.fn(),
  saveStandup: vi.fn(),
  deleteStandup: vi.fn(),
  listStandupsInRange: vi.fn(),
  saveStandups: vi.fn(),
}))
vi.mock('../../lib/api', () => api)

let approve = false
const agent = createAgent({ allow: (step) => !step.confirm || approve })

beforeEach(() => {
  approve = false
  vi.clearAllMocks()
  localStorage.setItem('notes-editor-mode', 'markdown')
  api.listStandupDates.mockResolvedValue([
    { id: 'su0', date: EARLIER },
    { id: 'su1', date: TODAY },
  ])
  api.listSprints.mockResolvedValue([sprint])
  api.getStandup.mockImplementation(async (_: string, date: string) => (date === TODAY ? standup : { ...standup, id: 'su0', date: EARLIER }))
  api.getTicketCount.mockResolvedValue(null)
  api.saveTicketCount.mockImplementation(async (projectId: string, date: string, completed: number) => ({
    id: 't1',
    project_id: projectId,
    date,
    completed,
    created_at: '',
    updated_at: '',
  }))
  api.listStandupsInRange.mockResolvedValue([standup])
  api.deleteStandup.mockResolvedValue(undefined)
})

const open = async () => {
  renderTab('standups', <StandupsTab />, `/projects/p1/standups?date=${TODAY}`)
  await screen.findByText('Planning')
}

const ticketField = () => screen.findByRole('textbox', { name: 'Tickets completed' })

test('an agent can find every control and use them', async () => {
  await open()
  const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more')
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ['View', 'Today', 'Import .md / .html', 'Full view', 'Edit stand-up']) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  expect(labels.some((label) => label?.startsWith('Stand-ups in '))).toBe(true)
  expect(labels.some((label) => /^Delete \w+ \d+ stand-up$/.test(label ?? ''))).toBe(true)
})

test.runIf(!TICKETS_ENABLED)('the ticket count stays hidden while the feature is off', async () => {
  await open()
  expect(screen.queryByRole('textbox', { name: 'Tickets completed' })).toBeNull()
  expect(agent.snapshot().map((entry) => entry.label)).not.toContain('Tickets completed')
  expect(api.getTicketCount).not.toHaveBeenCalled()
})

test.skipIf(!TICKETS_ENABLED)('an agent can enter a ticket count', async () => {
  await open()
  await ticketField()
  const result = await agent.act({ steps: [{ ref: 'Tickets completed', action: 'setValue', args: [7] }] })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(api.saveTicketCount).toHaveBeenCalledWith('p1', TODAY, 7))
  expect(api.saveTicketCount).toHaveBeenCalledTimes(1)
  expect(await screen.findByText('✓ Saved')).toBeTruthy()
})

test.skipIf(!TICKETS_ENABLED)('a typed ticket count saves once on Enter', async () => {
  await open()
  const field = await ticketField()
  const user = userEvent.setup()
  await user.click(field)
  await user.keyboard('5{Enter}')
  await waitFor(() => expect(api.saveTicketCount).toHaveBeenCalledWith('p1', TODAY, 5))
  await user.tab()
  await waitFor(() => expect(screen.getByText('✓ Saved')).toBeTruthy())
  expect(api.saveTicketCount).toHaveBeenCalledTimes(1)
})

test('the view switches between day and month', async () => {
  await open()
  const result = await agent.act({ steps: [{ ref: 'View', action: 'setValue', args: ['Month'] }] })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(location.current).toContain('view=month'))
  expect(await screen.findByRole('button', { name: 'Download month .md' })).toBeTruthy()
})

test('leaving a stand-up with unsaved changes asks first', async () => {
  await open()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Edit stand-up' }))
  const editor = await screen.findByRole('textbox', { name: 'Stand-up' })
  await user.type(editor, ' and more')

  await user.click(screen.getByRole('button', { name: '‹ Prev' }))
  const question = await screen.findByRole('alertdialog', { name: 'Discard your stand-up changes?' })
  await user.click(within(question).getByRole('button', { name: 'Keep editing' }))
  await waitFor(() => expect(question.isConnected).toBe(false))
  expect(location.current).toContain(`date=${TODAY}`)
  expect((screen.getByRole('textbox', { name: 'Stand-up' }) as HTMLTextAreaElement).value).toContain('and more')

  await user.click(screen.getByRole('button', { name: '‹ Prev' }))
  const again = await screen.findByRole('alertdialog', { name: 'Discard your stand-up changes?' })
  await user.click(within(again).getByRole('button', { name: 'Discard changes' }))
  await waitFor(() => expect(location.current).toContain(`date=${EARLIER}`))
})

test('full view opens over the page and Escape closes it', async () => {
  await open()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Full view' }))
  const view = await screen.findByRole('dialog', { name: /^Stand-up, / })
  expect(location.current).toContain('full=1')
  await waitFor(() => expect(document.activeElement).toBe(view))

  await user.keyboard('{ArrowLeft}')
  await waitFor(() => expect(location.current).toContain(`date=${EARLIER}`))

  await user.keyboard('{Escape}')
  await waitFor(() => expect(location.current).not.toContain('full=1'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

test('deleting a stand-up needs the person to approve an agent', async () => {
  await open()
  const remove = screen.getByRole('button', { name: /^Delete .* stand-up$/ })
  const ask = { steps: [{ ref: remove.getAttribute('aria-label')!, action: 'press' }] }
  const answer = { steps: [{ ref: 'Delete this stand-up?', action: 'press', args: ['Delete forever'] }] }

  expect((await agent.act(ask)).ok).toBe(true)
  expect((await agent.act(answer)).ok).toBe(false)
  expect(api.deleteStandup).not.toHaveBeenCalled()
  expect((await agent.act({ steps: [{ ref: 'Delete this stand-up?', action: 'press', args: ['Cancel'] }] })).ok).toBe(true)
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())

  approve = true
  expect((await agent.act(ask)).ok).toBe(true)
  const result = await agent.act(answer)
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(api.deleteStandup).toHaveBeenCalledWith('su1'))
  expect(await screen.findByText('No stand-up for this day yet.')).toBeTruthy()
})

test('the calendar marks stand-ups and sprints, and a day press opens that day', async () => {
  await open()
  const grid = screen.getByRole('grid')
  const today = grid.querySelector<HTMLElement>(`[data-value="${TODAY}"]`)!
  expect(today.getAttribute('aria-selected')).toBe('true')
  expect(today.hasAttribute('data-marked')).toBe(true)
  expect(today.getAttribute('data-sprint')).toBe('single')
  expect(today.getAttribute('aria-label')).toMatch(/, has stand-up, Sprint 1$/)

  const other = Array.from(grid.querySelectorAll<HTMLElement>('[role="gridcell"]:not([data-outside])')).find(
    (day) => day.dataset.value !== TODAY,
  )!
  await userEvent.setup().click(other)
  await waitFor(() => expect(location.current).toContain(`date=${other.dataset.value}`))
  await waitFor(() => expect(other.getAttribute('aria-selected')).toBe('true'))
})
